import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'
import { API_BASE } from './config.js'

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
// when the server didn't say how many have joined. closed: the lobby needs a
// password (getLobbies' has_password); if the server doesn't say, treat it as
// closed so the player is still asked for one.
function toLobby(raw) {
  const count = Number(raw.member_count)
  return {
    id: String(raw.lobby_id),
    host: raw.host ?? hostFromName(raw.lobby_name),
    entryCost: Number(raw.entry_cost) || 0,
    players: Number.isFinite(count) ? count : null,
    closed: raw.has_password !== false,
  }
}

// Lobbies still waiting for players: [{ id, host, entryCost, players, closed }]
export async function getLobbies() {
  const data = await post('getLobbies.php')
  return Array.isArray(data.lobbies) ? data.lobbies.map(toLobby) : []
}

// Host Game. entryCost is sent as a number; an empty gamePassword makes an
// open lobby. Resolves { lobbyId, playerId }.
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

// Follows one lobby through getGameState.php, which keeps the request open
// and sends a "data: {...}" line each time it checks the lobby (an event
// stream). onUpdate gets every update parsed:
//   waiting room   { members: [usernames, in no set order], last_winner?: name }
//   game started   { player_states: [...], ... }
//   lobby gone     { errorMsg: "lobby can no longer be found, closing game" }
// Resolves when the server ends the stream; rejects on a network error.
// Pass an AbortSignal to stop following.
export async function watchGameState({ lobbyId, playerId }, onUpdate, signal) {
  const res = await fetch(`${API_BASE}/poker/getGameState.php`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ authToken: getAuthToken(), lobbyId, playerId }),
    signal,
  })
  if (!res.body) throw new ApiError('The server sent an invalid response.', res.status)
  const reader = res.body.getReader()
  const decoder = new TextDecoder()
  let buffered = ''
  for (;;) {
    const { value, done } = await reader.read()
    if (done) return
    buffered += decoder.decode(value, { stream: true })
    // updates are separated by a blank line
    let end
    while ((end = buffered.indexOf('\n\n')) >= 0) {
      const chunk = buffered.slice(0, end)
      buffered = buffered.slice(end + 2)
      const data = chunk.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('\n')
      if (data === '') continue
      try {
        onUpdate(JSON.parse(data))
      } catch {
        // a line that isn't JSON (e.g. a PHP warning) is skipped
      }
    }
  }
}

// How strong a hand is among all 2,598,960 five-card poker hands
// (objStrength.php, card 217). cards: your two cards plus the cards on the
// table, 5 to 7 in all (so from the flop on). Resolves { better, same }:
// how many hands are a better kind of hand (a pair is beaten by every two
// pair, three of a kind and up), and how many are the same kind as yours.
export async function getHandStrength(cards) {
  const data = await post('objStrength.php', { cards })
  return {
    better: Number(data.strictly_beat_by) || 0,
    same: Number(data.may_be_beat_by) || 0,
  }
}

// The host invites a friend into their lobby (inviteFriend.php, card 206).
// The friend then sees the invite and can join without the password.
export function inviteFriend({ lobbyId, username }) {
  return post('inviteFriend.php', { lobbyId: String(lobbyId), username })
}

// The lobbies that invited this player and are still in the waiting room
// (getInvites.php, card 206): [{ lobbyId, host, entryCost, players }]
export async function getInvites() {
  const data = await post('getInvites.php')
  return (Array.isArray(data.invites) ? data.invites : []).map((raw) => ({
    lobbyId: String(raw.lobby_id),
    host: String(raw.host ?? ''),
    entryCost: Number(raw.entry_cost) || 0,
    players: Number.isFinite(Number(raw.member_count)) ? Number(raw.member_count) : null,
  }))
}

// Answers an invite (respondInvite.php, card 206). Accepting seats the
// player (no password, no chips taken) and resolves { lobbyId, playerId };
// declining just takes the invite away.
export async function respondInvite({ lobbyId, accept }) {
  const data = await post('respondInvite.php', { lobbyId: String(lobbyId), accept: Boolean(accept) })
  return { lobbyId: String(lobbyId), playerId: data.playerId ?? data.player_id }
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

// getGameState.php's errorMsg when the lobby was deleted or never existed
export const LOBBY_GONE = [
  'lobby can no longer be found, closing game',
  'lobby for status query does not exist',
]
// ...and when this player is no longer one of its members
export const NOT_A_MEMBER = 'cannot get status for lobby; must be lobby member'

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
