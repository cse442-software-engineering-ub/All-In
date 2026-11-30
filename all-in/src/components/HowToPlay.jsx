import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { HOW_TO_PLAY } from '../data/howToPlay.js'
import { STRATEGIES } from '../data/strategies.js'
import './HowToPlay.css'

// "How to play" for one game (card 89). HowToPlayButton goes in a game
// page's title row; HowToPlayBox is the pop-up with the game's numbered
// rules and, under them, the game's numbered tips (card 201, moved here
// from the Statistics page), also opened by the ? on the Home page game cards. The box closes
// with ✕, Escape or a click outside it, and is then removed from the page.
// The box is drawn straight into <body> (card 224): inside the Home page's
// isolated background it sat under the site header, which hid its title and
// ✕ on phones.
// Nothing here changes the game or calls the server.

export function HowToPlayBox({ gameId, onClose }) {
  const game = HOW_TO_PLAY[gameId]
  const tips = STRATEGIES.find((s) => s.gameId === gameId)
  const closeRef = useRef(null)
  // Focus the box when it opens and give focus back to the opener on close
  useEffect(() => {
    const opener = document.activeElement
    closeRef.current?.focus()
    return () => opener?.focus?.()
  }, [])
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    // A click on the darkened area (not inside the box) closes it
    <div className="howto-backdrop" role="presentation" onClick={(e) => { if (e.target === e.currentTarget) onClose() }}>
      <div id="howto_box" className="howto-box" role="dialog" aria-modal="true" aria-labelledby="howto_title">
        <div className="howto-head">
          <h2 id="howto_title" className="howto-title">How to play {game.name}</h2>
          <button ref={closeRef} id="howto_close" type="button" className="howto-close" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>
        <ol id="howto_steps" className="howto-steps">
          {game.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
        {tips && (
          <section id="howto_tips" className="howto-tips" aria-labelledby="howto_tips_title">
            <h3 id="howto_tips_title" className="howto-tips-title">Tips</h3>
            <ol className="howto-tips-list">
              {tips.tips.map((tip) => <li key={tip}>{tip}</li>)}
            </ol>
          </section>
        )}
      </div>
    </div>,
    document.body,
  )
}

export default function HowToPlayButton({ gameId }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button id="howto_button" type="button" className="howto-btn" onClick={() => setOpen(true)}>
        How to play
      </button>
      {open && <HowToPlayBox gameId={gameId} onClose={() => setOpen(false)} />}
    </>
  )
}
