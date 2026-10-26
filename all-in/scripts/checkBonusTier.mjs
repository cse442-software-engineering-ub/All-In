// Prints the celebration tier for every Daily Bonus Wheel prize, plus a few
// edge cases, so the small/big line (card 153) can be checked without spinning.
// Run from the all-in folder: node scripts/checkBonusTier.mjs
import { bonusTier } from '../src/utils/bonusTier.js'

const WHEEL = [10000, 15000, 20000, 25000, 30000, 35000, 40000, 50000]
const EDGES = [29999, 0, -50, 999999]

for (const amount of [...WHEEL, ...EDGES]) {
  console.log(`${amount} ${bonusTier(amount)}`)
}
