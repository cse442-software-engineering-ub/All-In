import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// Loads the player's saved settings from their account.
// Resolves to { success: true, settings: {...}, errorMsg: '' }; the PHP sends
// the defaults when the player has never saved any.
// Throws ApiError('not logged in') when there is no token or it has expired,
// and ApiError for any other failure (including a reply that isn't JSON).
export function getSettings() {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('settings/getSettings.php', { method: 'POST', body: { authToken } })
}

// Saves Master Volume and Sound Effects to the player's account; any other
// keys in settings are left out, since the account only stores these two.
// Resolves to { success: true, errorMsg: '' }.
// Throws ApiError('not logged in') when there is no token or it has expired,
// and ApiError for any other failure (including a reply that isn't JSON).
export function saveSettings(settings) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  const { masterVolume, soundEffects } = settings
  return request('settings/saveSettings.php', {
    method: 'POST',
    body: { authToken, settings: { masterVolume, soundEffects } },
  })
}
