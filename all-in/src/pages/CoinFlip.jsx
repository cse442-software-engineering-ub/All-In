import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import * as api from '../api/coinflip.js'
import InsufficientFundsModal from '../components/InsufficientFundsModal.jsx'
import './CoinFlip.css'

const PRESET_BETS = [1000, 5000, 10000, 50000]

function formatBet(n) {
  if (n >= 10000 && n % 1000 === 0) return `${n / 1000}K`
  return String(n)
}

export default function CoinFlip() {
  const navigate = useNavigate()

  // Balance is loaded from the server when the page opens. After each flip the
  // server returns balanceChange (+bet on a win, -bet on a loss), which is
  // added to it. The page never decides the outcome itself.
  const [balance, setBalance] = useState(null)
  const [loadError, setLoadError] = useState(null)

  function loadBalance() {
    setLoadError(null)
    api.getBalance()
      .then((res) => setBalance(res.balance))
      .catch((err) => setLoadError(err.message))
  }
  useEffect(loadBalance, [])

  const [call, setCall] = useState('heads')
  const [bet, setBet] = useState(null)
  const [customOpen, setCustomOpen] = useState(false)
  const [customValue, setCustomValue] = useState('')
  const [isCustomBet, setIsCustomBet] = useState(false)

  // 'idle' | 'flipping' | 'done'
  const [phase, setPhase] = useState('idle')
  const [outcome, setOutcome] = useState(null) // { result, won, bet }
  const [message, setMessage] = useState('Select a bet, then tap the coin to flip')
  const [showNsf, setShowNsf] = useState(false)

  const flipping = phase === 'flipping'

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

  function applyCustom(e) {
    e.preventDefault()
    const n = Number(customValue)
    if (!Number.isInteger(n) || n <= 0) {
      setMessage('Custom bet must be a whole number above 0')
      return
    }
    setBet(n)
    setIsCustomBet(true)
    setCustomOpen(false)
    setMessage('Tap the coin to flip')
    resetResult()
  }

  async function handleFlip() {
    if (flipping) return
    if (bet === null) {
      setMessage('Pick a bet first')
      return
    }
    // Quick check in the browser so we don't bother the server.
    // The server checks again; that's the check that actually matters.
    if (bet > balance) {
      setShowNsf(true)
      return
    }

    setPhase('flipping')
    setOutcome(null)
    setMessage('Flipping...')
    try {
      const res = await api.flipCoin({ guess: call, betAmount: bet })
      // a win means the coin landed on the guess, a loss on the other side
      const won = res.balanceChange > 0
      const result = won ? call : (call === 'heads' ? 'tails' : 'heads')
      setBalance((b) => b + res.balanceChange)
      setOutcome({ result, won, bet })
      setPhase('done')
      setMessage(
        won
          ? `You won ${bet.toLocaleString()} coins!`
          : `You lost ${bet.toLocaleString()} coins`
      )
    } catch (err) {
      setPhase('idle')
      if (api.isInsufficientFunds(err)) {
        setShowNsf(true)
        setMessage('Select a bet, then tap the coin to flip')
      } else {
        setMessage(err.message)
      }
    }
  }

  if (loadError) {
    return (
      <div className="cf-screen cf-lobby">
        <h1 className="cf-lobby-title">Couldn't load your balance</h1>
        <p className="cf-lobby-text">{loadError}</p>
        <button type="button" className="cf-btn cf-btn-gold" onClick={loadBalance}>Try again</button>
      </div>
    )
  }
  if (balance === null) {
    return <div className="cf-screen cf-lobby"><p className="cf-lobby-text">Loading...</p></div>
  }

  const coinFace = outcome ? (outcome.result === 'heads' ? 'H' : 'T') : '?'
  const coinLabel = flipping
    ? 'FLIPPING...'
    : outcome
      ? `${outcome.result.toUpperCase()}!`
      : 'TAP TO FLIP'

  return (
    <div className="cf-screen">
      <header className="cf-header">
        <button type="button" className="cf-back" onClick={() => navigate('/')} aria-label="Back to lobby">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="cf-title">Coin Flip</h1>
        <div className="cf-balance" aria-live="polite" aria-label={`Balance: ${balance} coins`}>
          <span className="cf-chip-icon" aria-hidden="true" />
          <span>{balance.toLocaleString()}</span>
        </div>
      </header>

      <main className="cf-main">
        <p className="cf-eyebrow cf-eyebrow--muted">Select your call &amp; bet</p>

        <button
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

        <p className={`cf-coin-label ${outcome ? (outcome.won ? 'is-win' : 'is-loss') : ''}`}>{coinLabel}</p>
        <p className="cf-coin-message" aria-live="polite">{message}</p>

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
              onClick={() => { setCustomOpen(!customOpen); setCustomValue(isCustomBet ? String(bet) : '') }}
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
                type="number"
                inputMode="numeric"
                min="1"
                step="1"
                placeholder="Enter amount"
                value={customValue}
                onChange={(e) => setCustomValue(e.target.value)}
                autoFocus
              />
              <button type="submit" className="cf-btn cf-btn-gold">Set</button>
            </form>
          )}

          <p className="cf-bet-hint">
            Bet: {bet === null ? '\u2014' : bet.toLocaleString()} <span aria-hidden="true">&middot;</span> Tap the pencil for custom
          </p>
        </section>
      </main>

      {showNsf && (
        <InsufficientFundsModal
          bet={bet}
          balance={balance}
          onBackToLobby={() => navigate('/')}
          onChangeBet={() => setShowNsf(false)}
        />
      )}
    </div>
  )
}
