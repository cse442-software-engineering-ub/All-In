import { useCallback, useEffect, useRef, useState } from 'react'
import BonusCelebration from './BonusCelebration'
import './PokerWinPopup.css'

// Two win celebrations for the poker table:
//   PokerWinPopup  (default export): the quick result when you win a hand
//   PokerGameWin   (named export):   the big pop-up when you win the game
//
// A quick result when you win a poker hand (card: poker win pop-up). PokerTable
// shows it whenever your chips go up between two game updates, which in this
// game only happens when you win a pot (at a showdown or because everyone
// else folded), and passes the amount you gained.
//
// A comic speech bubble pops up above and to the left of your avatar, with
// its tail pointing down at it, so it never covers your name, level or chips
// (PokerTable passes it into your seat's avatar): "YOU WON! +N", with a
// burst of the Daily Bonus coins and the win chime (BonusCelebration, so Sound
// Effects, Master Volume and Mute All in Profile apply). A pot of 10 big
// blinds or more says "Big win!" and flashes. It fades out by itself after
// 2.5 s, or closes when clicked. It never takes keyboard focus, so it can't
// get in the way of your next move; screen readers hear it as a status.

export const WIN_POPUP_MS = 2500
const BIG_WIN_BLINDS = 10

export default function PokerWinPopup({ amount, bigBlind, onClose }) {
  const [coins, setCoins] = useState(true)
  const hideCoins = useCallback(() => setCoins(false), [])
  const big = bigBlind > 0 && amount >= bigBlind * BIG_WIN_BLINDS

  useEffect(() => {
    const timer = setTimeout(onClose, WIN_POPUP_MS)
    return () => clearTimeout(timer)
  }, [onClose])

  return (
    <button
      type="button"
      id="poker_win_popup"
      className={`pkwin${big ? ' is-big' : ''}`}
      onClick={onClose}
      tabIndex={-1}
      aria-label={`You won the hand! Plus ${amount.toLocaleString('en-US')} chips. Click to close.`}
    >
      {coins && <BonusCelebration tier="small" lineY={28} onDone={hideCoins} />}
      {/* comic-style motion lines at two corners */}
      <svg className="pkwin-wave is-tl" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M17 3 Q7 4 4 15 M12 1 Q3 3 1 11" />
      </svg>
      <svg className="pkwin-wave is-br" viewBox="0 0 20 20" aria-hidden="true">
        <path d="M17 3 Q7 4 4 15 M12 1 Q3 3 1 11" />
      </svg>
      <span className="pkwin-outline" aria-hidden="true" />
      <span id="poker_win_title" className="pkwin-title">{big ? 'Big win!' : 'You won!'}</span>
      <span id="poker_win_amount" className="pkwin-amount">+{amount.toLocaleString('en-US')}</span>
      <span className="pkwin-sr" role="status">You won the hand! +{amount.toLocaleString('en-US')} chips</span>
    </button>
  )
}

// The big pop-up in the middle of the screen when you win the whole game
// (everyone else is out of chips). It replaces the plain game-over box for
// the winner: "★ WINNER ★ You won the game!" in shimmering gold on a dark red
// marquee card ringed by chasing bulbs, over the dimmed table, with
// the big Daily Bonus coin rain, the jackpot sound and a flashing frame. Back to lobby has focus, so Enter takes you back.
// Keeps the game-over ids (poker_gameover, _title, _text, _back).
export function PokerGameWin({ onBack }) {
  const [coins, setCoins] = useState(true)
  const hideCoins = useCallback(() => setCoins(false), [])
  const backRef = useRef(null)

  useEffect(() => { backRef.current?.focus({ preventScroll: true }) }, [])

  return (
    <div id="poker_gameover" className="pkgame-layer" role="dialog" aria-modal="true" aria-labelledby="poker_gameover_title" aria-describedby="poker_gameover_text">
      <div className="pkgame">
        {coins && <BonusCelebration tier="big" lineY={80} onDone={hideCoins} />}
        <p className="pkgame-kicker" aria-hidden="true">★ WINNER ★</p>
        <h2 id="poker_gameover_title" className="pkgame-title">You won the game!</h2>
        <p id="poker_gameover_text" className="pkgame-text">You win the entry cost from every other player.</p>
        <button ref={backRef} type="button" id="poker_gameover_back" className="pkgame-btn" onClick={onBack}>
          Back to lobby
        </button>
      </div>
    </div>
  )
}
