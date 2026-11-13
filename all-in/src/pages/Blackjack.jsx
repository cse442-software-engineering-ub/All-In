import { useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useBalance } from '../context/BalanceContext.jsx'
import { dealBlackjack } from '../api/blackjack.js'
import './Blackjack.css'
import HowToPlayButton from '../components/HowToPlay.jsx'

// Blackjack (card 148): one automatic round against the dealer per bet. The
// server shuffles, plays both hands (each draws to 17) and pays out
// (api/gameLogic/blackjackGame.php); this page only shows the cards it sends
// back, in the order it sends them.

const PRESET_BETS = [1000, 5000, 10000, 50000]
// Chip color for each preset bet, in the same order (same as Lucky Sevens)
const CHIP_COLORS = ['#c0392b', '#1d4ed8', '#2f8a4f', '#111827']
const LOBBY = '/home' // Home, where all the game cards are (card 89)
const START_CARDS = 2 // face-down cards per hand before the first deal
const START_MESSAGE = 'Pick a bet, then deal'
// Deal stays "Dealing..." at least this long: about when the last card has
// turned over (Blackjack.css: 70ms apart, 350ms each). A fast server would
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

// A hand the page can draw: 2 or more cards like "AS" or "10H"
function isHand(hand) {
  return Array.isArray(hand) && hand.length >= 2
    && hand.every((card) => typeof card === 'string' && CARD_PATTERN.test(card))
}

function resultMessage(res) {
  const { playerTotal, dealerTotal } = res
  if (res.result === 'win') {
    if (res.blackjack) return `Blackjack! You win ${res.balanceChange} chips`
    if (dealerTotal > 21) return `Dealer busts with ${dealerTotal}. You win!`
    return `You win! Your ${playerTotal} beats the dealer's ${dealerTotal}`
  }
  if (res.result === 'loss') {
    if (playerTotal > 21) return `Bust! You went over 21 with ${playerTotal}`
    if (dealerTotal === 21 && res.dealerHand.length === 2) return 'Dealer has blackjack'
    return `Dealer wins. Their ${dealerTotal} beats your ${playerTotal}`
  }
  return 'Push. Your bet is returned'
}

// One playing card; `card` is null while it is face down
function PlayingCard({ card, index }) {
  if (!card) {
    return <li className="bj-card is-down" aria-label="Face-down card" />
  }
  const [, rank, suitCode] = card.match(CARD_PATTERN)
  const suit = SUITS[suitCode]
  return (
    <li
      className={`bj-card is-up${suit.red ? ' is-red' : ''}`}
      style={{ '--deal-delay': `${index * 70}ms` }}
      aria-label={`${RANK_NAMES[rank] ?? rank} of ${suit.name}`}
      data-card={card}
    >
      <span className="bj-card-corner" aria-hidden="true">
        {rank}
        <br />
        {suit.symbol}
      </span>
      <span className="bj-card-suit" aria-hidden="true">{suit.symbol}</span>
    </li>
  )
}

function Hand({ id, label, cards, total }) {
  const shown = cards ?? Array(START_CARDS).fill(null)
  return (
    <section className="bj-hand" aria-labelledby={`${id}_label`}>
      <h2 id={`${id}_label`} className="bj-hand-label">
        {label}
        {total != null && <span className="bj-hand-total"> · {total}</span>}
      </h2>
      <ul id={id} className="bj-cards">
        {shown.map((card, i) => (
          <PlayingCard key={card ?? `down-${i}`} card={card} index={i} />
        ))}
      </ul>
    </section>
  )
}

export default function Blackjack() {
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
      const res = await dealBlackjack({ betAmount: bet })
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
    <div id="bj_page" className="bj-page">
      <div className="bj-inner">
        <div className="bj-titlerow">
          <button type="button" id="bj_back_button" className="bj-back" onClick={() => navigate(LOBBY)} aria-label="Back to Home">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h1 id="bj_heading" className="bj-heading">Blackjack</h1>
          <HowToPlayButton gameId="blackjack" />
        </div>

        <section className="bj-table">
          <Hand id="bj_dealer_hand" label="Dealer's hand" cards={round?.dealerHand} total={round?.dealerTotal} />
          <Hand id="bj_player_hand" label="Your hand" cards={round?.playerHand} total={round?.playerTotal} />

          <p id="bj_message" className={`bj-message${outcome}`} aria-live="polite">
            {message}
          </p>

          <p className="bj-label">Your bet</p>
          <div className="bj-bets" role="radiogroup" aria-label="Your bet">
            {PRESET_BETS.map((amount, i) => (
              <button
                key={amount}
                type="button"
                role="radio"
                aria-checked={bet === amount}
                className="bj-chip"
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
            id="bj_deal_button"
            className="bj-deal"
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
