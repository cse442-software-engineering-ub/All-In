import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// The poker lobby endpoints in api/poker/ (card 166), used by Poker Lobbies
// and the Lobby page (card 165). Each answers { "success": ..., "errorMsg" }
// and throws ApiError('not logged in') when the login is missing or expired.

// Most players a lobby holds, host included (createLobby.php's max_size)
export const MAX_PLAYERS = 5

function post(path, fields = {}) {
  const authToken = getAuthToken()
  if (!authToken) {
    return Promise.reject(new ApiError('not logged in', 401))
  }
  return request(`poker/${path}`, { method: 'POST', body: { authToken, ...fields } })
}

// "LobbyA's lobby" → "LobbyA"
function hostFromName(name) {
  return String(name ?? '').replace(/'s lobby$/, '')
}

// One lobby from getLobbies, in the shape the pages use. players is null
// when the server didn't say how many have joined.
function toLobby(raw) {
  const count = Number(raw.member_count)
  return {
    id: String(raw.lobby_id),
    host: raw.host ?? hostFromName(raw.lobby_name),
    entryCost: Number(raw.entry_cost) || 0,
    players: Number.isFinite(count) ? count : null,
  }
}

// Lobbies still waiting for players: [{ id, host, entryCost, players }]
export async function getLobbies() {
  const data = await post('getLobbies.php')
  return Array.isArray(data.lobbies) ? data.lobbies.map(toLobby) : []
}

// Host Game. entryCost is sent as a number. Resolves { lobbyId, playerId }.
export async function createLobby({ gamePassword, entryCost }) {
  const data = await post('createLobby.php', { gamePassword, entryCost })
  return { lobbyId: data.lobby_id, playerId: data.player_id ?? data.playerId }
}

// Join. joinLobby.php reads the password as "password" for now, so it is
// sent under both names. Resolves { lobbyId, playerId }.
export async function joinLobby({ lobbyId, gamePassword }) {
  const data = await post('joinLobby.php', { lobbyId, gamePassword, password: gamePassword })
  return { lobbyId, playerId: data.player_id ?? data.playerId }
}

// A player (not the host) leaves
export function leaveLobby({ lobbyId, playerId }) {
  return post('leaveLobby.php', { lobbyId, playerId })
}

// The host closes the lobby
export function deleteLobby({ lobbyId }) {
  return post('deleteLobby.php', { lobbyId })
}

// The lobby this player is hosting, if any: { lobbyId, playerId }
export async function getMyLobby() {
  const data = await post('hasLobby.php')
  return { lobbyId: data.lobbyId ?? data.lobby_id, playerId: data.playerId ?? data.player_id }
}

// The lobby this tab is in, kept so the Lobby page still knows it after a
// reload: { lobbyId, playerId, isHost }. Kept per tab (sessionStorage).
const SAVED_KEY = 'allInLobby'

export function saveCurrentLobby(lobby) {
  try {
    sessionStorage.setItem(SAVED_KEY, JSON.stringify(lobby))
  } catch {
    // storage blocked: the page still works until it is reloaded
  }
}

export function loadCurrentLobby() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SAVED_KEY))
    return saved && saved.lobbyId ? saved : null
  } catch {
    return null
  }
}

// Leaves the lobby this tab is in: deleteLobby for the host, leaveLobby for
// anyone else. The saved lobby is forgotten either way, since it may already
// be gone; only "not logged in" is passed on.
export async function leaveCurrentLobby({ lobbyId, playerId, isHost }) {
  try {
    if (isHost) await deleteLobby({ lobbyId })
    else await leaveLobby({ lobbyId, playerId })
  } catch (err) {
    if (isLoggedOut(err)) throw err
  } finally {
    clearCurrentLobby()
  }
}

export function clearCurrentLobby() {
  try {
    sessionStorage.removeItem(SAVED_KEY)
  } catch {
    // nothing to clear
  }
}

// The server's errorMsg in words for the player
const MESSAGES = {
  'incorrect password': 'Wrong password',
  'lobby is full': 'This lobby is full',
  'lobby not found': 'This lobby is gone',
  'game in progress, not joinable': 'This game has already started',
  'insufficient funds to join lobby': "You don't have enough chips for the entry cost",
  'insufficient balance': "You don't have enough chips for that entry cost",
  'buy in must be at lest 100': 'Entry cost must be at least 100',
  'you already have a lobby, cannot make new one': 'You already have a lobby',
  // startGame.php (card 170)
  'must have at least 2 lobby members': 'must have at least 2 lobby members',
  'non-host cannot start game': 'Only the host can start the game',
}

// Only messages listed above are shown; anything else (a database error
// with its details, a PHP warning) shows the page's own fallback instead
export function lobbyErrorText(err, fallback) {
  const msg = err instanceof ApiError ? err.message : ''
  return MESSAGES[msg] ?? fallback
}

export const isLoggedOut = (err) => err instanceof ApiError && err.message === 'not logged in'
