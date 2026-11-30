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

// What each Blackjack mistake key means, for the "Based on" line
const HABIT_LABEL = {
  hitHard17: 'You hit on hard 17 or more',
  standLow: 'You stood on 11 or less',
  standSoft: 'You stood on Ace + 6 or lower',
  hitVsWeak: 'You hit 12 to 16 against a dealer 2 to 6',
  standVsStrong: 'You stood on 12 to 16 against a dealer 7 or higher',
  missedDouble: 'You skipped a good double',
  badDouble: 'You doubled a weak hand',
  other: 'You made a move that wasn\'t the best one',
  missedSplit: 'You didn\'t split Aces or 8s',
  splitTens: 'You split 10s',
  otherPair: 'You played a pair the wrong way',
  insurance: 'You took insurance',
}

// Poker games aren't saved per player, so Poker's tip uses the player's
// results across every other game: one summary like summarizeGames() rows,
// with the totals added up (no history, so no streaks). games: the
// summarizeGames() list.
export function allGamesSummary(games) {
  return games.reduce(
    (all, g) => ({ ...all, wins: all.wins + g.wins, losses: all.losses + g.losses, net: all.net + g.net }),
    { key: 'all', wins: 0, losses: 0, net: 0, history: [] },
  )
}
const times = (k) => `${k} time${k === 1 ? '' : 's'}`
const many = (k, word) => `${k.toLocaleString('en-US')} ${word}${k === 1 ? '' : 's'}`
const pct = (x) => `${Math.round(x * 100)}%`
// a chance p as "1 time in N"
const oneIn = (p) => `1 time in ${Math.round(1 / p).toLocaleString('en-US')}`

// Which fixed tip fits this player: { index, tone, reason }. index is the
// tip's position in that game's tips list in strategies.js; reason is the
// player's own numbers that picked it (card 238), shown as "Based on: ...",
// compared with the game's real odds where that helps.
function pickTip(gameId, summary, habits) {
  const n = summary.wins + summary.losses
  const rate = summary.wins / n
  const net = summary.net
  const history = summary.history
  const streak = currentStreak(history)
  const pattern = betPatterns(history)
  const losing = (len) => streak.result === 'loss' && streak.length >= len
  const recentBets = history.filter((e) => e.bet > 0).map((e) => e.bet)
  const biggest = recentBets.length ? Math.max(...recentBets) : 0
  const smallest = recentBets.length ? Math.min(...recentBets) : 0
  const upDown = net >= 0 ? `up ${coins(net)} coins` : `down ${coins(net)} coins`
  const record = `${summary.wins} won, ${summary.losses} lost`

  if (gameId === 'slots') {
    if (pattern.raisedAfterLoss >= 3) {
      return { index: 5, tone: 'warn', reason: `In your last ${many(history.length, 'spin')} you raised your bet right after a loss ${times(pattern.raisedAfterLoss)}, going from ${coins(smallest)} up to ${coins(biggest)} a spin.` }
    }
    if (losing(25)) {
      return { index: 6, tone: 'warn', reason: `Your last ${streak.length} spins were all losses. With a 1 in 25 chance each spin, a run that long happens about ${oneIn(0.96 ** streak.length)}.` }
    }
    const jackpot = history.find((e) => e.bet > 0 && e.amount === e.bet * 9)
    if (jackpot) {
      return { index: 2, tone: 'good', reason: `You hit three 7s and won ${coins(jackpot.amount)} coins on a ${coins(jackpot.bet)} spin. That's a 1 in 125 shot.` }
    }
    if (net < 0 && n >= 10) {
      return { index: 4, tone: 'warn', reason: `After ${many(n, 'spin')} (${record}) you're ${upDown}. You've won ${pct(rate)} of spins; the real chance is 4%.` }
    }
    return { index: 3, tone: 'neutral', reason: `You've won ${summary.wins} of ${many(n, 'spin')} (${pct(rate)}). The real chance is 4%, so about ${Math.max(1, Math.round(n * 0.04))} ${n * 0.04 >= 1.5 ? 'wins is' : 'win is'} typical by now.` }
  }

  if (gameId === 'coin-flip') {
    if (pattern.doubledAfterLoss >= 2) {
      return { index: 2, tone: 'warn', reason: `In your last ${many(history.length, 'flip')} you doubled your bet right after a loss ${times(pattern.doubledAfterLoss)}, up to ${coins(biggest)} on one flip.` }
    }
    if (pattern.betShare !== null && pattern.betShare >= 0.25) {
      return { index: 5, tone: 'warn', reason: `Your recent flips averaged ${pct(pattern.betShare)} of your balance each. Three losses in a row would leave you with about ${pct((1 - pattern.betShare) ** 3)} of it.` }
    }
    if (losing(3)) {
      return { index: 1, tone: 'warn', reason: `Your last ${streak.length} flips were all losses. That happens about ${oneIn(0.5 ** streak.length)}, and your next flip is still 50/50.` }
    }
    if (net > 0) {
      return { index: 3, tone: 'good', reason: `You're ${upDown} after ${many(n, 'flip')} (${record}). Over many flips Coin Flip evens out.` }
    }
    if (net < 0) {
      return { index: 4, tone: 'neutral', reason: `You're ${upDown} after ${many(n, 'flip')} (${record}). With a 50% chance, a swing like that is normal.` }
    }
    return { index: 0, tone: 'neutral', reason: `You've won ${summary.wins} of ${many(n, 'flip')} (${pct(rate)}) and you're exactly even.` }
  }

  if (gameId === 'roulette') {
    if (n >= 10 && rate < 0.3) {
      return { index: 4, tone: 'warn', reason: `You've won only ${summary.wins} of ${many(n, 'spin')} (${pct(rate)}). Red or Black wins 48.6%, so most of your bets look like single numbers.` }
    }
    if (losing(5)) {
      return { index: 5, tone: 'warn', reason: `Your last ${streak.length} spins all lost. On Red or Black that happens about ${oneIn((19 / 37) ** streak.length)}; on a single number it's normal.` }
    }
    const hit = history.find((e) => e.bet > 0 && e.amount === e.bet * 35)
    if (hit) {
      return { index: 2, tone: 'neutral', reason: `You hit a single number and won ${coins(hit.amount)} coins on a ${coins(hit.bet)} bet. That's a 1 in 37 shot.` }
    }
    if (net < 0 && n >= 10) {
      return { index: 3, tone: 'warn', reason: `You're ${upDown} after ${many(n, 'spin')} (${record}). The 0 takes about 27 of every 1,000 bet.` }
    }
    return { index: 1, tone: 'neutral', reason: `You've won ${summary.wins} of ${many(n, 'spin')} (${pct(rate)}). Red, Black and the other outside bets win 48.6%.` }
  }

  if (gameId === 'poker') {
    // a basic tip from all games: down overall -> protect your chips,
    // otherwise -> play your strong hands strongly
    const across = `Poker games aren't saved yet, so this uses all your games: you're ${upDown} over ${many(n, 'play')} (${pct(rate)} won).`
    if (net < 0) return { index: 7, tone: 'warn', reason: across }
    return { index: 0, tone: 'neutral', reason: across }
  }

  if (gameId === 'blackjack') {
    const top = habits?.mistakes?.[0]
    if (top && top.count >= HABIT_MIN && HABIT_TIP[top.key] !== undefined) {
      const m = habits.recentDecisions
      return { index: HABIT_TIP[top.key], tone: 'warn', reason: `${HABIT_LABEL[top.key]} ${times(top.count)} in your last ${m} moves. Overall, ${pct(habits.recentBest / m)} of those moves were the best one.` }
    }
    if (net < 0 && n >= 5) {
      return { index: 10, tone: 'warn', reason: `You've won ${summary.wins} of ${many(n, 'hand')} (${pct(rate)}) but you're ${upDown}. Playing every hand the best way wins about 42%.` }
    }
    return { index: 0, tone: 'neutral', reason: `You've won ${summary.wins} of ${many(n, 'hand')} (${pct(rate)}). Playing every hand the best way wins about 42%.` }
  }

  return null
}

// Returns { stats: 'text' | null, tip: 'text', tone: 'neutral' | 'warn' | 'good',
// reason: 'text' | undefined }. reason is the stat the tip was picked for.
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
  const stats = `${gameId === 'poker' ? 'All games: ' : ''}${summary.wins} won · ${summary.losses} lost · ${rate}% win rate · Net ${summary.net >= 0 ? '+' : '-'}${coins(summary.net)} coins${gameId === 'blackjack' ? habitStats(habits) : ''}`

  if (skip > 0 && fixed.length) {
    return { stats, tone: 'neutral', tip: fixed[(plays + skip - 1) % fixed.length] }
  }

  const pick = pickTip(gameId, summary, habits)
  if (pick && fixed[pick.index]) return { stats, tone: pick.tone, tip: fixed[pick.index], reason: pick.reason }
  return { stats, tone: 'neutral', tip: rotate }
}
