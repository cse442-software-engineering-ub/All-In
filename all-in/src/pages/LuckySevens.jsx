import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useBalance } from '../context/BalanceContext.jsx'
import { spinSlots } from '../api/slots.js'
import './LuckySevens.css'

const PRESET_BETS = [1000, 5000, 10000, 50000]
const SPIN_DURATION_MS = 1600
const IDLE_REELS = ['7', '7', '7']

function formatBet(n) {
  if (n >= 10000 && n % 1000 === 0) return `${n / 1000}K`
  return String(n)
}

export default function LuckySevens() {
  const navigate = useNavigate()
  const { loggedIn } = useAuth()
  const { balance, refreshBalance } = useBalance()

  const [bet, setBet] = useState(PRESET_BETS[0])
  const [reels, setReels] = useState(IDLE_REELS)
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState(null) // { win, payout }
  const [message, setMessage] = useState('Pick a bet, then spin')

  async function handleSpin() {
    if (spinning) return
    if (!loggedIn) {
      setMessage('You need to log in to play.')
      return
    }
    // Quick check in the browser so we don't bother the server.
    // The server checks again; that's the check that actually matters.
    if (balance !== null && bet > balance) {
      setMessage('Not enough chips for that bet.')
      return
    }

    setSpinning(true)
    setResult(null)
    setMessage('Spinning...')

    const spinPromise = spinSlots({ betAmount: bet })
    const minSpinDelay = new Promise((resolve) => setTimeout(resolve, SPIN_DURATION_MS))

    try {
      const [res] = await Promise.all([spinPromise, minSpinDelay])
      setReels(res.reels)
      setResult({ win: res.win, payout: res.payout })
      setMessage(
        res.win
          ? `You won ${res.payout.toLocaleString()} chips!`
          : 'No match this time'
      )
      refreshBalance()
    } catch (err) {
      await minSpinDelay
      setMessage(err.message)
    } finally {
      setSpinning(false)
    }
  }

  return (
    <div className="ls-screen">
      <div className="ls-page-header">
        <button type="button" className="ls-back" onClick={() => navigate('/')} aria-label="Back to lobby">
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
            <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
        <h1 className="ls-title">Lucky Sevens</h1>
      </div>

      <main className="ls-main">
        <div className="ls-reels" aria-label={`Reels: ${reels.join(', ')}`}>
          {reels.map((symbol, i) => (
            <div key={i} className={`ls-reel ${spinning ? 'is-spinning' : ''}`}>
              {spinning ? '' : symbol}
            </div>
          ))}
        </div>

        <p className={`ls-message ${result ? (result.win ? 'is-win' : 'is-loss') : ''}`} aria-live="polite">
          {message}
        </p>

        <section className="ls-control">
          <p className="eyebrow">Your bet</p>
          <div className="bet-row" role="radiogroup" aria-label="Your bet">
            {PRESET_BETS.map((amount) => (
              <button
                key={amount}
                type="button"
                role="radio"
                aria-checked={bet === amount}
                className={`bet-chip ${bet === amount ? 'is-selected' : ''}`}
                onClick={() => setBet(amount)}
                disabled={spinning}
              >
                {formatBet(amount)}
              </button>
            ))}
          </div>
        </section>

        <button
          type="button"
          className="app-btn app-btn-gold ls-spin-btn"
          onClick={handleSpin}
          disabled={spinning}
        >
          {spinning ? 'Spinning...' : 'Spin'}
        </button>
      </main>
    </div>
  )
}
