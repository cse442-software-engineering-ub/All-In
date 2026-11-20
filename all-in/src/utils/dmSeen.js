// Which direct messages the player has already seen (card 207), so the
// new-message cards (PlayerAlerts.jsx) only show what's new. The server
// doesn't keep track of this, so this browser does (localStorage), per
// account and friend: the newest message seen in that chat.
// - DirectMessages.jsx marks a chat seen whenever it shows it.
// - Dismissing a new-message card marks it seen too.
// Another device doesn't know what was seen here, and the other way round.

const STORE_KEY = 'allInDmSeen'
const CHANGED = 'allin-dm-seen' // window event, so the cards update at once

const messageKey = (m) => `${m.timestamp}\u0000${m.author}\u0000${m.content}`

// { [myUsername]: { [friendUsername]: { ts, key } } }
function readAll() {
  try {
    const all = JSON.parse(localStorage.getItem(STORE_KEY) || '{}')
    return all && typeof all === 'object' ? all : {}
  } catch {
    return {}
  }
}

// { [friendUsername]: { ts, key } } for the player called me
export function seenFor(me) {
  const mine = readAll()[me]
  return mine && typeof mine === 'object' ? mine : {}
}

// Marks everything in log (the chat with friend, oldest first) as seen
export function markSeen(me, friend, log) {
  if (!me || !Array.isArray(log) || log.length === 0) return
  const last = log[log.length - 1]
  const entry = { ts: String(last.timestamp ?? ''), key: messageKey(last) }
  const all = readAll()
  const mine = all[me] && typeof all[me] === 'object' ? all[me] : {}
  if (mine[friend]?.key === entry.key) return
  all[me] = { ...mine, [friend]: entry }
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(all))
  } catch {
    // storage blocked: the card comes back on the next check
  }
  window.dispatchEvent(new Event(CHANGED))
}

// Calls onChange when a chat is marked seen, here or in another tab.
// Returns the function that stops it.
export function onSeenChange(onChange) {
  const fromOtherTab = (e) => { if (e.key === STORE_KEY) onChange() }
  window.addEventListener(CHANGED, onChange)
  window.addEventListener('storage', fromOtherTab)
  return () => {
    window.removeEventListener(CHANGED, onChange)
    window.removeEventListener('storage', fromOtherTab)
  }
}

// Where the new messages start in log (the chat with friend, oldest first):
// just after the newest one seen (seen: that friend's entry from seenFor, or
// undefined). With nothing saved in this browser, just after the player's own
// last message. 0 when all of log is new.
export function unreadStart(log, friend, seen) {
  let start = 0
  if (seen) {
    start = -1
    for (let i = log.length - 1; i >= 0; i--) {
      if (messageKey(log[i]) === seen.key) { start = i + 1; break }
    }
    if (start < 0) {
      // that message isn't in log (it's older, or no longer kept): go by its time
      const i = log.findIndex((m) => String(m.timestamp) > seen.ts)
      start = i < 0 ? log.length : i
    }
  } else {
    for (let i = log.length - 1; i >= 0; i--) {
      if (log[i].author !== friend) { start = i + 1; break }
    }
  }
  return start
}
