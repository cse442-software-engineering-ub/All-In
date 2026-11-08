import { request } from './client.js'

// The poker chat endpoints in api/poker/ (card 151), used by PokerChat
// (card 150). Both need the lobbyId and playerId the player got when they
// joined the lobby (loadCurrentLobby in poker.js).

// Most characters one message can have
export const MAX_CHAT_LENGTH = 100

// Sends one message: newChat.php answers { "success": true }
export function sendChat({ lobbyId, playerId, message }) {
  return request('poker/newChat.php', { method: 'POST', body: { lobbyId, playerId, message } })
}

// The lobby's messages, oldest first: [{ contents, author, timestamp }].
// getChat.php answers { "success": true, "chatLog": [...] }; chatLog is null
// until someone has written.
export async function getChat({ lobbyId, playerId }) {
  const data = await request('poker/getChat.php', { method: 'POST', body: { lobbyId, playerId } })
  return Array.isArray(data.chatLog) ? data.chatLog : []
}
