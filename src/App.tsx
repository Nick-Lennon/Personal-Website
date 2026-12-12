import { useEffect, useState } from 'react'
import TransmissionHero from './TransmissionHero'
import Leadership from './Leadership'

// Hash routes keep the site a single static page, so it works on GitHub Pages with no server rewrites.
export const ROUTE_ENGRG = '#/engrg-3900'

const current = () => (window.location.hash.startsWith(ROUTE_ENGRG) ? 'engrg' : 'home')

export default function App() {
  const [route, setRoute] = useState(current)
  useEffect(() => {
    const onHash = () => {
      const next = current()
      setRoute((prev) => {
        if (prev !== next) window.scrollTo(0, 0)
        return next
      })
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])
  useEffect(() => {
    document.title = route === 'engrg' ? 'ENGRG 3900 · Nick Lennon' : 'Nick Lennon'
  }, [route])
  return route === 'engrg' ? <Leadership /> : <TransmissionHero />
}
