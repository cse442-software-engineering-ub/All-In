import { useEffect, useRef } from 'react'

// Shown when a bet is larger than the balance (checked in the browser first,
// and again by the server). "Back to lobby" goes to the game selection page.
export default function InsufficientFundsModal({ bet, balance, onBackToLobby, onChangeBet }) {
  const primaryRef = useRef(null)
  useEffect(() => { primaryRef.current?.focus() }, [])

  return (
    <div className="cf-modal-backdrop" role="presentation">
      <div className="cf-modal" role="alertdialog" aria-modal="true" aria-labelledby="nsf-title" aria-describedby="nsf-desc">
        <h2 id="nsf-title" className="cf-modal-title">Insufficient Funds</h2>
        <p id="nsf-desc" className="cf-modal-text">
          Your bet of <strong>{bet.toLocaleString()}</strong> is more than your balance of{' '}
          <strong>{balance === null ? '\u2014' : balance.toLocaleString()}</strong> coins.
        </p>
        <div className="cf-modal-actions">
          <button ref={primaryRef} type="button" className="cf-btn cf-btn-gold" onClick={onBackToLobby}>
            Back to lobby
          </button>
          <button type="button" className="cf-btn cf-btn-ghost" onClick={onChangeBet}>
            Change bet
          </button>
        </div>
      </div>
    </div>
  )
}
