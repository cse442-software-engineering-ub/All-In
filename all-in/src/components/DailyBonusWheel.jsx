import { useCallback, useEffect, useRef, useState } from 'react'
import { JACKPOT, WHEEL_VALUES, formatChips, shortChips, spinDailyBonus } from '../api/dailyBonus.js'
import { bonusTier } from '../utils/bonusTier.js'
import BonusCelebration from './BonusCelebration.jsx'
import './DailyBonusWheel.css'

// The Daily Bonus Wheel pop-up (card 130), opened from the "Daily Bonus!"
// box on Home (DailyBonus.jsx). A big casino prize wheel: red and black
// slices with a gold JACKPOT slice, a gold rim ringed with marquee lights,
// pegs that click the pointer as they pass, and an ALL IN hub.
//
// "Spin" asks the server for today's amount (src/api/dailyBonus.js), then the
// wheel turns and stops on that slice and the line under it reads "You won N
// chips!". The server's answer decides the amount; the animation never does.
// Spin works once: the button locks the moment it's pressed, so fast repeat
// clicks send one request. With reduced motion the wheel jumps straight to
// the result and the lights hold still.
//
// Element IDs (bonus_wheel_*) are what the task tests look for.
// When the wheel stops, BonusCelebration (card 153) plays the small or big
// win sound and animation for the prize (src/utils/bonusTier.js); a big win
// also flashes .bonus-wheel-rim.

const SPIN_MS = 5000 // keep in step with the transition in DailyBonusWheel.css
const SLICE = 360 / WHEEL_VALUES.length
const EXTRA_TURNS = 6
const BULBS = 24

// x, y on a circle, with 0 degrees at the top, going clockwise
function point(r, deg) {
  const rad = (deg * Math.PI) / 180
  return [r * Math.sin(rad), -r * Math.cos(rad)]
}

function slicePath(i, r) {
  const [x1, y1] = point(r, i * SLICE)
  const [x2, y2] = point(r, (i + 1) * SLICE)
  return `M0 0 L${x1.toFixed(2)} ${y1.toFixed(2)} A${r} ${r} 0 0 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`
}

function prefersReducedMotion() {
  return typeof window.matchMedia === 'function'
    && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// Turn from `current` so the middle of slice `index` ends under the pointer
// at the top, always going forward by a few full turns.
function rotationFor(index, current, turns) {
  const target = 360 - (index * SLICE + SLICE / 2)
  const forward = (((target - current) % 360) + 360) % 360
  return current + turns * 360 + forward
}

// The wheel's angle right now, mid-transition, read from the browser
function currentAngle(el) {
  const m = getComputedStyle(el).transform
  if (!m || m === 'none') return 0
  const [a, b] = m.slice(m.indexOf('(') + 1, -1).split(',').map(Number)
  return ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360
}

function sliceColor(value, i) {
  if (value === JACKPOT) return 'gold'
  return i % 2 ? 'black' : 'red'
}

export default function DailyBonusWheel({ canSpin: canSpinProp, lastWin, onSpun, onClose }) {
  // Whether today's spin was still free when the pop-up opened. Kept fixed,
  // because onSpun() makes the Home box (and this prop) say "claimed".
  const [canSpin] = useState(canSpinProp)
  // idle → requesting → spinning → done; error (Spin tries again) or
  // used (the server says today's spin is gone)
  const [phase, setPhase] = useState(canSpin ? 'idle' : 'done')
  const [amount, setAmount] = useState(canSpin ? null : lastWin)
  const [message, setMessage] = useState('')
  const [rotation, setRotation] = useState(() => {
    const i = WHEEL_VALUES.indexOf(lastWin)
    return !canSpin && i >= 0 ? rotationFor(i, 0, 0) : 0
  })
  const [instant, setInstant] = useState(false)
  const busy = useRef(false) // set at once, so a double click can't spin twice
  const timer = useRef(null)
  const spinRef = useRef(null)
  const closeRef = useRef(null)
  const wheelRef = useRef(null)
  const pointerRef = useRef(null)
  const lineRef = useRef(null)
  // { tier, lineY } while the celebration shows, then null
  const [celebration, setCelebration] = useState(null)
  const endCelebration = useCallback(() => setCelebration(null), [])

  useEffect(() => {
    (canSpin ? spinRef : closeRef).current?.focus()
    return () => clearTimeout(timer.current)
  }, [canSpin]) // canSpin never changes, so this runs once when it opens

  // Escape closes it, like the Close button
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // While it spins, flick the pointer each time a peg passes under it
  useEffect(() => {
    if (phase !== 'spinning' || instant) return undefined
    let frame
    let last = null
    const tick = () => {
      const wheel = wheelRef.current
      const pointer = pointerRef.current
      if (wheel && pointer) {
        const peg = Math.floor(currentAngle(wheel) / SLICE)
        if (last !== null && peg !== last) {
          pointer.classList.remove('is-ticking')
          void pointer.getBoundingClientRect() // restart the flick animation
          pointer.classList.add('is-ticking')
        }
        last = peg
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, instant])

  async function spin() {
    if (busy.current) return
    busy.current = true
    setPhase('requesting')
    setMessage('')
    try {
      const reply = await spinDailyBonus()
      const won = Number(reply.amount)
      const index = WHEEL_VALUES.indexOf(won)
      if (index < 0) throw new Error('unknown amount')
      onSpun(won) // the Home box shows "Claimed" even if the pop-up closes mid-spin
      const reduce = prefersReducedMotion()
      setInstant(reduce)
      setAmount(won)
      setRotation((r) => rotationFor(index, r, reduce ? 0 : EXTRA_TURNS))
      setPhase('spinning')
      timer.current = setTimeout(() => {
        setPhase('done')
        // card 153: celebrate once, centred on the "You won N chips!" line
        const line = lineRef.current
        setCelebration({
          tier: bonusTier(won),
          lineY: line ? line.offsetTop + line.offsetHeight / 2 : 0,
        })
      }, reduce ? 0 : SPIN_MS)
    } catch (err) {
      if (err.message === 'already spun today') {
        setPhase('used')
        setMessage("You've already spun today. Come back tomorrow!")
        onSpun(null)
        return
      }
      busy.current = false
      setPhase('error')
      if (err.message === 'not logged in') {
        setMessage('Your login has expired. Log in again to spin.')
      } else {
        setMessage("Couldn't spin the wheel. Check your connection and press Spin to try again.")
      }
    }
  }

  const spinning = phase === 'requesting' || phase === 'spinning'
  const spinLocked = spinning || phase === 'done' || phase === 'used'
  const won = phase === 'done' && amount !== null

  let line = `Spin once a day for up to ${formatChips(JACKPOT)} free chips!`
  if (phase === 'requesting') line = 'Here we go…'
  if (phase === 'spinning') line = 'Good luck!'
  if (won) {
    line = canSpin ? `You won ${formatChips(amount)} chips!` : `You won ${formatChips(amount)} chips today. Come back tomorrow!`
  }
  if (phase === 'error' || phase === 'used') line = message

  return (
    <div className="bonus-wheel-backdrop" role="presentation">
      <div
        id="bonus_wheel_dialog"
        className={`bonus-wheel-modal is-${phase}${celebration?.tier === 'big' ? ' is-celebrating-big' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bonus_wheel_title"
        aria-describedby="bonus_wheel_result"
      >
        <header className="bonus-wheel-header">
          <span className="bonus-wheel-kicker" aria-hidden="true">★ Free every day ★</span>
          <h2 id="bonus_wheel_title" className="bonus-wheel-title">Daily Bonus Wheel</h2>
        </header>

        <div className={`bonus-wheel-stage${won && amount === JACKPOT ? ' is-jackpot' : ''}`}>
          {/* Static frame: gold rim and marquee lights (don't turn) */}
          <svg className="bonus-wheel-frame" viewBox="-130 -130 260 260" aria-hidden="true">
            <defs>
              <linearGradient id="bw-gold" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#fff1b8" />
                <stop offset="0.35" stopColor="#f0b429" />
                <stop offset="0.65" stopColor="#a8700c" />
                <stop offset="1" stopColor="#ffd166" />
              </linearGradient>
            </defs>
            <circle className="bonus-wheel-rim" r="119" />
            <circle className="bonus-wheel-rim-inner" r="108" />
            {Array.from({ length: BULBS }, (_, i) => {
              const [x, y] = point(119, (i * 360) / BULBS)
              return <circle key={i} className={`bonus-wheel-bulb ${i % 2 ? 'is-b' : 'is-a'}`} cx={x} cy={y} r="4.2" />
            })}
          </svg>

          {/* The part that turns */}
          <svg
            ref={wheelRef}
            id="bonus_wheel"
            className={`bonus-wheel${instant ? ' is-instant' : ''}`}
            viewBox="-130 -130 260 260"
            style={{ transform: `rotate(${rotation}deg)` }}
            data-rotation={rotation}
            role="img"
            aria-label={`Prize wheel with ${WHEEL_VALUES.map(formatChips).join(', ')} chips`}
          >
            <defs>
              <radialGradient id="bw-red" cx="0" cy="0" r="105" gradientUnits="userSpaceOnUse">
                <stop offset="0.2" stopColor="#ff3b5c" />
                <stop offset="1" stopColor="#7a0a1f" />
              </radialGradient>
              <radialGradient id="bw-black" cx="0" cy="0" r="105" gradientUnits="userSpaceOnUse">
                <stop offset="0.2" stopColor="#3a3550" />
                <stop offset="1" stopColor="#0c0a14" />
              </radialGradient>
              <radialGradient id="bw-jackpot" cx="0" cy="0" r="105" gradientUnits="userSpaceOnUse">
                <stop offset="0.2" stopColor="#fff1b8" />
                <stop offset="0.7" stopColor="#f0b429" />
                <stop offset="1" stopColor="#b07a10" />
              </radialGradient>
            </defs>
            {WHEEL_VALUES.map((value, i) => {
              const mid = i * SLICE + SLICE / 2
              const [tx, ty] = point(74, mid)
              const [cx, cy] = point(46, mid)
              const color = sliceColor(value, i)
              return (
                <g key={value} className={`bonus-slice is-${color}`}>
                  <path d={slicePath(i, 106)} />
                  <g transform={`rotate(${mid} ${tx} ${ty})`}>
                    <text className="bonus-slice-amount" x={tx} y={ty - 4} textAnchor="middle" dominantBaseline="central">
                      {shortChips(value)}
                    </text>
                    <text className="bonus-slice-unit" x={tx} y={ty + 13} textAnchor="middle" dominantBaseline="central">
                      {value === JACKPOT ? 'JACKPOT' : 'CHIPS'}
                    </text>
                  </g>
                  {/* a little casino chip on each slice */}
                  <g className="bonus-slice-chip" transform={`translate(${cx} ${cy})`}>
                    <circle r="8" />
                    <circle r="5" className="bonus-slice-chip-inner" />
                  </g>
                </g>
              )
            })}
            {/* gold pegs between slices; they click the pointer */}
            {WHEEL_VALUES.map((_, i) => {
              const [x, y] = point(102, i * SLICE)
              return <circle key={i} className="bonus-wheel-peg" cx={x} cy={y} r="3.4" />
            })}
          </svg>

          {/* Static hub and pointer on top */}
          <svg className="bonus-wheel-hub" viewBox="-130 -130 260 260" aria-hidden="true">
            <circle r="30" className="bonus-wheel-hub-ring" />
            <circle r="24" className="bonus-wheel-hub-face" />
            <text y="-3" textAnchor="middle" dominantBaseline="central" className="bonus-wheel-hub-text">ALL</text>
            <text y="11" textAnchor="middle" dominantBaseline="central" className="bonus-wheel-hub-text is-pink">IN</text>
          </svg>
          <svg ref={pointerRef} className="bonus-wheel-pointer" viewBox="0 0 40 52" aria-hidden="true">
            <path d="M20 50 L4 14 A17 17 0 1 1 36 14 Z" />
            <circle cx="20" cy="16" r="7" className="bonus-wheel-pointer-gem" />
          </svg>
        </div>

        <p
          ref={lineRef}
          id="bonus_wheel_result"
          className={`bonus-wheel-line${won ? ' is-win' : ''}${phase === 'error' || phase === 'used' ? ' is-error' : ''}`}
          aria-live="polite"
        >
          {line}
        </p>

        {celebration && (
          <BonusCelebration tier={celebration.tier} lineY={celebration.lineY} onDone={endCelebration} />
        )}

        <div className="bonus-wheel-actions">
          <button
            ref={spinRef}
            id="bonus_wheel_spin"
            type="button"
            className={`bonus-wheel-btn bonus-wheel-btn-gold${phase === 'idle' || phase === 'error' ? ' is-ready' : ''}`}
            onClick={spin}
            disabled={spinLocked}
          >
            {phase === 'done' ? 'Spun' : 'Spin'}
          </button>
          <button
            ref={closeRef}
            id="bonus_wheel_close"
            type="button"
            className="bonus-wheel-btn bonus-wheel-btn-ghost"
            onClick={onClose}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
