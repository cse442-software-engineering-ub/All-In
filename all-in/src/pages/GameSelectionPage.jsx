import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { games, gamePath } from '../data/mockData.js'
import './GameSelectionPage.css'

// Game Selection menu: every game in one grid, each card opens that game.
// Uses the same game list as the home page grid (src/data/mockData.js), so a
// new game only has to be added in one place. Games without their own page
// yet open the "coming soon" stub at /games/:gameId.
export default function GameSelectionPage() {
  const { loggedIn } = useAuth()

  // Games are for signed-in players; send everyone else to log in first.
  if (!loggedIn) return <Navigate to="/login" replace />

  return (
    <div className="game-select">
      <div className="game-select-inner">
        <header className="game-select-header">
          <h1 className="game-select-title">Choose your game</h1>
          <p className="game-select-subtitle">
            {games.length} games · virtual chips only
          </p>
        </header>

        {/* --game-count lets the desktop layout put every card in one row */}
        <ul
          className="game-grid"
          aria-label="Games"
          style={{ '--game-count': games.length }}
        >
          {games.map((game) => (
            <li key={game.id} className="game-grid-item">
              <Link
                to={gamePath(game)}
                className={`game-card game-card--${game.theme}`}
                aria-label={`Play ${game.name}`}
              >
                <span className="game-card-art" aria-hidden="true">
                  <span className="game-card-icon">{game.icon}</span>
                </span>
                <span className="game-card-name">{game.name}</span>
                <span className="game-card-play" aria-hidden="true">
                  Play
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}