// Which celebration a Daily Bonus Wheel win gets (card 153): 'small' or 'big'.
// The wheel's prizes run from 10,000 to 50,000 chips (src/api/dailyBonus.js).
// 10,000 to 25,000 is a small win (soft chime, a few coins pop up) and
// 30,000 or more is a big win (jackpot sound, coins rain down, the rim flashes).
// Change BIG_WIN_MIN to move the line; scripts/checkBonusTier.mjs prints the
// tier for every prize.
export const BIG_WIN_MIN = 30000

// Anything that isn't a number at or above BIG_WIN_MIN counts as small, so a
// strange amount never sets off the jackpot.
export function bonusTier(amount) {
  return Number.isFinite(amount) && amount >= BIG_WIN_MIN ? 'big' : 'small'
}
