import { Outlet } from 'react-router-dom'
import { AuthProvider } from '../context/AuthContext.jsx'
import { BalanceProvider } from '../context/BalanceContext.jsx'
import BalanceDisplay from '../components/BalanceDisplay.jsx'
import '../styles/theme.css'

// Persistent site shell: every route renders inside here, so the balance
// display in the top-right corner shows on every screen, not just games.
export default function AppLayout() {
  return (
    <AuthProvider>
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
    </AuthProvider>
  )
}
