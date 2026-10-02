import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { getAuthToken } from '../api/auth.js'
import { getBalance } from '../api/balance.js'

const BalanceContext = createContext(null)

// Loads the player's balance once on mount and exposes refreshBalance() so
// game pages can re-fetch it after a bet resolves, without each page
// re-implementing the fetch/loading/error handling.
export function BalanceProvider({ children }) {
  const [balance, setBalance] = useState(null)
  const [error, setError] = useState(false)
  const loggedIn = Boolean(getAuthToken())

  const refreshBalance = useCallback(() => {
    if (!getAuthToken()) {
      setBalance(null)
      setError(false)
      return
    }
    setError(false)
    getBalance()
      .then((res) => setBalance(res.balance))
      .catch(() => setError(true))
  }, [])

  useEffect(() => {
    refreshBalance()
  }, [refreshBalance])

  return (
    <BalanceContext.Provider value={{ balance, error, loggedIn, refreshBalance }}>
      {children}
    </BalanceContext.Provider>
  )
}

export function useBalance() {
  const ctx = useContext(BalanceContext)
  if (!ctx) throw new Error('useBalance must be used within BalanceProvider')
  return ctx
}
