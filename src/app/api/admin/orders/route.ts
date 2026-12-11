import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db/prisma'
import { generateLicenseKey } from '@/lib/auth/jwt'
import { notifyLicenseActivated } from '@/lib/discord-notify'

import { requireAdmin } from '@/lib/auth/admin' 

// Liste complète des commandes avec client et licence associés
export async function GET() {
  try {
    const session = await requireAdmin()
    if (!session) {
      return NextResponse.json({ error: 'Accès réservé aux administrateurs' }, { status: 403 })
    }

    const orders = await prisma.order.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        user: { select: { email: true, name: true, discordUsername: true, discordGlobalName: true, discordId: true } },
        license: { select: { key: true, status: true } },
      },
    })

    return NextResponse.json({ orders })
  } catch (error) {
    console.error('Admin orders error:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

// Validation staff : après vérification de la preuve sur Discord.
// PAID → génère la licence + notifie. COMPLETED → intervention terminée. CANCELLED → annule la commande.
export async function PATCH(request: NextRequest) {
  try {
    const session = await requireAdmin()
    if (!session) {
      return NextResponse.json({ error: 'Accès réservé aux administrateurs' }, { status: 403 })
    }

    const body = await request.json().catch(() => null)
    const orderId: string | undefined = body?.orderId
    const action: string | undefined = body?.action

    if (!orderId || (action !== 'PAID' && action !== 'CANCELLED' && action !== 'COMPLETED')) {
      return NextResponse.json({ error: 'orderId + action (PAID|COMPLETED|CANCELLED) requis' }, { status: 400 })
    }

    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: { license: true, user: { select: { discordUsername: true } } },
    })
    if (!order) {
      return NextResponse.json({ error: 'Commande introuvable' }, { status: 404 })
    }

    if (action === 'CANCELLED') {
      // Une commande terminée ne s'annule pas (la prestation a été livrée) :
      // ça masquerait un vrai besoin de remboursement.
      if (order.status === 'COMPLETED') {
        return NextResponse.json(
          { error: 'Commande déjà terminée : utilise un remboursement, pas une annulation.' },
          { status: 409 }
        )
      }
      // Annuler une commande payée ne doit jamais laisser une licence ACTIVE utilisable.
      const [, updated] = await prisma.$transaction([
        prisma.license.updateMany({
          where: { orderId: order.id, status: 'ACTIVE' },
          data: { status: 'REVOKED' },
        }),
        prisma.order.update({
          where: { id: order.id },
          data: { status: 'CANCELLED', licenseKey: null },
        }),
      ])
      return NextResponse.json({ order: updated, message: 'Commande annulée (licence révoquée si existante)' })
    }

    if (action === 'COMPLETED') {
      if (order.status === 'COMPLETED') {
        return NextResponse.json({ order, licenseKey: order.licenseKey, message: 'Commande déjà terminée' })
      }
      if (order.status !== 'PAID') {
        return NextResponse.json(
          { error: 'Valide d’abord le paiement avant de marquer la commande terminée.' },
          { status: 409 }
        )
      }
      const [updated] = await prisma.$transaction([
        prisma.order.update({
          where: { id: order.id },
          data: { status: 'COMPLETED', completedAt: new Date() },
        }),
        prisma.activityLog.create({
          data: {
            userId: order.userId,
            action: 'ORDER_COMPLETED',
            details: `Intervention terminée par ${session.userId} - ${order.orderNumber}`,
          },
        }),
      ])
      return NextResponse.json({ order: updated, licenseKey: updated.licenseKey, message: 'Commande marquée comme terminée' })
    }

    if (order.status === 'COMPLETED' || order.status === 'PAID') {
      return NextResponse.json({ order, licenseKey: order.licenseKey, message: 'Déjà validée' })
    }
    // Reprise idempotente : si une licence existe déjà pour cette commande (retry après crash
    // ou commande anciennement annulée), on la réactive au lieu de lever P2002
    // sur License(orderId unique) — sinon licence révoquée = script payé mais inutilisable.
    if (order.license) {
      const [, updated] = await prisma.$transaction([
        prisma.license.update({
          where: { id: order.license.id },
          data: { status: 'ACTIVE', expiresAt: null },
        }),
        prisma.order.update({
          where: { id: order.id },
          data: { status: 'PAID', paidAt: order.paidAt ?? new Date(), licenseKey: order.license.key },
        }),
      ])
      return NextResponse.json({ order: updated, licenseKey: order.license.key, message: 'Déjà validée (licence reprise)' })
    }

    const licenseKey = generateLicenseKey()
    // PAID = paiement vérifié. completedAt reste null : la prestation (opti + suivi)
    // n'est pas encore faite. COMPLETED sera posé quand l'intervention est terminée.
    try {
      const [updatedOrder] = await prisma.$transaction([
        prisma.order.update({
          where: { id: order.id },
          data: { status: 'PAID', paidAt: new Date(), licenseKey },
        }),
        prisma.license.create({
          data: {
            key: licenseKey,
            userId: order.userId,
            orderId: order.id,
            packageType: order.packageType,
            status: 'ACTIVE',
            activatedAt: new Date(),
          },
        }),
        prisma.activityLog.create({
          data: {
            userId: order.userId,
            action: 'PAYMENT_VALIDATED',
            details: `Paiement validé par ${session.userId} - ${order.orderNumber}`,
          },
        }),
      ])

      notifyLicenseActivated(order.orderNumber, licenseKey, order.user?.discordUsername ?? null).catch(() => {})

      return NextResponse.json({ order: updatedOrder, licenseKey, message: 'Paiement validé, licence générée' })
    } catch (err: any) {
      // Course rare : double-clic admin → la licence vient d'être créée par l'autre requête.
      if (err?.code === 'P2002') {
        const existing = await prisma.license.findUnique({ where: { orderId: order.id } })
        if (existing) {
          const updated = await prisma.order.update({
            where: { id: order.id },
            data: { status: 'PAID', paidAt: order.paidAt ?? new Date(), licenseKey: existing.key },
          })
          return NextResponse.json({ order: updated, licenseKey: existing.key, message: 'Déjà validée (licence reprise)' })
        }
      }
      throw err
    }
  } catch (error) {
    console.error('Admin order validate error:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
