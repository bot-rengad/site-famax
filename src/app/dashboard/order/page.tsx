'use client'

import { useState, useEffect, Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import {
  Check,
  Copy,
  Wallet,
  Landmark,
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Sparkles,
  ShieldCheck,
  Receipt,
} from 'lucide-react'
import { cn } from '@/lib/utils/helpers'
import { Button } from '@/components/ui/Button'
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card'
import { PACKAGES, type PackId } from '@/types'
import { DISCORD_INVITE, PAYPAL_LINK, PAYPAL_NAME, IBAN_RAW, IBAN_DISPLAY, TITULAIRE } from '@/lib/payment-info'

const VALID_PACKS: PackId[] = ['EXPRESS', 'WINDOWS', 'UVOC', 'COMPLET', 'ULTIME']

const STEPS = [
  { num: 1 as const, label: 'Choisis ton pack' },
  { num: 2 as const, label: 'Paiement & ticket Discord' },
]

function CopyBtn({ text, label = 'Copier', className }: { text: string; label?: string; className?: string }) {
  const [done, setDone] = useState(false)
  return (
    <button
      type="button"
      onClick={async () => {
        if (!text) return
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
        setTimeout(() => setDone(false), 1600)
      }}
      aria-live="polite"
      className={cn(
        'inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full border px-4 py-2 text-[12px] font-bold transition-all duration-150 active:scale-[0.98]',
        done
          ? 'border-green-500/40 bg-green-500/15 text-green-300'
          : 'border-white/12 bg-white/[0.06] text-white hover:border-white/25 hover:bg-white/[0.12]',
        className
      )}
    >
      {done ? <Check className="h-3.5 w-3.5 text-green-400" /> : <Copy className="h-3.5 w-3.5" />}
      {done ? 'Copié !' : label}
    </button>
  )
}

// Parcours d'achat ultra-fluide en 2 étapes :
// 1. Pack (prix final, sans option) → 2. Paiement (PayPal/RIB + copie 1-clic) →
// "Confirmer et récupérer mon N°" → page commande 100% Discord (N° copiable + bouton ticket).
function OrderContent() {
  const searchParams = useSearchParams()
  const [step, setStep] = useState<1 | 2>(1)
  const [pack, setPack] = useState<PackId>('COMPLET')
  const [method, setMethod] = useState<'PAYPAL' | 'BANK_TRANSFER'>('PAYPAL')
  const [paidChecked, setPaidChecked] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pseudo, setPseudo] = useState<string | null>(null)
  const [discordLinked, setDiscordLinked] = useState(false)
  const [pendingOrder, setPendingOrder] = useState<{ id: string; orderNumber: string; amount: number; packageType: string } | null>(null)

  const selectedPkg = PACKAGES.find(p => p.id === pack) ?? PACKAGES[3]
  const total = selectedPkg.price
  const packName = selectedPkg.name

  useEffect(() => {
    const q = (searchParams.get('pack') || '').toUpperCase()
    if ((VALID_PACKS as string[]).includes(q)) {
      setPack(q as PackId)
      const qMethod = (searchParams.get('method') || '').toUpperCase()
      if (qMethod === 'PAYPAL' || qMethod === 'BANK_TRANSFER') setMethod(qMethod)
    } else {
      try {
        const draft = JSON.parse(localStorage.getItem('fmx_order_draft') || '{}')
        if ((VALID_PACKS as string[]).includes((draft.pack || '').toUpperCase())) {
          setPack(draft.pack.toUpperCase() as PackId)
          if (draft.method === 'PAYPAL' || draft.method === 'BANK_TRANSFER') setMethod(draft.method)
        }
      } catch {}
    }

    fetch('/api/users/me')
      .then(r => (r.ok ? r.json() : {}))
      .then((data: any) => {
        const u = data?.user
        if (u) {
          setPseudo(u.discordUsername || u.discordGlobalName || null)
          setDiscordLinked(!!u.discordVerifiedAt)
        }
      })
      .catch(() => {})

    fetch('/api/orders?limit=10')
      .then(r => (r.ok ? r.json() : {}))
      .then((data: any) => {
        const list = Array.isArray(data?.orders) ? data.orders : []
        const active = list.find((o: any) => o.status === 'PENDING' || o.status === 'PAID')
        if (active) {
          setPendingOrder({ id: active.id, orderNumber: active.orderNumber, amount: active.amount, packageType: active.packageType })
        }
      })
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    try {
      localStorage.setItem('fmx_order_draft', JSON.stringify({ pack, method }))
    } catch {}
  }, [pack, method])

  // Crée la commande et ouvre la page de suivi 100% Discord (N° copiable + CTA ticket)
  const confirmPaid = async () => {
    setError(null)
    setLoading(true)
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ packageType: pack, paymentMethod: method, addons: [] }),
      })
      if (res.status === 401) {
        const qs = new URLSearchParams({ pack, method }).toString()
        window.location.href = `/auth/login?redirect=${encodeURIComponent(`/dashboard/order?${qs}`)}`
        return
      }
      const data = await res.json().catch(() => ({}))
      if (!res.ok) throw new Error(data.error || 'Erreur lors de la commande')
      try { localStorage.removeItem('fmx_order_draft') } catch {}
      window.location.href = `/dashboard/orders/${data.order.id}`
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la commande')
    } finally {
      setLoading(false)
    }
  }

  const goToPayment = () => {
    setStep(2)
    setPaidChecked(false)
    window.scrollTo({ top: 0, behavior: 'auto' })
  }

  return (
    <div className="mx-auto w-full max-w-[1320px] space-y-5">
      {/* Titre + Stepper HUD */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-display-sm text-fmx-white">Commander une opti</h1>
          <p className="mt-1 text-[13.5px] text-fmx-white-dim">
            {step === 1
              ? 'Choisis ton pack (paiement unique), règle-le, puis ouvre ton ticket sur Discord.'
              : 'Effectue le paiement avec ton pseudo Discord en note, puis récupère ton numéro de commande.'}
          </p>
        </div>

        {/* Stepper cliquable */}
        <ol className="grid grid-cols-2 gap-2 sm:w-[420px]">
          {STEPS.map(s => {
            const done = s.num < step
            const current = s.num === step
            return (
              <li key={s.num}>
                <button
                  type="button"
                  onClick={() => { if (s.num === 1) setStep(1) }}
                  disabled={s.num === 2 && step === 1}
                  className={cn(
                    'flex min-h-[42px] w-full items-center justify-center gap-2 rounded-xl border px-3 py-2 text-[12px] font-bold transition-all',
                    done
                      ? 'cursor-pointer border-green-500/30 bg-green-500/[0.08] text-green-300 hover:bg-green-500/[0.14]'
                      : current
                        ? 'border-fmx-red/50 bg-fmx-red/[0.10] text-white shadow-[0_0_20px_rgba(255,26,26,0.14)]'
                        : 'border-white/[0.07] bg-white/[0.02] text-fmx-gray opacity-60'
                  )}
                >
                  <span className={cn(
                    'grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-extrabold',
                    done ? 'bg-green-500/25 text-green-300' : current ? 'bg-fmx-red text-white' : 'bg-white/[0.08] text-fmx-gray'
                  )}>
                    {done ? <Check className="h-3 w-3" /> : s.num}
                  </span>
                  <span className="truncate">{s.label}</span>
                </button>
              </li>
            )
          })}
        </ol>
      </div>

      {/* Commande en cours : reprise en 1 clic */}
      {pendingOrder && (
        <Link
          href={`/dashboard/orders/${pendingOrder.id}`}
          className="flex items-center gap-3 rounded-2xl border border-fmx-red/40 bg-gradient-to-r from-fmx-red/[0.14] to-transparent px-4 py-3 transition-all duration-150 hover:-translate-y-px hover:border-fmx-red/60"
        >
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-fmx-red text-white">
            <Receipt className="h-4 w-4" />
          </span>
          <span className="min-w-0 flex-1 truncate text-[13px] text-white">
            <b>Commande {pendingOrder.orderNumber} en cours ({pendingOrder.amount}€)</b>
            <span className="text-fmx-gray"> — ouvrir le suivi & ticket Discord →</span>
          </span>
        </Link>
      )}

      {/* ===== ÉTAPE 1 : CHOIX DU PACK ===== */}
      {step === 1 && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <Card variant="glass" padding="lg">
            <CardHeader className="mb-4 flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-lg">1. Sélectionne ton pack</CardTitle>
              <span className="rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] font-semibold text-fmx-gray">
                Paiement unique • Sans abo
              </span>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {PACKAGES.map(p => {
                  const selected = pack === p.id
                  const isPopular = !!p.popular
                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => setPack(p.id as PackId)}
                      className={cn(
                        'fmx-window relative flex flex-col rounded-2xl p-4 text-left transition-all duration-150 hover:-translate-y-0.5 hover:border-fmx-red/45 hover:shadow-[0_12px_32px_rgba(255,26,26,0.16)]',
                        selected
                          ? 'border-fmx-red bg-fmx-red/[0.06] shadow-[0_0_32px_rgba(255,26,26,0.22)]'
                          : isPopular && 'border-fmx-red/35'
                      )}
                    >
                      {isPopular && (
                        <span className="mb-2 inline-flex self-start rounded-full bg-fmx-red px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-white">
                          ★ Le plus choisi
                        </span>
                      )}
                      <div className="flex w-full items-center justify-between gap-2">
                        <b className="text-[14.5px] text-white">{p.name}</b>
                        <span className={cn(
                          'grid h-5 w-5 shrink-0 place-items-center rounded-full border transition-colors',
                          selected ? 'border-fmx-red bg-fmx-red text-white' : 'border-white/15'
                        )}>
                          {selected && <Check className="h-3 w-3" />}
                        </span>
                      </div>
                      <div className="mt-1.5 font-display text-[28px] font-extrabold leading-none tabular-nums text-white">
                        {p.price}€
                      </div>
                      <p className="mt-2 text-[12px] leading-snug text-fmx-gray">{p.description}</p>
                      <ul className="mt-3 space-y-1 border-t border-white/[0.06] pt-2.5 text-[11.5px] text-fmx-white-dim">
                        {p.features.slice(0, 3).map(f => (
                          <li key={f} className="flex items-start gap-1.5">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fmx-red" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </button>
                  )
                })}
              </div>
            </CardContent>
          </Card>

          {/* Récap sticky + CTA */}
          <div className="min-w-0 lg:sticky lg:top-32">
            <Card variant="glass" padding="lg" className="border-fmx-red/25 p-5">
              <CardHeader className="mb-3">
                <CardTitle className="text-[15px]">Ta sélection</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <b className="text-[16px] text-white">{packName}</b>
                    <p className="mt-0.5 text-[12px] text-fmx-gray">Prix final • suivi inclus</p>
                  </div>
                  <b className="font-display text-[28px] font-extrabold leading-none tabular-nums text-white">
                    {total}€
                  </b>
                </div>

                <ul className="space-y-1.5 border-t border-white/[0.08] pt-3 text-[12.5px] text-fmx-white-dim">
                  {selectedPkg.features.map(f => (
                    <li key={f} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-fmx-red" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>

                {pendingOrder && pendingOrder.packageType === pack ? (
                  <div className="space-y-2 pt-1">
                    <Link
                      href={`/dashboard/orders/${pendingOrder.id}`}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full border border-fmx-red/50 bg-fmx-red/15 px-4 py-3 text-[14px] font-bold text-white transition-all hover:bg-fmx-red/25"
                    >
                      Reprendre {pendingOrder.orderNumber} →
                    </Link>
                    <p className="text-center text-[11.5px] text-fmx-gray">
                      Tu as déjà une commande {packName} active ({pendingOrder.amount}€).
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2 pt-1">
                    <Button variant="neon" size="lg" fullWidth onClick={goToPayment}>
                      Passer au paiement — {total}€
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                    <p className="flex items-center justify-center gap-1.5 text-center text-[11.5px] text-fmx-gray">
                      <ShieldCheck className="h-3.5 w-3.5 text-green-400" />
                      PayPal ou virement SEPA • ticket Discord juste après
                    </p>
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
        </div>
      )}

      {/* ===== ÉTAPE 2 : PAIEMENT + VALIDATION RAPIDE ===== */}
      {step === 2 && (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
          {/* Gauche : coordonnées de paiement avec copie 1-clic */}
          <Card variant="glass" padding="lg" className="min-w-0 p-5 lg:p-6">
            <CardHeader className="mb-4 flex flex-row flex-wrap items-center justify-between gap-3">
              <CardTitle className="text-[18px]">2. Règle {total}€</CardTitle>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setMethod('PAYPAL')}
                  className={cn(
                    'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-bold transition-all',
                    method === 'PAYPAL'
                      ? 'border-fmx-red bg-fmx-red/[0.14] text-white shadow-[0_0_16px_rgba(255,26,26,0.2)]'
                      : 'border-white/[0.1] bg-white/[0.03] text-fmx-gray hover:text-white'
                  )}
                >
                  <Wallet className="h-4 w-4 text-blue-400" /> PayPal
                </button>
                <button
                  type="button"
                  onClick={() => setMethod('BANK_TRANSFER')}
                  className={cn(
                    'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-4 py-2 text-[13px] font-bold transition-all',
                    method === 'BANK_TRANSFER'
                      ? 'border-fmx-red bg-fmx-red/[0.14] text-white shadow-[0_0_16px_rgba(255,26,26,0.2)]'
                      : 'border-white/[0.1] bg-white/[0.03] text-fmx-gray hover:text-white'
                  )}
                >
                  <Landmark className="h-4 w-4 text-green-400" /> Virement SEPA
                </button>
              </div>
            </CardHeader>

            <CardContent className="space-y-4">
              {/* Note / Motif Discord copiable en 1 clic */}
              {discordLinked && pseudo ? (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#5865F2]/30 bg-[#5865F2]/[0.09] px-4 py-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#a5b2ff]">
                      Note / motif obligatoire sur le paiement
                    </p>
                    <code className="mt-0.5 block truncate font-mono text-[15px] font-extrabold text-white">
                      @{pseudo}
                    </code>
                  </div>
                  <CopyBtn text={`@${pseudo}`} label="Copier le pseudo" />
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-yellow-500/30 bg-yellow-500/[0.07] px-4 py-3 text-[13px] text-yellow-200">
                  <span><b>Lie ton Discord</b> pour que le staff identifie instantanément ton paiement.</span>
                  <a
                    href={`/api/auth/discord?redirect=${encodeURIComponent(`/dashboard/order?pack=${pack}&method=${method}`)}`}
                    className="inline-flex min-h-[42px] items-center rounded-full bg-[#5865F2] px-4 py-2 text-[12px] font-bold text-white transition-colors hover:bg-[#4752C4]"
                  >
                    Lier mon Discord →
                  </a>
                </div>
              )}

              {/* Détails PayPal ou RIB */}
              {method === 'PAYPAL' ? (
                <div className="space-y-3.5 rounded-2xl border border-white/[0.08] bg-black/40 p-5 text-center">
                  <p className="text-[14px] text-fmx-gray">
                    Envoie <b className="font-display text-[22px] tabular-nums text-white">{total}€</b> en{' '}
                    <span className="inline-block rounded-full bg-[#003087]/45 px-3 py-1 text-[12px] font-extrabold uppercase tracking-wide text-blue-200">
                      Amis & Proches
                    </span>{' '}
                    à :
                  </p>
                  <div className="mx-auto flex w-full max-w-[480px] flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0a0a0c] px-4 py-3">
                    <code className="min-w-0 flex-1 truncate text-left font-mono text-[14px] font-semibold text-white">
                      {PAYPAL_NAME}
                    </code>
                    <div className="flex shrink-0 items-center gap-2">
                      <CopyBtn text={PAYPAL_LINK} label="Copier le lien" />
                      <a
                        href={PAYPAL_LINK}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex min-h-[42px] items-center gap-1.5 rounded-full bg-[#0070BA] px-4 py-2 text-[12px] font-bold text-white transition-all hover:brightness-110"
                      >
                        Ouvrir PayPal <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                  <p className="mx-auto max-w-[480px] rounded-xl border border-fmx-red/25 bg-fmx-red/[0.07] px-4 py-2.5 text-[12px] font-semibold text-white">
                    ⚠ Pense à mettre <span className="font-extrabold text-fmx-red">{pseudo ? `@${pseudo}` : 'ton pseudo Discord'}</span> en note, puis garde la capture d&apos;écran pour ton ticket Discord.
                  </p>
                </div>
              ) : (
                <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-black/40 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <b className="text-[14px] text-white">Virement SEPA Instantané</b>
                    <b className="font-display text-[20px] tabular-nums text-fmx-red">{total}€</b>
                  </div>
                  <div className="grid gap-2.5 text-[13px]">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.06] pb-2.5">
                      <span className="text-fmx-gray">IBAN</span>
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="break-all font-mono font-semibold text-white">{IBAN_DISPLAY}</code>
                        <CopyBtn text={IBAN_RAW} label="Copier l’IBAN" />
                      </div>
                    </div>
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-2.5">
                      <span className="text-fmx-gray">Titulaire</span>
                      <span className="font-semibold text-white">{TITULAIRE}</span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-fmx-gray">Motif / Référence</span>
                      <b className="font-mono text-white">{pseudo ? `@${pseudo}` : 'ton pseudo Discord'}</b>
                    </div>
                  </div>
                  <p className="rounded-xl border border-fmx-red/25 bg-fmx-red/[0.07] px-4 py-2.5 text-center text-[12px] font-semibold text-white">
                    ⚠ Mets bien <span className="font-extrabold text-fmx-red">{pseudo ? `@${pseudo}` : 'ton pseudo Discord'}</span> en motif et garde une capture du virement pour ton ticket Discord.
                  </p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Droite : confirmation + génération N° commande -> écran Discord */}
          <div className="min-w-0 space-y-3 lg:sticky lg:top-32">
            <Card variant="glass" padding="lg" className="border-fmx-red/25 p-5">
              <CardHeader className="mb-3">
                <CardTitle className="text-[16px]">Confirmer ma commande</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex w-full items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-black/40 px-4 py-3 text-left transition-all hover:border-fmx-red/40 hover:bg-black/60"
                >
                  <span className="truncate text-[13px] text-fmx-gray">
                    <b className="text-white">{packName}</b> • <b className="tabular-nums text-white">{total}€</b>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[12px] font-bold text-fmx-red">
                    <ArrowLeft className="h-3.5 w-3.5" /> Changer
                  </span>
                </button>

                {/* Case à cocher tactile confortable */}
                <button
                  type="button"
                  onClick={() => setPaidChecked(v => !v)}
                  className={cn(
                    'flex min-h-[56px] w-full items-center gap-3 rounded-xl border p-3.5 text-left transition-all duration-150',
                    paidChecked
                      ? 'border-green-500/45 bg-green-500/[0.08]'
                      : 'border-white/[0.1] bg-white/[0.02] hover:border-white/25'
                  )}
                >
                  <span className={cn(
                    'grid h-6 w-6 shrink-0 place-items-center rounded-md border transition-colors',
                    paidChecked ? 'border-green-500 bg-green-500 text-white' : 'border-white/25 text-transparent'
                  )}>
                    <Check className="h-4 w-4" />
                  </span>
                  <span className="text-[13px] leading-snug text-white">
                    <b>J&apos;ai payé {total}€</b>{' '}
                    {pseudo ? <>avec <b className="text-green-300">@{pseudo}</b> en note</> : 'avec mon pseudo Discord en note'}
                  </span>
                </button>

                {error && <p className="text-center text-[12px] font-medium text-fmx-red">{error}</p>}

                <Button
                  variant="neon"
                  size="lg"
                  fullWidth
                  onClick={confirmPaid}
                  loading={loading}
                  disabled={!paidChecked}
                >
                  {loading ? 'Création de ton numéro...' : 'Obtenir mon N° & aller sur Discord'}
                  {!loading && <Sparkles className="ml-2 h-4 w-4" />}
                </Button>

                <p className="text-center text-[11.5px] leading-relaxed text-fmx-gray">
                  Juste après, tu obtiens ton <b className="text-white">numéro FMX-…</b> copiable en 1 clic et le lien direct vers ton ticket sur <a href={DISCORD_INVITE} target="_blank" rel="noreferrer" className="font-bold text-[#8b9bff] hover:underline">discord.gg/fmx</a>.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}

export default function OrderPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center py-32">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-fmx-red border-t-transparent" />
      </div>
    }>
      <OrderContent />
    </Suspense>
  )
}
