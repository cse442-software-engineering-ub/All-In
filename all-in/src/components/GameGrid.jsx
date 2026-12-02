import { useState } from 'react'
import { Link } from 'react-router-dom'
import { games, gamePath } from '../data/mockData.js'
import { GAME_ART } from '../data/gameArt.js'
import { HowToPlayBox } from './HowToPlay.jsx'

export default function GameGrid() {
  // The game whose "How to play" box is open, from a card's ? button (card 89)
  const [howTo, setHowTo] = useState(null)

  return (
    <section className="home-games" aria-labelledby="home-games-title">
      <h2 id="home-games-title" className="section-title">Featured Games</h2>
      <div className="game-grid">
        {games.filter((g) => g.featured).map((game) => (
          // The ? sits beside the card's link, not inside it, so pressing it
          // doesn't open the game
          <div key={game.id} className="game-card">
            <Link id={`home_game_${game.id}`} to={gamePath(game)} className={`game-tile game-tile--${game.theme}`}>
              {GAME_ART[game.id] ? (
                <img className="game-tile-art" src={GAME_ART[game.id]} alt="" />
              ) : (
                <span className="game-icon" aria-hidden="true">{game.icon}</span>
              )}
              <span className="game-name">{game.name}</span>
            </Link>
            <button
              id={`howto_q_${game.id}`}
              type="button"
              className="howto-q"
              aria-label={`How to play ${game.name}`}
              onClick={() => setHowTo(game.id)}
            >
              ?
            </button>
          </div>
        ))}
      </div>
      {howTo && <HowToPlayBox gameId={howTo} onClose={() => setHowTo(null)} />}
    </section>
  )
}
