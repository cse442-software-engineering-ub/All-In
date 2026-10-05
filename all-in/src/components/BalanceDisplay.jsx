import { useAuth } from '../context/AuthContext.jsx'
import { useBalance } from '../context/BalanceContext.jsx'

// Top-right balance chip, shared across every page via AppLayout. Hidden
// when logged out; shows "—" while loading or if the request failed, so a
// balance hiccup never breaks the rest of the page.
export default function BalanceDisplay() {
  const { loggedIn } = useAuth()
  const { balance, error } = useBalance()

  if (!loggedIn) return null

  const label = error || balance === null ? '—' : balance.toLocaleString()

  return (
    <div
      className="app-balance"
      aria-live="polite"
      aria-label={balance === null ? 'Loading balance' : `Balance: ${balance} coins`}
    >
      <span className="app-chip-icon" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}
