import { Link } from 'react-router-dom'
import { useUser } from '../context/UserContext.jsx'
import HeroBanner from '../components/HeroBanner.jsx'
import RecentlyPlayed from '../components/RecentlyPlayed.jsx'
import DailyBonus from '../components/DailyBonus.jsx'
import GameGrid from '../components/GameGrid.jsx'
import Avatar from '../components/Avatar.jsx'

export default function Home() {
  const { user } = useUser()

  return (
    <>
      <div className="welcome">
        <Link to="/profile" className="welcome-avatar" aria-label="Go to your profile">
          <Avatar user={user} size={56} />
        </Link>
        <h1 className="welcome-text">Welcome back, {user.username} 👋</h1>
      </div>
      <HeroBanner />
      <div className="home-stack">
        <RecentlyPlayed />
        <DailyBonus />
        <GameGrid />
        <Link to="/games/slots" className="btn btn-gold btn-large">
          <span aria-hidden="true">🎰</span> Play Now
        </Link>
      </div>
    </>
  )
}
