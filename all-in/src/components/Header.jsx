import { Link } from 'react-router-dom'
import { useUser } from '../context/UserContext.jsx'

export default function Header() {
  const { user, soundOn, setSoundOn } = useUser()

  return (
    <header className="header">
      <div className="header-brand">
        <Link to="/" className="logo">ALL IN</Link>
        <span className="level-badge">Level {user.level}</span>
      </div>
      <div className="header-right">
        <div className="chip-balance" aria-live="polite">
          <span className="chip-count">{user.chips.toLocaleString()}</span>{' '}
          <span className="chip-label">{user.chips === 1 ? 'Coin' : 'Coins'}</span>
        </div>
        <button
          type="button"
          className="icon-button"
          onClick={() => setSoundOn(!soundOn)}
          aria-pressed={soundOn}
          aria-label={soundOn ? 'Turn sound off' : 'Turn sound on'}
        >
          {soundOn ? '🔊' : '🔇'}
        </button>
      </div>
    </header>
  )
}
