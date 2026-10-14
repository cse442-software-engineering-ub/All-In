import { Link } from 'react-router-dom'
import { games, gamePath } from '../data/mockData.js'
import { GAME_ART } from '../data/gameArt.js'

export default function RecentlyPlayed({ recent }) {
  const game = recent && games.find((g) => g.id === recent.gameId)
  const art = game && GAME_ART[game.id]

  return (
    <section className="card recent">
      <h2 className="card-title">Recently Played</h2>
      {recent ? (
        <Link to={game ? gamePath(game) : `/games/${recent.gameId}`} className="recent-game">
          {art ? (
            <img className="recent-art" src={art} alt="" />
          ) : (
            <span className="recent-icon" aria-hidden="true">{game?.icon ?? '🎮'}</span>
          )}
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