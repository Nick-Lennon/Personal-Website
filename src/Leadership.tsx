import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

// ENGRG 3900: Nick's leadership statement, in his own words.

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* ------------------------------------------- hero: a field of binary text */
function BinaryField() {
  const ref = useRef<HTMLDivElement>(null)
  const preRef = useRef<HTMLPreElement>(null)
  const lensRef = useRef<HTMLPreElement>(null)
  useEffect(() => {
    const el = ref.current
    const pre = preRef.current
    const lens = lensRef.current
    if (!el || !pre || !lens) return
    let cols = 0
    let rows = 0
    let chars: string[] = []
    const fill = () => {
      cols = Math.ceil(el.clientWidth / 9.6) + 2
      rows = Math.ceil(el.clientHeight / 17) + 2
      chars = Array.from({ length: cols * rows }, () => (Math.random() > 0.5 ? '1' : '0'))
      draw()
    }
    const draw = () => {
      let s = ''
      for (let r = 0; r < rows; r++) s += chars.slice(r * cols, (r + 1) * cols).join('') + '\n'
      pre.textContent = s
      lens.textContent = s
    }
    fill()
    const ro = new ResizeObserver(fill)
    ro.observe(el)
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect()
      el.style.setProperty('--mx', `${e.clientX - r.left}px`)
      el.style.setProperty('--my', `${e.clientY - r.top}px`)
    }
    window.addEventListener('pointermove', move)
    let id = 0
    if (!reducedMotion()) {
      id = window.setInterval(() => {
        for (let i = 0; i < chars.length / 40; i++) {
          const j = Math.floor(Math.random() * chars.length)
          chars[j] = chars[j] === '1' ? '0' : '1'
        }
        draw()
      }, 140)
    }
    return () => {
      ro.disconnect()
      window.removeEventListener('pointermove', move)
      clearInterval(id)
    }
  }, [])
  return (
    <div ref={ref} className="lp-field" aria-hidden="true">
      <pre ref={preRef} className="lp-field__base" />
      <pre ref={lensRef} className="lp-field__lens" />
    </div>
  )
}

/* ---------------------------------------------------------------- page */
export default function Leadership() {
  const rootRef = useRef<HTMLDivElement>(null)
  const threadRef = useRef<SVGPathElement>(null)
  const [d, setD] = useState('')
  const [h, setH] = useState(0)

  // the red thread: drops from the hero, loops once through the knot, then runs down beside the text
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const build = () => {
      const r = root.getBoundingClientRect()
      const k = root.querySelector<HTMLElement>('.lp-knot')
      if (!k) return
      const b = k.getBoundingClientRect()
      const x = b.left - r.left + b.width / 2
      const y = b.top - r.top + b.height / 2
      const H = root.scrollHeight
      const sway = Math.min(48, root.clientWidth * 0.05)
      const end = H - 40
      setD(
        `M ${x} 0 C ${x + sway} ${y * 0.35}, ${x - sway} ${y * 0.7}, ${x} ${y}` +
          ` C ${x + sway} ${y + (end - y) * 0.3}, ${x - sway} ${y + (end - y) * 0.7}, ${x} ${end}`,
      )
      setH(H)
    }
    build()
    const ro = new ResizeObserver(build)
    ro.observe(root)
    document.fonts?.ready.then(build)
    return () => ro.disconnect()
  }, [])

  useLayoutEffect(() => {
    const root = rootRef.current
    const path = threadRef.current
    if (!root || !path || !d) return
    const ctx = gsap.context(() => {
      const len = path.getTotalLength()
      if (reducedMotion()) {
        gsap.set(path, { strokeDasharray: 'none', strokeDashoffset: 0 })
        return
      }
      gsap.set(path, { strokeDasharray: len, strokeDashoffset: len })
      gsap.to(path, {
        strokeDashoffset: 0,
        ease: 'none',
        scrollTrigger: { trigger: root, start: 'top 85%', end: 'bottom 85%', scrub: 0.6 },
      })
      gsap.from('.lp-statement', {
        opacity: 0,
        y: 28,
        duration: 1.2,
        ease: 'expo.out',
        scrollTrigger: { trigger: '.lp-statement', start: 'top 85%', once: true },
      })
    }, root)
    ScrollTrigger.refresh()
    return () => ctx.revert()
  }, [d])

  return (
    <div className="lp">
      <header className="lp-bar">
        <a className="tx-top__btn" href="#/">
          <span aria-hidden="true">←</span> Home
        </a>
        <span />
        <span className="lp-bar__r">ENGRG 3900</span>
      </header>

      <section className="lp-hero" aria-labelledby="lp-title">
        <BinaryField />
        <div className="lp-hero__in">
          <p className="tx-kicker">ENGRG 3900 · Engineering Leadership · Cornell Selander Center</p>
          <h1 id="lp-title" className="lp-hero__title">
            Where I am
            <br />
            <em>right now.</em>
          </h1>
          <p className="lp-hero__by">Nick Lennon</p>
        </div>
        <span className="lp-hero__scroll" aria-hidden="true">Follow the thread ↓</span>
      </section>

      <div ref={rootRef} className="lp-body">
        <svg className="lp-thread" width="100%" height={h} aria-hidden="true">
          <path ref={threadRef} d={d} />
        </svg>

        <section className="lp-sec lp-sec--last">
          <span className="lp-knot" aria-hidden="true" />
          <div className="lp-sec__in">
            <p className="lp-statement">
              I’ve always thought of myself as a learner first and foremost. I like figuring things out, I like
              finishing things, and I like routines that let my brain wander while the work gets done. What surprised
              me this semester is that the people around me don’t really describe me that way. They talk about feeling
              comfortable around me, like they can tell me things they wouldn’t tell most people. I still don’t
              totally see it, but I’ve stopped arguing with it. I think it comes from the same place as everything
              else I do: when I care about something, I pay really close <mark>attention</mark> to it, and often that
              something is a person. The flip side is that I can push way too hard. My drive to win and to be
              self-sufficient can turn into keeping people at arm’s length and doing everything myself, which is safe
              but not much of a way to lead. So that’s where I am right now. I’m trying to point my attention at
              people on purpose, trust the folks I work with, and get comfortable being fully myself in front of
              others (maybe even strangers).
            </p>
            <a className="tx-btn tx-btn--solid lp-home" href="#/">
              Back to the portrait <span aria-hidden="true">↑</span>
            </a>
          </div>
        </section>
      </div>
    </div>
  )
}
