// Coin Flip and Roulette sounds (card 197). Every one goes through the shared
// player, so Sound Effects off or Master Volume at 0 keeps them silent. The
// files are longer than the moment they belong to, so each fades out early.
import { SOUNDS, playSound, startSound } from './sharedPlayer.js'

const WIN_MS = 1900 // the jingle's last note, as on Lucky Sevens (card 196)
const LOSE_MS = 3000
const FADE_MS = 300

// Plays src and fades it out so it is silent by ms
function playFor(src, ms, fadeMs = FADE_MS) {
  const sound = startSound(src, { maxMs: ms + 100 })
  setTimeout(() => sound.stop(fadeMs), Math.max(0, ms - fadeMs))
}

// The coin leaves the thumb
export function playCoinToss() {
  playSound(SOUNDS.coinToss)
}

// The ball rolls round the wheel while it turns, fading as it stops
export function playWheelSpin(ms) {
  playFor(SOUNDS.rouletteSpin, ms, 500)
}

// Played with the result message
export function playResult(won) {
  if (won) playFor(SOUNDS.gameWin, WIN_MS)
  else playFor(SOUNDS.gameLose, LOSE_MS)
}
