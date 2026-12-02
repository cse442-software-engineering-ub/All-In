import { useEffect, useRef, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useBalance } from '../context/BalanceContext.jsx'
import * as api from '../api/coinflip.js'
import { playCoinToss, playResult, stopGameSounds } from '../audio/gameSounds.js'
import { isInsufficientFunds } from '../api/client.js'
import InsufficientFundsModal from '../components/InsufficientFundsModal.jsx'
import BalanceDisplay from '../components/BalanceDisplay.jsx'
import CollectibleToast from '../components/CollectibleToast.jsx'
import coinIcon from '../assets/games/coin-icon.svg'
// theme.css styles the balance chip; AppLayout loads it, but this page
// renders outside AppLayout
import '../styles/theme.css'
import './CoinFlip.css'
import HowToPlayButton from '../components/HowToPlay.jsx'
import GameTips from '../components/GameTips.jsx'

const PRESET_BETS = [1000, 5000, 10000, 50000]
const LOBBY = '/home' // Home, where all the game cards are (card 89)
// The server answers in milliseconds, so the coin always spins at least this
// long (like Lucky Sevens' SPIN_DURATION_MS). Presses during the spin are
// ignored.
const MIN_FLIP_MS = 1200
// The smallest bet, the same as the other games (coinFlipGame.php, card 225)
const MIN_BET = 1000
// The biggest bet, the same as coinFlipGame.php's MAX_BET (card 220). The
// custom bet is capped at this or the balance, whichever is lower.
const MAX_BET = 100000

// The amount on a chip. From 10,000 up it's short (10K, 12.3K, 2.1B) so a
// big custom bet still fits inside the chip; the line under the chips shows
// it in full. It's cut, never rounded up: 99,999 is 99.9K, not 100K.
const shortBet = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1, roundingMode: 'trunc' })
function formatBet(n) {
  return n >= 10000 ? shortBet.format(n) : String(n)
}

export default function CoinFlip() {
  const navigate = useNavigate()
  const { loggedIn } = useAuth()

  // The balance comes from BalanceContext (shown in this page's header) and is
  // re-fetched from the server after each flip. The server decides the
  // outcome; the page only shows it.
  const { balance, refreshBalance } = useBalance()

  const [call, setCall] = useState('heads')
  const [bet, setBet] = useState(null)
  const [customOpen, setCustomOpen] = useState(false)
  const [customValue, setCustomValue] = useState('')
  const [isCustomBet, setIsCustomBet] = useState(false)
  // the line under the custom field when it was lowered to the balance
  const [customNote, setCustomNote] = useState('')

  // 'idle' | 'flipping' | 'done'
  const [phase, setPhase] = useState('idle')
  const [outcome, setOutcome] = useState(null) // { result, won, bet }
  const [message, setMessage] = useState('Select a bet, then tap the coin to flip')
  const [showNsf, setShowNsf] = useState(false)
  // the "smallest bet is 1,000" pop-up that fades out on its own (card 225);
  // a new number starts it again
  const [minToast, setMinToast] = useState(0)
  // { key, item } for the latest newCollectable from the server (card 128)
  const [unlock, setUnlock] = useState(null)

  const flipping = phase === 'flipping'
  // Set the moment a flip starts, before React re-renders, so pressing the
  // coin many times fast can only ever send one request.
  const inFlight = useRef(false)
  // true once the player has left the page, so a flip still waiting for the
  // server plays no result sound on the next page
  const left = useRef(false)
  useEffect(() => {
    left.current = false
    return () => {
      left.current = true
      stopGameSounds()
    }
  }, [])

  function choosePreset(amount) {
    setBet(amount)
    setIsCustomBet(false)
    setCustomOpen(false)
    resetResult()
  }

  function resetResult() {
    if (phase === 'done') {
      setPhase('idle')
      setOutcome(null)
      setMessage('Tap the coin to flip')
    }
  }

  // The custom field (card 221) takes digits only, so the "e", "+", "-"
  // and "." a number field lets through can't be typed or pasted. A number
  // above the biggest bet (card 220) or the player's balance, whichever is
  // lower, is lowered to it, with a note under the field saying which.
  function changeCustom(raw) {
    const digits = raw.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    const limit = Math.min(balance ?? MAX_BET, MAX_BET)
    if (digits !== '' && Number(digits) > limit) {
      setCustomValue(limit > 0 ? String(limit) : '')
      setCustomNote(
        limit <= 0 ? "You don't have any coins to bet"
          : limit === MAX_BET ? `The biggest bet is ${MAX_BET.toLocaleString()} coins`
            : `You can bet up to your balance: ${limit.toLocaleString()} coins`,
      )
      return
    }
    setCustomValue(digits)
    setCustomNote('')
  }

  function toggleCustom() {
    setCustomOpen(!customOpen)
    setCustomValue(isCustomBet ? String(bet) : '')
    setCustomNote('')
  }

  function applyCustom(e) {
    e.preventDefault()
    const n = Number(customValue)
    if (customValue === '' || !Number.isInteger(n) || n < MIN_BET) {
      setMessage(`The smallest bet is ${MIN_BET.toLocaleString()} coins`)
      setMinToast((n) => n + 1)
      return
    }
    // over the biggest bet, or the balance went down since it was typed
    // (another tab's game)
    if (n > MAX_BET || (balance !== null && n > balance)) {
      changeCustom(customValue)
      return
    }
    setBet(n)
    setIsCustomBet(true)
    setCustomOpen(false)
    setMessage('Tap the coin to flip')
    resetResult()
  }

  async function handleFlip() {
    if (flipping || inFlight.current) return
    if (bet === null) {
      setMessage('Pick a bet first')
      return
    }
    // Quick check in the browser so we don't bother the server.
    // The server checks again; that's the check that actually matters.
    if (balance !== null && bet > balance) {
      setShowNsf(true)
      return
    }

    inFlight.current = true
    setPhase('flipping')
    setOutcome(null)
    setMessage('Flipping...')
    playCoinToss()
    const minFlip = new Promise((resolve) => setTimeout(resolve, MIN_FLIP_MS))
    try {
      const [res] = await Promise.all([api.flipCoin({ guess: call, betAmount: bet }), minFlip])
      // a win means the coin landed on the guess, a loss on the other side
      const won = res.balanceChange > 0
      const result = won ? call : (call === 'heads' ? 'tails' : 'heads')
      refreshBalance()
      setOutcome({ result, won, bet })
      setPhase('done')
      if (!left.current) playResult(won)
      setMessage(
        won
          ? `You won ${bet.toLocaleString()} coins!`
          : `You lost ${bet.toLocaleString()} coins`
      )
      if (res.newCollectable != null) setUnlock({ key: Date.now(), item: res.newCollectable })
    } catch (err) {
      await minFlip
      setPhase('idle')
      if (isInsufficientFunds(err)) {
        // The page's balance was out of date; show the real one in the pop-up
        await refreshBalance()
        setShowNsf(true)
        setMessage('Select a bet, then tap the coin to flip')
      } else if (err.message.startsWith('invalid bet: must be at most')) {
        // only if the page and server disagree on the biggest bet
        setMessage(`The biggest bet is ${MAX_BET.toLocaleString()} coins`)
      } else if (err.message.startsWith('invalid bet')) {
        setMessage(`The smallest bet is ${MIN_BET.toLocaleString()} coins`)
        setMinToast((n) => n + 1)
      } else {
        setMessage(err.message)
      }
    } finally {
      inFlight.current = false
    }
  }

  // Games are for signed-in players, as on the game selection page.
  if (!loggedIn) return <Navigate to="/login" replace />

  const coinFace = outcome ? (outcome.result === 'heads' ? 'H' : 'T') : '?'
  const coinLabel = flipping
    ? 'FLIPPING...'
    : outcome
      ? `${outcome.result.toUpperCase()}!`
      : 'TAP TO FLIP'

  return (
    // cf_page paints the Log In page's navy edge to edge; .cf-screen keeps
    // the game at a comfortable width
    <div id="cf_page" className="cf-page">
      {/* A few gold coins drifting in the background, decoration only */}
      <div className="cf-floaters" aria-hidden="true">
        {[0, 1, 2, 3, 4, 5].map((i) => <img key={i} src={coinIcon} alt="" />)}
      </div>

      <div className="cf-screen">
        <header className="cf-header">
          <button type="button" className="cf-back" onClick={() => navigate(LOBBY)} aria-label="Back to Home">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h1 id="cf_heading" className="cf-title">Coin Flip</h1>
          <BalanceDisplay />
          <HowToPlayButton gameId="coin-flip" />
        </header>

        <main className="cf-main">
          <p className="cf-eyebrow cf-eyebrow--muted cf-intro">Select your call &amp; bet</p>

          {/* Green felt table with the coin, the result and the message */}
          <div className="cf-stage">
            <button
              id="coinflip_coin"
              type="button"
              className={`cf-coin ${flipping ? 'is-flipping' : ''} ${outcome ? (outcome.won ? 'is-win' : 'is-loss') : ''}`}
              onClick={handleFlip}
              disabled={flipping}
              aria-label={flipping ? 'Flipping' : 'Flip the coin'}
            >
              <span className="cf-coin-inner">
                <span className="cf-coin-face">{coinFace}</span>
              </span>
            </button>

            <p id="coinflip_coin_label" className={`cf-coin-label ${outcome ? (outcome.won ? 'is-win' : 'is-loss') : ''}`}>{coinLabel}</p>
            <p id="coinflip_message" className="cf-coin-message" aria-live="polite">{message}</p>
          </div>

          <div className="cf-controls">
            <section className="cf-control">
              <p className="cf-eyebrow">Your call</p>
              <div className="cf-segmented" role="radiogroup" aria-label="Your call">
                {['heads', 'tails'].map((side) => (
                  <button
                    key={side}
                    type="button"
                    role="radio"
                    aria-checked={call === side}
                    className={`cf-segment ${call === side ? 'is-selected' : ''}`}
                    onClick={() => { setCall(side); resetResult() }}
                    disabled={flipping}
                  >
                    {side === 'heads' ? 'Heads' : 'Tails'}
                  </button>
                ))}
              </div>
            </section>

            <section className="cf-control">
              <p className="cf-eyebrow">Your bet</p>
              {/* Bets look like casino chips; each amount has its own chip color */}
              <div className="cf-bet-row" role="radiogroup" aria-label="Your bet">
                {PRESET_BETS.map((amount) => (
                  <button
                    key={amount}
                    type="button"
                    role="radio"
                    aria-checked={bet === amount && !isCustomBet}
                    className={`cf-bet-chip ${bet === amount && !isCustomBet ? 'is-selected' : ''}`}
                    onClick={() => choosePreset(amount)}
                    disabled={flipping}
                  >
                    {formatBet(amount)}
                  </button>
                ))}
                <button
                  type="button"
                  role="radio"
                  aria-checked={isCustomBet}
                  aria-label="Custom bet"
                  className={`cf-bet-chip ${isCustomBet ? 'is-selected' : ''}`}
                  onClick={toggleCustom}
                  disabled={flipping}
                >
                  {isCustomBet ? formatBet(bet) : (
                    <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
                      <path d="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" />
                    </svg>
                  )}
                </button>
              </div>

              {customOpen && (
                <form className="cf-custom-bet" onSubmit={applyCustom}>
                  <label htmlFor="custom-bet-input" className="cf-visually-hidden">Custom bet amount</label>
                  <input
                    id="custom-bet-input"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    autoComplete="off"
                    placeholder="At least 1,000"
                    value={customValue}
                    onChange={(e) => changeCustom(e.target.value)}
                    aria-describedby={customNote ? 'coinflip_custom_note' : undefined}
                    autoFocus
                  />
                  <button id="cf_set_button" type="submit" className="cf-btn cf-btn-gold">Set</button>
                </form>
              )}
              {customOpen && customNote && (
                <p id="coinflip_custom_note" className="cf-custom-note" role="status">{customNote}</p>
              )}

              <p id="coinflip_bet_hint" className="cf-bet-hint">
                Bet: {bet === null ? '\u2014' : bet.toLocaleString()} <span aria-hidden="true">&middot;</span> Tap the pencil for custom
              </p>
            </section>
          </div>
        </main>
        <GameTips gameId="coin-flip" />
      </div>

      {minToast > 0 && (
        <div
          key={minToast}
          id="coinflip_min_toast"
          className="cf-min-toast"
          role="status"
          onAnimationEnd={() => setMinToast(0)}
        >
          The smallest bet is {MIN_BET.toLocaleString()} coins
        </div>
      )}
      {showNsf && (
        <InsufficientFundsModal
          bet={bet}
          balance={balance}
          onBackToLobby={() => navigate(LOBBY)}
          onChangeBet={() => setShowNsf(false)}
        />
      )}

      {unlock && <CollectibleToast key={unlock.key} itemId={unlock.item} />}
    </div>
  )
}