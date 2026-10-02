import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import { AUTH_TOKEN_KEY, getAuthToken, setAuthToken, clearAuthToken } from '../api/auth.js'

// How often to re-check localStorage for a token set from the console, in
// dev only. A same-tab localStorage.setItem() never fires the 'storage'
// event (that only fires in *other* tabs), so without this a console test
// would need a full reload to take effect.
const DEV_POLL_MS = 1000

const AuthContext = createContext(null)

// Single source of truth for login state. BalanceContext and any page that
// needs to know if the player is logged in read from here, instead of each
// reading localStorage once on mount.
export function AuthProvider({ children }) {
  const [authToken, setToken] = useState(getAuthToken)

  const login = useCallback((token) => {
    setAuthToken(token)
    setToken(token)
  }, [])

  const logout = useCallback(() => {
    clearAuthToken()
    setToken(null)
  }, [])

  // keep tabs in sync with each other
  useEffect(() => {
    function onStorage(e) {
      if (e.key === AUTH_TOKEN_KEY || e.key === null) {
        setToken(getAuthToken())
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // dev-only: pick up a token set from this same tab's console (e.g.
  // localStorage.setItem('authToken', 'test')), which 'storage' can't see
  useEffect(() => {
    if (!import.meta.env.DEV) return

    function recheck() {
      setToken((current) => {
        const next = getAuthToken()
        return next === current ? current : next
      })
    }
    window.addEventListener('focus', recheck)
    const interval = setInterval(recheck, DEV_POLL_MS)
    return () => {
      window.removeEventListener('focus', recheck)
      clearInterval(interval)
    }
  }, [])

  return (
    <AuthContext.Provider value={{ authToken, loggedIn: Boolean(authToken), login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used within AuthProvider')
  return ctx
}
