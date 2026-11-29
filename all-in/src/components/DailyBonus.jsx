import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import {
  JACKPOT, WHEEL_VALUES, formatChips, formatCountdown, getDailyBonus, nextSpinAt,
} from '../api/dailyBonus.js'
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
// won, the lights and wheel stop, and the button reads "Claimed". Whether the
// player can spin comes from getDailyBonus.php (card 129).
// Card 231: a claimed box counts down to the next spin (midnight in New York,
// from lockedUntilAfter, card 239). At zero it asks the server again and the
// box turns back into Spin, without reloading the page.

// If the server still says no at zero (a clock a little ahead), ask again
const RECHECK_MS = 30000
export default function DailyBonus({ onWin } = {}) {
  const { refreshBalance } = useBalance()
  // loading → ready (can spin) or claimed; a failed check counts as ready,
  // and the wheel reports the error if the spin fails too
  const [status, setStatus] = useState('loading')
  const [lastWin, setLastWin] = useState(null)
  // when the used spin unlocks (ms since 1970), or null while it can be spun
  const [unlockAt, setUnlockAt] = useState(null)
  const [now, setNow] = useState(() => Date.now())
  const [open, setOpen] = useState(false)
  const buttonRef = useRef(null)
  // bumped to ask getDailyBonus.php again (when the countdown ends)
  const [check, setCheck] = useState(0)

  useEffect(() => {
    let ignore = false
    getDailyBonus()
      .then((reply) => {
        if (ignore) return
        setLastWin(reply.lastWin ?? null)
        setStatus(reply.canSpin ? 'ready' : 'claimed')
        const t = Date.now()
        // already past midnight but still locked (this computer's clock is
        // ahead of the server's): check again a little later
        const at = nextSpinAt(reply.lockedUntilAfter)
        setUnlockAt(reply.canSpin ? null : at > t ? at : t + RECHECK_MS)
        setNow(t)
      })
      .catch(() => {
        if (!ignore) setStatus('ready')
      })
    return () => { ignore = true }
  }, [check])

  // The countdown ticks once a second while the spin is used. At zero it
  // asks the server again; if the answer is still no, the next check is
  // RECHECK_MS later.
  useEffect(() => {
    if (status !== 'claimed' || unlockAt === null) return undefined
    const tick = setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= unlockAt) {
        setUnlockAt(null)
        setCheck((c) => c + 1)
      }
    }, 1000)
    return () => clearInterval(tick)
  }, [status, unlockAt])

  const timeLeft = unlockAt === null ? null : unlockAt - now

  // The server took today's spin: amount won, or null if it was already used
  // The prize also counts toward the level, so Home reloads it (onWin)
  const onSpun = useCallback((amount) => {
    if (amount !== null) setLastWin(amount)
    setStatus('claimed')
    // a spin just now used today's (New York) spin
    setUnlockAt(nextSpinAt(null))
    setNow(Date.now())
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
  const showCountdown = claimed && timeLeft !== null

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
        {showCountdown && (
          <p className="bonus-banner-countdown">
            Next spin in{' '}
            {/* ticks every second, so screen readers aren't told each change */}
            <span id="bonus_countdown" role="timer" aria-live="off">{formatCountdown(timeLeft)}</span>
          </p>
        )}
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
