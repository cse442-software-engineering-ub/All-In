import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { useAuth } from './AuthContext.jsx'
import { getBalance } from '../api/balance.js'
import LevelUpPopup from '../components/LevelUpPopup.jsx'

const BalanceContext = createContext(null)

// Loads the player's balance whenever login state changes (via AuthContext,
// not a one-time localStorage read) and exposes refreshBalance() so game
// pages can re-fetch it after a bet resolves. Both loaders return a promise
// that settles once the new balance is in (it never rejects), so a page can
// wait for the real balance before showing it, e.g. in the Insufficient
// Funds pop-up.
//
// loadBalance() is for "a page just opened" loads (this provider mounting,
// Home opening): if a request is already on its way it reuses it, so when
// both fire together (e.g. coming back to Home from Settings remounts this
// provider) only one getBalance.php request goes out. refreshBalance()
// always sends a new request, so a bet's result is never missed.
export function BalanceProvider({ children }) {
  const { loggedIn } = useAuth()
  const [balance, setBalance] = useState(null)
  const [error, setError] = useState(false)
  const inFlight = useRef(null)

  const fetchBalance = useCallback((reuse) => {
    if (!loggedIn) {
      setBalance(null)
      setError(false)
      return Promise.resolve()
    }
    if (reuse && inFlight.current) return inFlight.current

    setError(false)
    const req = getBalance()
      .then((res) => {
        // Go by "success", not the HTTP status
        if (res.success !== true || !Number.isFinite(res.balance)) throw new Error('bad balance reply')
        setBalance(res.balance)
      })
      .catch(() => setError(true))
      .finally(() => {
        if (inFlight.current === req) inFlight.current = null
      })
    inFlight.current = req
    return req
  }, [loggedIn])

  const refreshBalance = useCallback(() => fetchBalance(false), [fetchBalance])
  const loadBalance = useCallback(() => fetchBalance(true), [fetchBalance])

  useEffect(() => {
    loadBalance()
  }, [loadBalance])

  return (
    <BalanceContext.Provider value={{ balance, error, refreshBalance, loadBalance }}>
      {children}
      {/* card 237: a pop-up when a win (balance going up) reaches a new level */}
      {loggedIn && <LevelUpPopup balance={balance} />}
    </BalanceContext.Provider>
  )
}

export function useBalance() {
  const ctx = useContext(BalanceContext)
  if (!ctx) throw new Error('useBalance must be used within BalanceProvider')
  return ctx
}
