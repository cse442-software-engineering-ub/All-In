import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// The player's past plays from api/userStats/getGameStats.php (card 114).
// Resolves to { success: true, gameHistory: [{ game, betAmount,
// balanceChange, playedAt }], errorMsg: '' }; gameHistory is [] before the
// first play. Throws ApiError('not logged in') when there is no token or it
// has expired.
export function getGameStats() {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('userStats/getGameStats.php', { method: 'POST', body: { authToken } })
}

// The balance graph from api/userStats/getBalanceGraph.php (card 216).
// Resolves to { success: true, balance, points: [{ game, betAmount,
// balanceChange, balanceAfter, totalBet, playedAt }], errorMsg: '' }, with
// the last 50 plays oldest first; points is [] before the first play.
// Throws ApiError('not logged in') when there is no token or it has expired.
export function getBalanceGraph() {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('userStats/getBalanceGraph.php', { method: 'POST', body: { authToken } })
}

// Blackjack habits from api/userStats/getBlackjackHabits.php: how the
// player's moves compare with the best move. Resolves to { success: true,
// habits: { decisions, best, recentDecisions, recentBest,
// mistakes: [{ key, count }] }, errorMsg: '' }, mistakes most common first
// over the last 50 moves. Throws ApiError('not logged in') when there is no
// token or it has expired.
export function getBlackjackHabits() {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('userStats/getBlackjackHabits.php', { method: 'POST', body: { authToken } })
}
