import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// Returns { success: true, balance, errorMsg: '' }
export function getBalance() {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('You need to log in to play.', 401))
  }
  return request('getBalance.php', { method: 'POST', body: { authToken } })
}
