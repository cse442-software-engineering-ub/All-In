import { Link } from 'react-router-dom'
import { useUser } from '../context/UserContext.jsx'

export default function RecentlyPlayed() {
  const { user } = useUser()
  const recent = user.recentlyPlayed

  return (
    <section className="card recent">
      <h2 className="card-title">Recently Played</h2>
      {recent ? (
        <Link to={`/games/${recent.gameId}`} className="recent-game">
          <span className="recent-icon" aria-hidden="true">🪙</span>
          <span className="recent-text">
            <span className="recent-name">{recent.name}</span>
            <span className="recent-time">Last played {recent.lastPlayed}</span>
          </span>
        </Link>
      ) : (
        <span className="recent-time">Play a game to see it here</span>
      )}
    </section>
  )
}
