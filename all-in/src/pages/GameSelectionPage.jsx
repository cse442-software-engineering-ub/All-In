import { useEffect } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext.jsx'
import { games, gamePath } from '../data/mockData.js'
import slotsArt from '../assets/games/art/slots.svg'
import pokerArt from '../assets/games/art/poker.svg'
import blackjackArt from '../assets/games/art/blackjack.svg'
import rouletteArt from '../assets/games/art/roulette.svg'
import coinFlipArt from '../assets/games/art/coin-flip.svg'
import catMascot from '../assets/lobby/mascot-cat.svg'
import cardMascot from '../assets/lobby/mascot-card.svg'
import diceMascot from '../assets/lobby/mascot-dice.svg'
import casinoScene from '../assets/lobby/casino-scene.svg'
import nightLake from '../assets/lobby/night-lake.svg'
import './GameSelectionPage.css'

// Cover art for each game card, by game id (original illustrations drawn
// for this project). A game without one falls back to its emoji icon.
const GAME_ART = {
  slots: slotsArt,
  poker: pokerArt,
  blackjack: blackjackArt,
  roulette: rouletteArt,
  'coin-flip': coinFlipArt,
}

// Game Selection menu: every game in one grid, each card opens that game.
// Uses the same game list as the home page grid (src/data/mockData.js), so a
// new game only has to be added in one place. Games without their own page
// yet open the "coming soon" stub at /games/:gameId.
export default function GameSelectionPage() {
  const { loggedIn } = useAuth()

  // Start at the top: coming from Home's Play Now (lower down the page) the
  // browser would otherwise keep Home's scroll position, hiding the banner
  // and the Home button on phones
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  // Games are for signed-in players; send everyone else to log in first.
  if (!loggedIn) return <Navigate to="/login" replace />

  return (
    <div className="game-select" style={{ '--lake-bg': `url(${nightLake})` }}>
      <div className="game-select-inner">
        {/* Back to the Home page, above the banner */}
        <Link id="games_back_button" to="/home" className="game-select-back">
          <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
            <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
          Home
        </Link>

        {/* Background images come in through imports (like the mascots) so a
            missing or misnamed file is a build error, not a blank banner */}
        <header className="game-select-hero" style={{ '--scene-bg': `url(${casinoScene})` }}>
          {/* Mascots are decoration only; the casino table scene is the CSS
              background */}
          <img className="hero-mascot hero-mascot--dice" src={diceMascot} alt="" aria-hidden="true" />
          <img className="hero-mascot hero-mascot--card" src={cardMascot} alt="" aria-hidden="true" />
          <img className="hero-mascot hero-mascot--cat" src={catMascot} alt="" aria-hidden="true" />

          <div className="hero-copy">
            <p className="hero-eyebrow">All In Lobby</p>
            <h1 className="game-select-title">Choose your game</h1>
            <p className="game-select-subtitle">
              Spin, deal and flip. Pick Your Poison.
            </p>
          </div>
        </header>

        <div className="game-section-head">
          <h2 className="game-section-title">All Games</h2>
          <span className="game-count">{games.length} games</span>
        </div>

        {/* --game-count lets the desktop layout put every card in one row */}
        <ul
          className="game-grid"
          aria-label="Games"
          style={{ '--game-count': games.length }}
        >
          {games.map((game) => {
            // Games with their own page are playable; the rest open the
            // coming-soon stub
            const playable = Boolean(game.path)
            return (
              <li key={game.id} className="game-grid-item">
                <Link
                  to={gamePath(game)}
                  className={`game-card game-card--${game.theme}`}
                  aria-label={`Play ${game.name}${playable ? '' : ', coming soon'}`}
                >
                  <span className="game-card-art" aria-hidden="true">
                    <span
                      className={`game-card-badge ${playable ? 'is-live' : 'is-soon'}`}
                    >
                      {playable ? 'Play now' : 'Coming soon'}
                    </span>
                    {GAME_ART[game.id] ? (
                      <img
                        className="game-card-photo"
                        src={GAME_ART[game.id]}
                        alt=""
                        loading="lazy"
                      />
                    ) : (
                      <span className="game-card-icon">{game.icon}</span>
                    )}
                    <span className="game-card-name">{game.name}</span>
                  </span>
                  <span className="game-card-play" aria-hidden="true">
                    Play
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}