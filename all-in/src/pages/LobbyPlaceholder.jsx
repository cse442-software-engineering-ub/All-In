import { Link } from 'react-router-dom'
import './CoinFlip.css'

// TEMPORARY: stands in for the homepage so "Back to lobby" has somewhere to go.
// Delete this file when this branch is merged with the homepage branch.
export default function LobbyPlaceholder() {
  return (
    <div className="cf-screen cf-lobby">
      <h1 className="cf-lobby-title">Lobby</h1>
      <p className="cf-lobby-text">The homepage is built on a separate branch.</p>
      <Link to="/games/coin-flip" className="cf-btn cf-btn-gold">Play Coin Flip</Link>
    </div>
  )
}
