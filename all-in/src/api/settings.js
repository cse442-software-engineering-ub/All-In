import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// Saves all seven settings to the player's account.
// Resolves to { success: true, errorMsg: '' }.
// Throws ApiError('not logged in') when there is no token or it has expired,
// and ApiError for any other failure (including a reply that isn't JSON).
export function saveSettings(settings) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('settings/saveSettings.php', { method: 'POST', body: { authToken, settings } })
}
