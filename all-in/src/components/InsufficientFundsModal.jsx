import { useEffect, useRef } from 'react'
import './InsufficientFundsModal.css'

// Shown by every game when a bet is larger than the balance (checked in the
// browser first, and again by the server). "Back to lobby" goes to the game
// selection page. Styled by its own InsufficientFundsModal.css, so it looks
// the same on any game page. Its IDs (nsf-dialog, nsf-title, nsf-desc,
// nsf-back-button, nsf-change-button) are what the task tests look for.
export default function InsufficientFundsModal({ bet, balance, onBackToLobby, onChangeBet }) {
  const primaryRef = useRef(null)
  useEffect(() => { primaryRef.current?.focus() }, [])

  return (
    <div className="nsf-backdrop" role="presentation">
      <div id="nsf-dialog" className="nsf-modal" role="alertdialog" aria-modal="true" aria-labelledby="nsf-title" aria-describedby="nsf-desc">
        <h2 id="nsf-title" className="nsf-title">Insufficient Funds</h2>
        <p id="nsf-desc" className="nsf-text">
          Your bet of <strong>{bet.toLocaleString()}</strong> is more than your balance of{' '}
          <strong>{balance === null ? '\u2014' : balance.toLocaleString()}</strong> coins.
        </p>
        <div className="nsf-actions">
          <button ref={primaryRef} id="nsf-back-button" type="button" className="nsf-btn nsf-btn-gold" onClick={onBackToLobby}>
            Back to lobby
          </button>
          <button id="nsf-change-button" type="button" className="nsf-btn nsf-btn-ghost" onClick={onChangeBet}>
            Change bet
          </button>
        </div>
      </div>
    </div>
  )
}
