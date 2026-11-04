import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { getProfile } from '../api/profile.js'
import { useBalance } from '../context/BalanceContext.jsx'
import mockProfiles from '../data/mockProfiles.js'
import { getLevelInfo } from '../utils/level.js'
import HeroBanner from '../components/HeroBanner.jsx'
import RecentlyPlayed from '../components/RecentlyPlayed.jsx'
import DailyBonus from '../components/DailyBonus.jsx'
import GameGrid from '../components/GameGrid.jsx'
import Avatar from '../components/Avatar.jsx'
import BottomNav from '../components/BottomNav.jsx'
import { mockHome } from '../data/mockData.js'
import neonStrip from '../assets/lobby/neon-strip.svg'
import './HomePage.css'

const DEFAULT_AVATAR = 'avatars/default.png'

// Where players land after logging in. The balance is shown by AppLayout's
// header (BalanceContext). The level comes from profile.php's lifetimeGains;
// the name and avatar still come from mock data (separate task).
export default function HomePage() {
  const { loggedIn, logout } = useAuth()
  const { loadBalance } = useBalance()

  // Fresh balance each time Home opens. loadBalance() reuses a request that's
  // already on its way (e.g. BalanceProvider's own load when coming back from
  // Settings), so only one getBalance.php request goes out.
  useEffect(() => {
    loadBalance()
    // run once when the page opens
  }, [])

  // null while loading or if profile.php failed; the badge then shows "Level —"
  const [level, setLevel] = useState(null)
  // true once profile.php says the login expired
  const [sessionExpired, setSessionExpired] = useState(false)

  // Asks profile.php for the level. Runs when Home opens, and again after a
  // Daily Bonus spin pays out, since the prize counts toward the level.
  const unmounted = useRef(false)
  // Reset on every mount: in dev, React's StrictMode mounts, unmounts and
  // mounts Home again, and without the reset that test unmount would leave it
  // marked as gone and every level reply would be dropped
  useEffect(() => {
    unmounted.current = false
    return () => { unmounted.current = true }
  }, [])
  const loadLevel = useCallback(() => {
    if (!loggedIn) return
    const ignore = () => unmounted.current

    getProfile()
      .then((data) => {
        if (ignore()) return
        // Go by "success", not the HTTP status
        if (data.success !== true || !data.profile || typeof data.profile !== 'object') {
          setLevel(null)
          return
        }
        // null or missing lifetimeGains counts as 0, i.e. Level 1
        setLevel(getLevelInfo(data.profile.lifetimeGains).level)
      })
      .catch((err) => {
        if (ignore()) return
        // Expired or missing login: drop the old token and sign in again.
        // The guard below sends them to /login; a navigate() here would lose
        // to its "/" redirect, since the router applies navigation later.
        if (err.message === 'not logged in') {
          setSessionExpired(true)
          logout()
          return
        }
        setLevel(null)
      })
  }, [loggedIn, logout])

  // One profile.php request each time Home opens
  useEffect(() => {
    loadLevel()
    // run once when the page opens
  }, [])

  // Logged-out visitors go to the landing page, which links to login;
  // an expired login goes straight to the login page.
  if (!loggedIn) return <Navigate to={sessionExpired ? '/login' : '/'} replace />

  const profile = mockProfiles.full
  const user = {
    username: profile.username,
    avatarUrl: import.meta.env.BASE_URL + (profile.avatar || DEFAULT_AVATAR),
  }

  return (
    // home-bg paints the neon casino strip edge to edge (imported, so a
    // missing file is a build error); .home keeps the content at a readable width
    <div id="home_page" className="home-bg" style={{ '--home-bg': `url(${neonStrip})` }}>
      <div className="home">
        {/* The welcome sits over the casino table scene */}
        <HeroBanner>
          <div className="welcome">
            <Link to="/profile" className="welcome-avatar" aria-label="Go to your profile">
              <Avatar user={user} size={56} />
            </Link>
            <div className="welcome-info">
              <h1 id="home_heading" className="welcome-text">
                Welcome back, {user.username}{' '}
                <span className="welcome-wave" aria-hidden="true">👋</span>
              </h1>
              {/* The star is drawn by CSS so the text stays exactly "Level N" */}
              <span id="home_level_badge" className="level-badge">Level {level ?? '—'}</span>
            </div>
          </div>
        </HeroBanner>

        <div className="home-stack">
          <RecentlyPlayed recent={mockHome.recentlyPlayed} />
          <DailyBonus onWin={loadLevel} />
          <GameGrid />
          {/* Play Now opens the Game Selection page so players pick a game */}
          <Link id="home_play_button" to="/games" className="btn btn-gold btn-large">
            <span aria-hidden="true">🎰</span> Play Now
          </Link>
        </div>
        <BottomNav />
      </div>
    </div>
  )
}