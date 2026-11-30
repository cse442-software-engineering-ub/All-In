import { useEffect, useState } from 'react'
import { useBalance } from '../context/BalanceContext.jsx'
import { getBlackjackHabits, getGameStats } from '../api/stats.js'
import { summarizeGames } from '../utils/gameStats.js'
import { STRATEGIES } from '../data/strategies.js'
import { STATS_KEYS, allGamesSummary, tipFor } from '../utils/gameTips.js'
import './GameTips.css'

// Quiet tip line under a game's title (card 201): the player's own stats for
// this game and one tip. It reloads the stats from getGameStats.php when the
// balance changes (every game refreshes the balance after a play), but the
// tip only changes when the player's situation does (a streak, being far
// down) or when they press Next. Every game opens with the tips closed, as a
// small "Show tips" button; × closes them again. Poker plays aren't saved, so
// Poker's tip uses the player's results across all games (card 238). Fails quietly: with no stats it still shows a tip.

export default function GameTips({ gameId }) {
  const { balance } = useBalance()
  const [summary, setSummary] = useState(null)
  const [habits, setHabits] = useState(null)
  const [skip, setSkip] = useState(0)
  const [hidden, setHidden] = useState(true)
  const strategy = STRATEGIES.find((s) => s.gameId === gameId)
  const key = STATS_KEYS[gameId]

  useEffect(() => {
    if (key === undefined || balance === null || hidden) return undefined
    let ignore = false
    const t = setTimeout(() => {
      getGameStats()
        .then((res) => {
          if (ignore) return
          const games = summarizeGames(res.gameHistory)
          // Poker (key null) isn't saved per player: its tip uses all games
          setSummary(key === null ? allGamesSummary(games) : games.find((g) => g.key === key) ?? null)
        })
        .catch(() => {})
      // Blackjack also looks at the player's moves (getBlackjackHabits.php)
      if (gameId === 'blackjack') {
        getBlackjackHabits()
          .then((res) => { if (!ignore) setHabits(res.habits ?? null) })
          .catch(() => {})
      }
    }, 600)
    return () => {
      ignore = true
      clearTimeout(t)
    }
  }, [balance, key, hidden, gameId])

  if (hidden) {
    return (
      <button type="button" id="game_tips_show" className="game-tips-show" onClick={() => setHidden(false)}>
        <span aria-hidden="true">💡</span> Show tips
      </button>
    )
  }

  const { stats, tip, tone, reason } = tipFor(gameId, summary, strategy, 0, skip, habits)

  return (
    <aside id="game_tips" className={`game-tips is-${tone}`} aria-label={`${strategy?.name ?? 'Game'} tips`}>
      <span className="game-tips-icon" aria-hidden="true">💡</span>
      <div className="game-tips-body">
        <p className="game-tips-text">{tip}</p>
        {stats && <p className="game-tips-stats">{reason ? `Based on: ${reason}` : stats}</p>}
      </div>
      <div className="game-tips-actions">
        <button type="button" className="game-tips-btn" onClick={() => setSkip((n) => n + 1)} aria-label="Show another tip" title="Another tip">
          ›
        </button>
        <button type="button" className="game-tips-btn" onClick={() => setHidden(true)} aria-label="Hide tips" title="Hide tips">
          ×
        </button>
      </div>
    </aside>
  )
}
