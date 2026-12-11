import { NextRequest, NextResponse } from 'next/server'
import { getSession } from '@/lib/auth/server'
import { prisma } from '@/lib/db/prisma'

export async function GET() {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    }

    const sessions = await prisma.session.findMany({
      where: {
        userId: session.userId,
        expiresAt: { gt: new Date() },
      },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        lastSeen: true,
        expiresAt: true,
      },
    })

    // Session courante retrouvée via le token du cookie (colonne `token`)
    const currentDb = session.sessionId
      ? await prisma.session.findUnique({ where: { token: session.sessionId }, select: { id: true } }).catch(() => null)
      : null

    const sessionsWithInfo = sessions.map(s => {
      const ua = s.userAgent || ''
      let deviceType = 'desktop'
      let browser = 'Inconnu'
      let os = 'Inconnu'

      if (/ipad|tablet/i.test(ua)) deviceType = 'tablet'
      else if (/mobile|android|iphone/i.test(ua)) deviceType = 'mobile'

      // Ordre important : Edge contient "Chrome", Chrome contient "Safari"
      if (/edg\//i.test(ua)) browser = 'Edge'
      else if (/opr\/|opera/i.test(ua)) browser = 'Opera'
      else if (/firefox/i.test(ua)) browser = 'Firefox'
      else if (/chrome|crios/i.test(ua)) browser = 'Chrome'
      else if (/safari/i.test(ua)) browser = 'Safari'

      // Ordre important : iOS contient "like Mac OS X", Android contient "Linux"
      if (/iphone|ipad|ipod/i.test(ua)) os = 'iOS'
      else if (/android/i.test(ua)) os = 'Android'
      else if (/windows/i.test(ua)) os = 'Windows'
      else if (/mac os/i.test(ua)) os = 'macOS'
      else if (/linux/i.test(ua)) os = 'Linux'

      return {
        ...s,
        lastActivity: s.lastSeen || s.createdAt,
        ip: s.ipAddress || 'Inconnue',
        deviceType,
        browser,
        os,
        current: currentDb ? s.id === currentDb.id : false,
      }
    })

    return NextResponse.json({ sessions: sessionsWithInfo })
  } catch (error) {
    console.error('Sessions fetch error:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}

export async function DELETE(request: NextRequest) {
  try {
    const session = await getSession()
    if (!session) {
      return NextResponse.json({ error: 'Non authentifié' }, { status: 401 })
    }

    const { searchParams } = new URL(request.url)
    const sessionId = (searchParams.get('id') || '').trim()

    if (!sessionId || sessionId.length > 64) {
      return NextResponse.json({ error: 'ID de session requis' }, { status: 400 })
    }

    const current = session.sessionId
      ? await prisma.session.findUnique({ where: { token: session.sessionId }, select: { id: true } })
      : null
    if (current && sessionId === current.id) {
      return NextResponse.json({ error: 'Impossible de révoquer la session actuelle' }, { status: 400 })
    }

    const target = await prisma.session.findFirst({
      where: { id: sessionId, userId: session.userId },
      select: { id: true },
    })
    if (!target) {
      return NextResponse.json({ error: 'Session introuvable' }, { status: 404 })
    }

    await prisma.session.delete({ where: { id: target.id } })

    await prisma.activityLog.create({
      data: {
        userId: session.userId,
        action: 'SESSION_REVOKED',
        details: `Session révoquée: ${sessionId}`,
      },
    })

    return NextResponse.json({ message: 'Session révoquée' })
  } catch (error) {
    console.error('Session revoke error:', error)
    return NextResponse.json({ error: 'Erreur serveur' }, { status: 500 })
  }
}
