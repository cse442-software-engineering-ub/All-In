import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { useBalance } from '../context/BalanceContext.jsx'
import { spinSlots } from '../api/slots.js'
import { isInsufficientFunds } from '../api/client.js'
import InsufficientFundsModal from '../components/InsufficientFundsModal.jsx'
import SlotReel from '../components/SlotReel.jsx'
import SlotsBackdrop from '../components/SlotsBackdrop.jsx'
import CollectibleToast from '../components/CollectibleToast.jsx'
import './LuckySevens.css'
import HowToPlayButton from '../components/HowToPlay.jsx'
import GameTips from '../components/GameTips.jsx'
import { SOUNDS, playSound, preloadSounds, startSound } from '../audio/sharedPlayer.js'

const PRESET_BETS = [1000, 5000, 10000, 50000]
// Chip color for each preset bet, in the same order
const CHIP_COLORS = ['#c0392b', '#1d4ed8', '#2f8a4f', '#111827']
const LOBBY = '/home' // Home, where all the game cards are (card 89)
const SPIN_DURATION_MS = 1600
// When each reel starts landing (left to right), counted from the press of
// Spin, and how long a landing takes: the last reel settles at about 1.6 s
const REEL_STOP_MS = [600, 850, 1100]
const LAND_MS = 520
// The win jingle is about 1.9 s; Spin unlocks after this at the latest even
// if the sound stalls (card 196)
const WIN_SOUND_MAX_MS = 2500
const IDLE_REELS = ['7', '7', '7']
const MARQUEE_BULBS = 24

function formatBet(n) {
  if (n >= 10000 && n % 1000 === 0) return `${n / 1000}K`
  return String(n)
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)))

export default function LuckySevens() {
  const navigate = useNavigate()
  const { loggedIn } = useAuth()
  const { balance, refreshBalance } = useBalance()

  const [bet, setBet] = useState(PRESET_BETS[0])
  const [reels, setReels] = useState(IDLE_REELS)
  // which reels are still rolling (each stops on its own, left to right)
  const [rolling, setRolling] = useState([false, false, false])
  const [spinning, setSpinning] = useState(false)
  const [result, setResult] = useState(null) // { win, payout }
  const [message, setMessage] = useState('Pick a bet, then spin')
  const [leverPulled, setLeverPulled] = useState(false)
  const [showNsf, setShowNsf] = useState(false) // Insufficient Funds pop-up
  // { key, item } for the latest newCollectable from the server (card 128)
  const [unlock, setUnlock] = useState(null)
  // true while the win sound plays: Spin stays locked until it ends (card 196)
  const [celebrating, setCelebrating] = useState(false)
  // the reels sound, stopped when the last reel lands or the page closes
  const reelsSound = useRef(null)

  // Sounds (card 196) go through the shared player, so Sound Effects and
  // Master Volume on Profile apply. Download them now so the first spin's
  // lever sound isn't late.
  useEffect(() => {
    preloadSounds([SOUNDS.slotsLever, SOUNDS.slotsReels, SOUNDS.slotsWin])
    return () => reelsSound.current?.stop(0)
  }, [])

  function stopReelsSound() {
    reelsSound.current?.stop()
    reelsSound.current = null
  }

  async function handleSpin() {
    if (spinning || celebrating) return
    if (!loggedIn) {
      setMessage('You need to log in to play.')
      return
    }
    // Quick check in the browser so we don't bother the server.
    // The server checks again; that's the check that actually matters.
    if (balance !== null && bet > balance) {
      setShowNsf(true)
      return
    }

    const start = Date.now()
    setSpinning(true)
    setResult(null)
    setMessage('Spinning...')
    setRolling([true, true, true])
    setLeverPulled(true)
    setTimeout(() => setLeverPulled(false), 350)
    playSound(SOUNDS.slotsLever)
    reelsSound.current = startSound(SOUNDS.slotsReels)

    let res
    try {
      res = await spinSlots({ betAmount: bet })
    } catch (err) {
      // no result: let the reels settle back on what they showed before
      await wait(start + SPIN_DURATION_MS - Date.now())
      setRolling([false, false, false])
      await wait(LAND_MS)
      stopReelsSound()
      if (isInsufficientFunds(err)) {
        // The page's balance was out of date; show the real one in the pop-up
        await refreshBalance()
        setMessage('Pick a bet, then spin')
        setShowNsf(true)
      } else {
        setMessage(err.message)
      }
      setSpinning(false)
      return
    }

    // the reels are still rolling; each one now lands on its result in turn
    setReels(res.reels)
    for (let i = 0; i < REEL_STOP_MS.length; i++) {
      await wait(start + REEL_STOP_MS[i] - Date.now())
      setRolling((r) => r.map((on, j) => (j === i ? false : on)))
    }
    await wait(LAND_MS)
    stopReelsSound()

    setResult({ win: res.win, payout: res.payout })
    setMessage(
      res.win
        ? `You won ${res.payout.toLocaleString()} chips!`
        : 'No match this time'
    )
    // shown once the reels have landed, with the win message
    if (res.newCollectable != null) setUnlock({ key: Date.now(), item: res.newCollectable })
    refreshBalance()
    if (!res.win) {
      // no sound for a loss
      setSpinning(false)
      return
    }
    // the win jingle plays; Spin unlocks when it ends (at once if sound is off)
    const winSound = startSound(SOUNDS.slotsWin, { maxMs: WIN_SOUND_MAX_MS })
    setCelebrating(true)
    setSpinning(false)
    await winSound.finished
    setCelebrating(false)
  }

  // is-spinning / is-won drive the background lights (SlotsBackdrop.css)
  const pageState = spinning ? ' is-spinning' : result?.win ? ' is-won' : ''

  return (
    <div id="ls_page" className={`ls-page${pageState}`}>
      <SlotsBackdrop />
      <div className="ls-inner">
        <div className="ls-titlerow">
          <button type="button" className="ls-back" onClick={() => navigate(LOBBY)} aria-label="Back to Home">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h1 id="ls_heading" className="ls-heading">Lucky Sevens</h1>
          <HowToPlayButton gameId="slots" />
        </div>

        <div className="ls-machine">
          <section className="ls-cabinet">
            <div className="ls-bulbs" aria-hidden="true">
              {Array.from({ length: MARQUEE_BULBS }, (_, i) => <i key={i} />)}
            </div>

            <div className="ls-window" aria-label={`Reels: ${reels.join(', ')}`}>
              {/* gold arrows mark the middle row, where the three pictures must match */}
              <span className="ls-arrow ls-arrow--left" aria-hidden="true" />
              {reels.map((symbol, i) => (
                <SlotReel key={i} symbol={symbol} rolling={rolling[i]} />
              ))}
              <span className="ls-arrow ls-arrow--right" aria-hidden="true" />
            </div>

            <p className={`ls-message ${result ? (result.win ? 'is-win' : 'is-loss') : ''}`} aria-live="polite">
              {message}
            </p>

            <section className="ls-control">
              <p className="ls-label">Your bet</p>
              <div className="ls-bets" role="radiogroup" aria-label="Your bet">
                {PRESET_BETS.map((amount, i) => (
                  <button
                    key={amount}
                    type="button"
                    role="radio"
                    aria-checked={bet === amount}
                    className="ls-chip"
                    style={{ '--chip': CHIP_COLORS[i] }}
                    onClick={() => setBet(amount)}
                    disabled={spinning}
                  >
                    {formatBet(amount)}
                  </button>
                ))}
              </div>
            </section>

            <button
              type="button"
              id="ls_spin_button"
              className="ls-spin"
              onClick={handleSpin}
              disabled={spinning || celebrating}
            >
              {spinning ? 'Spinning...' : 'Spin'}
            </button>
          </section>

          {/* pull lever: decoration only, it drops when Spin is pressed */}
          <div className={`ls-lever${leverPulled ? ' is-pulled' : ''}`} aria-hidden="true">
            <span className="ls-lever-rod"><span className="ls-lever-knob" /></span>
            <span className="ls-lever-mount" />
          </div>
        </div>
        <GameTips gameId="slots" />
      </div>

      {showNsf && (
        <InsufficientFundsModal
          bet={bet}
          balance={balance}
          onBackToLobby={() => navigate(LOBBY)}
          onChangeBet={() => setShowNsf(false)}
        />
      )}

      {unlock && <CollectibleToast key={unlock.key} itemId={unlock.item} />}
    </div>
  )
}
