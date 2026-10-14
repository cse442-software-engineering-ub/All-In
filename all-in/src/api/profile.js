import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// Returns { success: true, profile: { username, title, balance,
// lifetimeGains, avatar, collectables } } for the logged-in player.
// Throws ApiError('not logged in') when there is no token or it has expired.
export function getProfile() {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('profile/profile.php', { method: 'POST', body: { authToken } })
}
