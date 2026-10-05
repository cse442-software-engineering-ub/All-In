import { createContext, useContext, useEffect, useState } from 'react';

// How often to re-check localStorage for a token set from the console, in
// dev only. A same-tab localStorage.setItem() never fires the 'storage'
// event (that only fires in *other* tabs), so without this a console test
// would need a full reload to take effect.
const DEV_POLL_MS = 1000;

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [authToken, setAuthToken] = useState(
    localStorage.getItem('authToken') || null
  );

  const login = (token) => {
    localStorage.setItem('authToken', token);
    setAuthToken(token);
  };

  const logout = () => {
    localStorage.removeItem('authToken');
    setAuthToken(null);
  };

  // keep tabs in sync with each other
  useEffect(() => {
    function onStorage(e) {
      if (e.key === 'authToken' || e.key === null) {
        setAuthToken(localStorage.getItem('authToken') || null);
      }
    }
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  // dev-only: pick up a token set from this same tab's console (e.g.
  // localStorage.setItem('authToken', 'test')), which 'storage' can't see
  useEffect(() => {
    if (!import.meta.env.DEV) return;

    function recheck() {
      setAuthToken((current) => {
        const next = localStorage.getItem('authToken') || null;
        return next === current ? current : next;
      });
    }
    window.addEventListener('focus', recheck);
    const interval = setInterval(recheck, DEV_POLL_MS);
    return () => {
      window.removeEventListener('focus', recheck);
      clearInterval(interval);
    };
  }, []);

  return (
    <AuthContext.Provider value={{ authToken, loggedIn: Boolean(authToken), login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
