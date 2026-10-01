import { API_BASE } from './config.js'

// Error thrown for any non-2xx response. `code` comes from the PHP JSON
// body, e.g. { "error": "INSUFFICIENT_FUNDS", "message": "...", "balance": 250 }
export class ApiError extends Error {
  constructor(code, message, status, data) {
    super(message)
    this.code = code
    this.status = status
    this.data = data
  }
}

// Sends a JSON request to a PHP endpoint.
// credentials: 'same-origin' sends the authToken cookie set by login.php,
// so PHP can look up the user with: SELECT uid FROM userAuth
//   WHERE authToken = ? AND authExpire > NOW()
export async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API_BASE}/${path}`, {
    method,
    credentials: 'same-origin',
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })

  let data = null
  try {
    data = await res.json()
  } catch {
    // PHP printed something that isn't JSON (usually a PHP warning/error)
    throw new ApiError('BAD_RESPONSE', 'The server sent an invalid response.', res.status)
  }

  if (!res.ok) {
    throw new ApiError(data.error || 'UNKNOWN', data.message || 'Something went wrong.', res.status, data)
  }
  return data
}
