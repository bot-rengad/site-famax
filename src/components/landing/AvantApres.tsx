import Link from 'next/link'
import { Activity, Gauge, Thermometer } from 'lucide-react'
import { Reveal } from '@/components/ui/Reveal'

// Comparatif Avant / Après — chiffres illustratifs (chaque setup réagit
// différemment), barres animées en pur CSS, zéro JS.
const METRICS = [
  {
    icon: Gauge,
    label: 'FPS moyens — Fortnite 1080p',
    before: '~120 FPS',
    after: '~220 FPS',
    delta: '+83 %',
    beforeW: '42%',
    afterW: '84%',
    note: 'Exemple illustratif',
  },
  {
    icon: Activity,
    label: 'Latence système (clic → écran)',
    before: '~12,4 ms',
    after: '~6,1 ms',
    delta: '−51 %',
    beforeW: '78%',
    afterW: '38%',
    note: 'Exemple illustratif',
  },
  {
    icon: Thermometer,
    label: 'Température GPU en jeu',
    before: '~78 °C',
    after: '~66 °C',
    delta: '−12 °C',
    beforeW: '82%',
    afterW: '58%',
    note: 'Exemple illustratif',
  },
]

export function AvantApres() {
  return (
    <section id="avant-apres" className="relative mx-auto max-w-[1280px] scroll-mt-24 px-5 py-16 lg:px-10">
      <style>{`@keyframes fmx-bar-grow { from { width: 6%; } to { width: var(--w); } }`}</style>
      <Reveal className="mx-auto max-w-[720px] text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-fmx-red/30 bg-fmx-red/[0.08] px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-fmx-red">
          Résultats mesurés en jeu
        </div>
        <h2 className="mt-4 font-display text-[clamp(28px,5vw,44px)] font-extrabold tracking-tight text-white">
          Avant / Après l&apos;opti
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed text-fmx-gray">
          Ce que change une intervention sur un setup type : plus de FPS, moins de latence,
          des températures maîtrisées.
        </p>
      </Reveal>

      <div className="mx-auto mt-10 grid max-w-[1080px] gap-5 lg:grid-cols-3">
        {METRICS.map((m, i) => (
          <Reveal key={m.label} delay={i * 90} className="h-full">
          <div
            className="fmx-window fmx-window-hover group flex h-full flex-col rounded-2xl p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl border border-fmx-red/25 bg-fmx-red/10 text-fmx-red">
                  <m.icon className="h-4 w-4" />
                </span>
                <h3 className="text-[14px] font-bold leading-snug text-white">{m.label}</h3>
              </div>
              <span className="shrink-0 rounded-full border border-green-500/30 bg-green-500/10 px-2.5 py-0.5 font-mono text-[11px] font-extrabold tabular-nums text-green-400">
                {m.delta}
              </span>
            </div>

            <div className="mt-5 grid flex-1 gap-4">
              <div>
                <div className="mb-1.5 flex items-baseline justify-between text-[12px]">
                  <span className="font-semibold uppercase tracking-wider text-fmx-gray">Avant</span>
                  <b className="font-mono text-[14px] tabular-nums text-fmx-gray">{m.before}</b>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/[0.07]">
                  <div
                    className="h-full rounded-full bg-zinc-500"
                    style={{ ['--w' as string]: m.beforeW, width: m.beforeW, animation: 'fmx-bar-grow 1.2s ease-out' }}
                  />
                </div>
              </div>
              <div>
                <div className="mb-1.5 flex items-baseline justify-between text-[12px]">
                  <span className="font-extrabold uppercase tracking-wider text-fmx-red">Après FMX</span>
                  <b className="font-mono text-[17px] tabular-nums text-white">{m.after}</b>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-fmx-red/15">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-fmx-red to-fmx-red-dark shadow-[0_0_16px_rgba(255,26,26,0.55)] transition-all duration-200 group-hover:brightness-125"
                    style={{ ['--w' as string]: m.afterW, width: m.afterW, animation: 'fmx-bar-grow 1.2s ease-out' }}
                  />
                </div>
              </div>
            </div>

            <p className="mt-4 text-[11px] uppercase tracking-[0.14em] text-fmx-gray/70">{m.note}</p>
          </div>
          </Reveal>
        ))}
      </div>

      <p className="mx-auto mt-6 max-w-[720px] text-center text-[12px] leading-relaxed text-fmx-gray/80">
        Chiffres illustratifs — chaque setup réagit différemment, aucun gain garanti.
        Le staff analyse ton PC via UserDiag et te dit honnêtement à quoi t&apos;attendre.
      </p>

      <Reveal className="mt-6 text-center">
        <Link
          href="/dashboard/order?pack=COMPLET"
          className="inline-flex min-h-[52px] items-center rounded-full bg-fmx-red px-8 py-3.5 text-[15px] font-extrabold text-white shadow-[0_12px_36px_rgba(255,26,26,0.4)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_0_40px_rgba(255,26,26,0.6)] hover:brightness-110 active:scale-[0.99]"
        >
          Optimiser mon setup — 25€ →
        </Link>
      </Reveal>
    </section>
  )
}
