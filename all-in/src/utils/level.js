// Level and XP are derived on the front end from lifetime earnings
// (userData.lifetimeGains). Everyone starts at Level 1.
//
// Chips needed to go from level L to L+1 = floor(100 * 1.5^(L-1))
//   L1 -> L2: 100, L2 -> L3: 150, L3 -> L4: 225, L4 -> L5: 337, ...
// Thresholds: L1 = 0, L2 = 100, L3 = 250, L4 = 475, L5 = 812, L6 = 1318

export function chipsToNextLevel(level) {
  return Math.floor(100 * Math.pow(1.5, level - 1));
}

// Returns { level, xp, xpNeeded } where xp is progress into the current
// level and xpNeeded is the size of that level. Negative, missing, or
// non-numeric input is treated as 0 so bad data can't produce NaN.
export function getLevelInfo(lifetimeEarnings) {
  let remaining = Math.max(0, Math.floor(Number(lifetimeEarnings) || 0));
  let level = 1;
  let xpNeeded = chipsToNextLevel(level);

  while (remaining >= xpNeeded) {
    remaining -= xpNeeded;
    level += 1;
    xpNeeded = chipsToNextLevel(level);
  }

  return { level, xp: remaining, xpNeeded };
}
