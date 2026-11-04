import { useAuth } from '../context/AuthContext.jsx'
import { useBalance } from '../context/BalanceContext.jsx'
import coinIcon from '../assets/games/coin-icon.svg'

// Top-right balance chip, shared across every page via AppLayout. Hidden
// when logged out; shows "—" while loading or if the request failed, so a
// balance hiccup never breaks the rest of the page.
export default function BalanceDisplay() {
  const { loggedIn } = useAuth()
  const { balance, error } = useBalance()

  if (!loggedIn) return null

  const unknown = error || balance === null
  // en-US so it always has commas (2,500), whatever the browser's language
  const label = unknown ? '—' : balance.toLocaleString('en-US')

  return (
    <div
      className="app-balance"
      aria-live="polite"
      aria-label={unknown ? 'Balance unavailable' : `Balance: ${label} coins`}
    >
      {/* the same gold coin as the Daily Bonus box */}
      <img className="app-chip-icon" src={coinIcon} alt="" aria-hidden="true" />
      <span id="app_balance" className="app-balance-amount">{label}</span>
    </div>
  )
}