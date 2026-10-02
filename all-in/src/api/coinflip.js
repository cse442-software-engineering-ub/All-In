// All server calls for the Coin Flip page. See COINFLIP.md for the contract.
import { USE_MOCK } from './config.js'
import { request, ApiError } from './client.js'
import { coinflipMock } from './coinflipMock.js'

export { ApiError } from './client.js'

// errorMsg the backend sends when the bet is bigger than the balance
const INSUFFICIENT_FUNDS_MSG = 'insufficient funds'

export function isInsufficientFunds(err) {
  return err instanceof ApiError && err.message === INSUFFICIENT_FUNDS_MSG
}

// Saved by the login page (see AuthContext on the sign-in branch)
function getAuthToken() {
  try {
    return localStorage.getItem('authToken')
  } catch {
    return null
  }
}

// Returns { balance }
// TODO: api/balance.php doesn't exist yet, so this only works with USE_MOCK.
export function getBalance() {
  return USE_MOCK ? coinflipMock.getBalance() : request('balance.php')
}

// Returns { success: true, balanceChange, errorMsg: '' }
// balanceChange is +betAmount on a win, -betAmount on a loss.
// Throws ApiError with the backend's errorMsg (e.g. 'insufficient funds').
export function flipCoin({ guess, betAmount }) {
  if (USE_MOCK) return coinflipMock.flipCoin({ guess, betAmount })

  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('You need to log in to play.', 401))
  }
  return request('gameLogic/coinFlipGame.php', {
    method: 'POST',
    body: { guess, betAmount, authToken },
  })
}
