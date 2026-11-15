import { SOUNDS, playSound } from './sharedPlayer.js'

// Poker table sound effects (card 195). Every sound goes through playSound(),
// so Sound Effects, Master Volume and Mute All in Profile control them.
//
// Your own moves sound the moment you click (PokerTable calls playPokerSound).
// Everyone else's are worked out by comparing two game updates from
// getGameState (pokerSoundsFor), since the server only sends the table's
// state, not a list of what happened.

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

const cardsKey = (data) => (Array.isArray(data?.my_cards) ? data.my_cards.join(',') : '')
const shownCount = (data) => (Array.isArray(data?.shown_cards) ? data.shown_cards.length : 0)

// What to play when the table goes from prev to next (two raw getGameState
// game messages; prev is null for the first one). me is your username. Your
// own bets, folds and checks are left out (they played when you clicked).
export function pokerSoundsFor(prev, next, me) {
  if (!next || !Array.isArray(next.player_states)) return []
  const out = []
  const myCards = Array.isArray(next.my_cards) ? next.my_cards.length : 0
  const newHand = myCards > 0 && cardsKey(next) !== cardsKey(prev)

  if (newHand) {
    // a new hand: your two cards are dealt
    out.push('deal', 'deal')
  } else if (prev) {
    // the flop, turn or river came out
    const added = shownCount(next) - shownCount(prev)
    for (let i = 0; i < Math.min(added, 3); i++) out.push('deal')

    const sameStreet = added === 0
    const before = new Map(prev.player_states?.map((p) => [p.username, p]) ?? [])
    let chips = false
    let fold = false
    next.player_states.forEach((p) => {
      const was = before.get(p.username)
      if (!was || p.username === me) return
      if (p.folded && !was.folded && !p.has_abandoned) fold = true
      if (sameStreet && Number(p.bet) > Number(was.bet)) chips = true
    })
    // a check: someone else's turn passed on the same street without them
    // betting more or folding
    const who = prev.current_turn
    const them = next.player_states.find((p) => p.username === who)
    const check = sameStreet && !next.showdown && who && who !== me && next.current_turn !== who && them
      && !them.folded && !them.has_abandoned && Number(them.bet) === Number(before.get(who)?.bet)
    if (chips) out.push('chips')
    if (fold) out.push('fold')
    if (check) out.push('check')
  }

  // it just became your turn
  if (!next.showdown && next.current_turn === me && prev?.current_turn !== me) out.push('turn')
  return out
}
