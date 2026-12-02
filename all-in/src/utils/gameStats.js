// Turns getGameStats.php's gameHistory into one summary per game for the
// Statistics page.
//
// gameHistory comes in one of three shapes (see api/gameLogic/gameHistory.php):
// - [] or missing: the player hasn't played yet
// - card 114's per-game object (what every play now saves):
//     { coinFlip: { wins: 3, losses: 2, net: 10,
//                   history: [{ betAmount, balanceChange, playedAt }, ...] },
//       slots: { ... } }
//   wins, losses and net count every play; history holds the newest 50,
//   newest first.
// - card 113's older flat list, oldest first, for a player who hasn't played
//   since that change: [{ game, betAmount, balanceChange, playedAt }, ...]
// A play with balanceChange above 0 is a win, otherwise a loss (the same rule
// the server uses).

// Games with their own page always get a row, even before the first play,
// in this order. A game the server sends that isn't listed here still gets
// a row, after these, named after its key.
export const TRACKED_GAMES = [
  { key: 'coinFlip', gameId: 'coin-flip', name: 'Coin Flip', icon: '🪙' },
  { key: 'slots', gameId: 'slots', name: 'Slots', icon: '🎰' },
]

// '2026-10-14 21:45:00' (the server's New York time) → Date in the browser
export function parsePlayedAt(value) {
  if (typeof value !== 'string') return null
  const date = new Date(value.trim().replace(' ', 'T'))
  return Number.isNaN(date.getTime()) ? null : date
}

const toInt = (value) => {
  const n = Number(value)
  return Number.isFinite(n) ? Math.trunc(n) : 0
}

function emptySummary(game) {
  return { ...game, wins: 0, losses: 0, net: 0, history: [] }
}

function makeEntry(key, play, index) {
  const amount = toInt(play.balanceChange)
  return {
    id: `${key}-${index}`,
    playedAt: parsePlayedAt(play.playedAt),
    result: amount > 0 ? 'win' : 'loss',
    amount,
    // for the strategy tips (src/utils/gameTips.js): the bet, and the
    // balance after the play (null for plays saved before card 216)
    bet: toInt(play.betAmount),
    balanceAfter: typeof play.balanceAfter === 'number' ? toInt(play.balanceAfter) : null,
  }
}

function rowFor(byKey, key) {
  if (!byKey.has(key)) {
    byKey.set(key, emptySummary({ key, gameId: key, name: key, icon: '🎲' }))
  }
  return byKey.get(key)
}

// Card 114's per-game object: totals come from the server, which counts every
// play (history only keeps the newest 50)
function fromPerGame(byKey, data) {
  Object.entries(data).forEach(([key, stats]) => {
    if (!stats || typeof stats !== 'object') return
    const game = rowFor(byKey, key)
    game.wins = toInt(stats.wins)
    game.losses = toInt(stats.losses)
    game.net = toInt(stats.net)
    const plays = Array.isArray(stats.history) ? stats.history : []
    // already newest first
    game.history = plays.filter((p) => p && typeof p === 'object').map((p, i) => makeEntry(key, p, i))
  })
}

// Card 113's flat list, oldest first: count it up here
function fromFlatList(byKey, plays) {
  plays.forEach((play, index) => {
    if (!play || typeof play.game !== 'string') return
    const game = rowFor(byKey, play.game)
    const entry = makeEntry(play.game, play, index)
    if (entry.result === 'win') game.wins += 1
    else game.losses += 1
    game.net += entry.amount
    game.history.unshift(entry) // newest first
  })
}

export function summarizeGames(gameHistory) {
  const byKey = new Map(TRACKED_GAMES.map((g) => [g.key, emptySummary(g)]))

  if (Array.isArray(gameHistory)) {
    fromFlatList(byKey, gameHistory)
  } else if (gameHistory && typeof gameHistory === 'object') {
    fromPerGame(byKey, gameHistory)
  }

  return [...byKey.values()]
}