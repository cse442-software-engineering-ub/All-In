// What happened at the poker table between two game updates. The server
// (getGameState.php) only sends the table's current state, not a list of
// moves, so this compares the update before with the new one. Used for the
// sound effects (card 195, src/audio/pokerSounds.js) and for what the dealer
// says in her speech bubble (card 172, dealerLine below).
//
// Each event is { type, who, mine, amount?, cards?, street? }:
//   hand   a new hand was dealt (your two cards changed)
//   board  community cards came out (cards, street: flop / turn / river)
//   call   someone matched the bet (amount: chips they added)
//   raise  someone raised (amount: their bet now)
//   allin  someone bet everything they have (amount: their bet now)
//   check  someone's turn passed without betting or folding
//   fold   someone folded
//   left   someone left the game with the back arrow (card 189)
//   win    someone's chips went up, which only happens when they win a pot
//   turn   it just became your turn
// mine: the event is about you.

const cardsKey = (data) => (Array.isArray(data?.my_cards) ? data.my_cards.join(',') : '')
const shown = (data) => (Array.isArray(data?.shown_cards) ? data.shown_cards : [])
const num = (v) => Number(v) || 0
const STREETS = { 3: 'flop', 4: 'turn', 5: 'river' }

// prev is null for the first update; me is your username
export function pokerEventsFor(prev, next, me) {
  if (!next || !Array.isArray(next.player_states)) return []
  const events = []
  const add = (type, who, extra = {}) => events.push({ type, who, mine: who === me, ...extra })
  const newHand = cardsKey(next) !== cardsKey(prev) && cardsKey(next) !== ''
  const before = new Map((prev?.player_states ?? []).map((p) => [p.username, p]))

  if (prev) {
    // winners first: whoever's chips went up won a pot
    next.player_states.forEach((p) => {
      const was = before.get(p.username)
      if (was && num(p.balance) > num(was.balance)) add('win', p.username, { amount: num(p.balance) - num(was.balance) })
    })
  }

  if (newHand) {
    add('hand', null)
  } else if (prev) {
    const added = shown(next).length - shown(prev).length
    if (added > 0) {
      add('board', null, { cards: shown(next).slice(shown(prev).length), street: STREETS[shown(next).length] ?? null })
    }
    const sameStreet = added === 0
    const highest = Math.max(0, ...(prev.player_states ?? []).map((p) => num(p.bet)))
    next.player_states.forEach((p) => {
      const was = before.get(p.username)
      if (!was) return
      if (p.has_abandoned && !was.has_abandoned) { add('left', p.username); return }
      if (p.folded && !was.folded && !p.has_abandoned) { add('fold', p.username); return }
      if (!sameStreet || num(p.bet) <= num(was.bet)) return
      // balance only comes off at the end of each round, so a bet that
      // reaches it is everything they have
      if (num(p.bet) >= num(p.balance) && num(p.balance) > 0) add('allin', p.username, { amount: num(p.bet) })
      else if (num(p.bet) > highest) add('raise', p.username, { amount: num(p.bet) })
      else add('call', p.username, { amount: num(p.bet) - num(was.bet) })
    })
    // a check: the turn passed on the same round without them betting more or folding
    const who = prev.current_turn
    const them = next.player_states.find((p) => p.username === who)
    if (sameStreet && !next.showdown && who && next.current_turn !== who && them
      && !them.folded && !them.has_abandoned && num(them.bet) === num(before.get(who)?.bet)) {
      add('check', who)
    }
  }

  if (!next.showdown && next.current_turn === me && prev?.current_turn !== me) add('turn', me)
  return events
}

const SUIT = { S: '♠', H: '♥', D: '♦', C: '♣' }
const cardText = (c) => {
  const m = /^(10|[2-9TJQKA])([SHDC])$/i.exec(String(c).trim())
  if (!m) return String(c)
  const rank = m[1].toUpperCase() === 'T' ? '10' : m[1].toUpperCase()
  return rank + SUIT[m[2].toUpperCase()]
}
const fmt = (n) => Number(n).toLocaleString('en-US')

// What the dealer says about one event, or null for nothing: she calls out
// moves, new cards and wins, plainly first (who did what, and how much), with
// a little flirty casino charm (card 172). Your own moves say "You".
export function dealerLine(e) {
  const you = e.mine
  switch (e.type) {
    case 'hand': return 'New hand, darlings. Good luck! ♥'
    case 'board': {
      const cards = e.cards.map(cardText).join(' ')
      return e.street ? `The ${e.street}: ${cards}` : `On the table: ${cards}`
    }
    case 'call': return you ? `You call ${fmt(e.amount)}. Smooth.` : `${e.who} calls ${fmt(e.amount)}.`
    case 'raise': return you ? `Ooh, you raise to ${fmt(e.amount)}!` : `Ooh, ${e.who} raises to ${fmt(e.amount)}!`
    case 'allin': return you ? "You're all in! Bold, I like it. ♥" : `${e.who} is all in! Feeling lucky?`
    case 'check': return you ? 'You check.' : `${e.who} checks.`
    case 'fold': return you ? 'You fold. Next time, sweetie.' : `${e.who} folds. Next time, sweetie.`
    case 'left': return `${e.who} left the table. Bye, darling!`
    case 'win': return you ? `You win ${fmt(e.amount)}! Congrats, darling ♥` : `${e.who} wins ${fmt(e.amount)}! ♥`
    // 'turn': no line; the message under your seat already says it's your turn
    default: return null
  }
}
