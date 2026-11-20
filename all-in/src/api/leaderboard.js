import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// The leaderboard from api/leaderboard/getLeaderboard.php (story 205).
// sort is 'balance' or 'lifetimeGains'. Resolves to { success: true, sort,
// totalPlayers, players: [{ rank, username, avatar, value, lifetimeGains,
// isYou }], you: { ...same fields }, errorMsg: '' }; players is the top 10,
// highest first, and ties share a rank. Throws ApiError('not logged in')
// when there is no token or it has expired.
export function getLeaderboard(sort) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('leaderboard/getLeaderboard.php', { method: 'POST', body: { authToken, sort } })
}
