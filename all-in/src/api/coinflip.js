// All server calls for the Coin Flip page. See COINFLIP.md for the contract.
import { USE_MOCK } from './config.js'
import { request } from './client.js'
import { coinflipMock } from './coinflipMock.js'

export { ApiError } from './client.js'

// Returns { balance }  |  errors: NOT_LOGGED_IN
export function getBalance() {
  return USE_MOCK ? coinflipMock.getBalance() : request('balance.php')
}

// Returns { result, won, bet, balance }
// errors: INSUFFICIENT_FUNDS, INVALID_BET, INVALID_CALL, NOT_LOGGED_IN
export function flipCoin({ call, bet }) {
  return USE_MOCK
    ? coinflipMock.flipCoin({ call, bet })
    : request('coinflip.php', { method: 'POST', body: { call, bet } })
}
