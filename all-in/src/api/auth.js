export const AUTH_TOKEN_KEY = 'authToken'

// Saved by the login page (see AuthContext — call login(token) after
// auth/login.php succeeds instead of writing to localStorage directly, so
// every component watching AuthContext updates immediately).
export function getAuthToken() {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY)
  } catch {
    return null
  }
}

export function setAuthToken(token) {
  try {
    localStorage.setItem(AUTH_TOKEN_KEY, token)
  } catch {
    // ignore storage failures (private browsing, quota, etc.)
  }
}

export function clearAuthToken() {
  try {
    localStorage.removeItem(AUTH_TOKEN_KEY)
  } catch {
    // ignore
  }
}

export function isLoggedIn() {
  return Boolean(getAuthToken())
}
