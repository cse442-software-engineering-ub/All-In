import { useUser } from '../context/UserContext.jsx'
import { DAILY_BONUS_AMOUNT } from '../data/mockData.js'

export default function DailyBonus() {
  const { user, claimDailyBonus } = useUser()
  const claimed = user.dailyBonusClaimed

  return (
    <section className="card bonus">
      <div>
        <h2 className="card-title">Daily Bonus!</h2>
        <p className="bonus-sub">
          {claimed ? 'Come back tomorrow for more coins' : `+${DAILY_BONUS_AMOUNT} free coins`}
        </p>
      </div>
      <button
        type="button"
        className="btn btn-gold btn-small"
        onClick={claimDailyBonus}
        disabled={claimed}
      >
        {claimed ? 'Claimed' : 'Claim'}
      </button>
    </section>
  )
}
