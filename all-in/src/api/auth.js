// Saved by the login page (see AuthContext on the sign-in branch).
export function getAuthToken() {
  try {
    return localStorage.getItem('authToken')
  } catch {
    return null
  }
}

export function isLoggedIn() {
  return Boolean(getAuthToken())
}
