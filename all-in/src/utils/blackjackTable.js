// Pure helpers for the Blackjack table (card 142): card names, totals for
// the cards on show, chip maths, and the words for results and the dealer.
// No React here. The real rules and payouts live on the server
// (api/gameLogic/blackjackHands.php); these only decide what to draw.

export const MIN_BET = 1000
export const CHIPS = [
  { value: 1000, label: '1000', color: '#c0392b' },
  { value: 5000, label: '5000', color: '#1d4ed8' },
  { value: 10000, label: '10K', color: '#2f8a4f' },
  { value: 50000, label: '50K', color: '#111827' },
]

export const SUITS = {
  S: { symbol: '♠', name: 'Spades', red: false },
  H: { symbol: '♥', name: 'Hearts', red: true },
  D: { symbol: '♦', name: 'Diamonds', red: true },
  C: { symbol: '♣', name: 'Clubs', red: false },
}
const RANK_NAMES = { J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' }
const CARD_PATTERN = /^(10|[2-9JQKA])([SHDC])$/

// "10H" -> { rank: '10', suit: {...} }; null for "??" or anything else
export function parseCard(code) {
  const m = typeof code === 'string' ? code.match(CARD_PATTERN) : null
  return m ? { rank: m[1], suit: SUITS[m[2]] } : null
}

// "AS" -> "Ace of Spades"
export function cardName(code) {
  const card = parseCard(code)
  if (!card) return 'Face-down card'
  return `${RANK_NAMES[card.rank] ?? card.rank} of ${card.suit.name}`
}

// Same totals as the server: aces count 11 unless that goes over 21.
// Face-down cards ("??") are skipped.
export function score(codes) {
  let total = 0
  let aces = 0
  for (const code of codes) {
    const card = parseCard(code)
    if (!card) continue
    if (card.rank === 'A') {
      total += 11
      aces += 1
    } else if (['J', 'Q', 'K'].includes(card.rank)) {
      total += 10
    } else {
      total += Number(card.rank)
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10
    aces -= 1
  }
  return { total, soft: aces > 0 && total < 21 }
}

// Text for a hand's total badge: "7 / 17" for a soft hand, "BJ", "BUST"
export function totalLabel(codes, { blackjack = false } = {}) {
  const shown = codes.filter((c) => parseCard(c))
  if (shown.length === 0) return ''
  if (blackjack) return 'BJ'
  const { total, soft } = score(shown)
  if (total > 21) return 'BUST'
  return soft ? `${total - 10} / ${total}` : String(total)
}

// 1234567 -> "1,234,567"
export const formatCoins = (n) => Math.abs(n).toLocaleString('en-US')

// +2000 -> "+2,000", -500 -> "-500", 0 -> "0"
export function signed(n) {
  if (n > 0) return `+${formatCoins(n)}`
  if (n < 0) return `-${formatCoins(n)}`
  return '0'
}

export const sumChips = (chips) => chips.reduce((a, b) => a + b, 0)

// Splits a bet into chips, biggest first (used by Rebet)
export function chipsFor(amount) {
  const out = []
  let left = amount
  for (const chip of [...CHIPS].reverse()) {
    while (left >= chip.value) {
      out.push(chip.value)
      left -= chip.value
    }
  }
  return out
}

export const chipColor = (value) => (CHIPS.find((c) => c.value === value) ?? CHIPS[0]).color

// The tag over a finished hand
export function resultTag(hand) {
  switch (hand.result) {
    case 'blackjack': return { text: `BLACKJACK ${signed(hand.net)}`, tone: 'gold' }
    case 'win': return { text: `WIN ${signed(hand.net)}`, tone: 'win' }
    case 'push': return { text: 'PUSH', tone: 'push' }
    case 'surrender': return { text: `SURRENDER ${signed(hand.net)}`, tone: 'push' }
    case 'bust': return { text: 'BUST', tone: 'lose' }
    case 'lose': return { text: 'LOSE', tone: 'lose' }
    default: return null
  }
}

// What the dealer says and how they look when the round ends
export function dealerReaction(round) {
  const results = round.hands.map((h) => h.result)
  if (results.includes('blackjack')) return { say: 'Blackjack! Nice one.', mood: 'smile' }
  if (round.insurance?.result === 'won') return { say: 'Dealer has Blackjack. Insurance pays!', mood: 'neutral' }
  if (round.dealer.blackjack && !results.includes('win')) {
    return { say: results.includes('push') ? 'Blackjack each. Push.' : 'Dealer has Blackjack.', mood: 'smirk' }
  }
  if (results.every((r) => r === 'bust')) return { say: 'Bust. Better luck next hand.', mood: 'neutral' }
  if (results.every((r) => r === 'surrender')) return { say: 'Surrendered. Half your bet back.', mood: 'neutral' }
  if (round.dealer.total > 21) return { say: 'Dealer busts!', mood: 'neutral' }
  if (results.every((r) => r === 'push')) return { say: 'Push. Bet returned.', mood: 'neutral' }
  if (round.net > 0) return { say: 'You win!', mood: 'smile' }
  if (round.net < 0) return { say: 'Dealer wins.', mood: 'smirk' }
  return { say: 'Even round.', mood: 'neutral' }
}

// Server error messages in plain words
export function friendlyError(msg) {
  switch (msg) {
    case 'insufficient funds': return 'Not enough chips for that.'
    case 'round in progress': return 'Finish the current hand first.'
    case 'no round in progress': return 'That hand is already over.'
    case 'action not allowed': return "You can't do that right now."
    case 'balance limit reached': return 'Your balance is at the maximum.'
    case 'database error':
    case 'error connecting to database': return 'The server had a problem. Please try again.'
    default:
      return msg.startsWith('invalid bet') ? 'The smallest bet is 1,000.' : msg
  }
}
