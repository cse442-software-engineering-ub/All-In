import { useState } from 'react'
import { DAILY_BONUS_AMOUNT, mockHome } from '../data/mockData.js'
import { playSound } from '../audio/sharedPlayer.js'
import coinIcon from '../assets/games/coin-icon.svg'

// MOCK ONLY: there's no daily bonus endpoint yet. Claiming only flips the
// button to "Claimed" for this visit; it does not change the balance. The
// real version must let the PHP server decide whether the bonus can be
// claimed and add the coins, then call refreshBalance() from BalanceContext.
export default function DailyBonus() {
  const [claimed, setClaimed] = useState(mockHome.dailyBonusClaimed)

  function claim() {
    if (claimed) return
    setClaimed(true)
    playSound()
  }

  return (
    <section className={`card bonus${claimed ? ' is-claimed' : ''}`}>
      {/* A small stack of coins, decoration only */}
      <span className="bonus-coins" aria-hidden="true">
        <img src={coinIcon} alt="" />
        <img src={coinIcon} alt="" />
        <img src={coinIcon} alt="" />
      </span>
      <div className="bonus-text">
        <h2 className="card-title">Daily Bonus!</h2>
        <p className="bonus-sub">
          {claimed ? 'Come back tomorrow for more coins' : `+${DAILY_BONUS_AMOUNT} free coins`}
        </p>
      </div>
      <button
        type="button"
        className="btn btn-gold btn-small"
        onClick={claim}
        disabled={claimed}
      >
        {claimed ? 'Claimed' : 'Claim'}
      </button>
    </section>
  )
}