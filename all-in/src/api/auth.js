export const AUTH_TOKEN_KEY = 'authToken'

// The login token lives in a browser cookie (not localStorage).
// - Path: only this app's folder (/CSE442/2026-Fall/cse-442ae/ on the
//   servers), so other teams' sites on the same server never see it.
// - Max-Age: 6 hours, the same as the token's expiry in login.php, so the
//   browser drops it when the server would refuse it anyway.
// - SameSite=Strict, and Secure on https, so it isn't sent from other sites
//   or over plain http.
// Saved by the login page through AuthContext's login(token), so every
// component watching AuthContext updates immediately.
const COOKIE_PATH = import.meta.env.BASE_URL || '/'
const MAX_AGE_SECONDS = 6 * 60 * 60

function cookieAttributes(maxAge) {
  const secure = typeof location !== 'undefined' && location.protocol === 'https:' ? '; Secure' : ''
  return `; Path=${COOKIE_PATH}; Max-Age=${maxAge}; SameSite=Strict${secure}`
}

function readCookie(name) {
  try {
    const prefix = `${name}=`
    const part = document.cookie.split('; ').find((c) => c.startsWith(prefix))
    if (!part) return null
    const value = decodeURIComponent(part.slice(prefix.length))
    return value === '' ? null : value
  } catch {
    return null
  }
}

export function getAuthToken() {
  return readCookie(AUTH_TOKEN_KEY)
}

export function setAuthToken(token) {
  try {
    document.cookie = `${AUTH_TOKEN_KEY}=${encodeURIComponent(token)}${cookieAttributes(MAX_AGE_SECONDS)}`
  } catch {
    // cookies blocked: the player stays logged out
  }
}

export function clearAuthToken() {
  try {
    document.cookie = `${AUTH_TOKEN_KEY}=${cookieAttributes(0)}`
  } catch {
    // ignore
  }
}

export function isLoggedIn() {
  return Boolean(getAuthToken())
}

// Players who logged in before the switch to cookies have the token in
// localStorage. Move it into the cookie once (so they stay logged in) and
// remove the old copy. Called once when the app starts.
export function moveOldTokenToCookie() {
  try {
    const old = localStorage.getItem(AUTH_TOKEN_KEY)
    if (old === null) return
    if (!getAuthToken() && old !== '') setAuthToken(old)
    localStorage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    // storage blocked: nothing to move
  }
}