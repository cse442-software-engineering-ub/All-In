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