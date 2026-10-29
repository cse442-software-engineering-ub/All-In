import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { JACKPOT, WHEEL_VALUES, formatChips, getDailyBonus } from '../api/dailyBonus.js'
import { useBalance } from '../context/BalanceContext.jsx'
import DailyBonusWheel from './DailyBonusWheel.jsx'
import './DailyBonus.css'

// The little wheel badge on the box: same slices as the real wheel
const MINI_SLICE = 360 / WHEEL_VALUES.length
function miniSlice(i) {
  const at = (deg) => {
    const rad = (deg * Math.PI) / 180
    return `${(46 * Math.sin(rad)).toFixed(2)} ${(-46 * Math.cos(rad)).toFixed(2)}`
  }
  return `M0 0 L${at(i * MINI_SLICE)} A46 46 0 0 1 ${at((i + 1) * MINI_SLICE)} Z`
}

// The "Daily Bonus!" box on Home (card 130), styled like the wheel: velvet
// and gold with marquee lights and a small turning wheel. "Spin" opens the
// Daily Bonus Wheel pop-up; once today's spin is used the box says what was
// won, the lights and wheel stop, and the button reads "Claimed". Whether the player can spin comes from
// src/api/dailyBonus.js, which is a mock until card 129's PHP exists.
export default function DailyBonus({ onWin } = {}) {
  const { refreshBalance } = useBalance()
  // loading → ready (can spin) or claimed; a failed check counts as ready,
  // and the wheel reports the error if the spin fails too
  const [status, setStatus] = useState('loading')
  const [lastWin, setLastWin] = useState(null)
  const [open, setOpen] = useState(false)
  const buttonRef = useRef(null)

  useEffect(() => {
    let ignore = false
    getDailyBonus()
      .then((reply) => {
        if (ignore) return
        setLastWin(reply.lastWin ?? null)
        setStatus(reply.canSpin ? 'ready' : 'claimed')
      })
      .catch(() => {
        if (!ignore) setStatus('ready')
      })
    return () => { ignore = true }
  }, [])

  // The server took today's spin: amount won, or null if it was already used
  // The prize also counts toward the level, so Home reloads it (onWin)
  const onSpun = useCallback((amount) => {
    if (amount !== null) setLastWin(amount)
    setStatus('claimed')
    refreshBalance()
    if (amount !== null) onWin?.()
  }, [refreshBalance, onWin])

  // Back on Home, focus goes to the box's button (or the box once it's
  // "Claimed" and disabled), so keyboard players don't lose their place
  const onClose = useCallback(() => {
    setOpen(false)
    requestAnimationFrame(() => {
      const btn = buttonRef.current
      if (btn && !btn.disabled) btn.focus()
      else document.getElementById('bonus_box')?.focus()
    })
  }, [])

  const claimed = status === 'claimed'
  let sub = (
    <>Spin the wheel for up to <strong>{formatChips(JACKPOT)}</strong> free chips</>
  )
  if (claimed) {
    sub = lastWin === null
      ? 'Come back tomorrow for another spin'
      : <>You won <strong>{formatChips(lastWin)}</strong> chips today. Come back tomorrow!</>
  }

  return (
    <section
      id="bonus_box"
      tabIndex={-1}
      aria-labelledby="bonus_box_title"
      className={`card bonus-banner${claimed ? ' is-claimed' : ''}`}
    >
      {/* Small turning wheel, decoration only */}
      <span className="bonus-banner-wheel" aria-hidden="true">
        <svg viewBox="-56 -56 112 112">
          <g className="bonus-banner-wheel-spin">
            <circle r="53" className="bonus-banner-wheel-rim" />
            {WHEEL_VALUES.map((value, i) => (
              <path
                key={value}
                d={miniSlice(i)}
                className={value === JACKPOT ? 'is-gold' : i % 2 ? 'is-black' : 'is-red'}
              />
            ))}
          </g>
          <circle r="11" className="bonus-banner-wheel-hub" />
          <path d="M-7 -58 L7 -58 L0 -42 Z" className="bonus-banner-wheel-pointer" />
        </svg>
      </span>

      <div className="bonus-banner-text">
        <span className="bonus-banner-tag">{claimed ? '✓ Claimed today' : '★ Free every day'}</span>
        <h2 id="bonus_box_title" className="card-title bonus-banner-title">Daily Bonus!</h2>
        <p id="bonus_box_text" className="bonus-banner-sub">{sub}</p>
      </div>

      <button
        ref={buttonRef}
        id="bonus_open_button"
        type="button"
        className="bonus-banner-btn"
        onClick={() => setOpen(true)}
        disabled={status !== 'ready'}
        aria-haspopup="dialog"
      >
        {claimed ? 'Claimed' : 'Spin'}
      </button>

      {/* Rendered on <body>: the claimed box's filter would otherwise pin
          the full-screen pop-up inside the box */}
      {open && createPortal(
        <DailyBonusWheel
          canSpin={!claimed}
          lastWin={lastWin}
          onSpun={onSpun}
          onClose={onClose}
        />,
        document.body,
      )}
    </section>
  )
}
