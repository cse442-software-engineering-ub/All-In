// Picks the tip the live tip bar shows on a game page (card 201), from the
// player's own stats for that game (src/utils/gameStats.js). Pure functions,
// no React. The fixed tips and odds come from src/data/strategies.js.

// Game page id -> the key the server saves plays under (gameHistory.php)
export const STATS_KEYS = {
  'coin-flip': 'coinFlip',
  slots: 'slots',
  blackjack: 'blackjack',
  roulette: 'roulette',
  poker: null, // poker plays aren't saved to gameHistory
}

// Roughly how often a play wins, to compare with the player's own rate
const EXPECTED_WIN_RATE = { 'coin-flip': 50, slots: 4, blackjack: 43, roulette: 47 }

const coins = (n) => Math.abs(n).toLocaleString('en-US')

// How many of the newest plays in a row had the same result
export function currentStreak(history) {
  if (!history.length) return { result: null, length: 0 }
  const result = history[0].result
  let length = 0
  while (length < history.length && history[length].result === result) length++
  return { result, length }
}

// Returns { stats: 'text' | null, tip: 'text', tone: 'neutral' | 'warn' | 'good' }.
// summary: this game's row from summarizeGames() (or null), strategy: its
// entry in STRATEGIES, plays: how many plays this visit (rotates the fixed
// tips), skip: how many times "Next tip" was pressed since the last play
// (steps through the fixed tips instead of the stats-based one).
export function tipFor(gameId, summary, strategy, plays = 0, skip = 0) {
  const fixed = strategy?.tips ?? []
  const rotate = fixed.length ? fixed[plays % fixed.length] : ''
  const played = summary ? summary.wins + summary.losses : 0

  if (!summary || played === 0) {
    // first the odds, then the fixed tips one by one
    const n = plays + skip
    const tip = n === 0 || !fixed.length ? strategy?.odds ?? rotate : fixed[(n - 1) % fixed.length]
    return { stats: null, tip, tone: 'neutral' }
  }

  const rate = Math.round((summary.wins / played) * 100)
  const stats = `${summary.wins}W · ${summary.losses}L · ${rate}% win rate · Net ${summary.net >= 0 ? '+' : '-'}${coins(summary.net)}`
  const streak = currentStreak(summary.history)
  const expected = EXPECTED_WIN_RATE[gameId]

  if (skip > 0 && fixed.length) {
    return { stats, tone: 'neutral', tip: fixed[(plays + skip - 1) % fixed.length] }
  }

  if (streak.result === 'loss' && streak.length >= 3) {
    return { stats, tone: 'warn', tip: `${streak.length} losses in a row. Past results don't change the odds, so try a smaller bet instead of chasing it back.` }
  }
  if (streak.result === 'win' && streak.length >= 3) {
    return { stats, tone: 'good', tip: `${streak.length} wins in a row! Streaks end without warning. A good moment to keep some of what you won.` }
  }
  if (summary.net <= -10000 && played >= 5) {
    return { stats, tone: 'warn', tip: `You're down ${coins(summary.net)} here. Pick a stopping point now, and stick to it.` }
  }
  if (expected != null && played >= 10 && rate > expected + 15) {
    return { stats, tone: 'good', tip: `Your ${rate}% beats the usual ${expected}%. That's luck running hot, so don't raise your bets because of it.` }
  }
  if (expected != null && played >= 10 && rate < expected - 15) {
    return { stats, tone: 'neutral', tip: `Your ${rate}% is under the usual ${expected}%. Over many plays it tends to even out, so keep bets small.` }
  }
  return { stats, tone: 'neutral', tip: rotate }
}
