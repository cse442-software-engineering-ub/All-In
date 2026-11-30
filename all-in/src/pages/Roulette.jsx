import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useBalance } from '../context/BalanceContext.jsx'
import { ApiError, isInsufficientFunds } from '../api/client.js'
import { spinRoulette } from '../api/roulette.js'
import { playResult, playWheelSpin, stopGameSounds } from '../audio/gameSounds.js'
import InsufficientFundsModal from '../components/InsufficientFundsModal.jsx'
import './Roulette.css'
import HowToPlayButton from '../components/HowToPlay.jsx'
import GameTips from '../components/GameTips.jsx'
import CollectibleToast from '../components/CollectibleToast.jsx'

// Roulette (#/games/roulette, card 175). The player picks one bet (Red,
// Black, Odd, Even, 1-18, 19-36 or one number 0-36) and a chip, and presses
// Spin. The server (api/gameLogic/rouletteGame.php, card 176) picks the
// number and settles the bet; this page only turns the wheel to the number
// it sends back and shows the result. Red, Black, Odd, Even, 1-18 and 19-36
// pay 1 to 1, a single number 35 to 1, and 0 loses every bet except a bet
// on 0.

const LOBBY = '/home' // Home, where all the game cards are (card 89)
const CHIPS = [1000, 5000, 10000, 50000]
// Chip color for each bet, in the same order (same as Blackjack)
const CHIP_COLORS = ['#c0392b', '#1d4ed8', '#2f8a4f', '#111827']
const START_MESSAGE = 'Pick a bet, then spin'
const ERROR_MESSAGE = 'Something went wrong. Try again.'
const SPIN_MS = 4000 // how long the wheel turns (matches Roulette.css)
const TURNS = 5 // whole turns before the wheel settles
const RECENT_COUNT = 5

// The numbers in the order they sit around a single-zero wheel, clockwise
const WHEEL_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23,
  10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26]
const STEP = 360 / WHEEL_ORDER.length
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36])

// The six bets that pay 1 to 1, with the betType the server expects
const OUTSIDE_BETS = [
  { type: 'red', label: 'Red' },
  { type: 'black', label: 'Black' },
  { type: 'odd', label: 'Odd' },
  { type: 'even', label: 'Even' },
  { type: 'low', label: '1-18' },
  { type: 'high', label: '19-36' },
]

const colorOf = (n) => (n === 0 ? 'green' : RED.has(n) ? 'red' : 'black')
const capital = (s) => s.charAt(0).toUpperCase() + s.slice(1)
const fmt = (n) => n.toLocaleString('en-US')

function formatChip(n) {
  return n >= 10000 ? `${n / 1000}K` : String(n)
}

function betLabel(pick) {
  if (pick.type === 'number') return String(pick.number)
  return OUTSIDE_BETS.find((b) => b.type === pick.type).label
}

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)))

// The wheel: 37 pockets around a circle, each with its number, drawn once
function Wheel({ rotation, instant }) {
  const r = 150 // outer edge of the pockets
  const inner = 98 // inner edge of the pockets
  const at = (deg, radius) => {
    const rad = ((deg - 90) * Math.PI) / 180
    return [radius * Math.cos(rad), radius * Math.sin(rad)]
  }
  return (
    <svg className="ro-wheel-svg" viewBox="-160 -160 320 320" aria-hidden="true">
      <circle r="158" className="ro-wheel-rim" />
      <g
        className={`ro-wheel-turn${instant ? ' is-instant' : ''}`}
        style={{ transform: `rotate(${rotation}deg)` }}
      >
        {WHEEL_ORDER.map((n, i) => {
          const a0 = i * STEP - STEP / 2
          const a1 = i * STEP + STEP / 2
          const [x0, y0] = at(a0, r)
          const [x1, y1] = at(a1, r)
          const [x2, y2] = at(a1, inner)
          const [x3, y3] = at(a0, inner)
          const [tx, ty] = at(i * STEP, (r + inner) / 2 + 8)
          return (
            <g key={n}>
              <path
                className={`ro-pocket is-${colorOf(n)}`}
                d={`M${x0} ${y0} A${r} ${r} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${inner} ${inner} 0 0 0 ${x3} ${y3} Z`}
              />
              <text
                className="ro-pocket-num"
                x={tx}
                y={ty}
                transform={`rotate(${i * STEP} ${tx} ${ty})`}
              >
                {n}
              </text>
            </g>
          )
        })}
        <circle r={inner} className="ro-wheel-hub" />
      </g>
      {/* the pointer at the top marks the winning pocket */}
      <path className="ro-wheel-pointer" d="M0 -132 L-10 -156 L10 -156 Z" />
    </svg>
  )
}

export default function Roulette() {
  const navigate = useNavigate()
  const { loggedIn, logout } = useAuth()
  const { balance, refreshBalance } = useBalance()

  const [pick, setPick] = useState(null) // { type, number? }
  // a medal the last spin unlocked (card 226), shown by CollectibleToast
  const [unlock, setUnlock] = useState(null)
  const [chip, setChip] = useState(CHIPS[0])
  const [spinning, setSpinning] = useState(false)
  const [rotation, setRotation] = useState(0)
  const [instant, setInstant] = useState(false)
  const [result, setResult] = useState(null) // { number, color } once the wheel stops
  const [recent, setRecent] = useState([]) // newest first
  const [message, setMessage] = useState(START_MESSAGE)
  const [showNsf, setShowNsf] = useState(false)
  // Set right away on Spin, before React re-renders, so a fast double-click
  // can't send two bets
  const spinLock = useRef(false)
  // true once the player has left the page, so a spin that is still going
  // plays no spin or result sound on the next page
  const left = useRef(false)
  useEffect(() => {
    left.current = false
    return () => {
      left.current = true
      stopGameSounds()
    }
  }, [])

  // Games are for signed-in players; send everyone else to log in first
  if (!loggedIn) return <Navigate to="/login" replace />

  const choose = (next, nextChip = chip) => {
    setPick(next)
    setMessage(`Your bet: ${fmt(nextChip)} on ${betLabel(next)}`)
  }

  const chooseChip = (amount) => {
    setChip(amount)
    if (pick) setMessage(`Your bet: ${fmt(amount)} on ${betLabel(pick)}`)
  }

  async function handleSpin() {
    if (spinLock.current || !pick) return
    // Quick check here so the server isn't asked; it checks again
    if (balance !== null && chip > balance) {
      setShowNsf(true)
      return
    }

    spinLock.current = true
    setSpinning(true)
    setResult(null)
    setMessage('Spinning...')

    let res
    try {
      res = await spinRoulette({ betType: pick.type, betNumber: pick.number, betAmount: chip })
    } catch (err) {
      spinLock.current = false
      setSpinning(false)
      const msg = err instanceof ApiError ? err.message : ''
      if (msg === 'not logged in' || (err instanceof ApiError && err.status === 401 && msg === 'missing required fields')) {
        logout() // the guard above then opens the login page
        return
      }
      if (isInsufficientFunds(err)) {
        // the page's balance was out of date; show the real one in the pop-up
        await refreshBalance()
        setMessage(`Your bet: ${fmt(chip)} on ${betLabel(pick)}`)
        setShowNsf(true)
        return
      }
      setMessage(msg === 'balance limit reached' ? "You've reached the chip limit." : ERROR_MESSAGE)
      return
    }

    const number = Number(res.number)
    const index = WHEEL_ORDER.indexOf(number)
    if (index < 0) {
      spinLock.current = false
      setSpinning(false)
      setMessage(ERROR_MESSAGE)
      return
    }

    // turn the wheel so the winning pocket stops under the pointer at the top
    const reduce = prefersReducedMotion()
    setInstant(reduce)
    setRotation((prev) => {
      const whole = Math.ceil(prev / 360) * 360
      return whole + (reduce ? 0 : TURNS * 360) + ((360 - index * STEP) % 360)
    })
    if (!reduce && !left.current) playWheelSpin(SPIN_MS) // only while the wheel turns
    await wait(reduce ? 0 : SPIN_MS)

    const color = colorOf(number)
    setResult({ number, color })
    setRecent((list) => [{ number, color, key: Date.now() }, ...list].slice(0, RECENT_COUNT))
    const change = Number(res.balanceChange)
    setMessage(
      `The ball landed on ${number} ${capital(color)}. `
      + (res.win ? `You win ${fmt(change)}!` : `You lose ${fmt(Math.abs(change))}.`),
    )
    if (!left.current) playResult(Boolean(res.win))
    if (res.newCollectable != null) setUnlock({ key: Date.now(), item: res.newCollectable })
    // the header shows the saved balance, which is newBalance
    refreshBalance()
    spinLock.current = false
    setSpinning(false)
  }

  const outcome = result && !spinning ? ` is-${result.color}` : ''
  const won = /You win/.test(message)

  return (
    <div id="roulette_page" className="ro-page">
      <div className="ro-inner">
        <div className="ro-titlerow">
          <button type="button" id="roulette_back" className="ro-back" onClick={() => navigate(LOBBY)} aria-label="Back to Home">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h1 id="roulette_title" className="ro-heading">Roulette</h1>
          <HowToPlayButton gameId="roulette" />
        </div>

        <section className="ro-table">
          <div id="roulette_wheel" className={`ro-wheel${spinning ? ' is-spinning' : ''}`}>
            <Wheel rotation={rotation} instant={instant} />
            <div id="roulette_result" className={`ro-result${outcome}`} aria-live="polite">
              {result && !spinning ? result.number : ''}
            </div>
          </div>

          <p id="roulette_message" className={`ro-message${won ? ' is-win' : ''}`} role="status">{message}</p>

          <p className="ro-label">Your bet</p>
          <div className="ro-outside">
            {OUTSIDE_BETS.map((b) => (
              <button
                key={b.type}
                type="button"
                id={`roulette_bet_${b.type}`}
                className={`ro-bet is-${b.type}`}
                aria-pressed={pick?.type === b.type}
                disabled={spinning}
                onClick={() => choose({ type: b.type })}
              >
                {b.label}
              </button>
            ))}
          </div>

          <div className="ro-numbers" role="group" aria-label="Bet on one number">
            {Array.from({ length: 37 }, (_, n) => (
              <button
                key={n}
                type="button"
                id={`roulette_bet_number_${n}`}
                className={`ro-num is-${colorOf(n)}${n === 0 ? ' is-zero' : ''}`}
                aria-pressed={pick?.type === 'number' && pick.number === n}
                disabled={spinning}
                onClick={() => choose({ type: 'number', number: n })}
              >
                {n}
              </button>
            ))}
          </div>

          <p className="ro-label">Chip</p>
          <div className="ro-chips" role="radiogroup" aria-label="Chip">
            {CHIPS.map((amount, i) => (
              <button
                key={amount}
                type="button"
                role="radio"
                id={`roulette_chip_${amount}`}
                aria-checked={chip === amount}
                className="ro-chip"
                style={{ '--chip': CHIP_COLORS[i] }}
                disabled={spinning}
                onClick={() => chooseChip(amount)}
              >
                {formatChip(amount)}
              </button>
            ))}
          </div>

          <button type="button" id="roulette_spin" className="ro-spin" onClick={handleSpin} disabled={spinning || !pick}>
            {spinning ? 'Spinning...' : 'Spin'}
          </button>

          <div className="ro-recent-wrap">
            <p className="ro-label">Recent spins</p>
            <ol id="roulette_recent" className="ro-recent">
              {recent.length === 0 ? (
                <li className="ro-recent-none">None yet</li>
              ) : (
                recent.map((r) => (
                  <li key={r.key} className={`ro-recent-ball is-${r.color}`} aria-label={`${r.number} ${r.color}`}>{r.number}</li>
                ))
              )}
            </ol>
          </div>
        </section>
        <GameTips gameId="roulette" />
      </div>
      {unlock && <CollectibleToast key={unlock.key} itemId={unlock.item} />}

      {showNsf && (
        <InsufficientFundsModal
          bet={chip}
          balance={balance}
          onBackToLobby={() => navigate(LOBBY)}
          onChangeBet={() => setShowNsf(false)}
        />
      )}
    </div>
  )
}
