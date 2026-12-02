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

// Direct messages with a friend (card 214's getDMs.php and sendDM.php), used
// by the chat on the Friends page (card 207). The server keeps the newest
// 1,000 messages of each pair of friends and refuses a player who isn't a
// friend ("user not friend").

// The longest message sendDM.php takes. It counts bytes (PHP's strlen), so an
// accented letter counts as 2 and an emoji as 4: dmLength counts the same way.
export const MAX_DM_LENGTH = 250

const utf8 = new TextEncoder()
export const dmLength = (text) => utf8.encode(text).length

// The conversation with username, oldest first: [{ author, timestamp, content }]
// (timestamp is the server's New York time, "Y-m-d H:i:s")
export async function getDMs(username) {
  const data = await post('getDMs.php', { friend_name: username })
  return Array.isArray(data.messages) ? data.messages : []
}

export function sendDM(username, contents) {
  return post('sendDM.php', { send_to: username, contents })
}

// The newest messages of every chat with a friend, in one request (for the
// new-message cards): { me, chats: [{ username, total, messages }] }, newest
// chat first. messages is the chat's newest 50, oldest first; total is how
// many it has in all.
export async function getRecentDMs() {
  const data = await post('getRecentDMs.php')
  const chats = (Array.isArray(data.chats) ? data.chats : []).map((c) => ({
    username: String(c.username ?? ''),
    total: Number(c.total) || 0,
    messages: Array.isArray(c.messages) ? c.messages : [],
  }))
  return { me: String(data.username ?? '') || null, chats }
}
