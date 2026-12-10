// Placeholder projects: replace each entry with a real project.
const PROJECTS = [
  {
    title: '[Project one]',
    blurb: '[One or two sentences: the problem, what you built, and the result.]',
    tags: ['[Language]', '[Framework]', '[Tool]'],
    href: '#',
  },
  {
    title: '[Project two]',
    blurb: '[One or two sentences: the problem, what you built, and the result.]',
    tags: ['[Language]', '[Framework]'],
    href: '#',
  },
  {
    title: '[Project three]',
    blurb: '[One or two sentences: the problem, what you built, and the result.]',
    tags: ['[Language]', '[Tool]'],
    href: '#',
  },
]

export default function FeaturedProjects() {
  return (
    <section id="projects" className="tx-projects" aria-labelledby="projects-title">
      <p className="tx-kicker">Selected work</p>
      <h2 id="projects-title" className="tx-projects__title">Featured projects</h2>
      <ul className="tx-projects__grid">
        {PROJECTS.map((p, i) => (
          <li key={i} className="tx-card">
            <span className="tx-card__n">{String(i + 1).padStart(2, '0')}</span>
            <h3 className="tx-card__title">{p.title}</h3>
            <p className="tx-card__blurb">{p.blurb}</p>
            <ul className="tx-card__tags">
              {p.tags.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
            <a className="tx-card__link" href={p.href}>
              View project <span aria-hidden="true">→</span>
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
