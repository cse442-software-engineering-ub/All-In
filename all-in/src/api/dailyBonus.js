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

// ---------- when the next spin unlocks (card 231) ----------
// The server's day is the New York day (dailyBonusCommon.php), so a used spin
// unlocks at the next midnight in New York, whatever the player's own time
// zone. getDailyBonus.php sends that day as lockedUntilAfter ("2026-11-29").

const NY_PARTS = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/New_York',
  hourCycle: 'h23',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
})

function nyParts(ms) {
  return Object.fromEntries(NY_PARTS.formatToParts(new Date(ms)).map((p) => [p.type, p.value]))
}

// How far New York's clock is from UTC at this moment, in ms (-5h or -4h)
function nyOffsetMs(ms) {
  const p = nyParts(ms)
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second)
  return asUtc - Math.floor(ms / 1000) * 1000
}

// Today's date in New York, "YYYY-MM-DD"
export function nyToday(ms = Date.now()) {
  const p = nyParts(ms)
  return `${p.year}-${p.month}-${p.day}`
}

// The moment (ms since 1970) the spin used on this New York date unlocks:
// midnight in New York at the start of the next day. A date that isn't
// "YYYY-MM-DD" counts as today.
export function nextSpinAt(lockedDate) {
  const day = /^\d{4}-\d{2}-\d{2}$/.test(lockedDate ?? '') ? lockedDate : nyToday()
  const [y, m, d] = day.split('-').map(Number)
  const midnightUtc = Date.UTC(y, m - 1, d + 1)
  // twice, so a clock change that night (DST) still lands on midnight
  const first = midnightUtc - nyOffsetMs(midnightUtc)
  return midnightUtc - nyOffsetMs(first)
}

// 18750000 ms → "5h 12m 30s"; under an hour "12m 30s"; under a minute "30s"
export function formatCountdown(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`
  if (m > 0) return `${m}m ${String(s).padStart(2, '0')}s`
  return `${s}s`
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

// Resolves to { success: true, canSpin, lastWin, lockedUntilAfter } where
// lastWin is today's amount once spun, otherwise null, and lockedUntilAfter
// is the New York date of the last spin (card 239), or null if never spun.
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
