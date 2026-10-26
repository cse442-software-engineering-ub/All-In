import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// Daily Bonus Wheel (card 130). The server decides whether the player can
// spin today and what they win; the wheel only animates to that amount.
//
// MOCK until card 129 builds api/dailyBonus/getDailyBonus.php and
// spinDailyBonus.php: with USE_MOCK on, both calls are answered here in the
// browser, nothing is saved and the balance doesn't change. A page reload
// gives a fresh spin. When card 129 is done, set USE_MOCK to false and match
// the field names below to what its PHP sends.
const USE_MOCK = false

// The wheel's slices in chips, clockwise from the top. The server must only
// ever answer with one of these amounts. The biggest is the JACKPOT slice,
// and the "up to …" text on Home and in the pop-up follows it.
export const WHEEL_VALUES = [10000, 15000, 20000, 25000, 30000, 35000, 40000, 50000]
export const JACKPOT = Math.max(...WHEEL_VALUES)

// 50000 → "50,000" (same in every browser language)
export function formatChips(n) {
  return Number(n).toLocaleString('en-US')
}

// 50000 → "50K", for the slice labels, which are too narrow for "50,000"
export function shortChips(n) {
  return n >= 1000 && n % 1000 === 0 ? `${n / 1000}K` : formatChips(n)
}

// ---------- mock (card 129 replaces this) ----------
let mockSpun = null // amount won this visit, or null before spinning
const MOCK_DELAY_MS = 300

function mockReply(data) {
  return new Promise((resolve) => setTimeout(() => resolve(data), MOCK_DELAY_MS))
}

// For testing a given amount before the backend exists: in the console run
// localStorage.mockBonusAmount = 50000 (any wheel value), then reload.
function mockAmount() {
  try {
    const forced = Number(localStorage.getItem('mockBonusAmount'))
    if (WHEEL_VALUES.includes(forced)) return forced
  } catch {
    // storage blocked: pick at random
  }
  return WHEEL_VALUES[Math.floor(Math.random() * WHEEL_VALUES.length)]
}

// ---------- calls the wheel uses ----------

// Resolves to { success: true, canSpin, lastWin } where lastWin is today's
// amount once spun, otherwise null.
export function getDailyBonus() {
  const authToken = getAuthToken()
  if (!authToken) return Promise.reject(new ApiError('not logged in', 401))
  if (USE_MOCK) return mockReply({ success: true, canSpin: mockSpun === null, lastWin: mockSpun })
  return request('dailyBonus/getDailyBonus.php', { method: 'POST', body: { authToken } })
}

// Spins once. Resolves to { success: true, amount }.
// Throws ApiError('already spun today') if today's spin is used up, and
// ApiError for any other failure.
export function spinDailyBonus() {
  const authToken = getAuthToken()
  if (!authToken) return Promise.reject(new ApiError('not logged in', 401))
  if (USE_MOCK) {
    if (mockSpun !== null) {
      return new Promise((_, reject) =>
        setTimeout(() => reject(new ApiError('already spun today', 400)), MOCK_DELAY_MS))
    }
    mockSpun = mockAmount()
    return mockReply({ success: true, amount: mockSpun })
  }
  return request('dailyBonus/spinDailyBonus.php', { method: 'POST', body: { authToken } })
}
