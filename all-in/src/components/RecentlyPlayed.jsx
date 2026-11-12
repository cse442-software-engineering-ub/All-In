import { Link } from 'react-router-dom'
import { games, gamePath } from '../data/mockData.js'
import { GAME_ART } from '../data/gameArt.js'

// gameHistory keys that differ from the game's id in mockData
const GAME_IDS = { coinFlip: 'coin-flip' }

function lastPlayedText(daysAgo) {
  if (daysAgo === 0) return 'Last played today'
  if (daysAgo === 1) return 'Last played yesterday'
  return `Last played ${daysAgo} days ago`
}

// recent comes from getRecentGame.php (card 177): undefined while loading,
// 'error' if the request failed, null before the first play, otherwise
// { game, playedAt, daysAgo }.
export default function RecentlyPlayed({ recent }) {
  const game = recent && recent !== 'error' && games.find((g) => g.id === (GAME_IDS[recent.game] ?? recent.game))

  let message = null
  if (recent === undefined) message = 'Loading…'
  else if (recent === 'error' || (recent && !game)) message = "Couldn't load your last game"
  else if (recent === null) message = 'Play a game to see it here'

  return (
    <section className="card recent">
      <h2 className="card-title">Recently Played</h2>
      {message ? (
        <span id="home_recent_time" className="recent-time">{message}</span>
      ) : (
        <Link to={gamePath(game)} className="recent-game">
          {GAME_ART[game.id] ? (
            <img className="recent-art" src={GAME_ART[game.id]} alt="" />
          ) : (
            <span className="recent-icon" aria-hidden="true">{game.icon}</span>
          )}
          <span className="recent-text">
            <span id="home_recent_name" className="recent-name">{game.name}</span>
            <span id="home_recent_time" className="recent-time">{lastPlayedText(recent.daysAgo)}</span>
          </span>
        </Link>
      )}
    </section>
  )
}
