import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// The player's newest play in any game (api/home/getRecentGame.php, card 177).
// Resolves to { success: true, recentlyPlayed: { game, playedAt, daysAgo } |
// null, errorMsg: '' }; game is the gameHistory key ('coinFlip', 'slots',
// 'blackjack', 'roulette'). Throws ApiError('not logged in') when there is no
// token or it has expired.
export function getRecentGame() {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('home/getRecentGame.php', { method: 'POST', body: { authToken } })
}
