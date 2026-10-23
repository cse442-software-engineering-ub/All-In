import { Link } from 'react-router-dom'
import './Placeholder.css'

// "Work in progress" page for every link whose page isn't built yet (and
// any address that doesn't match a page), so nothing opens blank. `title`
// names the page, `message` replaces the default line, and `back` is where
// the button returns to (Home by default).
export default function Placeholder({
  title,
  message = "We're still building this page. Check back soon.",
  back = { to: '/home', label: 'Back to home' },
}) {
  return (
    <div id="wip_page" className="wip">
      <section className="wip-card" aria-labelledby="wip_title">
        <span className="wip-icon" aria-hidden="true">🚧</span>
        <p className="wip-badge">Work in progress</p>
        <h1 id="wip_title" className="wip-title">{title}</h1>
        <p id="wip_text" className="wip-text">{message}</p>
        <Link id="wip_back" to={back.to} className="wip-back">
          <span aria-hidden="true">←</span> {back.label}
        </Link>
      </section>
    </div>
  )
}