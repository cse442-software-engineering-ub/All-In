import { useEffect, useRef, useState } from 'react'
import { getChat, sendChat, MAX_CHAT_LENGTH } from '../api/chat.js'
import './PokerChat.css'

// Chat box for a poker lobby (card 150). The player must already be in the
// lobby: lobbyId and playerId come from loadCurrentLobby() in api/poker.js.
// Messages reload every 2 seconds; empty or spaces-only messages are never
// sent, and the box can't hold more than MAX_CHAT_LENGTH characters.

const RELOAD_MS = 2000
const EMPTY_MSG = 'Type a message first.'

export default function PokerChat({ lobbyId, playerId }) {
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  // Kept apart so a reload can clear its own error without hiding a send error
  const [sendError, setSendError] = useState('')
  const [loadError, setLoadError] = useState('')
  // Set right away on Send, before React re-renders, so a fast double-press
  // can't send the message twice
  const sendLock = useRef(false)
  const listRef = useRef(null)
  // Lets Send ask for a reload straight away instead of waiting up to 2 s
  const reloadNow = useRef(() => {})

  useEffect(() => {
    let live = true
    let timer = null

    async function load() {
      clearTimeout(timer)
      try {
        const log = await getChat({ lobbyId, playerId })
        if (!live) return
        setMessages(log)
        setLoadError('')
      } catch (err) {
        if (!live) return
        setLoadError(err.message)
      }
      if (live) timer = setTimeout(load, RELOAD_MS)
    }

    reloadNow.current = load
    load()
    return () => {
      live = false
      clearTimeout(timer)
      reloadNow.current = () => {}
    }
  }, [lobbyId, playerId])

  // Keep the newest message in view
  useEffect(() => {
    const list = listRef.current
    if (list) list.scrollTop = list.scrollHeight
  }, [messages])

  async function handleSend(e) {
    e.preventDefault()
    if (sendLock.current) return
    const message = draft.trim()
    if (message === '') {
      setSendError(EMPTY_MSG)
      return
    }

    sendLock.current = true
    setSending(true)
    try {
      await sendChat({ lobbyId, playerId, message })
      setDraft('')
      setSendError('')
      reloadNow.current()
    } catch (err) {
      // the text stays in the box so the player can try again
      setSendError(err.message)
    }
    sendLock.current = false
    setSending(false)
  }

  const error = sendError || loadError

  return (
    <section id="poker_chat" className="pkchat" aria-label="Chat">
      <h2 className="pkchat-title">Chat</h2>

      <ul id="poker_chat_messages" ref={listRef} className="pkchat-messages" role="log" aria-live="polite">
        {messages.length === 0 ? (
          <li className="pkchat-empty">No messages yet.</li>
        ) : (
          messages.map((m, i) => (
            <li key={`${i}-${m.timestamp}`} className="pkchat-line">
              <span className="pkchat-author">{m.author}:</span> {m.contents}
            </li>
          ))
        )}
      </ul>

      <form className="pkchat-form" onSubmit={handleSend}>
        <label htmlFor="poker_chat_input" className="pkchat-hidden">Chat message</label>
        <input
          id="poker_chat_input"
          className="pkchat-input"
          type="text"
          autoComplete="off"
          placeholder="Type a message"
          maxLength={MAX_CHAT_LENGTH}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button id="poker_chat_send" type="submit" className="pkchat-send" disabled={sending}>
          Send
        </button>
      </form>

      <div className="pkchat-foot">
        <p id="poker_chat_error" className="pkchat-error" role="alert">{error}</p>
        <span id="poker_chat_count" className="pkchat-count">{draft.length}/{MAX_CHAT_LENGTH}</span>
      </div>
    </section>
  )
}
