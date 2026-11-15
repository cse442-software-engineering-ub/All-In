import { useEffect, useRef, useState } from 'react'
import { getChat, sendChat, MAX_CHAT_LENGTH } from '../api/chat.js'
import './PokerChat.css'

// Chat box for a poker lobby (cards 150 and 171). The player must already be
// in the lobby: lobbyId and playerId come from loadCurrentLobby() in
// api/poker.js. Messages reload every 2 seconds; empty or spaces-only
// messages are never sent, and the box can't hold more than MAX_CHAT_LENGTH
// characters.
//
// Mute (card 171), next to Send: the box greys out and says "The chat has
// been muted", the messages go away, typing is off (the box reads "muted")
// and the chat stops asking the server for messages. Unmute brings back every
// message, from before and during the mute (the server keeps them all). The
// mute is front end only: it is saved in this browser per lobby and player,
// so a reload or logging in again keeps it, and a new lobby starts unmuted.

const RELOAD_MS = 2000
const EMPTY_MSG = 'Type a message first.'
const MUTED_TEXT = 'The chat has been muted'

// The browser remembers the mute per lobby and player (localStorage), so it
// lasts the whole game but a new lobby (new ids) starts unmuted
const mutedKey = (lobbyId, playerId) => `allInChatMuted:${lobbyId}:${playerId}`

function loadMuted(lobbyId, playerId) {
  try {
    return localStorage.getItem(mutedKey(lobbyId, playerId)) === '1'
  } catch {
    return false
  }
}

function saveMuted(lobbyId, playerId, muted) {
  try {
    if (muted) localStorage.setItem(mutedKey(lobbyId, playerId), '1')
    else localStorage.removeItem(mutedKey(lobbyId, playerId))
  } catch {
    // storage blocked: the mute still holds until the page reloads
  }
}

// onLatest (optional, card 172): called with the newest message
// ({ contents, author, timestamp }), or null when there is none or the chat is
// muted. The poker table shows it on its chat bar on smaller screens.
export default function PokerChat({ lobbyId, playerId, onLatest }) {
  const [messages, setMessages] = useState([])
  const [draft, setDraft] = useState('')
  const [sending, setSending] = useState(false)
  const [muted, setMuted] = useState(() => loadMuted(lobbyId, playerId))
  // Kept apart so a reload can clear its own error without hiding a send error
  const [sendError, setSendError] = useState('')
  const [loadError, setLoadError] = useState('')
  // Set right away on Send, before React re-renders, so a fast double-press
  // can't send the message twice
  const sendLock = useRef(false)
  const listRef = useRef(null)
  // Lets Send ask for a reload straight away instead of waiting up to 2 s
  const reloadNow = useRef(() => {})

  // True while the player is looking at the newest message, so a reload
  // doesn't pull them away from older ones they scrolled back to
  const atBottom = useRef(true)

  // Turns the mute on or off, and saves it in this browser
  function applyMute(next) {
    setMuted(next)
    saveMuted(lobbyId, playerId, next)
    setSendError('')
    setLoadError('')
    if (next) {
      setMessages([])
      setDraft('')
    } else {
      atBottom.current = true
    }
  }

  // Ask for messages now and every 2 seconds, but never while muted
  useEffect(() => {
    if (muted) return undefined
    let live = true
    let timer = null
    // Only the newest load may update the box and start the next timer, so
    // a Send during a reload can't start a second reload loop
    let run = 0

    async function load() {
      clearTimeout(timer)
      const mine = ++run
      try {
        const log = await getChat({ lobbyId, playerId })
        if (!live || mine !== run) return
        // Keep the old list when nothing changed, so the box doesn't re-render
        setMessages((old) => (JSON.stringify(old) === JSON.stringify(log) ? old : log))
        setLoadError('')
      } catch (err) {
        if (!live || mine !== run) return
        setLoadError(err.message)
      }
      if (live && mine === run) timer = setTimeout(load, RELOAD_MS)
    }

    reloadNow.current = load
    load()
    return () => {
      live = false
      clearTimeout(timer)
      reloadNow.current = () => {}
    }
  }, [lobbyId, playerId, muted])

  // Tell the table about the newest message
  const latest = messages.length ? messages[messages.length - 1] : null
  useEffect(() => {
    if (onLatest) onLatest(latest)
  }, [latest, onLatest])

  // Keep the newest message in view, unless the player scrolled up
  useEffect(() => {
    const list = listRef.current
    if (list && atBottom.current) list.scrollTop = list.scrollHeight
  }, [messages])

  function handleScroll() {
    const list = listRef.current
    atBottom.current = list.scrollHeight - list.scrollTop - list.clientHeight < 20
  }

  async function handleSend(e) {
    e.preventDefault()
    if (sendLock.current || muted) return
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
      // the player wants to see their own message
      atBottom.current = true
      reloadNow.current()
    } catch (err) {
      // the text stays in the box so the player can try again
      setSendError(err.message)
    }
    sendLock.current = false
    setSending(false)
  }

  const error = muted ? '' : sendError || loadError

  return (
    <section id="poker_chat" className={`pkchat${muted ? ' is-muted' : ''}`} aria-label="Chat">
      <h2 className="pkchat-title">Chat</h2>

      <ul id="poker_chat_messages" ref={listRef} onScroll={handleScroll} className="pkchat-messages" role="log" aria-live="polite">
        {muted ? (
          <li id="poker_chat_muted" className="pkchat-empty pkchat-muted-note">{MUTED_TEXT}</li>
        ) : messages.length === 0 ? (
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
          placeholder={muted ? 'muted' : 'Type a message'}
          maxLength={MAX_CHAT_LENGTH}
          value={draft}
          disabled={muted}
          onChange={(e) => {
            setDraft(e.target.value)
            if (sendError === EMPTY_MSG) setSendError('')
          }}
        />
        <button id="poker_chat_send" type="submit" className="pkchat-send" disabled={sending || muted}>
          Send
        </button>
        <button
          id="poker_chat_mute"
          type="button"
          className="pkchat-mute"
          aria-pressed={muted}
          onClick={() => applyMute(!muted)}
        >
          {muted ? 'Unmute' : 'Mute'}
        </button>
      </form>

      <div className="pkchat-foot">
        <p id="poker_chat_error" className="pkchat-error" role="alert">{error}</p>
        <span id="poker_chat_count" className="pkchat-count">{draft.length}/{MAX_CHAT_LENGTH}</span>
      </div>
    </section>
  )
}
