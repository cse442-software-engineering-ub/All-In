import { useEffect, useRef } from 'react'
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

export default function BackgroundMusic() {
  const audioRef = useRef(null)

  useEffect(() => {
    const el = audioRef.current
    if (!el) return undefined
    attachMusicElement(el)

    let started = false
    const stopListening = () => {
      FIRST_INTERACTION.forEach((type) => window.removeEventListener(type, start, true))
    }
    function start() {
      if (started) return
      el.play()
        .then(() => {
          started = true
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

  return (
    <audio
      id="bg_music"
      ref={audioRef}
      src={SOUNDS.casinoLounge}
      loop
      preload="auto"
      hidden
    />
  )
}
