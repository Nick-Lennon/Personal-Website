import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import Lenis from 'lenis'
import { TransmissionEngine } from './TransmissionEngine'
import FeaturedProjects from './FeaturedProjects'

gsap.registerPlugin(ScrollTrigger)

const MONO = '"IBM Plex Mono", ui-monospace, "SFMono-Regular", Menlo, monospace'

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

  /* ---------------------------------------------- pointer: lens, drag, pulse */
  useEffect(() => {
    const stage = stageRef.current
    if (!stage || status !== 'ready') return
    const local = (e: PointerEvent) => {
      const r = stage.getBoundingClientRect()
      return { x: e.clientX - r.left, y: e.clientY - r.top }
    }
    const isUi = (e: PointerEvent) => !!(e.target as HTMLElement).closest('button, a, .tx-bio, .tx-resume')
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
          .from('.tx-hint__in', { opacity: 0, duration: 1.2 }, 0.7)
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
      tl.to(story, { p: 1, duration: 0.8, onUpdate: () => apply(story.p) }, 0)
        .to('.tx-hint', { opacity: 0, duration: 0.05 }, 0)
        .fromTo('.tx-bio', { opacity: 0, y: 40, pointerEvents: 'none' }, { opacity: 1, y: 0, pointerEvents: 'auto', duration: 0.08 }, 0.11)
        .to('.tx-log', { opacity: 0, duration: 0.06 }, 0.48)
        .fromTo('.tx-resume', { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.08, ease: 'power2.out' }, 0.72)
        .to({}, { duration: 0.2 }, 0.8) // hold on the decoded portrait and resume before the projects section
      // on narrow screens the bio and the resume sidebar would stack on top of each other
      if (window.innerWidth < 700) tl.to('.tx-bio', { opacity: 0, y: -24, pointerEvents: 'none', duration: 0.05 }, 0.66)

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
          apply(Math.min(1, p / 0.8)) // the story runs over the first 80% of the timeline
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

  const scrollToY = (top: number) => {
    if (lenisRef.current) lenisRef.current.scrollTo(top, { duration: 2 })
    else window.scrollTo({ top, behavior: reduced ? 'auto' : 'smooth' })
  }
  const replay = () => {
    const st = stRef.current
    if (st) scrollToY(st.start)
  }
  const toProjects = () => {
    const el = document.getElementById('projects')
    if (el) scrollToY(el.getBoundingClientRect().top + window.scrollY)
  }

  return (
    <main className="tx-root" data-status={status}>
      <section ref={trackRef} className="tx-track" aria-label="Nick Lennon — a portrait rendered as live text">
        <div ref={stageRef} className="tx-stage">
          <canvas ref={canvasRef} className="tx-canvas" aria-hidden="true" />

          <header className="tx-top">
            <div className="tx-top__l">
              <button type="button" className="tx-top__btn" onClick={toProjects}>
                <span className="tx-top__wide">Featured </span>projects <span aria-hidden="true">↓</span>
              </button>
              <a className="tx-top__btn tx-top__btn--tab" href="#/engrg-3900">
                ENGRG 3900 <span aria-hidden="true">→</span>
              </a>
            </div>
            {/* placeholder contact links: replace the addresses below */}
            <nav className="tx-top__c" aria-label="Contact">
              <a href="mailto:you@example.com">Email</a>
              <a href="https://github.com/your-handle" target="_blank" rel="noreferrer">GitHub</a>
              <a href="https://www.linkedin.com/in/your-handle" target="_blank" rel="noreferrer">LinkedIn</a>
            </nav>
            <span className="tx-top__r">
              <i className="tx-dot" aria-hidden="true" /> Live · <span ref={statRef}>—</span>
            </span>
          </header>

          <pre ref={logRef} className="tx-log" aria-hidden="true" />

          <div className="tx-hint" aria-hidden="true">
            <span className="tx-hint__in">Scroll to tune in</span>
          </div>

          {/* Hero & bio: placeholder copy, 150–300 words */}
          <article className="tx-bio">
            <p className="tx-kicker">Hello, I’m</p>
            <h1 className="tx-bio__name">Nick Lennon</h1>
            <p className="tx-bio__tag">[One-line tagline: e.g. Computer science student building thoughtful software.]</p>
            <div className="tx-bio__body">
              <p>
                [Who you are. A sentence or two on where you study, what year you’re in, and what draws you to
                engineering. Mention the Cornell Selander Center engineering leadership program here if it fits.]
              </p>
              <p>
                [Your CS background. The languages, systems and areas you work in most, one or two projects or
                experiences you’re proudest of, and what you learned building them.]
              </p>
              <p>
                [Roles you’re targeting. The kinds of teams and positions you want next, for example software
                engineering internships, full-stack or systems roles, and the problems you’d like to work on.]
              </p>
              <p>
                [A bit of personality. What you do away from the keyboard, what you’re curious about lately, or a
                small detail people remember you by.]
              </p>
            </div>
          </article>

          <aside className="tx-resume" aria-label="Resume">
            <p className="tx-kicker">Resume / CV</p>
            <h2 className="tx-resume__title">Resume</h2>
            <p className="tx-resume__meta">PDF · placeholder · updated [Month Year]</p>
            <a className="tx-resume__preview" href="./resume.pdf" target="_blank" rel="noreferrer" aria-label="View resume PDF">
              <span className="tx-resume__sheet" aria-hidden="true">
                <i /><i /><i /><i /><i /><i /><i />
              </span>
            </a>
            <div className="tx-resume__actions">
              <a className="tx-btn tx-btn--solid" href="./resume.pdf" target="_blank" rel="noreferrer">View PDF</a>
              <a className="tx-btn" href="./resume.pdf" download="Nick-Lennon-Resume.pdf">Download</a>
            </div>
            <button type="button" className="tx-resume__replay" onClick={replay}>
              Replay <span aria-hidden="true">↑</span>
            </button>
          </aside>

          {status === 'loading' && <div className="tx-loader" role="status">Tuning in…</div>}
        </div>
      </section>

      <FeaturedProjects />
    </main>
  )
}
