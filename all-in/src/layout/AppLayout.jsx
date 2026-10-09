import { Outlet } from 'react-router-dom'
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
          <span className="app-title">All In</span>
          <BalanceDisplay />
        </header>
        <main className="app-main">
          <Outlet />
        </main>
      </div>
    </BalanceProvider>
  )
}
