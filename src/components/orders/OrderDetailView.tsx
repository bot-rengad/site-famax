'use client'

import { useState } from 'react'
import Link from 'next/link'
import {
  Check,
  Lock,
  Copy,
  Wallet,
  Landmark,
  ShoppingCart,
  BadgeCheck,
  ExternalLink,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  ClipboardList,
  AlertTriangle,
  KeyRound,
  ArrowRight,
  Star,
} from 'lucide-react'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { Badge } from '@/components/ui/Badge'
import { PACKAGES, ADDONS, packName as packDisplayName } from '@/types'
import { DISCORD_INVITE, PAYPAL_LINK, PAYPAL_NAME, IBAN_RAW, IBAN_DISPLAY, TITULAIRE } from '@/lib/payment-info'
import { cn } from '@/lib/utils/helpers'

export interface OrderDetailData {
  id: string
  orderNumber: string
  packageType: string
  amount: number
  status: string
  paymentMethod: string | null
  addons: string[]
  createdAt: string
}

interface OrderDetailViewProps {
  order: OrderDetailData
  /** Pseudo Discord du client — sert de note/motif de paiement */
  pseudo: string | null
  statusLabel: string
  statusVariant: 'green' | 'yellow' | 'red' | 'gray'
  backHref: string
  backLabel: string
  /** Mode admin : miroir de l'écran client + bandeau + actions staff */
  isAdmin?: boolean
  /** Libellé client affiché en mode admin (ex. "@pseudo • email") */
  adminClientLabel?: string | null
  onCancel?: () => void
  cancelling?: boolean
  onValidate?: () => void
  validating?: boolean
  onComplete?: () => void
  completing?: boolean
  /** Clé de licence générée à la validation */
  licenseKey?: string | null
}

function DiscordIcon({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn('fill-current shrink-0', className)} aria-hidden="true">
      <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.865-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.058a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03ZM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418Zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418Z" />
    </svg>
  )
}

function CopyBtn({
  text,
  label = 'Copier',
  emphasis = false,
  className,
}: {
  text: string
  label?: string
  emphasis?: boolean
  className?: string
}) {
  const [done, setDone] = useState(false)
  const empty = !text
  return (
    <button
      type="button"
      onClick={async () => {
        if (empty) return
        try {
          await navigator.clipboard.writeText(text)
        } catch {
          try {
            const ta = document.createElement('textarea')
            ta.value = text
            document.body.appendChild(ta)
            ta.select()
            document.execCommand('copy')
            ta.remove()
          } catch {}
        }
        setDone(true)
        setTimeout(() => setDone(false), 1800)
      }}
      disabled={empty}
      aria-live="polite"
      className={cn(
        'inline-flex min-h-[42px] shrink-0 items-center justify-center gap-1.5 rounded-full border px-4 py-2 text-[12px] font-bold transition-all duration-150 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40',
        done
          ? 'border-green-500/40 bg-green-500/15 text-green-300'
          : emphasis
            ? 'border-fmx-red/50 bg-fmx-red/15 text-white hover:bg-fmx-red/25 hover:shadow-[0_0_18px_rgba(255,26,26,0.3)]'
            : 'border-white/12 bg-white/[0.06] text-white hover:border-white/25 hover:bg-white/[0.12]',
        className
      )}
    >
      {done ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? 'Copié !' : label}
    </button>
  )
}

// Vue commande 100% Discord : zéro chat interne.
// Colonne gauche : Action Hub Discord (N° copiable en 1 clic, message ticket prêt à coller,
// instructions claires + gros bouton CTA Discord).
// Colonne droite : récap pack + rappel coordonnées PayPal/RIB + clé de licence.
export function OrderDetailView({
  order,
  pseudo,
  statusLabel,
  statusVariant,
  backHref,
  backLabel,
  isAdmin = false,
  adminClientLabel = null,
  onCancel,
  cancelling = false,
  onValidate,
  validating = false,
  onComplete,
  completing = false,
  licenseKey = null,
}: OrderDetailViewProps) {
  const paid = order.status === 'PAID' || order.status === 'COMPLETED'
  const completed = order.status === 'COMPLETED'
  const cancelled = order.status === 'CANCELLED' || order.status === 'REFUNDED'
  const pack = PACKAGES.find(p => p.id === order.packageType)
  const addonItems = order.addons
    .map(aid => ADDONS.find(a => a.id === aid))
    .filter((a): a is (typeof ADDONS)[number] => !!a)
  const isPaypal = order.paymentMethod === 'PAYPAL'
  const isTransfer = order.paymentMethod === 'BANK_TRANSFER'
  const methodKnown = isPaypal || isTransfer
  const packName = pack?.name || packDisplayName(order.packageType)
  const methodLabel = isPaypal ? 'PayPal' : isTransfer ? 'Virement SEPA' : 'Paiement'
  const pseudoNote = pseudo ? `@${pseudo}` : 'ton pseudo Discord'
  const pseudoCopy = pseudo ? `@${pseudo}` : ''

  // Message pré-formaté copiable en 1 clic pour ouvrir le ticket Discord sans friction
  const ticketTemplate = `Bonjour ! Voici ma commande FMX :\n• N° : ${order.orderNumber}\n• Pack : ${packName} (${order.amount}€)\n• Paiement : ${methodLabel}\n• Pseudo en note : ${pseudoNote}`

  const steps = [
    {
      icon: ShoppingCart,
      title: '1. Commande créée',
      desc: `${packName} • ${order.amount}€ — N° ${order.orderNumber}`,
      done: !cancelled,
      current: false,
      locked: cancelled,
    },
    {
      icon: Wallet,
      title: '2. Paiement + ticket Discord',
      desc: paid
        ? 'Paiement reçu et vérifié.'
        : cancelled
          ? 'Commande clôturée.'
          : `Paie ${order.amount}€ (${methodLabel}) avec ${pseudoNote}, puis envoie ta preuve dans un ticket Discord.`,
      done: paid,
      current: !paid && order.status === 'PENDING',
      locked: cancelled,
    },
    {
      icon: BadgeCheck,
      title: '3. Validation staff',
      desc: paid
        ? 'Paiement validé — licence activée.'
        : 'Le staff valide dès réception de ta preuve sur Discord.',
      done: paid,
      current: false,
      locked: !paid,
    },
    {
      icon: Sparkles,
      title: '4. Opti en direct',
      desc: completed
        ? 'Intervention terminée — suivi inclus sur Discord.'
        : paid
          ? 'On planifie ton créneau (~15 min) dans ton ticket Discord.'
          : 'Débloqué après validation du paiement.',
      done: completed,
      current: paid && !completed,
      locked: !paid,
    },
  ]

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-5">
      {/* Bandeau MODE ADMIN — impossible à confondre avec l'écran client */}
      {isAdmin && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/[0.08] px-5 py-3.5 text-[13px] font-bold text-amber-200">
          <ShieldAlert className="h-5 w-5 shrink-0 text-amber-400" />
          <span className="mr-auto min-w-0">
            MODE ADMIN — Commande de <b className="text-white">{adminClientLabel || pseudoNote}</b>{' '}
            (<code className="font-mono text-amber-100">{order.orderNumber}</code>)
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {order.status === 'PENDING' && (
              <>
                <button
                  type="button"
                  onClick={onValidate}
                  disabled={validating}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-green-600 px-5 py-2 text-[13px] font-bold text-white transition-all duration-150 hover:bg-green-500 hover:shadow-[0_0_16px_rgba(34,197,94,0.45)] disabled:opacity-50"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  {validating ? 'Validation…' : 'Valider le paiement'}
                </button>
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={cancelling}
                  className="inline-flex min-h-[40px] items-center rounded-full border border-red-500/40 px-4 py-2 text-[13px] font-bold text-red-400 transition-all duration-150 hover:bg-red-500/15 disabled:opacity-50"
                >
                  {cancelling ? 'Annulation…' : 'Annuler'}
                </button>
              </>
            )}
            {order.status === 'PAID' && (
              <>
                {onComplete && (
                  <button
                    type="button"
                    onClick={onComplete}
                    disabled={completing}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-emerald-600 px-5 py-2 text-[13px] font-bold text-white transition-all duration-150 hover:bg-emerald-500 hover:shadow-[0_0_16px_rgba(16,185,129,0.45)] disabled:opacity-50"
                  >
                    <Check className="h-4 w-4" />
                    {completing ? 'Clôture…' : 'Marquer terminée'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={onCancel}
                  disabled={cancelling}
                  className="inline-flex min-h-[40px] items-center rounded-full border border-red-500/40 px-4 py-2 text-[13px] font-bold text-red-400 transition-all duration-150 hover:bg-red-500/15 disabled:opacity-50"
                >
                  {cancelling ? 'Annulation…' : 'Annuler & révoquer'}
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* En-tête commande */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <Link href={backHref} className="inline-flex items-center text-[13px] font-medium text-fmx-gray transition-colors hover:text-white">
            {backLabel}
          </Link>
          <div className="mt-2 flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-display-sm flex min-w-0 flex-wrap items-center gap-2 text-fmx-white">
              <span>Commande</span>
              <code className="break-all rounded-xl border border-white/10 bg-white/[0.04] px-3 py-1 font-mono text-[0.72em] text-white">
                {order.orderNumber}
              </code>
            </h1>
            <CopyBtn text={order.orderNumber} label="Copier le N°" emphasis />
            <Badge variant={statusVariant} dot>{statusLabel}</Badge>
          </div>
        </div>
        {!isAdmin && order.status === 'PENDING' && onCancel && (
          <button
            type="button"
            onClick={onCancel}
            disabled={cancelling}
            className="self-start rounded-full border border-red-500/35 px-4 py-2 text-[12px] font-bold text-red-400 transition-all duration-150 hover:bg-red-500/10 disabled:opacity-50 sm:self-auto"
          >
            {cancelling ? 'Annulation…' : 'Annuler la commande'}
          </button>
        )}
      </div>

      {/* Suivi HUD en 4 étapes */}
      <ol className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {steps.map(s => (
          <li
            key={s.title}
            className={cn(
              'flex items-start gap-3 rounded-2xl border px-4 py-3.5 transition-all duration-200',
              s.done
                ? 'border-green-500/25 bg-green-500/[0.06]'
                : s.current
                  ? 'border-fmx-red/45 bg-fmx-red/[0.09] shadow-[0_0_28px_rgba(255,26,26,0.14)]'
                  : s.locked
                    ? 'border-white/[0.06] bg-white/[0.015] opacity-55'
                    : 'border-white/[0.08] bg-white/[0.025]'
            )}
          >
            <span className={cn(
              'grid h-8 w-8 shrink-0 place-items-center rounded-full',
              s.done ? 'bg-green-500/20 text-green-400' : s.current ? 'bg-fmx-red text-white shadow-[0_0_12px_rgba(255,26,26,0.5)]' : 'bg-white/[0.06] text-fmx-gray'
            )}>
              {s.done ? <Check className="h-4 w-4" /> : s.locked ? <Lock className="h-3.5 w-3.5" /> : <s.icon className="h-4 w-4" />}
            </span>
            <span className="min-w-0">
              <b className={cn('flex flex-wrap items-center gap-1.5 text-[12.5px]', s.done ? 'text-green-300' : s.locked ? 'text-fmx-gray' : 'text-white')}>
                {s.title}
                {s.current && (
                  <span className="rounded-full bg-fmx-red px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-white">
                    En cours
                  </span>
                )}
              </b>
              <span className="mt-1 block text-[11.5px] leading-snug text-fmx-gray">{s.desc}</span>
            </span>
          </li>
        ))}
      </ol>

      {/* Grille principale : Action Hub 100% Discord (gauche) + Récap & Paiement (droite) */}
      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_400px]">
        {/* Colonne gauche : Action Hub 100% Discord (remplace l'ancien chat interne) */}
        <Card
          variant="glass"
          padding="lg"
          className={cn(
            'min-w-0 overflow-hidden',
            order.status === 'PENDING' && 'border-[#5865F2]/35',
            paid && 'border-green-500/30',
            cancelled && 'border-red-500/25'
          )}
        >
          <CardContent className="space-y-5">
            {isAdmin ? (
              /* Vue staff : synthèse rapide sans confusion */
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] pb-4">
                  <div className="flex items-center gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[#5865F2]/15 text-[#8b9bff] border border-[#5865F2]/30">
                      <DiscordIcon className="h-6 w-6" />
                    </span>
                    <div>
                      <h2 className="font-display text-lg font-bold text-white">Suivi 100 % Discord</h2>
                      <p className="text-[13px] text-fmx-gray">
                        Le chat interne est désactivé — tous les échanges et preuves passent par ticket Discord.
                      </p>
                    </div>
                  </div>
                  <a
                    href={DISCORD_INVITE}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-full bg-[#5865F2] px-5 py-2.5 text-[13px] font-bold text-white transition-all hover:bg-[#4752C4]"
                  >
                    <DiscordIcon className="h-4 w-4" />
                    Ouvrir Discord
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-xl border border-white/[0.08] bg-black/40 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-fmx-gray">Client à retrouver sur Discord</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <code className="truncate font-mono text-[15px] font-bold text-white">{pseudoNote}</code>
                      {pseudo && <CopyBtn text={pseudoCopy} label="Copier" />}
                    </div>
                    {adminClientLabel && (
                      <p className="mt-1.5 truncate text-[12px] text-fmx-gray">{adminClientLabel}</p>
                    )}
                  </div>
                  <div className="rounded-xl border border-white/[0.08] bg-black/40 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-fmx-gray">Référence commande</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <code className="truncate font-mono text-[15px] font-bold text-fmx-red">{order.orderNumber}</code>
                      <CopyBtn text={order.orderNumber} label="Copier" />
                    </div>
                    <p className="mt-1.5 text-[12px] text-fmx-gray">
                      {packName} • {order.amount}€ • {methodLabel}
                    </p>
                  </div>
                </div>

                {paid && licenseKey && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-green-500/30 bg-green-500/[0.07] p-4">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-green-500/15 text-green-400">
                        <KeyRound className="h-5 w-5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-green-300">Clé de licence active</p>
                        <code className="block break-all font-mono text-[14px] font-bold text-white">{licenseKey}</code>
                      </div>
                    </div>
                    <CopyBtn text={licenseKey} label="Copier la clé" />
                  </div>
                )}

                <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] p-4 text-[13px] text-fmx-gray">
                  <b className="text-white">Workflow staff :</b>
                  <ol className="mt-2 list-decimal space-y-1.5 pl-5">
                    <li>Vérifie la capture de paiement dans le ticket Discord (montant <b className="text-white">{order.amount}€</b> + note <b className="text-white">{pseudoNote}</b>).</li>
                    <li>Clique sur <b className="text-green-400">Valider le paiement</b> en haut pour activer la commande et générer la licence.</li>
                    <li>Une fois l&apos;optimisation réalisée en direct, clique sur <b className="text-emerald-400">Marquer terminée</b>.</li>
                  </ol>
                </div>
              </>
            ) : cancelled ? (
              /* Client : commande annulée ou remboursée */
              <div className="space-y-5 py-2">
                <div className="flex items-start gap-3.5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-red-500/30 bg-red-500/10 text-red-400">
                    <AlertTriangle className="h-6 w-6" />
                  </span>
                  <div>
                    <h2 className="font-display text-xl font-bold text-white">
                      Commande {order.status === 'REFUNDED' ? 'remboursée' : 'annulée'}
                    </h2>
                    <p className="mt-1 text-[14px] leading-relaxed text-fmx-gray">
                      Cette commande n&apos;est plus active. Si tu souhaites lancer une nouvelle optimisation ou si c&apos;est une erreur, tu peux recommander en 30 secondes ou nous écrire sur Discord.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-3">
                  <Link
                    href="/dashboard/order"
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full bg-fmx-red px-7 py-3 text-[14px] font-extrabold text-white shadow-[0_10px_28px_rgba(255,26,26,0.4)] transition-all hover:brightness-110"
                  >
                    Nouvelle commande <ArrowRight className="h-4 w-4" />
                  </Link>
                  <a
                    href={DISCORD_INVITE}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[50px] items-center justify-center gap-2 rounded-full border border-[#5865F2]/40 bg-[#5865F2]/15 px-6 py-3 text-[14px] font-bold text-white transition-all hover:bg-[#5865F2]/25"
                  >
                    <DiscordIcon className="h-4 w-4" />
                    Contacter le staff sur Discord
                  </a>
                </div>
              </div>
            ) : completed ? (
              /* Client : optimisation terminée */
              <div className="space-y-5">
                <div className="flex items-start gap-3.5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-green-500/35 bg-green-500/15 text-green-400">
                    <CheckCircle2 className="h-6 w-6" />
                  </span>
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-green-300">
                      Optimisation terminée
                    </span>
                    <h2 className="mt-2 font-display text-xl font-bold text-white">
                      Ton PC est optimisé — profite de ton suivi !
                    </h2>
                    <p className="mt-1 text-[14px] leading-relaxed text-fmx-gray">
                      Besoin d&apos;un réajustement ou d&apos;aide ? Ton suivi ({order.packageType === 'ULTIME' ? 'à vie' : '30 jours'}) se passe directement dans ton ticket sur Discord. Pense aussi à laisser ton avis via le bot !
                    </p>
                  </div>
                </div>

                {licenseKey && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-green-500/25 bg-green-500/[0.06] p-4">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-green-300">Ta clé FMX</p>
                      <code className="mt-0.5 block break-all font-mono text-[14px] font-bold text-white">{licenseKey}</code>
                    </div>
                    <CopyBtn text={licenseKey} label="Copier la clé" />
                  </div>
                )}

                <a
                  href={DISCORD_INVITE}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-[54px] w-full items-center justify-center gap-2.5 rounded-2xl bg-[#5865F2] px-6 py-3.5 text-[15px] font-extrabold text-white shadow-[0_12px_32px_rgba(88,101,242,0.4)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#4752C4] hover:shadow-[0_14px_38px_rgba(88,101,242,0.55)]"
                >
                  <Star className="h-5 w-5 text-yellow-300" />
                  Laisser un avis / contacter le suivi sur Discord
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            ) : paid ? (
              /* Client : paiement validé, prêt pour le ticket + intervention */
              <div className="space-y-5">
                <div className="flex items-start gap-3.5">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-green-500/35 bg-green-500/15 text-green-400">
                    <BadgeCheck className="h-6 w-6" />
                  </span>
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-green-500/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-green-300">
                      Paiement validé par le staff
                    </span>
                    <h2 className="mt-2 font-display text-xl font-bold text-white">
                      Passe sur Discord pour lancer ton opti
                    </h2>
                    <p className="mt-1 text-[14px] leading-relaxed text-fmx-gray">
                      Toute la prise en charge se fait sur <b className="text-white">discord.gg/fmx</b>. Ouvre (ou reprends) ton ticket avec ton numéro de commande et ton rapport <b className="text-white">UserDiag</b> pour caler ton créneau de 15 min en direct.
                    </p>
                  </div>
                </div>

                {/* Bloc numéro + clé copiables en 1 clic */}
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-white/[0.08] bg-black/50 p-4">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-fmx-gray">Numéro de commande</p>
                    <div className="mt-2 flex items-center justify-between gap-2">
                      <code className="truncate font-mono text-[15px] font-extrabold text-white">{order.orderNumber}</code>
                      <CopyBtn text={order.orderNumber} label="Copier" />
                    </div>
                  </div>
                  {licenseKey && (
                    <div className="rounded-2xl border border-green-500/30 bg-green-500/[0.07] p-4">
                      <p className="text-[11px] font-bold uppercase tracking-wider text-green-300">Ta clé FMX</p>
                      <div className="mt-2 flex items-center justify-between gap-2">
                        <code className="truncate font-mono text-[13px] font-bold text-white">{licenseKey}</code>
                        <CopyBtn text={licenseKey} label="Copier" />
                      </div>
                    </div>
                  )}
                </div>

                <a
                  href={DISCORD_INVITE}
                  target="_blank"
                  rel="noreferrer"
                  className="flex min-h-[56px] w-full items-center justify-center gap-3 rounded-2xl bg-[#5865F2] px-6 py-4 text-center text-[15px] font-extrabold text-white shadow-[0_14px_36px_rgba(88,101,242,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#4752C4] hover:shadow-[0_16px_42px_rgba(88,101,242,0.6)] active:scale-[0.99]"
                >
                  <DiscordIcon className="h-5 w-5" />
                  Ouvrir mon ticket sur Discord
                  <ExternalLink className="h-4 w-4" />
                </a>
              </div>
            ) : (
              /* Client : PENDING — Bloc action conversion 100% Discord */
              <>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3.5">
                    <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl border border-[#5865F2]/40 bg-[#5865F2]/15 text-[#9aa8ff]">
                      <DiscordIcon className="h-6 w-6" />
                    </span>
                    <div>
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-[#5865F2]/35 bg-[#5865F2]/15 px-3 py-0.5 text-[10.5px] font-extrabold uppercase tracking-[0.14em] text-[#a5b2ff]">
                        Dernière étape • 100 % sur Discord
                      </span>
                      <h2 className="mt-2 font-display text-xl font-bold text-white sm:text-2xl">
                        Envoie ta preuve dans un ticket Discord
                      </h2>
                      <p className="mt-1 text-[13.5px] leading-relaxed text-fmx-gray">
                        Toute la validation, le support et l&apos;intervention se font <b className="text-white">uniquement sur Discord</b> pour une réponse ultra rapide.
                      </p>
                    </div>
                  </div>
                </div>

                {/* Encadré HUD Numéro de commande copiable en 1 clic */}
                <div className="rounded-2xl border border-fmx-red/35 bg-gradient-to-r from-fmx-red/[0.10] via-black/50 to-black/50 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-fmx-red">
                        Ton numéro de commande à donner dans le ticket
                      </p>
                      <code className="mt-1 block break-all font-mono text-[22px] font-extrabold tracking-tight text-white sm:text-[26px]">
                        {order.orderNumber}
                      </code>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <CopyBtn text={order.orderNumber} label="Copier le N°" emphasis />
                      <CopyBtn text={ticketTemplate} label="Copier le résumé ticket" />
                    </div>
                  </div>
                </div>

                {/* 3 micro-actions claires */}
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {[
                    {
                      n: '1',
                      title: `Paie ${order.amount}€`,
                      text: `Via ${methodLabel} en mettant ${pseudoNote} en note / motif.`,
                    },
                    {
                      n: '2',
                      title: 'Fais une capture',
                      text: 'Prends un screenshot de ta confirmation de paiement.',
                    },
                    {
                      n: '3',
                      title: 'Ouvre ton ticket',
                      text: `Colle ${order.orderNumber} + ta capture sur discord.gg/fmx.`,
                    },
                  ].map(item => (
                    <div
                      key={item.n}
                      className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-3.5"
                    >
                      <div className="flex items-center gap-2">
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-fmx-red/20 font-mono text-[12px] font-extrabold text-fmx-red">
                          {item.n}
                        </span>
                        <b className="text-[13px] text-white">{item.title}</b>
                      </div>
                      <p className="mt-1.5 text-[12px] leading-relaxed text-fmx-gray">{item.text}</p>
                    </div>
                  ))}
                </div>

                {/* Gros CTA principal Discord */}
                <div className="space-y-2.5 pt-1">
                  <a
                    href={DISCORD_INVITE}
                    target="_blank"
                    rel="noreferrer"
                    className="flex min-h-[58px] w-full items-center justify-center gap-3 rounded-2xl bg-[#5865F2] px-6 py-4 text-center text-[15px] font-extrabold text-white shadow-[0_14px_38px_rgba(88,101,242,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:bg-[#4752C4] hover:shadow-[0_18px_44px_rgba(88,101,242,0.6)] active:scale-[0.99] sm:text-[16px]"
                  >
                    <DiscordIcon className="h-6 w-6" />
                    Rejoindre Discord et ouvrir mon ticket
                    <ExternalLink className="h-4 w-4" />
                  </a>
                  <p className="flex items-center justify-center gap-1.5 text-center text-[12px] text-fmx-gray">
                    <ClipboardList className="h-3.5 w-3.5 shrink-0 text-[#8b9bff]" />
                    Astuce : clique sur « Copier le résumé ticket » juste au-dessus pour le coller en 1 seconde dans ton ticket.
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Colonne droite : récap commande + rappel coordonnées de paiement */}
        <div className="min-w-0 space-y-4 xl:sticky xl:top-24">
          {/* Récapitulatif du pack */}
          <Card variant="glass" padding="lg" className="min-w-0 p-5">
            <CardContent>
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-fmx-gray">Récapitulatif</p>
                  <b className="mt-0.5 block text-[16px] text-white">{packName}</b>
                  <p className="mt-1 text-[12px] text-fmx-gray">
                    {methodLabel} • {new Date(order.createdAt).toLocaleDateString('fr-FR')}
                  </p>
                </div>
                <b className="font-display text-[28px] font-extrabold leading-none tabular-nums text-white">
                  {order.amount}€
                </b>
              </div>
              <div className="mt-3.5 grid gap-2 border-t border-white/[0.08] pt-3.5 text-[13px]">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-fmx-gray">{packName}</span>
                  <b className="tabular-nums text-white">{pack?.price ?? order.amount}€</b>
                </div>
                {addonItems.map(a => (
                  <div key={a.id} className="flex items-center justify-between gap-2">
                    <span className="text-fmx-gray">+ {a.name}</span>
                    <b className="tabular-nums text-white">+{a.price}€</b>
                  </div>
                ))}
                <div className="flex items-center justify-between gap-2 border-t border-white/[0.06] pt-2 text-[12px]">
                  <span className="text-fmx-gray">Note / Motif</span>
                  <span className="flex items-center gap-1.5">
                    <code className="font-mono font-bold text-white">{pseudoNote}</code>
                  </span>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Rappel du moyen de paiement si encore PENDING */}
          {!paid && order.status === 'PENDING' && (
            <Card variant="glass" padding="lg" className="min-w-0 border-yellow-500/30 p-5">
              <CardHeader className="mb-3">
                <CardTitle className="flex items-center gap-2 text-[15px]">
                  {isPaypal ? <Wallet className="h-5 w-5 text-blue-400" /> : <Landmark className="h-5 w-5 text-green-400" />}
                  Régler {order.amount}€ via {methodLabel}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {!methodKnown && (
                  <p className="rounded-xl border border-yellow-500/25 bg-yellow-500/[0.06] p-3 text-[12.5px] text-yellow-200">
                    Moyen non précisé. Paie via PayPal ou virement en mettant <b className="text-white">{pseudoNote}</b> en note.
                  </p>
                )}

                {(isPaypal || !methodKnown) && (
                  <div className="grid gap-2.5 text-center">
                    <div className="rounded-xl border border-blue-500/20 bg-[#003087]/20 p-2.5">
                      <div className="text-[10.5px] font-bold uppercase tracking-wider text-blue-300">Envoyer uniquement en</div>
                      <div className="text-[15px] font-extrabold text-white">AMIS & PROCHES</div>
                    </div>
                    <div className="flex min-w-0 items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-black/60 px-3.5 py-2.5">
                      <code className="min-w-0 flex-1 truncate font-mono text-[13px] text-white">{PAYPAL_NAME}</code>
                      <CopyBtn text={PAYPAL_LINK} label="Copier" />
                    </div>
                    <div className="flex flex-wrap justify-center gap-2">
                      <a
                        href={PAYPAL_LINK}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-full bg-[#0070BA] px-5 py-2.5 text-[13px] font-bold text-white transition-all duration-150 hover:brightness-110 hover:shadow-[0_0_18px_rgba(0,112,186,0.5)]"
                      >
                        Ouvrir PayPal <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                      {pseudo && <CopyBtn text={pseudoCopy} label={`Copier @${pseudo}`} />}
                    </div>
                    <p className="rounded-xl border border-fmx-red/25 bg-fmx-red/[0.07] p-2.5 text-[12px] leading-relaxed text-white">
                      Note obligatoire = <b className="text-fmx-red">{pseudoNote}</b>
                      <span className="mt-0.5 block font-normal text-fmx-gray">Sans ça, impossible d&apos;identifier ton paiement.</span>
                    </p>
                  </div>
                )}

                {(isTransfer || !methodKnown) && (
                  <div className={cn('grid gap-2 text-[13px]', !methodKnown && 'border-t border-yellow-500/20 pt-3')}>
                    <div className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2">
                      <span className="text-fmx-gray">IBAN</span>
                      <span className="flex min-w-0 flex-1 items-center justify-end gap-2">
                        <code className="break-all font-mono text-[12px] text-white">{IBAN_DISPLAY}</code>
                        <CopyBtn text={IBAN_RAW} label="Copier" />
                      </span>
                    </div>
                    <div className="flex justify-between border-b border-white/[0.06] pb-2">
                      <span className="text-fmx-gray">Titulaire</span>
                      <span className="font-medium text-white">{TITULAIRE}</span>
                    </div>
                    <div className="flex justify-between border-b border-white/[0.06] pb-2">
                      <span className="text-fmx-gray">Montant</span>
                      <b className="tabular-nums text-fmx-red">{order.amount}€</b>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-fmx-gray">Motif</span>
                      <span className="flex items-center gap-2">
                        <b className="text-white">{pseudoNote}</b>
                        {pseudo && <CopyBtn text={pseudoCopy} label="Copier" />}
                      </span>
                    </div>
                    <p className="rounded-xl border border-fmx-red/25 bg-fmx-red/[0.07] p-2.5 text-center text-[12px] font-bold text-white">
                      Virement instantané + motif = {pseudoNote}
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  )
}
