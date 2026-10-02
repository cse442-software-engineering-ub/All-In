import { ApiError } from './client.js'

// Pretend PHP + database for the Coin Flip page only.
// Mirrors api/gameLogic/coinFlipGame.php (see COINFLIP.md). Unused once USE_MOCK is false.

// Change this to test different balances (250 matches the Figma).
const MOCK_START_BALANCE = 250

const db = { balance: MOCK_START_BALANCE }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

function fail(errorMsg) {
  throw new ApiError(errorMsg, 400, { success: false, balanceChange: 0, errorMsg })
}

export const coinflipMock = {
  // GET api/balance.php
  async getBalance() {
    await wait(250)
    return { balance: db.balance }
  },

  // POST api/gameLogic/coinFlipGame.php   body: { guess, betAmount, authToken }
  async flipCoin({ guess, betAmount }) {
    await wait(900)
    if (guess !== 'heads' && guess !== 'tails') {
      fail("invalid guess: must be 'heads' or 'tails'")
    }
    if (!Number.isInteger(betAmount) || betAmount <= 0) {
      fail('invalid bet: must be a whole number greater than 0')
    }
    if (betAmount > db.balance) {
      fail('insufficient funds')
    }
    // In PHP this is random_int(0, 1). Never trust a result from the browser.
    const result = Math.random() < 0.5 ? 'heads' : 'tails'
    const balanceChange = result === guess ? betAmount : -betAmount
    db.balance += balanceChange
    return { success: true, balanceChange, errorMsg: '' }
  },
}
