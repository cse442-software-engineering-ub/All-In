// Placeholder art made with CSS. To use a real image, drop it in
// /public (e.g. public/hero.jpg) and set it as the background-image
// of .hero-banner in pages/HomePage.css.
export default function HeroBanner() {
  return (
    <div className="hero-banner" role="img" aria-label="Casino lobby">
      <div className="hero-glow hero-glow--pink" />
      <div className="hero-glow hero-glow--blue" />
      <div className="hero-arches">
        <span /><span /><span /><span />
      </div>
    </div>
  )
}
