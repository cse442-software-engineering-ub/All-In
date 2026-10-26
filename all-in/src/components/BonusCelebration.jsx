import { useEffect, useRef } from 'react'
import { SOUNDS, playSound } from '../audio/sharedPlayer.js'
import coinIcon from '../assets/games/coin-icon.svg'
import './BonusCelebration.css'

// The celebration when the Daily Bonus Wheel stops (card 153), shown inside
// the wheel pop-up (DailyBonusWheel.jsx). Its size follows the prize
// (src/utils/bonusTier.js):
//   small: a few gold coins pop up around "You won N chips!" for about 1 s,
//          and the soft chime (bonus-small.mp3) plays
//   big:   coins rain down across the pop-up for about 2.8 s while the
//          wheel's rim flashes gold, and the jackpot sound (bonus-big.mp3) plays
// Both sounds go through playSound(), so Sound Effects, Master Volume and Mute
// All apply. With reduced motion the coins stay hidden and a still gold glow
// shows instead; the sound still plays. It never takes clicks, so Close always
// works, and it calls onDone() when it ends so the pop-up can remove it.
//
// <div id="bonus_celebration" data-tier="small|big"> is what the task tests
// look for; its first child is the glow.

const CELEBRATION_MS = { small: 1200, big: 2800 }

const SMALL_COINS = 7
const BIG_COINS = 22

// Fixed positions so every celebration looks the same (no Math.random in render)
function smallCoins() {
  return Array.from({ length: SMALL_COINS }, (_, i) => {
    const angle = -160 + (140 / (SMALL_COINS - 1)) * i // fan out above the line
    const rad = (angle * Math.PI) / 180
    const dist = 70 + (i % 3) * 22
    return {
      '--dx': `${Math.round(Math.cos(rad) * dist * 1.5)}px`,
      '--dy': `${Math.round(Math.sin(rad) * dist)}px`,
      '--delay': `${(i % 3) * 60}ms`,
    }
  })
}

function bigCoins() {
  return Array.from({ length: BIG_COINS }, (_, i) => ({
    '--x': `${((i * 37) % 100)}%`,
    '--delay': `${(i * 113) % 1200}ms`,
    '--spin': `${i % 2 ? 540 : -540}deg`,
    '--size': `${22 + ((i * 7) % 16)}px`,
  }))
}

export default function BonusCelebration({ tier, lineY, onDone }) {
  const played = useRef(false)

  useEffect(() => {
    // once per spin, even if React runs this effect twice in development
    if (!played.current) {
      played.current = true
      playSound(tier === 'big' ? SOUNDS.bonusBig : SOUNDS.bonusSmall)
    }
    const timer = setTimeout(onDone, CELEBRATION_MS[tier])
    return () => clearTimeout(timer)
  }, [tier, onDone])

  const coins = tier === 'big' ? bigCoins() : smallCoins()

  return (
    <div
      id="bonus_celebration"
      className={`bonus-celebration is-${tier}`}
      data-tier={tier}
      style={{ '--line-y': `${lineY}px` }}
      aria-hidden="true"
    >
      <span className="bonus-celebration-glow" />
      {coins.map((style, i) => (
        <img key={i} className="bonus-celebration-coin" src={coinIcon} alt="" style={style} />
      ))}
    </div>
  )
}
