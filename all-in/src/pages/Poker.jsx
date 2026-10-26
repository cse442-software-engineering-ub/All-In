import { useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useBalance } from '../context/BalanceContext.jsx'
import { dealPoker } from '../api/poker.js'
import './Poker.css'

// Poker (card 148, Story 43): one 5-card showdown against the dealer per bet.
// The server shuffles, deals and pays out (api/gameLogic/pokerGame.php); this
// page only shows the cards it sends back, in the order it sends them.

const PRESET_BETS = [1000, 5000, 10000, 50000]
// Chip color for each preset bet, in the same order (same as Lucky Sevens)
const CHIP_COLORS = ['#c0392b', '#1d4ed8', '#2f8a4f', '#111827']
const LOBBY = '/games' // the game selection page
const HAND_SIZE = 5
const START_MESSAGE = 'Pick a bet, then deal'
// Deal stays "Dealing..." at least this long: about when the last card has
// turned over (Poker.css: 70ms apart, 350ms each). A fast server would
// otherwise re-enable Deal before a double-click's second click lands.
const MIN_DEAL_MS = 700

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)))

const SUITS = {
  S: { symbol: '♠', name: 'Spades', red: false },
  H: { symbol: '♥', name: 'Hearts', red: true },
  D: { symbol: '♦', name: 'Diamonds', red: true },
  C: { symbol: '♣', name: 'Clubs', red: false },
}
const RANK_NAMES = { J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' }
const CARD_PATTERN = /^(10|[2-9JQKA])([SHDC])$/

function formatBet(n) {
  if (n >= 10000 && n % 1000 === 0) return `${n / 1000}K`
  return String(n)
}

// A hand the page can draw: exactly 5 cards like "AS" or "10H"
function isHand(hand) {
  return Array.isArray(hand) && hand.length === HAND_SIZE
    && hand.every((card) => typeof card === 'string' && CARD_PATTERN.test(card))
}

function resultMessage(res) {
  if (res.result === 'win') {
    return `You win! Your ${res.playerHandName} beats the dealer's ${res.dealerHandName}`
  }
  if (res.result === 'loss') {
    return `Dealer wins. Their ${res.dealerHandName} beats your ${res.playerHandName}`
  }
  return 'Push. Your bet is returned'
}

// One playing card; `card` is null while it is face down
function PlayingCard({ card, index }) {
  if (!card) {
    return <li className="pk-card is-down" aria-label="Face-down card" />
  }
  const [, rank, suitCode] = card.match(CARD_PATTERN)
  const suit = SUITS[suitCode]
  return (
    <li
      className={`pk-card is-up${suit.red ? ' is-red' : ''}`}
      style={{ '--deal-delay': `${index * 70}ms` }}
      aria-label={`${RANK_NAMES[rank] ?? rank} of ${suit.name}`}
      data-card={card}
    >
      <span className="pk-card-corner" aria-hidden="true">
        {rank}
        <br />
        {suit.symbol}
      </span>
      <span className="pk-card-suit" aria-hidden="true">{suit.symbol}</span>
    </li>
  )
}

function Hand({ id, label, cards, handName }) {
  const shown = cards ?? Array(HAND_SIZE).fill(null)
  return (
    <section className="pk-hand" aria-labelledby={`${id}_label`}>
      <h2 id={`${id}_label`} className="pk-hand-label">
        {label}
        {handName && <span className="pk-hand-name"> · {handName}</span>}
      </h2>
      <ul id={id} className="pk-cards">
        {shown.map((card, i) => (
          <PlayingCard key={card ?? `down-${i}`} card={card} index={i} />
        ))}
      </ul>
    </section>
  )
}

export default function Poker() {
  const navigate = useNavigate()
  const { loggedIn } = useAuth()
  const { balance, refreshBalance } = useBalance()

  const [bet, setBet] = useState(PRESET_BETS[0])
  const [dealing, setDealing] = useState(false)
  const [round, setRound] = useState(null) // the last successful reply
  const [message, setMessage] = useState(START_MESSAGE)
  // Set right away on the first click, before React re-renders, so a fast
  // double-click can't send a second request
  const dealLock = useRef(false)

  async function handleDeal() {
    if (dealLock.current) return
    // Quick check in the browser so we don't bother the server.
    // The server checks again; that's the check that actually matters.
    if (balance !== null && bet > balance) {
      setMessage('Not enough chips for that bet.')
      return
    }

    const start = Date.now()
    dealLock.current = true
    setDealing(true)
    setRound(null) // cards go face down while the new hand is dealt
    setMessage('')

    try {
      const res = await dealPoker({ betAmount: bet })
      if (!isHand(res.playerHand) || !isHand(res.dealerHand)) {
        throw new Error('The server sent an invalid response.')
      }
      setRound(res)
      setMessage(resultMessage(res))
      // the header shows the saved balance, which is newBalance
      refreshBalance()
    } catch (err) {
      setMessage(err.message)
    }
    await wait(start + MIN_DEAL_MS - Date.now())
    dealLock.current = false
    setDealing(false)
  }

  // Games are for signed-in players; send everyone else to log in first.
  if (!loggedIn) return <Navigate to="/login" replace />

  const outcome = round ? ` is-${round.result}` : ''

  return (
    <div id="pk_page" className="pk-page">
      <div className="pk-inner">
        <div className="pk-titlerow">
          <button type="button" id="pk_back_button" className="pk-back" onClick={() => navigate(LOBBY)} aria-label="Back to lobby">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h1 id="pk_heading" className="pk-heading">Poker</h1>
        </div>

        <section className="pk-table">
          <Hand id="pk_dealer_hand" label="Dealer's hand" cards={round?.dealerHand} handName={round?.dealerHandName} />
          <Hand id="pk_player_hand" label="Your hand" cards={round?.playerHand} handName={round?.playerHandName} />

          <p id="pk_message" className={`pk-message${outcome}`} aria-live="polite">
            {message}
          </p>

          <p className="pk-label">Your bet</p>
          <div className="pk-bets" role="radiogroup" aria-label="Your bet">
            {PRESET_BETS.map((amount, i) => (
              <button
                key={amount}
                type="button"
                role="radio"
                aria-checked={bet === amount}
                className="pk-chip"
                style={{ '--chip': CHIP_COLORS[i] }}
                onClick={() => setBet(amount)}
                disabled={dealing}
              >
                {formatBet(amount)}
              </button>
            ))}
          </div>

          <button
            type="button"
            id="pk_deal_button"
            className="pk-deal"
            onClick={handleDeal}
            disabled={dealing}
          >
            {dealing ? 'Dealing...' : 'Deal'}
          </button>
        </section>
      </div>
    </div>
  )
}
