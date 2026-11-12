import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { getProfile } from '../api/profile.js'
import { useBalance } from '../context/BalanceContext.jsx'
import { getRecentGame } from '../api/home.js'
import { getLevelInfo } from '../utils/level.js'
import HeroBanner from '../components/HeroBanner.jsx'
import RecentlyPlayed from '../components/RecentlyPlayed.jsx'
import DailyBonus from '../components/DailyBonus.jsx'
import GameGrid from '../components/GameGrid.jsx'
import Avatar from '../components/Avatar.jsx'
import BottomNav from '../components/BottomNav.jsx'
import neonStrip from '../assets/lobby/neon-strip.svg'
import './HomePage.css'

const DEFAULT_AVATAR = 'avatars/default.png'

// Where players land after logging in. The balance is shown by AppLayout's
// header (BalanceContext). The name, avatar and level come from profile.php,
// and Recently Played from getRecentGame.php (card 177).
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
  // profile.php's { username, avatar }; null while loading or if it failed
  const [player, setPlayer] = useState(null)
  // see RecentlyPlayed: undefined loading, 'error', null (no plays) or the play
  const [recent, setRecent] = useState(undefined)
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
          setPlayer(null)
          return
        }
        // null or missing lifetimeGains counts as 0, i.e. Level 1
        setLevel(getLevelInfo(data.profile.lifetimeGains).level)
        setPlayer(data.profile)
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
        setPlayer(null)
      })
  }, [loggedIn, logout])

  // One profile.php and one getRecentGame.php request each time Home opens.
  // An expired login is handled by profile.php's reply above.
  useEffect(() => {
    loadLevel()
    if (!loggedIn) return
    getRecentGame()
      .then((data) => {
        if (unmounted.current) return
        const play = data.recentlyPlayed
        const valid = data.success === true
          && (play === null || (play && typeof play.game === 'string' && Number.isInteger(play.daysAgo)))
        setRecent(valid ? play : 'error')
      })
      .catch(() => {
        if (!unmounted.current) setRecent('error')
      })
    // run once when the page opens
  }, [])

  // Logged-out visitors go to the landing page, which links to login;
  // an expired login goes straight to the login page.
  if (!loggedIn) return <Navigate to={sessionExpired ? '/login' : '/'} replace />

  // Before profile.php answers (or if it fails): no name, the default picture
  const username = typeof player?.username === 'string' ? player.username : ''
  const avatar = typeof player?.avatar === 'string' && player.avatar ? player.avatar : DEFAULT_AVATAR
  const user = { username, avatarUrl: import.meta.env.BASE_URL + avatar }

  return (
    // home-bg paints the neon casino strip edge to edge (imported, so a
    // missing file is a build error); .home keeps the content at a readable width
    <div id="home_page" className="home-bg" style={{ '--home-bg': `url(${neonStrip})` }}>
      <div className="home">
        {/* The welcome sits over the casino table scene */}
        <HeroBanner>
          <div className="welcome">
            <Link to="/profile" className="welcome-avatar" aria-label="Go to your profile">
              <Avatar id="home_avatar" user={user} size={56} />
            </Link>
            <div className="welcome-info">
              <h1 id="home_heading" className="welcome-text">
                {username ? `Welcome back, ${username}` : 'Welcome back'}{' '}
                <span className="welcome-wave" aria-hidden="true">👋</span>
              </h1>
              {/* The star is drawn by CSS so the text stays exactly "Level N" */}
              <span id="home_level_badge" className="level-badge">Level {level ?? '—'}</span>
            </div>
          </div>
        </HeroBanner>

        <div className="home-stack">
          <RecentlyPlayed recent={recent} />
          <DailyBonus onWin={loadLevel} />
          {/* All 5 games are cards here, so there's no Play Now button (card 89) */}
          <GameGrid />
        </div>
        <BottomNav />
      </div>
    </div>
  )
}