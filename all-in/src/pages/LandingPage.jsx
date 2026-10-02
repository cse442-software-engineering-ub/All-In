import { Link, Navigate } from 'react-router-dom';
import slotsArt from '../assets/games/slots.png';
import blackjackArt from '../assets/games/blackjack.png';
import rouletteArt from '../assets/games/roulette.png';
import holdemArt from '../assets/games/holdem.png';
import baccaratArt from '../assets/games/baccarat.png';
import crapsArt from '../assets/games/craps.png';
import coinFlipArt from '../assets/games/coinflip.svg';
import coinIcon from '../assets/games/coin-icon.svg';
import './LandingPage.css';

// Same order as the Game Selection screen. Tiles are a preview only, so
// they carry no links, prices, or lock badges.
const GAMES = [
  { category: 'SLOTS', name: 'Slots Royale', icon: '🎰', art: slotsArt },
  { category: 'CARD', name: 'Blackjack VIP', icon: '🃏', art: blackjackArt },
  { category: 'TABLE', name: 'Roulette Grand', icon: '🎡', art: rouletteArt },
  { category: 'POKER', name: "Texas Hold'em", icon: '♠', art: holdemArt },
  { category: 'CARD', name: 'Baccarat Privé', icon: '💎', art: baccaratArt },
  { category: 'DICE', name: 'High Stakes Craps', icon: '🎲', art: crapsArt },
  // The coin emoji doesn't render on Windows, so this one uses an image icon.
  { category: 'COIN FLIP', name: 'Coin Flip', iconSrc: coinIcon, art: coinFlipArt },
];

function LandingPage() {
  // Logged-in players skip the landing page. Same localStorage key the
  // sign-in AuthContext writes.
  if (localStorage.getItem('authToken')) {
    return <Navigate to="/home" replace />;
  }

  return (
    <div className="landing">
      <div className="landing-glow" />
      {/* Outside the centered column so Login sits at the screen's right edge */}
      <header className="landing-topbar">
        {/* Placeholder only: task #100 makes this open the login screen */}
        <button type="button" className="landing-login">Login</button>
      </header>

      <div className="landing-page">
        <section className="landing-brand">
          <div className="landing-logo"><span>A</span></div>
          <h1 className="landing-wordmark">ALL IN</h1>
          <p className="landing-tagline">Social Casino · Virtual Chips Only</p>
          <p className="landing-badge">No Real Money · Just for Fun</p>
        </section>

        <main className="landing-grid">
          {GAMES.map((game) => (
            <div className="landing-tile" key={game.name}>
              <div className="landing-tile-cat">{game.category}</div>
              <div className="landing-tile-art">
                <img src={game.art} alt={game.name} draggable="false" />
              </div>
              <div className="landing-tile-name">
                {game.iconSrc
                  ? <img className="landing-tile-icon" src={game.iconSrc} alt="" />
                  : game.icon}{' '}
                {game.name}
              </div>
            </div>
          ))}
        </main>

        <footer className="landing-footer">
          <Link to="/terms">Terms &amp; Privacy</Link>
        </footer>
      </div>
    </div>
  );
}

export default LandingPage;
