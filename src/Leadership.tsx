import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'

gsap.registerPlugin(ScrollTrigger)

/*
 * ENGRG 3900: Nick's leadership journey.
 * Every quotation below is Nick's own writing from his ENGRG 3900 reflections.
 * Blocks marked <Placeholder> are waiting for content he hasn't shared yet.
 */

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/* ----------------------------------------------- binary "decode" heading */
function Decode({ text, as: Tag = 'span', className }: { text: string; as?: 'span' | 'h2' | 'h1'; className?: string }) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(text)
  useEffect(() => {
    const el = ref.current
    if (!el || reducedMotion()) return
    let raf = 0
    let done = false
    const scramble = (k: number) =>
      text
        .split('')
        .map((c, i) => (c === ' ' || i < k ? c : Math.random() > 0.5 ? '1' : '0'))
        .join('')
    setShown(scramble(0))
    const io = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting || done) return
        done = true
        const t0 = performance.now()
        const dur = 450 + text.length * 22
        const step = (t: number) => {
          const k = Math.floor(((t - t0) / dur) * text.length)
          setShown(k >= text.length ? text : scramble(k))
          if (k < text.length) raf = requestAnimationFrame(step)
        }
        raf = requestAnimationFrame(step)
      },
      { threshold: 0.6 },
    )
    io.observe(el)
    return () => {
      io.disconnect()
      cancelAnimationFrame(raf)
    }
  }, [text])
  const T = Tag as 'span'
  return (
    <T ref={ref as React.RefObject<HTMLSpanElement>} className={className} aria-label={text}>
      <span aria-hidden="true">{shown}</span>
    </T>
  )
}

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

/* --------------------------------------------------------- placeholder */
function Placeholder({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="lp-ph" role="note">
      <p className="lp-ph__k">Placeholder · to be written by Nick</p>
      <p className="lp-ph__t">{title}</p>
      <p className="lp-ph__b">{children}</p>
    </div>
  )
}

/* ------------------------------------------------------------- content */
const NAV = [
  ['thread', 'The thread'],
  ['strengths', 'Strengths'],
  ['best-self', 'Best self'],
  ['off-the-rails', 'Off the rails'],
  ['values', 'Values & type'],
  ['together', 'Coaching & team'],
  ['next', 'What’s next'],
] as const

const ANGLES = [
  { k: 'CliftonStrengths', q: 'described me mostly as a student.' },
  { k: 'Reflected Best Self', q: 'described someone who makes others feel safe.' },
  { k: 'Positive Intelligence', q: 'described the voices in my head that get in the way of both.' },
]

const DOMAINS = [
  { name: 'Strategic thinking', items: ['Learner', 'Input', 'Intellection'] },
  { name: 'Executing', items: ['Achiever', 'Discipline'] },
  { name: 'Influencing', items: [] },
  { name: 'Relationship building', items: [] },
]

const STORIES = [
  {
    n: '01',
    title: 'The bird',
    body: 'A wild bird got stuck inside our house. I remember thinking about how confused and scared I would be if I was the bird, and I tried my best to convey that I was only trying to help it. It stepped onto my finger and I carried it outside.',
  },
  {
    n: '02',
    title: 'The dinner table',
    body: 'My girlfriend’s usually closed-off parents warmed up and both told personal stories she had never heard. I really wanted to get to know them early in our relationship, and offered vulnerability first.',
  },
  {
    n: '03',
    title: 'The mariachi band',
    body: 'As a toddler my love of live music was so visible that a mariachi band saw me from across a plaza and came over just to play for me. Who doesn’t like to be appreciated?',
  },
]

const THEMES = [
  {
    k: 'Attention, pointed at people',
    q: 'My intellection isn’t only aimed at abstract ideas. At my best, I point that same deep, patient thinking at people, and they seem to be able to feel it.',
  },
  {
    k: 'Curiosity',
    q: 'Learner is my top strength. I collect ideas and physical manifestations of those ideas (my lovely books). Knowing more gives me something in common with strangers.',
  },
  {
    k: 'Steadiness',
    q: 'Persistence isn’t only about finishing projects. It means not abandoning people or difficult interpersonal issues.',
  },
]

// each strength, at its best and overextended into a saboteur
const FLIPS = [
  {
    best: { k: 'Alertness', q: 'Lets me realize early when something is wrong.' },
    rails: { k: 'Hyper-Vigilant', q: 'Constant scanning for what might possibly go wrong.' },
  },
  {
    best: { k: 'Care', q: 'Puts my loved ones at ease.' },
    rails: { k: 'Pleaser', q: 'Needing everyone to be happy with me, even if it costs me saying what I think.' },
  },
  {
    best: { k: 'Achiever', q: 'Always pushes me to do my best and find innovative ways to do better than anyone before me.' },
    rails: { k: 'Hyper-Achiever', q: 'My internal saboteurs can easily hijack this by tying my sense of worth to my output.' },
  },
  {
    best: { k: 'Intellection', q: 'Deep, patient thinking, pointed at ideas and at people.' },
    rails: { k: 'Hyper-Rational', q: 'I treat feelings like problems to be solved and can come across as distant.' },
  },
]

/* ---------------------------------------------------------------- page */
export default function Leadership() {
  const rootRef = useRef<HTMLDivElement>(null)
  const threadRef = useRef<SVGPathElement>(null)
  const [d, setD] = useState('')
  const [h, setH] = useState(0)
  const [rails, setRails] = useState(false)
  const [active, setActive] = useState<string>('thread')

  // the red thread: a path that passes through every section's knot
  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const build = () => {
      const r = root.getBoundingClientRect()
      const knots = Array.from(root.querySelectorAll<HTMLElement>('.lp-knot')).map((k) => {
        const b = k.getBoundingClientRect()
        return { x: b.left - r.left + b.width / 2, y: b.top - r.top + b.height / 2 }
      })
      if (!knots.length) return
      const sway = Math.min(56, root.clientWidth * 0.05)
      let p = `M ${knots[0].x} 0 L ${knots[0].x} ${knots[0].y}`
      for (let i = 1; i < knots.length; i++) {
        const a = knots[i - 1]
        const b = knots[i]
        const dir = i % 2 ? 1 : -1
        const dy = b.y - a.y
        p += ` C ${a.x + sway * dir} ${a.y + dy * 0.35}, ${b.x - sway * dir} ${b.y - dy * 0.35}, ${b.x} ${b.y}`
      }
      const last = knots[knots.length - 1]
      p += ` L ${last.x} ${root.scrollHeight}`
      setD(p)
      setH(root.scrollHeight)
    }
    build()
    const ro = new ResizeObserver(build)
    ro.observe(root)
    document.fonts?.ready.then(build)
    return () => ro.disconnect()
  }, [])

  // draw the thread with scroll, reveal blocks as they arrive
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
        scrollTrigger: { trigger: root, start: 'top 65%', end: 'bottom 65%', scrub: 0.6 },
      })
      gsap.utils.toArray<HTMLElement>('.lp-reveal').forEach((el) => {
        gsap.from(el, {
          opacity: 0,
          y: 28,
          duration: 1,
          ease: 'expo.out',
          scrollTrigger: { trigger: el, start: 'top 88%', once: true },
        })
      })
    }, root)
    ScrollTrigger.refresh()
    return () => ctx.revert()
  }, [d])

  // highlight the tab for the section in view
  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-45% 0px -50% 0px' },
    )
    NAV.forEach(([id]) => {
      const el = document.getElementById(id)
      if (el) io.observe(el)
    })
    return () => io.disconnect()
  }, [])

  // keep the active tab visible in the scrollable tab strip on phones
  useEffect(() => {
    const tab = document.querySelector<HTMLElement>('.lp-tabs a.is-on')
    const strip = tab?.parentElement
    if (tab && strip && strip.scrollWidth > strip.clientWidth) {
      strip.scrollTo({ left: tab.offsetLeft - strip.offsetLeft - 16, behavior: reducedMotion() ? 'auto' : 'smooth' })
    }
  }, [active])

  const go = (id: string) => (e: React.MouseEvent) => {
    e.preventDefault() // keep the #/engrg-3900 route in the URL
    document.getElementById(id)?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth' })
  }

  return (
    <div className="lp">
      <header className="lp-bar">
        <a className="tx-top__btn" href="#/">
          <span aria-hidden="true">←</span> Home
        </a>
        <nav className="lp-tabs" aria-label="ENGRG 3900 sections">
          {NAV.map(([id, label]) => (
            <a key={id} href={`#${id}`} onClick={go(id)} className={active === id ? 'is-on' : undefined}>
              {label}
            </a>
          ))}
        </nav>
        <span className="lp-bar__r">ENGRG 3900</span>
      </header>

      <section className="lp-hero" aria-labelledby="lp-title">
        <BinaryField />
        <div className="lp-hero__in">
          <p className="tx-kicker">ENGRG 3900 · Engineering Leadership · Cornell Selander Center</p>
          <h1 id="lp-title" className="lp-hero__title">
            One picture,
            <br />
            <em>taken from different angles.</em>
          </h1>
          <p className="lp-hero__lede">
            Over a semester of assessments, feedback and reflection, I expected to meet several slightly different
            people. Instead I kept finding the same one. This is where I stand in my leadership journey, in my own
            words.
          </p>
          <p className="lp-hero__by">Nick Lennon</p>
        </div>
        <span className="lp-hero__scroll" aria-hidden="true">Follow the thread ↓</span>
      </section>

      <div ref={rootRef} className="lp-body">
        <svg className="lp-thread" width="100%" height={h} aria-hidden="true">
          <path ref={threadRef} d={d} />
        </svg>

        {/* 01 ─ the red thread */}
        <section id="thread" className="lp-sec">
          <span className="lp-knot" aria-hidden="true">01</span>
          <div className="lp-sec__in">
            <p className="tx-kicker">The red thread</p>
            <Decode as="h2" className="lp-h2" text="Attention" />
            <ul className="lp-angles lp-reveal">
              {ANGLES.map((a) => (
                <li key={a.k}>
                  <span className="lp-angles__k">{a.k}</span>
                  <span className="lp-angles__q">“…{a.q}”</span>
                </li>
              ))}
            </ul>
            <blockquote className="lp-quote lp-reveal">
              <p>
                Read side by side, they feel less like disparate portraits and more like one picture taken from
                different angles. The red thread running through all of them is attention. I pay close, patient
                attention to ideas, to my work, and, especially when I am at my best, to <mark>people</mark>.
              </p>
            </blockquote>
          </div>
        </section>

        {/* 02 ─ strengths */}
        <section id="strengths" className="lp-sec">
          <span className="lp-knot" aria-hidden="true">02</span>
          <div className="lp-sec__in">
            <p className="tx-kicker">CliftonStrengths · top five</p>
            <Decode as="h2" className="lp-h2" text="A student of the world" />
            <p className="lp-p lp-reveal">
              Gallup says my strongest themes lie in strategic thinking and executing: I am an Achiever with
              Discipline, as well as a Learner who values Input and Intellection. Learner sits at the top.
            </p>
            <div className="lp-domains lp-reveal" role="list">
              {DOMAINS.map((dm) => (
                <div key={dm.name} className={`lp-domain${dm.items.length ? '' : ' is-empty'}`} role="listitem">
                  <span className="lp-domain__n">{dm.name}</span>
                  <span className="lp-domain__c">{dm.items.length}</span>
                  <span className="lp-domain__items">
                    {dm.items.length ? dm.items.map((it) => <b key={it}>{it}</b>) : <i>none in my top five</i>}
                  </span>
                </div>
              ))}
            </div>
            <p className="lp-aside lp-reveal">
              The biggest surprise: literally none of my top five falls in the relationship building domain. Yet every
              single story in my best-self feedback was about connection.
            </p>

            <div className="lp-stats lp-reveal">
              <div className="lp-stat">
                <span className="lp-stat__v">Top 10</span>
                <span className="lp-stat__l">
                  global placements on popular Beat Saber songs, a VR rhythm game with over 10 million players, at
                  the hardest difficulty, 2× speed, with invisible notes
                </span>
                <span className="lp-stat__tag">Achiever</span>
              </div>
              <div className="lp-stat">
                <span className="lp-stat__v">20 pages</span>
                <span className="lp-stat__l">
                  of a book every night before bed adds up to almost 30 books a year, without ever carving time out of
                  my day
                </span>
                <span className="lp-stat__tag">Discipline</span>
              </div>
            </div>
            <p className="lp-p lp-reveal">
              I always thought of my discipline as bordering on “lazy,” because my routines are so ingrained that I
              daydream through them. Reflecting on it, I realize it is about control, but not in the usual way:{' '}
              <em>
                I want to relinquish myself and let my mind wander without worrying about wasting time, so I frontload
                the effort by planning an optimal schedule and never thinking about it again.
              </em>
            </p>
          </div>
        </section>

        {/* 03 ─ reflected best self */}
        <section id="best-self" className="lp-sec">
          <span className="lp-knot" aria-hidden="true">03</span>
          <div className="lp-sec__in">
            <p className="tx-kicker">Reflected Best Self · feedback from family &amp; friends</p>
            <Decode as="h2" className="lp-h2" text="Others saw it first" />
            <p className="lp-p lp-reveal">
              I couldn’t predict what the people closest to me would say. I struggle to see myself as a kind person,
              and it feels a little strange when others describe me that way. But almost every story they told was
              about me making someone feel invited, comfortable and safe.
            </p>
            <ol className="lp-stories">
              {STORIES.map((s) => (
                <li key={s.n} className="lp-story lp-reveal">
                  <span className="tx-card__n">{s.n}</span>
                  <h3 className="lp-story__t">{s.title}</h3>
                  <p>{s.body}</p>
                </li>
              ))}
            </ol>
            <p className="lp-aside lp-reveal">
              I would have never come to this conclusion without outside help: I am at my best when I drop all
              pretense and try my best to build a connection.
            </p>

            <figure className="lp-portrait lp-reveal">
              <p className="tx-kicker">My best-self portrait</p>
              <blockquote>
                <p>At my best, I am the person who makes others feel welcome.</p>
                <p>
                  I am the person that someone could come to with a problem or worry that they feel like they could
                  never share, knowing that I would never abuse the trust they put in me.
                </p>
                <p>At my best, I am a person without grudges, judgement, or hate in my heart.</p>
                <p>I go the extra mile for people I know and complete strangers alike.</p>
                <p>My best self would never run away from a difficult situation just to make his life easier.</p>
              </blockquote>
            </figure>

            <ul className="lp-themes">
              {THEMES.map((t, i) => (
                <li key={t.k} className="lp-theme lp-reveal">
                  <span className="lp-theme__n">{['I', 'II', 'III'][i]}</span>
                  <h3>{t.k}</h3>
                  <p>{t.q}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 04 ─ inner critic */}
        <section id="off-the-rails" className={`lp-sec lp-rails${rails ? ' is-rails' : ''}`}>
          <span className="lp-knot" aria-hidden="true">04</span>
          <div className="lp-sec__in">
            <p className="tx-kicker">Positive Intelligence · inner critic</p>
            <Decode as="h2" className="lp-h2" text="Off the rails" />
            <p className="lp-p lp-reveal">
              My saboteurs were hard to recognize as harmful, because they are just the overextended versions of what
              people value most in me. They disguise themselves as protection mechanisms or positive drives, and they
              are very good at making themselves feel necessary, so I call them, on the whole, the{' '}
              <strong>Linchpin</strong>, or LP for short.
            </p>

            <div className="lp-switch lp-reveal">
              <span id="lp-switch-l">Show me</span>
              <button
                type="button"
                role="switch"
                aria-checked={rails}
                aria-labelledby="lp-switch-l"
                className="lp-switch__btn"
                onClick={() => setRails((v) => !v)}
              >
                <span className={rails ? '' : 'is-on'}>At my best</span>
                <span className={rails ? 'is-on' : ''}>Overextended</span>
              </button>
            </div>

            <ul className="lp-flips">
              {FLIPS.map((f) => (
                <li key={f.best.k} className="lp-flip lp-reveal">
                  <div className="lp-flip__in">
                    <div className="lp-flip__face lp-flip__face--best" aria-hidden={rails}>
                      <span className="lp-flip__k">Strength</span>
                      <h3>{f.best.k}</h3>
                      <p>{f.best.q}</p>
                    </div>
                    <div className="lp-flip__face lp-flip__face--rails" aria-hidden={!rails}>
                      <span className="lp-flip__k">Saboteur</span>
                      <h3>{f.rails.k}</h3>
                      <p>{f.rails.q}</p>
                    </div>
                  </div>
                </li>
              ))}
            </ul>

            <div className="lp-gauge lp-reveal" aria-label="Too little, sweet spot, too much">
              <div className="lp-gauge__bar">
                <span>Too little</span>
                <span className="is-sweet">The sweet spot</span>
                <span>Too much</span>
              </div>
              <p className="lp-gauge__q">
                “The common thread connecting when my strengths shine versus cause me dysfunction is the degree to
                which I am applying them. The sweet spot is right in the middle, where my strengths work
                synergistically and no single one overpowers the rest.”
              </p>
            </div>

            <div className="lp-split">
              <div className="lp-card lp-reveal">
                <span className="lp-flip__k">When LP gets loud</span>
                <p>
                  As a lifelong competitive runner, there has never been a race where I didn’t hear an irritating voice
                  in my head while staring at the person just in front of me. So I decided it would be easier to train
                  to the point I would never look at the back of another person’s head during a race.
                </p>
                <p>
                  During Covid lockdown I replayed one six-minute Beat Saber song for fifteen hours straight until I
                  had a perfect run, then got sick for four days. I always thought this was my superpower. In reality
                  it was the basement I reached by overapplying my desire to achieve.
                </p>
              </div>
              <div className="lp-card lp-card--warn lp-reveal">
                <span className="lp-flip__k">My warning sign</span>
                <p className="lp-card__big">Two skipped meals.</p>
                <p>
                  If I ever skip two or more meals while working on something competitive, be it a game, sport or
                  hackathon, I have left the realm of productivity and entered the realm of obsession.
                </p>
                <span className="lp-flip__k">How I get back</span>
                <ul className="lp-resets">
                  <li>Time with friends &amp; loved ones</li>
                  <li>Regular breaks</li>
                  <li>Time in nature</li>
                </ul>
              </div>
            </div>

            <Placeholder title="My inner champion">
              The PQ work above covers my saboteurs. Add what I learned about my Sage / inner champion: which
              powers I lean on, and a moment I used them to quiet LP.
            </Placeholder>
          </div>
        </section>

        {/* 05 ─ values & type */}
        <section id="values" className="lp-sec">
          <span className="lp-knot" aria-hidden="true">05</span>
          <div className="lp-sec__in">
            <p className="tx-kicker">Core values · personality typing</p>
            <Decode as="h2" className="lp-h2" text="What I stand on" />
            <div className="lp-values lp-reveal">
              <div className="lp-value">
                <span className="lp-flip__k">Core value</span>
                <h3>Peace</h3>
                <p>
                  Achiever is the strength I identify with most, in spite of it being a source of incongruence and
                  conflict with my core value of peace.
                </p>
              </div>
              <Placeholder title="My other core values">
                List the rest of my core values from the values exercise, with a line on what each one looks like in
                practice.
              </Placeholder>
            </div>
            <Placeholder title="Personality typing">
              Add my type from the class assessment (for example Myers-Briggs, Enneagram or DISC), what it says about
              how I lead, and where it did or didn’t fit me.
            </Placeholder>
          </div>
        </section>

        {/* 06 ─ coaching & team */}
        <section id="together" className="lp-sec">
          <span className="lp-knot" aria-hidden="true">06</span>
          <div className="lp-sec__in">
            <p className="tx-kicker">Coaching · Quest team · collaboration</p>
            <Decode as="h2" className="lp-h2" text="Leading with others" />
            <div className="lp-card lp-reveal">
              <span className="lp-flip__k">What I brought into coaching</span>
              <p className="lp-card__big">
                Notice when I am letting my strengths turn into weaknesses, and become more comfortable acting
                abrasively when I feel it is needed.
              </p>
            </div>
            <div className="lp-grid2">
              <Placeholder title="Discoveries from coaching">
                What came out of my coaching sessions: a reframe, an experiment I tried, or a habit I’m building.
              </Placeholder>
              <Placeholder title="Feedback from my Quest team">
                What my Quest teammates said about working with me, and what I’m doing with it.
              </Placeholder>
              <Placeholder title="Collaboration tools & experiences">
                The collaboration tools from class that stuck with me, and a team moment where I used one.
              </Placeholder>
            </div>
          </div>
        </section>

        {/* 07 ─ next */}
        <section id="next" className="lp-sec lp-sec--last">
          <span className="lp-knot" aria-hidden="true">07</span>
          <div className="lp-sec__in">
            <p className="tx-kicker">Where I’m headed</p>
            <Decode as="h2" className="lp-h2" text="Who I choose to be" />
            <blockquote className="lp-quote lp-quote--big lp-reveal">
              <p>
                A goal of mine is to one day be able to feel comfortable being 100% authentic, and actually be excited
                to share that with the world and other people (maybe even strangers).
              </p>
            </blockquote>
            <p className="lp-p lp-reveal">
              These exercises have helped me a lot in determining what I would like to become, and who I will choose
              to be, both as a leader and as a human.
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
