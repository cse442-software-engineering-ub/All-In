import { API_BASE } from './config.js'
import { request, ApiError } from './client.js'
import { getAuthToken } from './auth.js'

// The poker game endpoints in api/poker/ (card 167), used by the Lobby page
// and the Poker table (card 170): startGame.php, makeMove.php and the
// getGameState.php stream. The lobby endpoints are in poker.js.

// Host only: moves the lobby from its waiting room into a game.
export function startGame({ lobbyId }) {
  const authToken = getAuthToken()
  if (!authToken) return Promise.reject(new ApiError('not logged in', 401))
  return request('poker/startGame.php', { method: 'POST', body: { authToken, lobbyId } })
}

// One move. bet is the player's TOTAL bet for this round (Call sends the
// bet to match, "Raise to N" sends N); folded true gives up the hand.
export function makeMove({ lobbyId, playerId, folded, bet }) {
  return request('poker/makeMove.php', { method: 'POST', body: { playerId, lobbyId, folded, bet } })
}

// Leave a game that has started (card: poker back arrow): abandonLobby.php
// marks this player as gone so the game skips them. It refuses the host
// ("host cannot abandon the lobby") and players still in the waiting room
// ("cannot abandon from the waiting room"); see LEAVE_REFUSED below.
export function abandonLobby({ lobbyId, playerId }) {
  return request('poker/abandonLobby.php', { method: 'POST', body: { playerId, lobbyId } })
}

export const LEAVE_REFUSED = {
  host: 'host cannot abandon the lobby',
  waiting: 'cannot abandon from the waiting room',
}

// getGameState.php keeps the request open and writes one "data: {json}"
// block (followed by a blank line) every 2 seconds. EventSource can't send a
// POST, so this reads the stream by hand. onMessage gets each parsed JSON
// object; onEnd(error) runs once when the stream stops (error is null when
// the server simply closed it). Returns a function that stops the stream.
export function openGameStream({ lobbyId, playerId }, { onMessage, onEnd }) {
  const controller = new AbortController()
  let ended = false
  const end = (err) => {
    if (ended) return
    ended = true
    onEnd?.(err ?? null)
  }

  ;(async () => {
    try {
      const res = await fetch(`${API_BASE}/poker/getGameState.php`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lobbyId, playerId }),
        signal: controller.signal,
      })
      if (!res.body) throw new ApiError('The server sent an invalid response.', res.status)
      const reader = res.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        // complete messages end with a blank line
        let cut
        while ((cut = buffer.indexOf('\n\n')) !== -1) {
          const block = buffer.slice(0, cut)
          buffer = buffer.slice(cut + 2)
          const line = block.split('\n').find((l) => l.startsWith('data:'))
          if (!line) continue
          let data
          try {
            data = JSON.parse(line.slice(5).trim())
          } catch {
            continue // not JSON (e.g. a PHP warning): skip it
          }
          onMessage(data)
        }
      }
      end(null)
    } catch (err) {
      if (controller.signal.aborted) return
      end(err instanceof ApiError ? err : new ApiError('Lost connection to the game.'))
    }
  })()

  return () => {
    ended = true
    controller.abort()
  }
}

// What kind of stream message this is
export function messageKind(data) {
  if (data && typeof data.errorMsg === 'string' && data.success !== true) return 'error'
  if (data && Array.isArray(data.player_states)) return 'game'
  if (data && Array.isArray(data.members)) return 'waiting'
  return 'unknown'
}

// The lobby is gone (closed by the host, or deleted)
export function isLobbyGone(data) {
  return messageKind(data) === 'error' && /lobby/i.test(data.errorMsg)
}

const STAGES = { 0: 'Pre-flop', 3: 'Flop', 4: 'Turn', 5: 'River' }

// The table's view of one game message. me is this player's username.
export function toTable(data, me) {
  const shown = Array.isArray(data.shown_cards) ? data.shown_cards : []
  const players = data.player_states.map((p) => ({
    username: p.username,
    balance: Number(p.balance) || 0,
    bet: Number(p.bet) || 0,
    folded: Boolean(p.folded),
    title: p.title ?? '',
    avatar: p.avatar ?? '',
    lifetimeGains: Number(p.lifetimeGains) || 0,
    cards: Array.isArray(p.cards) ? p.cards : null,
    left: Boolean(p.has_abandoned), // left the game with the back arrow
  }))
  const showdown = Boolean(data.showdown)
  const myCards = Array.isArray(data.my_cards) ? data.my_cards : []
  // Out of the game: no chips and no cards dealt (the server deals only to players with chips)
  const out = myCards.length === 0 && players.some((p) => p.username === me && p.balance === 0)
  // At a showdown every hand still in is shown; folded hands stay hidden
  const showdownCards = {}
  if (showdown) players.forEach((p) => { if (p.cards && !p.folded) showdownCards[p.username] = p.cards })
  const winner = data.last_hand_winner || null
  return {
    me,
    blinds: [Number(data.small_blind_val) || 0, Number(data.big_blind_val) || 0],
    smallBlind: data.small_blind ?? null,
    bigBlind: data.big_blind ?? null,
    stage: showdown ? 'Showdown' : STAGES[shown.length] ?? '',
    shown,
    pot: Number(data.pot_value) || 0,
    betNeeded: Number(data.bet_needed) || 0,
    myBet: Number(data.my_bet) || 0,
    myCards,
    myHand: data.my_hand_name && data.my_hand_name !== 'no hand' ? data.my_hand_name : '',
    turn: showdown ? null : data.current_turn ?? null,
    // seconds the current player has left before the server folds them
    // (curr_time_left); null when the server doesn't say
    timeLeft: !showdown && data.curr_time_left != null && Number.isFinite(Number(data.curr_time_left))
      ? Math.max(0, Number(data.curr_time_left)) : null,
    out,
    result: showdown && winner ? { winner, amount: Number(data.pot_value) || 0 } : null,
    showdown: showdownCards,
    players,
  }
}
