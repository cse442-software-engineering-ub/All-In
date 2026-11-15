import { useEffect, useRef } from 'react'
import { useLocation } from 'react-router-dom'
import { SOUNDS, attachMusicElement, detachMusicElement } from '../audio/sharedPlayer'

// The site's background music (card 147, Story 24): one hidden, looping
// <audio id="bg_music"> rendered once for the whole app (App.jsx), so it keeps
// playing without restarting when the page changes. It goes through the shared
// player, so Master Volume sets its volume (Sound Effects doesn't affect it).
//
// Browsers block sound until the visitor interacts with the page, so the music
// starts on the first click, tap or key press, never on load; asking earlier
// would only produce a NotAllowedError. If the track can't load, play() fails
// quietly and the rest of the app carries on.
const FIRST_INTERACTION = ['pointerdown', 'keydown', 'touchstart']

// The poker pages (lobby list, lobby room and table) play "Poker Room"
// instead of the casino track (card 195)
const POKER_PAGES = ['/lobbies', '/lobby', '/poker']
const trackFor = (path) => (POKER_PAGES.includes(path) ? SOUNDS.pokerRoom : SOUNDS.casinoLounge)

export default function BackgroundMusic() {
  const audioRef = useRef(null)
  const startedRef = useRef(false) // has the music started (after the first interaction)?
  const { pathname } = useLocation()
  const track = trackFor(pathname)

  useEffect(() => {
    const el = audioRef.current
    if (!el) return undefined
    attachMusicElement(el)

    const stopListening = () => {
      FIRST_INTERACTION.forEach((type) => window.removeEventListener(type, start, true))
    }
    function start() {
      if (startedRef.current) return
      el.play()
        .then(() => {
          startedRef.current = true
          stopListening()
        })
        // blocked or the file failed to load: stay silent, try again on the next interaction
        .catch(() => {})
    }
    FIRST_INTERACTION.forEach((type) => window.addEventListener(type, start, true))

    return () => {
      stopListening()
      detachMusicElement(el)
    }
  }, [])

  // Sets the track, and swaps it when moving between the poker pages and the
  // rest of the site. Changing src stops the element, so start the new track
  // straight away if music was already playing.
  const trackRef = useRef(null)
  useEffect(() => {
    const el = audioRef.current
    if (!el || trackRef.current === track) return
    trackRef.current = track
    el.src = track
    if (startedRef.current) el.play().catch(() => {})
  }, [track])

  return (
    <audio
      id="bg_music"
      ref={audioRef}
      loop
      preload="auto"
      hidden
    />
  )
}
