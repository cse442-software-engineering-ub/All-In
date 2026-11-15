import { SOUNDS, playSound } from './sharedPlayer.js'

// Blackjack table sound effects (card 193). The files are original WAVs made
// by scripts/make-blackjack-audio.py (listed in src/assets/audio/CREDITS.md).
// Every sound goes through playSound(), so Sound Effects, Master Volume and
// Mute All in Profile control them, like the Poker table. The table's own
// "Table sounds" switch (the gear on the table) can turn just Blackjack off.

const FILES = {
  deal: SOUNDS.blackjackDeal,           // a card leaves the shoe
  flip: SOUNDS.blackjackFlip,           // the dealer's hole card turns over
  chip: SOUNDS.blackjackChip,           // a chip goes on the bet (or Rebet)
  clear: SOUNDS.blackjackClear,         // Clear / Undo
  turn: SOUNDS.blackjackTurn,           // your turn starts (or the next split hand)
  insurance: SOUNDS.blackjackInsurance, // the dealer shows an Ace
  win: SOUNDS.blackjackWin,
  blackjack: SOUNDS.blackjackBlackjack,
  lose: SOUNDS.blackjackLose,
  bust: SOUNDS.blackjackBust,
  push: SOUNDS.blackjackPush,
  shuffle: SOUNDS.blackjackShuffle,     // a fresh shoe
  tick: SOUNDS.blackjackTick,           // last seconds of the turn timer
}

// Plays one sound by name unless the table's switch is off.
export function playTableSound(name, enabled = true) {
  if (!enabled || !FILES[name]) return
  playSound(FILES[name])
}

// The sound for a finished round (from the server's round)
export function roundEndSound(round) {
  const results = round.hands.map((h) => h.result)
  if (results.includes('blackjack')) return 'blackjack'
  if (round.net > 0) return 'win'
  if (results.every((r) => r === 'bust')) return 'bust'
  if (round.net < 0) return 'lose'
  return 'push'
}
