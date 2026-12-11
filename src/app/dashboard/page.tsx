'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { Check, Lock, Receipt, ExternalLink, ArrowRight } from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { cn } from '@/lib/utils/helpers'
import { DISCORD_INVITE } from '@/lib/payment-info'
import { packLabel } from '@/types'

const PACK_NAMES: Record<string, string> = {
  EXPRESS: packLabel('EXPRESS'),
  WINDOWS: packLabel('WINDOWS'),
  UVOC: packLabel('UVOC'),
  COMPLET: packLabel('COMPLET'),
  ULTIME: packLabel('ULTIME'),
  BASIC: packLabel('BASIC'),
}

interface Order {
  id: string
  orderNumber: string
  packageType: string
  amount: number
  status: string
  createdAt: string
}

const STATUS_LABEL: Record<string, { label: string; variant: 'green' | 'yellow' | 'red' | 'gray' }> = {
  COMPLETED: { label: 'Terminée', variant: 'green' },
  PAID: { label: 'Payée', variant: 'green' },
  PENDING: { label: 'En attente de preuve', variant: 'yellow' },
  CANCELLED: { label: 'Annulée', variant: 'red' },
  REFUNDED: { label: 'Remboursée', variant: 'gray' },
}

export default function DashboardPage() {
  const [userName, setUserName] = useState('')
  const [discordLinked, setDiscordLinked] = useState(false)
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    Promise.all([
      fetch('/api/users/me').then(r => r.json()).catch(() => ({})),
      fetch('/api/orders?limit=10').then(r => r.json()).catch(() => ({})),
    ]).then(([meData, ordersData]) => {
      if (meData.user) {
        setUserName(
          meData.user.discordUsername ||
          meData.user.discordGlobalName ||
          meData.user.name ||
          (meData.user.email ? meData.user.email.split('@')[0] : 'Client')
        )
        setDiscordLinked(!!meData.user.discordVerifiedAt)
      }
      if (ordersData.orders) setOrders(ordersData.orders)
      setLoading(false)
    })
  }, [])

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-fmx-red border-t-transparent" />
      </div>
    )
  }

  const latest = orders.find(o => o.status === 'PENDING' || o.status === 'PAID') || orders[0] || null
  const paid = latest && (latest.status === 'PAID' || latest.status === 'COMPLETED')
  const completed = latest?.status === 'COMPLETED'
  const cancelled = latest?.status === 'CANCELLED' || latest?.status === 'REFUNDED'
  const pending = latest && latest.status === 'PENDING'

  const steps = [
    {
      title: 'Compte Discord',
      desc: discordLinked
        ? `Vérifié : @${userName}`
        : 'Lie ton Discord : ton pseudo sert à retrouver ton paiement.',
      done: discordLinked,
      locked: false,
      cta: discordLinked ? null : { label: 'Vérifier avec Discord', href: '/api/auth/discord?redirect=/dashboard', primary: true, external: true },
    },
    {
      title: 'Commande',
      desc: latest && !cancelled
        ? `${PACK_NAMES[latest.packageType] || latest.packageType} — ${latest.orderNumber}`
        : 'Choisis ton pack (dès 15€), paie, puis récupère ton numéro.',
      done: !!latest && !cancelled,
      locked: false,
      cta: latest && !cancelled
        ? { label: 'Voir ma commande', href: `/dashboard/orders/${latest.id}`, primary: false, external: false }
        : { label: 'Commander une opti', href: '/dashboard/order', primary: true, external: false },
    },
    {
      title: 'Paiement + preuve Discord',
      desc: !latest || cancelled
        ? 'Disponible dès ta commande créée.'
        : paid
          ? 'Paiement validé par le staff.'
          : `Paie ${latest.amount}€ avec @${userName} en note, puis envoie ta capture dans ton ticket Discord.`,
      done: !!paid,
      locked: !latest || cancelled,
      cta: latest && !paid && !cancelled
        ? { label: 'Ouvrir mon ticket Discord', href: DISCORD_INVITE, primary: true, external: true }
        : null,
    },
    {
      title: 'Intervention en direct',
      desc: completed
        ? 'Optimisation terminée — ton suivi reste actif sur Discord.'
        : paid
          ? 'Ouvre (ou reprends) ton ticket avec ton rapport UserDiag pour planifier ton créneau.'
          : 'Débloqué dès la validation du paiement.',
      done: !!completed,
      locked: !paid,
      cta: paid
        ? { label: completed ? 'Contacter le suivi' : 'Aller sur Discord', href: DISCORD_INVITE, primary: !completed, external: true }
        : null,
    },
  ]

  return (
    <div className="mx-auto max-w-[900px] space-y-6">
      <div>
        <h1 className="font-display text-display-sm text-fmx-white">
          Ton parcours{userName ? `, ${userName}` : ''}
        </h1>
        <p className="mt-1 text-[14px] text-fmx-white-dim">
          4 étapes simples, et 100 % du suivi se passe sur Discord.
        </p>
      </div>

      {/* Accès rapide : commande en cours */}
      {pending && latest && (
        <Link
          href={`/dashboard/orders/${latest.id}`}
          className="flex flex-wrap items-center gap-4 rounded-2xl border border-fmx-red/45 bg-gradient-to-r from-fmx-red/[0.14] to-transparent p-5 transition-all duration-150 hover:-translate-y-px hover:border-fmx-red/70 hover:shadow-[0_12px_32px_rgba(255,26,26,0.16)]"
        >
          <span className="relative grid h-11 w-11 shrink-0 place-items-center rounded-full bg-fmx-red text-white shadow-[0_0_20px_rgba(255,26,26,0.45)]">
            <Receipt className="h-5 w-5" />
            <span className="absolute -right-0.5 -top-0.5 h-3 w-3 animate-pulse rounded-full bg-yellow-400" />
          </span>
          <span className="min-w-0 flex-1">
            <b className="block text-white">Commande {latest.orderNumber} en attente de preuve</b>
            <span className="block text-[13px] text-fmx-gray">
              Copie ton numéro et ouvre ton ticket sur Discord →
            </span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-fmx-red" />
        </Link>
      )}

      {/* Funnel achat → opti */}
      <Card variant="glass" padding="lg">
        <CardContent>
          <ol className="space-y-2.5">
            {steps.map((s, i) => (
              <li
                key={s.title}
                className={cn(
                  'flex flex-col gap-3 rounded-2xl border p-4 sm:flex-row sm:items-center sm:gap-4',
                  s.done
                    ? 'border-green-500/25 bg-green-500/[0.05]'
                    : s.locked
                      ? 'border-white/[0.06] bg-white/[0.015] opacity-60'
                      : 'border-fmx-red/30 bg-fmx-red/[0.06]'
                )}
              >
                <div className="flex items-start gap-3.5 sm:flex-1 sm:items-center">
                  <span
                    className={cn(
                      'grid h-9 w-9 shrink-0 place-items-center rounded-full text-[14px] font-extrabold',
                      s.done
                        ? 'bg-green-500/20 text-green-400'
                        : s.locked
                          ? 'bg-white/[0.06] text-fmx-gray'
                          : 'bg-fmx-red text-white shadow-[0_0_14px_rgba(255,26,26,0.4)]'
                    )}
                  >
                    {s.done ? <Check className="h-4 w-4" /> : s.locked ? <Lock className="h-4 w-4" /> : i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-white">
                      {i + 1}. {s.title}
                    </p>
                    <p className="mt-0.5 text-[13px] text-fmx-gray">{s.desc}</p>
                  </div>
                </div>
                {s.cta && (
                  s.cta.external ? (
                    <a
                      href={s.cta.href}
                      {...(s.cta.href.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                      className={cn(
                        'inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-[13px] font-bold transition-all hover:-translate-y-px',
                        s.cta.primary
                          ? s.cta.href.startsWith('http')
                            ? 'bg-[#5865F2] text-white shadow-[0_8px_24px_rgba(88,101,242,0.35)] hover:bg-[#4752C4]'
                            : 'bg-fmx-red text-white shadow-[0_8px_24px_rgba(255,26,26,0.35)] hover:brightness-110'
                          : 'border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]'
                      )}
                    >
                      {s.cta.label}
                      {s.cta.href.startsWith('http') ? <ExternalLink className="h-3.5 w-3.5" /> : <ArrowRight className="h-3.5 w-3.5" />}
                    </a>
                  ) : (
                    <Link
                      href={s.cta.href}
                      className={cn(
                        'inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full px-5 py-2.5 text-[13px] font-bold transition-all hover:-translate-y-px',
                        s.cta.primary
                          ? 'bg-fmx-red text-white shadow-[0_8px_24px_rgba(255,26,26,0.35)] hover:brightness-110'
                          : 'border border-white/15 bg-white/[0.06] text-white hover:bg-white/[0.12]'
                      )}
                    >
                      {s.cta.label}
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )
                )}
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>

      {/* Historique compact */}
      {orders.length > 0 && (
        <Card variant="glass" padding="lg">
          <CardHeader className="mb-4">
            <CardTitle className="flex items-center gap-2 text-base">
              <Receipt className="h-5 w-5 text-fmx-red" />
              Mes commandes
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {orders.map(o => {
                const st = STATUS_LABEL[o.status] || { label: o.status, variant: 'gray' as const }
                return (
                  <Link
                    key={o.id}
                    href={`/dashboard/orders/${o.id}`}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 transition-all duration-150 hover:border-fmx-red/35 hover:bg-white/[0.04]"
                  >
                    <span className="font-mono text-[12.5px] font-bold text-white">{o.orderNumber}</span>
                    <span className="text-[13px] text-fmx-white-dim">{PACK_NAMES[o.packageType] || o.packageType}</span>
                    <span className="text-[13px] font-bold tabular-nums text-white">{o.amount}€</span>
                    <Badge variant={st.variant} dot size="sm" className="ml-auto">{st.label}</Badge>
                  </Link>
                )
              })}
            </div>
          </CardContent>
        </Card>
      )}

      {/* Rappel */}
      <p className="text-center text-[12px] text-fmx-gray">
        Une question ou une preuve à envoyer ? Tout se passe sur{' '}
        <a href={DISCORD_INVITE} target="_blank" rel="noreferrer" className="font-bold text-[#8b9bff] hover:underline">
          discord.gg/fmx
        </a>
        .
      </p>
    </div>
  )
}
