import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// Sets a new password for the logged-in player (api/auth/changePassword.php,
// card 183). Card 222/223: the player's current password goes with it, and
// the server refuses the change if it's wrong. The server ends this login when
// it succeeds, so the caller logs the player out. Throws ApiError with the
// server's errorMsg on failure: 'wrong current password', 'invalid password'
// (under 5 characters) or 'not logged in'.
export function changePassword({ currentPassword, newPassword }) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('auth/changePassword.php', { method: 'POST', body: { authToken, currentPassword, newPassword } })
}
