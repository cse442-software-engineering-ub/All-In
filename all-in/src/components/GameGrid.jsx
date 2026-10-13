import { Link } from 'react-router-dom'
import { games, gamePath } from '../data/mockData.js'
import { GAME_ART } from '../data/gameArt.js'

export default function GameGrid() {
  return (
    <section className="home-games" aria-labelledby="home-games-title">
      <h2 id="home-games-title" className="section-title">Featured Games</h2>
      <div className="game-grid">
        {games.filter((g) => g.featured).map((game) => (
          <Link key={game.id} to={gamePath(game)} className={`game-tile game-tile--${game.theme}`}>
            {GAME_ART[game.id] ? (
              <img className="game-tile-art" src={GAME_ART[game.id]} alt="" />
            ) : (
              <span className="game-icon" aria-hidden="true">{game.icon}</span>
            )}
            <span className="game-name">{game.name}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}