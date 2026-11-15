import { useEffect, useRef, useState } from 'react'
import { useBalance } from '../context/BalanceContext.jsx'
import { getGameStats } from '../api/stats.js'
import { summarizeGames } from '../utils/gameStats.js'
import { STRATEGIES } from '../data/strategies.js'
import { STATS_KEYS, tipFor } from '../utils/gameTips.js'
import './GameTips.css'

// Live tip bar under a game's title (card 201): the player's own stats for
// this game and one tip that changes with them. It reloads the stats from
// getGameStats.php whenever the balance changes (every game refreshes the
// balance after a play), so the tip follows each result. Poker plays aren't
// saved, so Poker only shows its fixed tips. Fails quietly: with no stats it
// still shows a tip.

export default function GameTips({ gameId }) {
  const { balance } = useBalance()
  const [summary, setSummary] = useState(null)
  const [plays, setPlays] = useState(0)
  const [skip, setSkip] = useState(0)
  const first = useRef(true)
  const strategy = STRATEGIES.find((s) => s.gameId === gameId)
  const key = STATS_KEYS[gameId]

  useEffect(() => {
    if (!key || balance === null) return undefined
    let ignore = false
    const t = setTimeout(() => {
      getGameStats()
        .then((res) => {
          if (ignore) return
          setSummary(summarizeGames(res.gameHistory).find((g) => g.key === key) ?? null)
          if (!first.current) setPlays((n) => n + 1)
          first.current = false
          setSkip(0) // a new result: show the tip for it again
        })
        .catch(() => {})
    }, 300)
    return () => {
      ignore = true
      clearTimeout(t)
    }
  }, [balance, key])

  const { stats, tip, tone } = tipFor(gameId, summary, strategy, plays, skip)

  return (
    <aside id="game_tips" className={`game-tips is-${tone}`} aria-label={`${strategy?.name ?? 'Game'} tips`}>
      <span className="game-tips-icon" aria-hidden="true">💡</span>
      <div className="game-tips-body">
        {stats && <p className="game-tips-stats">Your {strategy?.name}: {stats}</p>}
        <p className="game-tips-text" aria-live="polite">{tip}</p>
      </div>
      <button type="button" className="game-tips-next" onClick={() => setSkip((n) => n + 1)} aria-label="Show another tip">
        Next tip
      </button>
    </aside>
  )
}
