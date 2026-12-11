'use client'

import { Timer, Headset, Wallet } from 'lucide-react'

// Hero style FMX — badge / gros titre / sous-titre / 2 CTA / 3 infos / trusted row
export function Hero({ onOrder }: { onOrder?: () => void }) {
  return (
    <header className="relative mx-auto max-w-[1280px] px-5 pb-14 pt-20 text-center lg:px-10 lg:pb-20 lg:pt-32">
      <div className="relative z-10 mx-auto max-w-[840px]">
        {/* Badge HUD top */}
        <div className="inline-flex items-center gap-2.5 rounded-full border border-fmx-red/25 bg-fmx-red/[0.07] px-4 py-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-fmx-white-dim">
          <span className="h-2 w-2 animate-pulse rounded-full bg-fmx-red shadow-[0_0_10px_#FF1A1A]" />
          Optimisation • FPS • Premium
        </div>

        {/* Titre principal — Space Grotesk (le Syne écrase le "j" en "i") */}
        <h1 className="mt-6 font-sans text-[clamp(38px,7vw,74px)] font-bold leading-[1.02] tracking-tight text-white">
          Ton jeu.
          <br />
          Ton PC, <span className="text-fmx-red drop-shadow-[0_0_24px_rgba(255,26,26,0.35)]">débloqué.</span>
        </h1>

        <p className="mx-auto mt-5 max-w-[620px] text-balance text-[15px] leading-relaxed text-fmx-white-dim/85 sm:text-[16px]">
          Un vrai technicien optimise ton setup <b className="text-white">en direct</b>, avec des réglages
          pensés pour tes composants — pas un script automatique. Sans risque,
          paiement unique, suivi inclus sur Discord.
        </p>

        {/* 2 CTA */}
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a
            href="/#plans"
            className="inline-flex min-h-[54px] items-center gap-2 rounded-full bg-fmx-red px-8 py-3.5 text-[15px] font-extrabold text-white shadow-[0_12px_36px_rgba(255,26,26,0.45)] transition-all duration-150 hover:-translate-y-0.5 hover:shadow-[0_0_40px_rgba(255,26,26,0.65)] hover:brightness-110 active:scale-[0.99]"
          >
            Booster mon PC — dès 15€ →
          </a>
          <button
            onClick={onOrder}
            className="inline-flex min-h-[54px] items-center gap-2 rounded-full border border-white/[0.14] bg-[#141418] px-7 py-3.5 text-sm font-semibold text-white transition-all duration-150 hover:-translate-y-0.5 hover:border-fmx-red/45 hover:bg-[#1c1c22] hover:shadow-[0_0_24px_rgba(255,26,26,0.22)]"
          >
            <Wallet className="h-4 w-4 text-fmx-red" />
            Commander une opti
          </button>
        </div>

        <a
          href="/#avis"
          className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] px-4 py-1.5 text-[13px] font-semibold text-fmx-gray transition-all duration-150 hover:border-white/20 hover:bg-white/[0.06] hover:text-white"
        >
          <span className="tracking-tight text-yellow-400">★★★★★</span>
          <span>Avis clients vérifiés sur Discord →</span>
        </a>

        {/* 3 cartes HUD */}
        <div className="mx-auto mt-10 grid max-w-[720px] grid-cols-1 gap-3 sm:grid-cols-3">
          {[
            { icon: Timer, label: 'Intervention', value: 'À distance ~15 min' },
            { icon: Headset, label: 'Support & suivi', value: '100 % sur Discord' },
            { icon: Wallet, label: 'Paiement unique', value: 'PayPal • Virement' },
          ].map(item => (
            <div
              key={item.label}
              className="fmx-window fmx-window-hover flex items-center justify-center gap-3 rounded-2xl px-4 py-3.5 sm:justify-start"
            >
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-fmx-red/25 bg-fmx-red/10 text-fmx-red">
                <item.icon className="h-4 w-4" />
              </span>
              <div className="text-left">
                <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-fmx-gray">{item.label}</div>
                <div className="text-[13px] font-bold text-white">{item.value}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </header>
  )
}
