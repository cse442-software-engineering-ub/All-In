import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// Returns { success: true, playerHand, dealerHand, playerHandName,
//   dealerHandName, result: 'win' | 'loss' | 'push', balanceChange,
//   newBalance, errorMsg: '' } (api/gameLogic/pokerGame.php, card 149)
export function dealPoker({ betAmount }) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('You need to log in to play.', 401))
  }
  return request('gameLogic/pokerGame.php', { method: 'POST', body: { authToken, betAmount } })
}
