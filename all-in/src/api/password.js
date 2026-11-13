import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// Sets a new password for the logged-in player (api/auth/changePassword.php,
// card 183). The server ends this login when it succeeds, so the caller logs
// the player out. Throws ApiError with the server's errorMsg on failure:
// 'invalid password' (under 5 characters) or 'not logged in'.
export function changePassword({ newPassword }) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('auth/changePassword.php', { method: 'POST', body: { authToken, newPassword } })
}
