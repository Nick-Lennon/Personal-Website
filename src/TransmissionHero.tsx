import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { GLYPH_SETS, TransmissionEngine, type GlyphSet } from './TransmissionEngine'

gsap.registerPlugin(ScrollTrigger)

const MONO = '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace'
const SETS = Object.keys(GLYPH_SETS) as GlyphSet[]

const smooth = (a: number, b: number, v: number) => {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  )
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const onChange = () => setReduced(mq.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return reduced
}

export default function TransmissionHero() {
  const trackRef = useRef<HTMLElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<TransmissionEngine | null>(null)
  const lenisRef = useRef<Lenis | null>(null)
  const stRef = useRef<ScrollTrigger | null>(null)
  const logRef = useRef<HTMLPreElement>(null)
  const statRef = useRef<HTMLSpanElement>(null)
  const progressRef = useRef(0)
  const reduced = usePrefersReducedMotion()

  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading')
  const [glyphs, setGlyphs] = useState<GlyphSet>('ascii')
  const [isTouch] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches)

  /* ------------------------------------------------------------ engine */
  useEffect(() => {
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    let disposed = false
    let engine: TransmissionEngine | null = null
    let ro: ResizeObserver | null = null
    let io: IntersectionObserver | null = null
    let inView = true
    const onVis = () => (document.hidden || !inView ? engine?.pause() : engine?.play())

    Promise.race([document.fonts.load(`500 50px ${MONO}`), new Promise((r) => setTimeout(r, 2000))]).then(() => {
      if (disposed) return
      try {
        engine = new TransmissionEngine(canvas, { font: MONO })
      } catch (err) {
        console.warn('[transmission] WebGL unavailable', err)
        setStatus('failed')
        return
      }
      engineRef.current = engine
      engine.resize(stage.clientWidth, stage.clientHeight)
      ro = new ResizeObserver(() => engine?.resize(stage.clientWidth, stage.clientHeight))
      ro.observe(stage)
      io = new IntersectionObserver(([e]) => {
        inView = e.isIntersecting
        onVis()
      })
      if (trackRef.current) io.observe(trackRef.current)
      document.addEventListener('visibilitychange', onVis)
      canvas.addEventListener('webglcontextlost', onLost)
      engine.play()
      setStatus('ready')
    })
    const onLost = (e: Event) => {
      e.preventDefault()
      setStatus('failed')
    }

    return () => {
      disposed = true
      ro?.disconnect()
      io?.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      canvas.removeEventListener('webglcontextlost', onLost)
      engine?.dispose()
      engineRef.current = null
    }
  }, [])

  useEffect(() => {
    engineRef.current?.setStatic(reduced)
  }, [reduced, status])

  useEffect(() => {
    engineRef.current?.setGlyphs(glyphs)
  }, [glyphs, status])

  /* ---------------------------------------------- pointer: lens, drag, pulse */
  useEffect(() => {
    const stage = stageRef.current
    if (!stage || status !== 'ready') return
    const local = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    const isUi = (e: PointerEvent) => !!(e.target as HTMLElement).closest('button, a')
    let down: { x: number; y: number; moved: number } | null = null

    const move = (e: PointerEvent) => {
      const p = local(e)
      const eng = engineRef.current
      if (!eng) return
      if (down) {
        const dx = p.x - down.x
        down.moved += Math.abs(dx) + Math.abs(p.y - down.y)
        down.x = p.x
        down.y = p.y
        eng.nudgeYaw(dx * 0.008)
      }
      const active = e.pointerType === 'mouse' ? !isUi(e) : !!down
      eng.setPointer(p.x, p.y, active)
    }
    const press = (e: PointerEvent) => {
      if (isUi(e)) return
      const p = local(e)
      down = { x: p.x, y: p.y, moved: 0 }
      engineRef.current?.setPointer(p.x, p.y, true)
    }
    const release = (e: PointerEvent) => {
      if (!down) return
      const p = local(e)
      if (down.moved < 8) engineRef.current?.pulseAt(p.x, p.y) // a click, not a drag
      down = null
      if (e.pointerType !== 'mouse') engineRef.current?.setPointer(p.x, p.y, false)
    }
    const leave = (e: PointerEvent) => {
      down = null
      const p = local(e)
      engineRef.current?.setPointer(p.x, p.y, false) // lens closes where the pointer left
    }
    stage.addEventListener('pointermove', move)
    stage.addEventListener('pointerdown', press)
    window.addEventListener('pointerup', release)
    stage.addEventListener('pointercancel', leave)
    stage.addEventListener('pointerleave', leave)
    return () => {
      stage.removeEventListener('pointermove', move)
      stage.removeEventListener('pointerdown', press)
      window.removeEventListener('pointerup', release)
      stage.removeEventListener('pointercancel', leave)
      stage.removeEventListener('pointerleave', leave)
    }
  }, [status])

  /* ------------------------------------------------------ smooth scroll */
  useEffect(() => {
    if (reduced) return
    const lenis = new Lenis({ lerp: 0.085 })
    lenisRef.current = lenis
    lenis.on('scroll', ScrollTrigger.update)
    const tick = (t: number) => lenis.raf(t * 1000)
    gsap.ticker.add(tick)
    gsap.ticker.lagSmoothing(0)
    return () => {
      gsap.ticker.remove(tick)
      lenis.destroy()
      lenisRef.current = null
    }
  }, [reduced])

  /* ------------------------------------------------ intro + scroll story */
  useLayoutEffect(() => {
    const track = trackRef.current
    if (!track) return
    const ctx = gsap.context(() => {
      if (!reduced) {
        gsap.timeline({ defaults: { ease: 'expo.out' }, delay: 0.3 })
          .from('.tx-top > *', { opacity: 0, y: -8, duration: 1, stagger: 0.08 })
          .from('.tx-head .li', { yPercent: 110, duration: 1.6, stagger: 0.1 }, 0.2)
          .from('.tx-aside__in, .tx-dock button, .tx-hint__in', { opacity: 0, duration: 1.2, stagger: 0.08 }, 0.7)
      }

      const story = { p: 0 }
      const apply = (p: number) => {
        progressRef.current = p
        const mobile = window.innerWidth < 700
        const res = smooth(0, 0.34, p)
        engineRef.current?.setState({
          cell: (mobile ? 15 : 20) - res * (mobile ? 7 : 11),
          bloom: 0.3 + 0.7 * smooth(0.12, 0.58, p),
          pitch: 0.28 + 0.9 * smooth(0.3, 0.72, p),
          decode: smooth(0.66, 0.93, p),
        })
      }
      const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } })
      tl.to(story, { p: 1, duration: 1, onUpdate: () => apply(story.p) }, 0)
        .to('.tx-hint', { opacity: 0, duration: 0.05 }, 0)
        .to('.tx-head, .tx-aside', { opacity: 0, y: -24, duration: 0.1, stagger: 0.02 }, 0.2)
        .to('.tx-log, .tx-dock', { opacity: 0, duration: 0.08 }, 0.8)
        .fromTo('.tx-final', { opacity: 0, y: 30, pointerEvents: 'none' }, { opacity: 1, y: 0, pointerEvents: 'auto', duration: 0.07 }, 0.92)

      stRef.current = ScrollTrigger.create({
        trigger: track,
        start: 'top top',
        end: 'bottom bottom',
        animation: reduced ? undefined : tl,
        scrub: reduced ? false : 0.7,
        onUpdate(self) {
          if (!reduced) return
          // discrete states only: signal → bloom → decoded
          const p = self.progress > 0.8 ? 1 : self.progress > 0.35 ? 0.6 : 0
          tl.progress(p)
          apply(p)
        },
      })
      apply(0)
    }, stageRef)
    return () => {
      stRef.current = null
      ctx.revert()
    }
  }, [reduced])

  // keep the engine in sync once it exists (it's created after fonts load)
  useEffect(() => {
    if (status !== 'ready') return
    stRef.current?.update()
    const p = progressRef.current
    const mobile = window.innerWidth < 700
    engineRef.current?.setState({
      cell: (mobile ? 15 : 20) - smooth(0, 0.34, p) * (mobile ? 7 : 11),
      bloom: 0.3 + 0.7 * smooth(0.12, 0.58, p),
      pitch: 0.28 + 0.9 * smooth(0.3, 0.72, p),
      decode: smooth(0.66, 0.93, p),
    })
  }, [status])

  /* ------------------------------------ live log: real numbers from the engine */
  useEffect(() => {
    if (status !== 'ready') return
    const lines: string[] = []
    const t0 = performance.now()
    const id = setInterval(() => {
      const eng = engineRef.current
      if (!eng) return
      const s = eng.state
      const secs = ((performance.now() - t0) / 1000).toFixed(2).padStart(6, '0')
      const yaw = ((((s.yaw * 180) / Math.PI) % 360) + 360) % 360
      const pick = Math.floor(performance.now() / 180) % 4
      const line =
        pick === 0
          ? `> t+${secs}  cell ${s.cell.toFixed(1)}px  bloom ${s.bloom.toFixed(2)}`
          : pick === 1
            ? `> t+${secs}  yaw ${yaw.toFixed(0).padStart(3, '0')}°  pitch ${((s.pitch * 180) / Math.PI).toFixed(0)}°`
            : pick === 2
              ? `> t+${secs}  march ${(eng.stats.scale * 100).toFixed(0)}%  ${eng.stats.fps} fps`
              : `> t+${secs}  decode ${(s.decode * 100).toFixed(0).padStart(3, '0')}%  lens ${s.lensR ? 'open' : 'idle'}`
      lines.push(line)
      if (lines.length > 14) lines.shift()
      if (logRef.current) logRef.current.textContent = lines.join('\n')
      if (statRef.current) statRef.current.textContent = `${s.cell.toFixed(0)}px · ${eng.stats.fps} fps`
    }, reduced ? 1000 : 180)
    return () => clearInterval(id)
  }, [status, reduced])

  const replay = () => {
    const st = stRef.current
    if (!st) return
    if (lenisRef.current) lenisRef.current.scrollTo(st.start, { duration: 2 })
    else window.scrollTo({ top: st.start, behavior: reduced ? 'auto' : 'smooth' })
  }

  return (
    <main className="tx-root" data-status={status}>
      <section ref={trackRef} className="tx-track" aria-label="Transmission — a lily rendered as live text">
        <div ref={stageRef} className="tx-stage">
          <canvas ref={canvasRef} className="tx-canvas" aria-hidden="true" />

          <header className="tx-top">
            <span>Signal/Flora</span>
            <span className="tx-top__c">Transmission <em>№ 004</em></span>
            <span className="tx-top__r">
              <i className="tx-dot" aria-hidden="true" /> Live · <span ref={statRef}>—</span>
            </span>
          </header>

          <pre ref={logRef} className="tx-log" aria-hidden="true" />

          <h1 className="tx-head">
            <span className="ln"><span className="li">Every flower</span></span>
            <span className="ln"><span className="li"><em>is a signal.</em></span></span>
          </h1>

          <div className="tx-aside">
            <p className="tx-aside__in">
              A lily, grown from mathematics and rendered as text, live, sixty times a second.{' '}
              {status === 'failed'
                ? 'This browser can’t run WebGL, so the signal is off air.'
                : isTouch
                  ? 'Touch and hold to decode. Drag to turn it. Tap to pulse.'
                  : 'Move to decode. Drag to turn it. Click to pulse.'}
            </p>
          </div>

          <div className="tx-hint" aria-hidden="true">
            <span className="tx-hint__in">Scroll to tune in</span>
          </div>

          {/* always mounted so the scroll timeline can target it; hidden by CSS until WebGL is ready */}
          <div className="tx-dock" role="radiogroup" aria-label="Glyph set" hidden={status !== 'ready'}>
            {SETS.map((s) => (
              <button
                key={s}
                type="button"
                role="radio"
                aria-checked={glyphs === s}
                className={glyphs === s ? 'is-active' : ''}
                onClick={() => setGlyphs(s)}
              >
                {s}
              </button>
            ))}
          </div>

          <div className="tx-final">
            <p className="tx-final__kicker">Signal decoded · 100%</p>
            <h2 className="tx-final__title">Decoded.</h2>
            <p className="tx-final__body">What you saw as text was always a flower.</p>
            <button type="button" className="tx-final__btn" onClick={replay}>
              Replay transmission <span aria-hidden="true">↑</span>
            </button>
          </div>

          {status === 'loading' && <div className="tx-loader" role="status">Tuning in…</div>}
        </div>
      </section>
    </main>
  )
}
