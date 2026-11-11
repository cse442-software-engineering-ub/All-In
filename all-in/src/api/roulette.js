import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// One Roulette spin (api/gameLogic/rouletteGame.php, card 176).
// betType is 'red', 'black', 'odd', 'even', 'low' (1-18), 'high' (19-36) or
// 'number'; only a 'number' bet sends betNumber (0 to 36). betAmount is a
// whole number of at least 1000.
// Returns { success: true, number, color: 'red' | 'black' | 'green', win,
//   balanceChange, newBalance, errorMsg: '' }; a refused bet throws ApiError
//   with the server's errorMsg (e.g. 'insufficient funds', 'not logged in').
export function spinRoulette({ betType, betNumber, betAmount }) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  const body = { authToken, betType, betAmount }
  if (betType === 'number') body.betNumber = betNumber
  return request('gameLogic/rouletteGame.php', { method: 'POST', body })
}
