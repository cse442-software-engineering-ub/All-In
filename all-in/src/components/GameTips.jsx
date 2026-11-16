import { useEffect, useState } from 'react'
import { useBalance } from '../context/BalanceContext.jsx'
import { getGameStats } from '../api/stats.js'
import { summarizeGames } from '../utils/gameStats.js'
import { STRATEGIES } from '../data/strategies.js'
import { STATS_KEYS, tipFor } from '../utils/gameTips.js'
import './GameTips.css'

// Quiet tip line under a game's title (card 201): the player's own stats for
// this game and one tip. It reloads the stats from getGameStats.php when the
// balance changes (every game refreshes the balance after a play), but the
// tip only changes when the player's situation does (a streak, being far
// down) or when they press Next. The player can hide it; that choice is kept
// in this browser. Poker plays aren't saved, so Poker only shows its fixed
// tips. Fails quietly: with no stats it still shows a tip.

const HIDE_KEY = 'allin.gameTipsHidden'

function readHidden() {
  try {
    return localStorage.getItem(HIDE_KEY) === '1'
  } catch {
    return false
  }
}

function saveHidden(hidden) {
  try {
    if (hidden) localStorage.setItem(HIDE_KEY, '1')
    else localStorage.removeItem(HIDE_KEY)
  } catch {
    // private window or blocked storage: it just isn't remembered
  }
}

export default function GameTips({ gameId }) {
  const { balance } = useBalance()
  const [summary, setSummary] = useState(null)
  const [skip, setSkip] = useState(0)
  const [hidden, setHidden] = useState(readHidden)
  const strategy = STRATEGIES.find((s) => s.gameId === gameId)
  const key = STATS_KEYS[gameId]

  useEffect(() => {
    if (!key || balance === null || hidden) return undefined
    let ignore = false
    const t = setTimeout(() => {
      getGameStats()
        .then((res) => {
          if (ignore) return
          setSummary(summarizeGames(res.gameHistory).find((g) => g.key === key) ?? null)
        })
        .catch(() => {})
    }, 600)
    return () => {
      ignore = true
      clearTimeout(t)
    }
  }, [balance, key, hidden])

  function toggle(next) {
    setHidden(next)
    saveHidden(next)
  }

  if (hidden) {
    return (
      <button type="button" id="game_tips_show" className="game-tips-show" onClick={() => toggle(false)}>
        <span aria-hidden="true">💡</span> Show tips
      </button>
    )
  }

  const { stats, tip, tone } = tipFor(gameId, summary, strategy, 0, skip)

  return (
    <aside id="game_tips" className={`game-tips is-${tone}`} aria-label={`${strategy?.name ?? 'Game'} tips`}>
      <span className="game-tips-icon" aria-hidden="true">💡</span>
      <div className="game-tips-body">
        <p className="game-tips-text">{tip}</p>
        {stats && <p className="game-tips-stats">{stats}</p>}
      </div>
      <div className="game-tips-actions">
        <button type="button" className="game-tips-btn" onClick={() => setSkip((n) => n + 1)} aria-label="Show another tip" title="Another tip">
          ›
        </button>
        <button type="button" className="game-tips-btn" onClick={() => toggle(true)} aria-label="Hide tips" title="Hide tips">
          ×
        </button>
      </div>
    </aside>
  )
}
