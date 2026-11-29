import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// Returns { success: true, profile: { username, title, balance,
// lifetimeGains, avatar, collectables } } for the logged-in player.
// Throws ApiError('not logged in') when there is no token or it has expired.
export function getProfile() {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('profile/profile.php', { method: 'POST', body: { authToken } })
}

// Returns the avatars a player can pick from (api/avatars.json): an array of
// { id, name, image, unlockLevel }. image is relative to the site's base.
export async function getAvatars() {
  const list = await request('avatars.json')
  if (!Array.isArray(list)) {
    throw new ApiError('The server sent an invalid response.')
  }
  return list
}

// Changes the player's username (api/profile/setUsername.php, cards 227/228).
// The server trims it and allows at most 100 characters. Resolves with
// { success: true } once it's saved; throws ApiError with the server's
// errorMsg otherwise: 'Username taken', 'Type a username first',
// 'Username too long' or 'not logged in'.
export function setUsername(username) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('profile/setUsername.php', { method: 'POST', body: { authToken, username } })
}

// Saves the avatar with this id (from getAvatars) as the player's own.
// Resolves with { success: true } only once setAvatar.php has stored it;
// throws ApiError with the server's errorMsg otherwise.
export function setAvatar(avatarId) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request('profile/setAvatar.php', { method: 'POST', body: { authToken, avatar: avatarId } })
}
