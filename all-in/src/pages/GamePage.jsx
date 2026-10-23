import { useParams } from 'react-router-dom'
import { games } from '../data/mockData.js'
import Placeholder from './Placeholder.jsx'

const BACK_TO_GAMES = { to: '/games', label: 'Back to games' }

// Stub for each game that isn't built yet. Real game results must come from
// PHP, not React.
export default function GamePage() {
  const { gameId } = useParams()
  const game = games.find((g) => g.id === gameId)

  if (!game) {
    return (
      <Placeholder
        title="Game not found"
        message="We couldn't find that game. Pick one from the game list."
        back={BACK_TO_GAMES}
      />
    )
  }

  return (
    <Placeholder
      title={game.name}
      message={`${game.name} isn't built yet. We're working on it, so check back soon.`}
      back={BACK_TO_GAMES}
    />
  )
}