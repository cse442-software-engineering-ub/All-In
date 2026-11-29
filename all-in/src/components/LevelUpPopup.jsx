import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { getProfile } from '../api/profile.js'
import { SOUNDS, playSound } from '../audio/sharedPlayer.js'
import { getLevelInfo } from '../utils/level.js'
import './LevelUpPopup.css'

// Level-up pop-up (card 237). Levels come from lifetime winnings
// (utils/level.js), and every win refreshes the balance, so BalanceProvider
// renders this with the balance: when the balance goes up, it reads the
// player's lifetimeGains from profile.php and compares their level with the
// last level this browser saw for that player (kept in localStorage). A
// higher level shows the pop-up; the first check for a player only
// remembers their level, so logging in never shows it.
//
// The pop-up is a gold card at the top of the screen, like the collector item
// message (card 128). It doesn't cover the page with a backdrop or take
// focus, so a game (and the poker turn timer) carries on underneath. It plays
// the bonus chime (Sound Effects setting), closes by itself after SHOW_MS, and
// can be closed sooner with × or Esc.

const SHOW_MS = 6000
const FADE_MS = 400
// waits a moment so the game's own win message is seen first
const DELAY_MS = 900

const storageKey = (username) => `allIn.levelSeen.${username}`

function readSeen(username) {
  try {
    const n = Number(localStorage.getItem(storageKey(username)))
    return Number.isInteger(n) && n >= 1 ? n : null
  } catch {
    return null // storage blocked
  }
}

function writeSeen(username, level) {
  try {
    localStorage.setItem(storageKey(username), String(level))
  } catch {
    // storage blocked: this visit still remembers it (seenHere)
  }
}

export default function LevelUpPopup({ balance }) {
  // { level, toNext, key } while it shows, else null
  const [shown, setShown] = useState(null)
  const [fading, setFading] = useState(false)
  const lastBalance = useRef(null)
  // levels seen during this visit, for when localStorage is blocked
  const seenHere = useRef({})
  const checking = useRef(false)
  const timers = useRef([])

  const clearTimers = () => {
    timers.current.forEach(clearTimeout)
    timers.current = []
  }

  const close = useCallback(() => {
    clearTimers()
    setFading(true)
    timers.current.push(setTimeout(() => {
      setShown(null)
      setFading(false)
    }, FADE_MS))
  }, [])

  const check = useCallback(() => {
    if (checking.current) return
    checking.current = true
    getProfile()
      .then((data) => {
        const username = data?.profile?.username
        if (typeof username !== 'string' || username === '') return
        const { level, xp, xpNeeded } = getLevelInfo(data.profile.lifetimeGains)
        const seen = readSeen(username) ?? seenHere.current[username] ?? null
        seenHere.current[username] = level
        writeSeen(username, level)
        if (seen === null || level <= seen) return
        timers.current.push(setTimeout(() => {
          clearTimers()
          setFading(false)
          setShown({ level, toNext: xpNeeded - xp, key: Date.now() })
          playSound(SOUNDS.bonusSmall)
          timers.current.push(setTimeout(close, SHOW_MS))
        }, DELAY_MS))
      })
      .catch(() => {
        // no profile (logged out, server down): no pop-up this time
      })
      .finally(() => {
        checking.current = false
      })
  }, [close])

  // first balance of the visit: remember the level (and catch a level-up from
  // another tab); after that, only a balance that went up can mean a new level
  useEffect(() => {
    if (!Number.isFinite(balance)) return
    const before = lastBalance.current
    lastBalance.current = balance
    if (before === null || balance > before) check()
  }, [balance, check])

  // Esc closes it
  useEffect(() => {
    if (!shown) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') close()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [shown, close])

  useEffect(() => () => clearTimers(), [])

  if (!shown) return null

  return createPortal(
    <div
      key={shown.key}
      id="level_up_popup"
      className={`levelup${fading ? ' is-fading' : ''}`}
      role="status"
      aria-live="polite"
    >
      <span className="levelup-sparks" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => <i key={i} style={{ '--i': i }} />)}
      </span>
      <span className="levelup-badge" aria-hidden="true">
        <svg viewBox="0 0 100 100">
          <path d="M50 4 L61.8 35.5 L95.5 36.9 L69 57.8 L78.1 90.2 L50 71.6 L21.9 90.2 L31 57.8 L4.5 36.9 L38.2 35.5 Z" />
        </svg>
        <span id="level_up_number">{shown.level}</span>
      </span>
      <span className="levelup-text">
        <span className="levelup-title">Level Up!</span>
        <span id="level_up_message" className="levelup-message">You reached Level {shown.level}</span>
        <span id="level_up_next" className="levelup-next">
          {shown.toNext.toLocaleString('en-US')} more chips won to reach Level {shown.level + 1}
        </span>
      </span>
      <button type="button" id="level_up_close" className="levelup-close" onClick={close} aria-label="Close">×</button>
    </div>,
    document.body,
  )
}
