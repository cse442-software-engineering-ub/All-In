import { Link } from 'react-router-dom'
import './HomePage.css'

// Temporary page for links whose page isn't built yet. `back` is where the
// button returns to (Home by default).
export default function Placeholder({ title, back = { to: '/home', label: 'Back to home' } }) {
  return (
    <div className="home page">
      <h1 className="page-title">{title}</h1>
      <p className="page-text">This page isn't built yet.</p>
      <Link to={back.to} className="btn btn-gold btn-small">{back.label}</Link>
    </div>
  )
}
