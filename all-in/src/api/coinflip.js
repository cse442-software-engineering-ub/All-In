// All server calls for the Coin Flip page. See COINFLIP.md for the contract.
import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

export { ApiError } from './client.js'

// errorMsg the backend sends when the bet is bigger than the balance
const INSUFFICIENT_FUNDS_MSG = 'insufficient funds'

export function isInsufficientFunds(err) {
  return err instanceof ApiError && err.message === INSUFFICIENT_FUNDS_MSG
}

// Returns { success: true, balanceChange, errorMsg: '' }
// balanceChange is +betAmount on a win, -betAmount on a loss.
// Throws ApiError with the backend's errorMsg (e.g. 'insufficient funds').
export function flipCoin({ guess, betAmount }) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('You need to log in to play.', 401))
  }
  return request('gameLogic/coinFlipGame.php', {
    method: 'POST',
    body: { guess, betAmount, authToken },
  })
}
