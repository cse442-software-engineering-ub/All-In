import { useParams, Link } from 'react-router-dom'
import { games } from '../data/mockData.js'

// Stub for each game. Real game results must come from PHP, not React.
export default function GamePage() {
  const { gameId } = useParams()
  const game = games.find((g) => g.id === gameId)

  if (!game) {
    return (
      <div className="page">
        <h1 className="page-title">Game not found</h1>
        <Link to="/" className="btn btn-gold btn-small">Back to lobby</Link>
      </div>
    )
  }

  return (
    <div className="page">
      <div className={`game-hero game-tile--${game.theme}`}>
        <span className="game-icon game-icon--big" aria-hidden="true">{game.icon}</span>
      </div>
      <h1 className="page-title">{game.name}</h1>
      <p className="page-text">This game isn't built yet.</p>
      <Link to="/" className="btn btn-gold btn-small">Back to lobby</Link>
    </div>
  )
}
