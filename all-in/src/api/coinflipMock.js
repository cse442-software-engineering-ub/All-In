import { ApiError } from './client.js'

// Pretend PHP + database for the Coin Flip page only.
// Mirrors the contract in COINFLIP.md. Unused once USE_MOCK is false.

// Change this to test different balances (250 matches the Figma).
const MOCK_START_BALANCE = 250

const db = { balance: MOCK_START_BALANCE }
const wait = (ms) => new Promise((r) => setTimeout(r, ms))

export const coinflipMock = {
  // GET api/balance.php
  async getBalance() {
    await wait(250)
    return { balance: db.balance }
  },

  // POST api/coinflip.php   body: { call: 'heads' | 'tails', bet: number }
  async flipCoin({ call, bet }) {
    await wait(900)
    if (call !== 'heads' && call !== 'tails') {
      throw new ApiError('INVALID_CALL', 'Call must be heads or tails.', 400)
    }
    if (!Number.isInteger(bet) || bet <= 0) {
      throw new ApiError('INVALID_BET', 'Bet must be a positive whole number.', 400)
    }
    if (bet > db.balance) {
      throw new ApiError('INSUFFICIENT_FUNDS', 'You don\'t have enough coins for that bet.', 400, {
        balance: db.balance,
      })
    }
    // In PHP this must be random_int(0, 1). Never trust a result from the browser.
    const result = Math.random() < 0.5 ? 'heads' : 'tails'
    const won = result === call
    db.balance += won ? bet : -bet
    return { result, won, bet, balance: db.balance }
  },
}
