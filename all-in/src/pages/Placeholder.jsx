import { Link } from 'react-router-dom'

// Temporary page for nav items that aren't built yet.
export default function Placeholder({ title }) {
  return (
    <div className="page">
      <h1 className="page-title">{title}</h1>
      <p className="page-text">This page isn't built yet.</p>
      <Link to="/" className="btn btn-gold btn-small">Back to lobby</Link>
    </div>
  )
}
