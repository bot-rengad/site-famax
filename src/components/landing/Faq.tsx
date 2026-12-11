'use client'

import { useState } from 'react'
import { Plus } from 'lucide-react'
import { cn } from '@/lib/utils/helpers'
import { Reveal } from '@/components/ui/Reveal'

// FAQ — réponses courtes et claires, suivi 100% Discord.
const faqs = [
  {
    q: 'Comment se passe une optimisation ?',
    a: "Tu commandes ton pack sur le site, tu paies (PayPal ou virement avec ton pseudo Discord en note), puis tu ouvres un ticket sur le Discord avec ta preuve et ton rapport UserDiag. Un technicien intervient ensuite ~15 min à distance devant ton écran, et tu testes en jeu.",
  },
  {
    q: 'Combien ça coûte ?',
    a: 'Pack Express 15€, Opti Windows 20€, Pack Undervolt & OC 20€, Pack Complet (Windows + BIOS) 25€, Pack Ultime 50€ — paiement unique, sans abonnement ni option. Besoin d’un dépannage spécifique ? Demande directement dans un ticket Discord.',
  },
  {
    q: 'Comment je paie ?',
    a: 'PayPal (Amis & Proches) ou virement SEPA instantané, avec ton pseudo Discord en note, puis capture envoyée dans ton ticket Discord. Les coordonnées exactes s’affichent dès l’étape paiement du tunnel de commande.',
  },
  {
    q: 'Et si ça ne change rien sur mon PC ?',
    a: "Chaque setup réagit différemment, c'est normal : après l'intervention, suivi 30 jours inclus (à vie pour le Pack Ultime) et le staff réajuste si besoin. Aucun remboursement une fois le travail commencé, sauf si aucune différence n'est constatée (réévaluation au cas par cas).",
  },
  {
    q: 'C’est sans risque pour mon PC ?',
    a: "L'intervention commence toujours par une sauvegarde, suit un protocole strict dans un ordre précis, et tu suis tout en direct. Le support peut s'arrêter seulement si tu réinitialises ton PC sans prévenir (sauf Pack Ultime / suivi à vie).",
  },
]

export function Faq() {
  const [open, setOpen] = useState<number | null>(0)

  return (
    <section id="faq" className="relative mx-auto max-w-[1280px] scroll-mt-24 px-5 py-16 lg:px-10">
      <Reveal className="mx-auto max-w-[720px] text-center">
        <h2 className="font-display text-[clamp(28px,5vw,44px)] font-extrabold tracking-tight text-white">
          Questions fréquentes
        </h2>
        <p className="mt-3 text-[14px] leading-relaxed text-fmx-gray">
          Le reste se demande directement sur Discord.
        </p>
      </Reveal>

      <Reveal className="mx-auto mt-8 grid max-w-[860px] gap-3">
        {faqs.map((f, i) => {
          const isOpen = open === i
          return (
            <div
              key={f.q}
              className={cn(
                'fmx-window group overflow-hidden rounded-2xl transition-all duration-200 hover:-translate-y-px hover:border-fmx-red/30 hover:shadow-[0_0_28px_rgba(255,26,26,0.12)]',
                isOpen && 'border-fmx-red/30 shadow-[0_0_28px_rgba(255,26,26,0.12)]'
              )}
            >
              <button
                onClick={() => setOpen(isOpen ? null : i)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 p-5 text-left transition-colors duration-200 hover:bg-white/[0.03]"
              >
                <span className="text-[14px] font-bold text-white transition-all duration-200 group-hover:drop-shadow-[0_0_8px_rgba(255,26,26,0.45)]">
                  {f.q}
                </span>
                <span
                  className={cn(
                    'grid h-8 w-8 shrink-0 place-items-center rounded-full border border-white/10 bg-white/[0.06] transition-all duration-200 group-hover:scale-110 group-hover:border-fmx-red/40 group-hover:bg-fmx-red/15 group-hover:shadow-[0_0_16px_rgba(255,26,26,0.35)]',
                    isOpen && 'rotate-45 border-fmx-red/40 bg-fmx-red/15'
                  )}
                >
                  <Plus className="h-4 w-4 text-fmx-red" />
                </span>
              </button>
              <div
                className={cn(
                  'grid transition-[grid-template-rows] duration-200 ease-out',
                  isOpen ? '[grid-template-rows:1fr]' : '[grid-template-rows:0fr]'
                )}
              >
                <div className="overflow-hidden">
                  <p className="px-5 pb-5 text-[13px] leading-relaxed text-fmx-gray">{f.a}</p>
                </div>
              </div>
            </div>
          )
        })}
      </Reveal>
    </section>
  )
}
