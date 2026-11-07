import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// Returns { success: true, playerHand, dealerHand, playerTotal, dealerTotal,
//   blackjack, result: 'win' | 'loss' | 'push', balanceChange, newBalance,
//   errorMsg: '' } (api/gameLogic/blackjackGame.php, card 149)
export function dealBlackjack({ betAmount }) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('You need to log in to play.', 401))
  }
  return request('gameLogic/blackjackGame.php', { method: 'POST', body: { authToken, betAmount } })
}
