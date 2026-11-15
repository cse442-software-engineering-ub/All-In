import { SOUNDS, playSound } from './sharedPlayer.js'
import { pokerEventsFor } from '../api/pokerEvents.js'

// Poker table sound effects (card 195). Every sound goes through playSound(),
// so Sound Effects, Master Volume and Mute All in Profile control them.
//
// Your own moves sound the moment you click (PokerTable calls playPokerSound).
// Everyone else's come from what changed between two game updates
// (pokerEventsFor in src/api/pokerEvents.js, which the dealer's speech
// bubble uses too).

// Plays one of: 'deal', 'chips', 'fold', 'check', 'turn', 'tick'
export function playPokerSound(name) {
  const src = {
    deal: SOUNDS.pokerDeal,
    chips: SOUNDS.pokerChips,
    fold: SOUNDS.pokerFold,
    check: SOUNDS.pokerCheck,
    turn: SOUNDS.pokerTurn,
    tick: SOUNDS.pokerTick,
  }[name]
  if (src) playSound(src)
}

// Plays a list from pokerSoundsFor, spacing the card deals out a little so
// two or three cards sound like they're being dealt one after another
export function playPokerSounds(names) {
  let deals = 0
  names.forEach((name) => {
    if (name === 'deal') setTimeout(() => playPokerSound('deal'), 130 * deals++)
    else playPokerSound(name)
  })
}

// What to play when the table goes from prev to next (two raw getGameState
// game messages; prev is null for the first one). me is your username. Your
// own bets, folds and checks are left out (they played when you clicked).
// Each kind of sound plays once per update, except the card deals.
export function pokerSoundsFor(prev, next, me) {
  const out = []
  pokerEventsFor(prev, next, me).forEach((e) => {
    if (e.type === 'hand') out.push('deal', 'deal')
    else if (e.type === 'board') e.cards.slice(0, 3).forEach(() => out.push('deal'))
    else if (e.mine && e.type !== 'turn') return
    else if (['call', 'raise', 'allin'].includes(e.type)) out.push('chips')
    else if (e.type === 'fold' || e.type === 'check' || e.type === 'turn') out.push(e.type)
  })
  return out.filter((name, i) => name === 'deal' || out.indexOf(name) === i)
}
