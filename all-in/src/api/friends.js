import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// The five friends endpoints in api/friends/ (cards 136, 138 and the requests
// card). Each takes the login token in the body and answers
// { "success": ..., "errorMsg": "..." }. Every call throws ApiError('not
// logged in') when there is no token or it has expired.

function post(path, fields = {}) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request(`friends/${path}`, { method: 'POST', body: { authToken, ...fields } })
}

// { friends: [{ username, avatar, lifetimeGains }] }, in the server's order
export function getFriends() {
  return post('getFriends.php')
}

// { requests: [{ username, avatar, lifetimeGains }] }: requests sent to the player
export function getFriendRequests() {
  return post('getFriendRequests.php')
}

export function sendFriendRequest(username) {
  return post('sendFriendRequest.php', { username })
}

// accept is true to accept, false to decline
export function respondFriendRequest(username, accept) {
  return post('respondFriendRequest.php', { username, accept })
}

export function removeFriend(username) {
  return post('removeFriend.php', { username })
}
