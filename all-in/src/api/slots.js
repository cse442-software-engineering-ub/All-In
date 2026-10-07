import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// Returns { success: true, reels, win, payout, balanceChange, newBalance, errorMsg: '' }
export function spinSlots({ betAmount }) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('You need to log in to play.', 401))
  }
  return request('slotsGame.php', { method: 'POST', body: { authToken, betAmount } })
}
