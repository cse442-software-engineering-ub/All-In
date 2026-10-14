import casinoScene from '../assets/lobby/casino-scene.svg'

// The casino table scene from the Game Selection lobby, framed by a row of
// marquee lights. The Home page lays the welcome text over its left side.
// The scene comes in through an import so a missing file is a build error.
export default function HeroBanner({ children }) {
  return (
    <section className="hero-banner" style={{ '--scene-bg': `url(${casinoScene})` }}>
      <span className="hero-lights" aria-hidden="true" />
      {children}
    </section>
  )
}