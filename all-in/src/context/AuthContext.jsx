import { createContext, useContext, useEffect, useState } from 'react';
import {
  getAuthToken,
  setAuthToken as saveTokenCookie,
  clearAuthToken,
  moveOldTokenToCookie,
} from '../api/auth';

// The login token is kept in a cookie (see src/api/auth.js). Cookies don't
// announce changes the way localStorage does, so open tabs are kept in step
// two ways: a BroadcastChannel message when this tab logs in or out, and a
// fresh read of the cookie whenever a tab comes back into view (which also
// notices the cookie expiring after 6 hours).
const CHANNEL_NAME = 'allin-auth';

// How often to re-read the cookie in dev only, so a token set from the
// console (document.cookie = ...) takes effect without a reload.
const DEV_POLL_MS = 1000;

// Runs once when this file loads, before the first render reads the cookie
moveOldTokenToCookie();

const AuthContext = createContext(null);

function openChannel() {
  try {
    return typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel(CHANNEL_NAME);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [authToken, setAuthToken] = useState(() => getAuthToken());

  // Re-read the cookie; keeps the same value (no re-render) if unchanged
  const recheck = () => {
    setAuthToken((current) => {
      const next = getAuthToken();
      return next === current ? current : next;
    });
  };

  const tellOtherTabs = () => {
    const channel = openChannel();
    if (!channel) return;
    channel.postMessage('changed');
    channel.close();
  };

  const login = (token) => {
    saveTokenCookie(token);
    setAuthToken(getAuthToken());
    tellOtherTabs();
  };

  const logout = () => {
    clearAuthToken();
    setAuthToken(null);
    tellOtherTabs();
  };

  // keep tabs in sync with each other
  useEffect(() => {
    const channel = openChannel();
    if (channel) channel.onmessage = recheck;
    const onVisible = () => {
      if (document.visibilityState === 'visible') recheck();
    };
    window.addEventListener('focus', recheck);
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      if (channel) channel.close();
      window.removeEventListener('focus', recheck);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, []);

  // dev-only: pick up a token set from this tab's console
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const interval = setInterval(recheck, DEV_POLL_MS);
    return () => clearInterval(interval);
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