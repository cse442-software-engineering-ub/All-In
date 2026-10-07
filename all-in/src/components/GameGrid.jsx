import { Link } from 'react-router-dom'
import { games, gamePath } from '../data/mockData.js'

export default function GameGrid() {
  return (
    <section className="game-grid" aria-label="Games">
      {games.filter((g) => g.featured).map((game) => (
        <Link key={game.id} to={gamePath(game)} className={`game-tile game-tile--${game.theme}`}>
          <span className="game-icon" aria-hidden="true">{game.icon}</span>
          <span className="game-name">{game.name}</span>
        </Link>
      ))}
    </section>
  )
}
