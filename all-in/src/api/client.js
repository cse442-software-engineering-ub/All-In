import { API_BASE } from './config.js'

// Error thrown when a PHP endpoint reports a failure. The PHP files answer
// { "success": false, "errorMsg": "..." }, so `message` is that errorMsg.
export class ApiError extends Error {
  constructor(message, status, data) {
    super(message)
    this.status = status
    this.data = data
  }
}

// errorMsg every game's PHP sends when the bet is bigger than the balance
const INSUFFICIENT_FUNDS_MSG = 'insufficient funds'

// True when a game request failed because the bet is bigger than the
// balance. Shared by every game, so each shows the same pop-up.
export function isInsufficientFunds(err) {
  return err instanceof ApiError && err.message === INSUFFICIENT_FUNDS_MSG
}

// Sends a JSON request to a PHP endpoint and returns the parsed JSON.
// Throws ApiError if the response isn't JSON or has success === false.
export async function request(path, { method = 'GET', body } = {}) {
  const res = await fetch(`${API_BASE}/${path}`, {
    method,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  })

  let data = null
  try {
    data = await res.json()
  } catch {
    // PHP printed something that isn't JSON (usually a PHP warning/error)
    throw new ApiError('The server sent an invalid response.', res.status)
  }

  if (!res.ok || data.success === false) {
    throw new ApiError(data.errorMsg || 'Something went wrong.', res.status, data)
  }
  return data
}
