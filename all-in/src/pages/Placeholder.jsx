import { Link } from 'react-router-dom'
import './HomePage.css'

// Temporary page for nav items that aren't built yet.
export default function Placeholder({ title }) {
  return (
    <div className="home page">
      <h1 className="page-title">{title}</h1>
      <p className="page-text">This page isn't built yet.</p>
      <Link to="/home" className="btn btn-gold btn-small">Back to home</Link>
    </div>
  )
}
