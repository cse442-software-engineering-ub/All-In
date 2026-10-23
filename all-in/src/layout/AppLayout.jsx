import { Link, Outlet } from 'react-router-dom'
import { BalanceProvider } from '../context/BalanceContext.jsx'
import BalanceDisplay from '../components/BalanceDisplay.jsx'
import '../styles/theme.css'

// Persistent site shell: every route renders inside here, so the balance
// display in the top-right corner shows on every screen, not just games.
// AuthProvider is provided one level up, in App.jsx.
export default function AppLayout() {
  return (
    <BalanceProvider>
      <div className="app-shell">
        <header className="app-header">
          {/* Same logo and "ALL In" wordmark as the landing page; goes to
              the landing page, which sends logged-in players on to Home */}
          <Link to="/" className="app-brand" aria-label="All In home">
            <img src={`${import.meta.env.BASE_URL}casinologo-removebg-preview.png`} alt="" className="app-brand-logo" />
            <span className="app-brand-word" aria-hidden="true">
              <span className="word-all">ALL</span>
              <span className="word-in">In</span>
            </span>
          </Link>
          <BalanceDisplay />
        </header>
        <main className="app-main">
          <Outlet />
        </main>
      </div>
    </BalanceProvider>
  )
}