// Picks the tip for a game (card 201), shown in the game's tip bar and under
// Personalized Strategies on Statistics. Card 238: the tip is always one of
// the game's fixed tips (src/data/strategies.js, word for word); the
// player's own stats (src/utils/gameStats.js) only decide which one fits
// them best: a losing run, raising the bet after a loss, big bets for their
// balance, being up or down. Blackjack also looks at their moves
// (getBlackjackHabits.php). Pure functions, no React.

// Game page id -> the key the server saves plays under (gameHistory.php)
export const STATS_KEYS = {
  'coin-flip': 'coinFlip',
  slots: 'slots',
  blackjack: 'blackjack',
  roulette: 'roulette',
  poker: null, // poker plays aren't saved to gameHistory
}

const coins = (n) => Math.abs(n).toLocaleString('en-US')

// How many of the newest plays in a row had the same result
export function currentStreak(history) {
  if (!history.length) return { result: null, length: 0 }
  const result = history[0].result
  let length = 0
  while (length < history.length && history[length].result === result) length++
  return { result, length }
}

// Patterns in the newest plays (newest first): how many times the bet went
// up (or at least doubled) right after a loss, and the average bet as a
// share of the balance before it (null without enough saved balances).
export function betPatterns(history) {
  let raisedAfterLoss = 0
  let doubledAfterLoss = 0
  for (let i = 0; i + 1 < history.length; i++) {
    const before = history[i + 1]
    const after = history[i]
    if (before.result !== 'loss' || !(before.bet > 0)) continue
    if (after.bet > before.bet) raisedAfterLoss++
    if (after.bet >= before.bet * 2) doubledAfterLoss++
  }
  const shares = history
    .slice(0, 10)
    .filter((e) => e.bet > 0 && e.balanceAfter !== null && e.balanceAfter - e.amount > 0)
    .map((e) => e.bet / (e.balanceAfter - e.amount))
  return {
    raisedAfterLoss,
    doubledAfterLoss,
    betShare: shares.length >= 3 ? shares.reduce((a, b) => a + b, 0) / shares.length : null,
  }
}

// Blackjack: which tip (its index in strategies.js) fixes each mistake key
// from api/gameLogic/blackjackHabits.php
const HABIT_TIP = {
  hitHard17: 1, standLow: 1, standSoft: 1,
  hitVsWeak: 2,
  standVsStrong: 3,
  missedDouble: 4, badDouble: 4,
  other: 5,
  missedSplit: 6,
  splitTens: 7, otherPair: 7,
  insurance: 9,
}
// a mistake that shows up at least this often in the last 50 moves picks the tip
const HABIT_MIN = 2

// " · Best move 82%" after the Blackjack stats, once there are a few moves
function habitStats(habits) {
  const m = habits?.recentDecisions ?? 0
  return m >= 5 ? ` · Best move ${Math.round((habits.recentBest / m) * 100)}%` : ''
}

// Which fixed tip fits this player: { index, tone }. index is the tip's
// position in that game's tips list in strategies.js.
function pickTip(gameId, summary, habits) {
  const n = summary.wins + summary.losses
  const rate = summary.wins / n
  const net = summary.net
  const streak = currentStreak(summary.history)
  const pattern = betPatterns(summary.history)
  const losing = (len) => streak.result === 'loss' && streak.length >= len

  if (gameId === 'slots') {
    if (pattern.raisedAfterLoss >= 3) return { index: 5, tone: 'warn' } // raising after a losing spin
    if (losing(25)) return { index: 6, tone: 'warn' } // long run without a win
    if (summary.history.some((e) => e.bet > 0 && e.amount === e.bet * 9)) return { index: 2, tone: 'good' } // hit 7-7-7
    if (net < 0 && n >= 10) return { index: 4, tone: 'warn' } // pays back about 18%
    return { index: 3, tone: 'neutral' } // 1 spin in 25
  }

  if (gameId === 'coin-flip') {
    if (pattern.doubledAfterLoss >= 2) return { index: 2, tone: 'warn' } // doubling after a loss
    if (pattern.betShare !== null && pattern.betShare >= 0.25) return { index: 5, tone: 'warn' } // big bets
    if (losing(3)) return { index: 1, tone: 'warn' } // how often streaks happen
    if (net > 0) return { index: 3, tone: 'good' } // up: normal swing
    if (net < 0) return { index: 4, tone: 'neutral' } // down: flips don't owe you
    return { index: 0, tone: 'neutral' }
  }

  if (gameId === 'roulette') {
    if (n >= 10 && rate < 0.3) return { index: 4, tone: 'warn' } // mostly single numbers
    if (losing(5)) return { index: 5, tone: 'warn' } // the wheel has no memory
    if (summary.history.some((e) => e.bet > 0 && e.amount === e.bet * 35)) return { index: 2, tone: 'neutral' } // hit a number
    if (net < 0 && n >= 10) return { index: 3, tone: 'warn' } // 2.7% house edge
    return { index: 1, tone: 'neutral' } // 18 in 37
  }

  if (gameId === 'blackjack') {
    const top = habits?.mistakes?.[0]
    if (top && top.count >= HABIT_MIN && HABIT_TIP[top.key] !== undefined) {
      return { index: HABIT_TIP[top.key], tone: 'warn' }
    }
    if (net < 0 && n >= 5) return { index: 10, tone: 'warn' } // where most coins go
    return { index: 0, tone: 'neutral' }
  }

  return null
}

// Returns { stats: 'text' | null, tip: 'text', tone: 'neutral' | 'warn' | 'good' }.
// summary: this game's row from summarizeGames() (or null), strategy: its
// entry in STRATEGIES, plays: how many plays this visit (rotates the fixed
// tips), skip: how many times "Next tip" was pressed since the last play
// (steps through the fixed tips instead of the picked one), habits:
// Blackjack only, getBlackjackHabits.php's `habits` (or null).
export function tipFor(gameId, summary, strategy, plays = 0, skip = 0, habits = null) {
  const fixed = strategy?.tips ?? []
  const rotate = fixed.length ? fixed[plays % fixed.length] : ''
  const played = summary ? summary.wins + summary.losses : 0

  if (!summary || played === 0) {
    // the fixed tips one by one, from the first
    const tip = fixed.length ? fixed[(plays + skip) % fixed.length] : ''
    return { stats: null, tip, tone: 'neutral' }
  }

  const rate = Math.round((summary.wins / played) * 100)
  const stats = `${summary.wins}W · ${summary.losses}L · ${rate}% win rate · Net ${summary.net >= 0 ? '+' : '-'}${coins(summary.net)}${gameId === 'blackjack' ? habitStats(habits) : ''}`

  if (skip > 0 && fixed.length) {
    return { stats, tone: 'neutral', tip: fixed[(plays + skip - 1) % fixed.length] }
  }

  const pick = pickTip(gameId, summary, habits)
  if (pick && fixed[pick.index]) return { stats, tone: pick.tone, tip: fixed[pick.index] }
  return { stats, tone: 'neutral', tip: rotate }
}
