import { useEffect, useState } from 'react'
import { COLLECTIBLE_ITEMS } from '../data/collectibles.js'
import './CollectibleToast.css'

// How long the message stays fully visible, then how long it takes to fade;
// after both it leaves the page (about 3 s in all)
const SHOW_MS = 2400
const FADE_MS = 600

// "New collector item unlocked" message near the top of a game page, shown
// when a game reply has a newCollectable the page knows (card 128). Give it a
// new key for each unlock so it starts over. It never takes clicks, so the
// game can be played while it shows.
export default function CollectibleToast({ itemId }) {
  const item = COLLECTIBLE_ITEMS[itemId]
  // 'shown' | 'fading' | 'gone'
  const [stage, setStage] = useState('shown')

  useEffect(() => {
    const fade = setTimeout(() => setStage('fading'), SHOW_MS)
    const gone = setTimeout(() => setStage('gone'), SHOW_MS + FADE_MS)
    return () => {
      clearTimeout(fade)
      clearTimeout(gone)
    }
  }, [])

  if (!item || stage === 'gone') return null

  return (
    <div
      id="collectible_toast"
      className={`collectible-toast${stage === 'fading' ? ' is-fading' : ''}`}
      role="status"
      aria-live="polite"
    >
      {`New collector item unlocked: ${item.icon} ${item.name}`}
    </div>
  )
}
