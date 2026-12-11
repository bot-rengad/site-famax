'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { Play, Pause, RotateCcw, MonitorCheck } from 'lucide-react'
import { cn } from '@/lib/utils/helpers'
import { detectHardware } from '@/lib/utils/hardware-detect'

// Test fluidité façon UFO test : 3 lignes comparent le Hz natif de l'écran
// à /2 / /4 simulés (mouvement quantifié comme Blur Busters).
// Vitesse constante en px/s, sync vsync native (rAF + dt).
const SPEEDS = [480, 960, 1920]
const SKIN_URL = 'https://fortnite-api.com/images/cosmetics/br/cid_349_athena_commando_m_banana/smallicon.png'

interface Stats {
  fps: number
  avgMs: number
  low1Ms: number
  dropped: number
}

// Soucoupe de repli si l'image Fortnite ne charge pas
function UfoFallback() {
  return (
    <svg viewBox="0 0 110 54" className="h-14 w-[110px] drop-shadow-[0_0_18px_rgba(255,26,26,0.55)]" aria-hidden="true">
      <ellipse cx="55" cy="38" rx="48" ry="12" fill="#1b1b20" stroke="#FF1A1A" strokeWidth="2" />
      <ellipse cx="55" cy="26" rx="22" ry="14" fill="#2a2a31" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5" />
      <circle cx="28" cy="38" r="3.4" fill="#FF1A1A" />
      <circle cx="55" cy="41" r="3.4" fill="#FF1A1A" />
      <circle cx="82" cy="38" r="3.4" fill="#FF1A1A" />
    </svg>
  )
}

// Champ d'étoiles statique façon UFO test (PRNG seedé = identique serveur/client,
// zéro coût par frame : rasterisé une fois, juste composité pendant le scroll)
function mulberry32(seed: number) {
  return () => {
    seed |= 0; seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function Starfield({ driftRef }: { driftRef: (el: HTMLDivElement | null) => void }) {
  const [big, small] = useMemo(() => {
    const rng = mulberry32(1337)
    // Période de 1280px : chaque étoile est dupliquée sur 4 périodes
    // (-1280 / 0 / +1280 / +2560) pour une boucle parfaite, quel que soit
    // le décalage — aucun côté ne se vide jamais.
    const P = 1280
    const H = 160
    const mk = (n: number) => {
      const parts: string[] = []
      for (let k = 0; k < n; k++) {
        const x = Math.floor(rng() * P)
        const y = Math.floor(rng() * H)
        const r = rng()
        const c = r < 0.62
          ? `rgba(255,255,255,${0.25 + rng() * 0.55})`
          : r < 0.82
            ? `rgba(255,217,160,${0.3 + rng() * 0.5})`
            : r < 0.93
              ? `rgba(255,120,120,${0.2 + rng() * 0.4})`
              : `rgba(150,180,255,${0.2 + rng() * 0.4})`
        parts.push(`${x}px ${y}px 0 ${c}`, `${x + P}px ${y}px 0 ${c}`, `${x + 2 * P}px ${y}px 0 ${c}`, `${x + 3 * P}px ${y}px 0 ${c}`)
      }
      return parts.join(',')
    }
    return [mk(70), mk(150)]
  }, [])
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      <div ref={driftRef} className="absolute inset-y-0 -left-[1280px] w-[5120px] will-change-transform">
        <div className="absolute left-0 top-0 h-[2px] w-[2px] rounded-full bg-transparent" style={{ boxShadow: big }} />
        <div className="absolute left-0 top-0 h-[1px] w-[1px] rounded-full bg-transparent" style={{ boxShadow: small }} />
      </div>
    </div>
  )
}

export default function TestEcranPage() {
  const rowRefs = useRef<(HTMLDivElement | null)[]>([])
  const driftRefs = useRef<(HTMLDivElement | null)[]>([])
  const graphRef = useRef<HTMLCanvasElement>(null)
  const [running, setRunning] = useState(true)
  const [speed, setSpeed] = useState(960)
  const [hz, setHz] = useState<number | null>(null)
  const [skinOk, setSkinOk] = useState(true)
  const [rates, setRates] = useState<number[]>([])
  const [stats, setStats] = useState<Stats>({ fps: 0, avgMs: 0, low1Ms: 0, dropped: 0 })

  // Refs mutées par la boucle (zéro re-render par frame)
  const sim = useRef({
    t: 0,
    last: 0,
    emaFps: 0,
    deltas: [] as number[],
    dropped: 0,
    frame: 0,
    running: true,
    speed: 960,
    hz: null as number | null,
    trackW: 800,
    // Vérification honnête : changements de position réels par ligne et par seconde
    lastQ: [-1, -1, -1],
    counts: [0, 0, 0],
    rateT0: 0,
  })

  useEffect(() => { sim.current.running = running }, [running])
  useEffect(() => { sim.current.speed = speed }, [speed])

  // Hz réel de l'écran (mesuré, comme l'estimateur)
  useEffect(() => {
    detectHardware().then(s => {
      if (s.refreshRateHz) {
        setHz(s.refreshRateHz)
        sim.current.hz = s.refreshRateHz
      }
    }).catch(() => {})
  }, [])

  const reset = () => {
    sim.current.deltas = []
    sim.current.dropped = 0
    sim.current.emaFps = 0
    sim.current.lastQ = [-1, -1, -1]
    sim.current.counts = [0, 0, 0]
    sim.current.rateT0 = performance.now()
    setRates([])
    setStats({ fps: 0, avgMs: 0, low1Ms: 0, dropped: 0 })
  }

  // Lignes : Hz natif + divisions (÷2 / ÷4) comme UFO test
  const base = hz ?? 60
  const rows = [
    { key: 'native', fps: base, label: hz ? `Ton écran • ${hz} Hz` : 'Ton écran', hot: true },
    { key: 'd2', fps: base / 2, label: `${Math.round(base / 2)} Hz (÷2)`, hot: false },
    { key: 'd4', fps: base / 4, label: `${Math.round(base / 4)} Hz (÷4)`, hot: false },
  ]

  useEffect(() => {
    const s = sim.current
    s.last = performance.now()
    s.rateT0 = performance.now()
    let raf = 0

    const drawGraph = () => {
      const canvas = graphRef.current
      if (!canvas || canvas.offsetParent === null) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      const W = canvas.width
      const H = canvas.height
      const interval = 1000 / (s.hz ?? 60)
      const maxMs = Math.max(34, interval * 2.5)
      ctx.clearRect(0, 0, W, H)
      const yTarget = H - (interval / maxMs) * H
      ctx.strokeStyle = 'rgba(34,197,94,0.5)'
      ctx.setLineDash([4, 4])
      ctx.beginPath()
      ctx.moveTo(0, yTarget)
      ctx.lineTo(W, yTarget)
      ctx.stroke()
      ctx.setLineDash([])
      const deltas = s.deltas.slice(-120)
      const bw = W / 120
      deltas.forEach((d, i) => {
        const h = Math.min(1, d / maxMs) * H
        ctx.fillStyle = d <= interval * 1.3 ? '#22c55e' : d <= interval * 1.8 ? '#fbbf24' : '#ff1a1a'
        ctx.fillRect(W - (deltas.length - i) * bw, H - h, Math.max(1, bw - 0.5), h)
      })
    }

    // Cache la largeur de piste via ResizeObserver (évite un layout reflow à chaque frame rAF)
    const trackParent = rowRefs.current[0]?.parentElement
    if (trackParent) s.trackW = trackParent.clientWidth || 800
    const ro = trackParent
      ? new ResizeObserver(entries => {
          const w = entries[0]?.contentRect.width
          if (w) s.trackW = w
        })
      : null
    if (ro && trackParent) ro.observe(trackParent)

    const tick = (now: number) => {
      raf = requestAnimationFrame(tick)
      const dtMs = now - s.last
      s.last = now
      if (!s.running || dtMs <= 0 || dtMs > 250) return
      s.t += dtMs / 1000

      // Chaque ligne avance par pas de 1/fps : ÷4 saccade, natif est fluide.
      // Le -50% vertical est inclus ici (le transform inline écrase la classe).
      const span = s.trackW + 160
      const b = s.hz ?? 60
      const list = [b, b / 2, b / 4]
      list.forEach((fps, i) => {
        const el = rowRefs.current[i]
        if (!el) return
        const step = 1 / fps
        const q = Math.floor(s.t / step)
        if (q !== s.lastQ[i]) {
          s.lastQ[i] = q
          s.counts[i] += 1
        }
        const x = (s.speed * step * q) % span
        el.style.transform = `translate3d(${(x - 160).toFixed(1)}px,-50%,0)`
        // Étoiles : même vitesse, même direction que Peely (position non wrappée
        // pour un modulo 1280 sans aucun saut, boucle parfaite)
        const drift = driftRefs.current[i]
        if (drift) {
          const sx = (s.speed * step * q) % 1280
          drift.style.transform = `translate3d(${sx.toFixed(1)}px,0,0)`
        }
      })

      // Taux réel mesuré par ligne, chaque seconde
      if (now - s.rateT0 >= 1000) {
        setRates([...s.counts])
        s.counts = [0, 0, 0]
        s.rateT0 = now
      }

      // Stats (raf natif)
      const interval = 1000 / (s.hz ?? 60)
      s.emaFps += (1000 / dtMs - s.emaFps) * 0.06
      s.deltas.push(dtMs)
      if (s.deltas.length > 240) s.deltas.shift()
      if (dtMs > interval * 1.8) s.dropped += 1
      s.frame += 1

      drawGraph()

      if (s.frame % 10 === 0) {
        const ds = [...s.deltas].sort((a, b) => a - b)
        const avg = ds.length ? ds.reduce((a, b) => a + b, 0) / ds.length : 0
        const low1 = ds.length ? ds[Math.min(ds.length - 1, Math.floor(ds.length * 0.99))] : 0
        setStats({
          fps: Math.round(s.emaFps),
          avgMs: Math.round(avg * 10) / 10,
          low1Ms: Math.round(low1 * 10) / 10,
          dropped: s.dropped,
        })
      }
    }
    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      ro?.disconnect()
    }
  }, [])

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-fmx-black text-fmx-white">
      <div className="mx-auto flex w-full max-w-[1100px] flex-col justify-center gap-1.5 px-5 py-2 lg:px-10">
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Link href="/" className="text-[12px] font-medium text-fmx-gray transition-colors hover:text-white">
              ← Accueil
            </Link>
            <h1 className="font-display text-[19px] font-semibold text-fmx-white">Test fluidité écran</h1>
            <p className="hidden text-[11px] text-fmx-gray md:block">
              Peely à vitesse constante — 1re ligne = Hz natif, autres = ÷2 / ÷4.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3.5 py-1 text-[11px] font-bold">
              <MonitorCheck className="h-3.5 w-3.5 text-fmx-red" />
              {hz ? <span>Écran : {hz} Hz</span> : <span className="text-fmx-gray">Détection Hz…</span>}
            </div>
            <Link
              href="/estimateur"
              className="rounded-full bg-fmx-red px-3.5 py-1 text-[11px] font-extrabold text-white transition-all hover:brightness-110"
            >
              Optimiser mon PC →
            </Link>
          </div>
        </div>

        {/* 3 lignes comparatives — bord à bord comme UFO test */}
        <div className="relative left-1/2 grid w-screen max-w-none shrink-0 -translate-x-1/2 grid-rows-3 gap-1.5">
          {rows.map((row, i) => (
            <div key={row.key} className={cn(
              'relative h-[clamp(90px,15dvh,160px)] overflow-hidden border-y bg-[#050508]',
              row.hot ? 'border-fmx-red/40' : 'border-white/[0.08]'
            )}
            >
              <Starfield driftRef={el => { driftRefs.current[i] = el }} />
              {/* Gros fps à gauche, comme UFO test */}
              <span className="absolute left-5 top-1/2 -translate-y-1/2 font-mono text-[20px] font-extrabold tracking-tight tabular-nums text-white/90 [text-shadow:0_0_12px_rgba(0,0,0,0.9)]">
                {Math.round(row.fps)} <span className="text-[14px] font-bold">fps</span>
              </span>
              <span className={cn(
                'absolute left-5 top-2.5 z-10 rounded-full px-3 py-1 text-[11px] font-extrabold uppercase tracking-[0.14em]',
                row.hot ? 'bg-fmx-red text-white shadow-[0_0_16px_rgba(255,26,26,0.4)]' : 'border border-white/10 bg-black/70 text-fmx-gray'
              )}>
                {row.label}
              </span>
              <span className="absolute right-5 top-2.5 z-10 rounded-full border border-white/10 bg-black/70 px-3 py-1 font-mono text-[11px] font-bold tabular-nums text-green-400">
                {rates[i] != null ? `${rates[i]} Hz réels` : 'mesure…'}
              </span>
              <div
                ref={el => { rowRefs.current[i] = el }}
                className="absolute top-1/2 z-[5] -translate-y-1/2 will-change-transform"
              >
                {skinOk ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={SKIN_URL}
                    alt="Peely Fortnite"
                    width={56}
                    height={56}
                    className="h-[56px] w-[56px] object-contain drop-shadow-[0_0_16px_rgba(255,26,26,0.45)]"
                    onError={() => setSkinOk(false)}
                    draggable={false}
                  />
                ) : (
                  <UfoFallback />
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Contrôles */}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
          <button
            onClick={() => setRunning(r => !r)}
            className="inline-flex items-center gap-1.5 rounded-full bg-fmx-red px-3.5 py-1.5 text-[11px] font-bold text-white transition-transform hover:-translate-y-px"
          >
            {running ? <><Pause className="h-3 w-3" /> Pause</> : <><Play className="h-3 w-3" /> Lecture</>}
          </button>
          {SPEEDS.map(v => (
            <button
              key={v}
              onClick={() => setSpeed(v)}
              className={cn(
                'rounded-full border px-3 py-1.5 text-[11px] font-bold transition-colors',
                speed === v
                  ? 'border-fmx-red bg-fmx-red/[0.12] text-white'
                  : 'border-white/10 text-fmx-gray hover:text-white'
              )}
            >
              {v} px/s
            </button>
          ))}
          <button
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/10 px-3 py-1.5 text-[11px] font-bold text-fmx-gray transition-colors hover:text-white"
          >
            <RotateCcw className="h-3 w-3" /> Reset stats
          </button>
        </div>

        {/* Stats */}
        <div className="grid shrink-0 grid-cols-2 gap-1.5 sm:grid-cols-4">
          {[
            { label: 'FPS mesurés', value: stats.fps ? `${stats.fps}` : '—', sub: hz ? `objectif ${hz}` : '…' },
            { label: 'Frame moyenne', value: stats.avgMs ? `${stats.avgMs} ms` : '—', sub: hz ? `vsync ${(1000 / hz).toFixed(1)} ms` : '…' },
            { label: 'Pire 1%', value: stats.low1Ms ? `${stats.low1Ms} ms` : '—', sub: 'pics de saccade' },
            { label: 'Frames sautées', value: `${stats.dropped}`, sub: stats.dropped === 0 ? 'aucune' : 'saccades vues' },
          ].map(c => (
            <div key={c.label} className="rounded-xl border border-white/[0.09] bg-[#101014] px-2.5 py-2 text-center">
              <div className="text-[9.5px] font-bold uppercase tracking-wider text-fmx-gray">{c.label}</div>
              <div className="font-mono text-[17px] font-extrabold leading-tight tabular-nums text-white">{c.value}</div>
              <div className="text-[9.5px] tabular-nums text-fmx-gray">{c.sub}</div>
            </div>
          ))}
        </div>

        {/* Graphe temps de frame (masqué sur petits écrans pour tout faire tenir) */}
        <div className="shrink-0 rounded-xl border border-white/[0.08] bg-white/[0.02] p-2.5 [@media(max-height:880px)]:hidden">
          <div className="mb-1 flex items-center justify-between text-[10px] text-fmx-gray">
            <b className="text-white">Temps par frame (120 dernières)</b>
            <span><span className="text-green-400">■</span> OK <span className="text-yellow-400">■</span> limite <span className="text-fmx-red">■</span> sautée</span>
          </div>
          <canvas ref={graphRef} width={880} height={120} className="h-[70px] w-full" />
        </div>

      </div>
    </div>
  )
}
