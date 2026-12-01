import { useEffect, useRef } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { games } from '../data/mockData.js';
import { useAuth } from '../context/AuthContext';
import slotsArt from '../assets/games/art/slots.svg';
import pokerArt from '../assets/games/art/poker.svg';
import blackjackArt from '../assets/games/art/blackjack.svg';
import rouletteArt from '../assets/games/art/roulette.svg';
import coinFlipArt from '../assets/games/art/coin-flip.svg';
import catMascot from '../assets/lobby/mascot-cat.svg';
import cardMascot from '../assets/lobby/mascot-card.svg';
import diceMascot from '../assets/lobby/mascot-dice.svg';
import coinIcon from '../assets/games/coin-icon.svg';
import LoginButton from '../components/LoginButton';
import SignUpButton from '../components/SignUpButton';
import './LandingPage.css';

// Same art already used on the Game Selection cards, now orbiting the logo
// as a preview instead of a separate list.
const GAME_ART = {
  slots: slotsArt,
  poker: pokerArt,
  blackjack: blackjackArt,
  roulette: rouletteArt,
  'coin-flip': coinFlipArt,
};

// Mascots and coins circling the "ALL In" wordmark, spread around the ring
const HEADING_ORBIT = [
  { key: 'cat', src: catMascot, kind: 'mascot', size: 'lg' },
  { key: 'coin-1', src: coinIcon, kind: 'coin' },
  { key: 'card', src: cardMascot, kind: 'mascot', size: 'md' },
  { key: 'coin-2', src: coinIcon, kind: 'coin' },
  { key: 'dice', src: diceMascot, kind: 'mascot', size: 'md' },
  { key: 'coin-3', src: coinIcon, kind: 'coin' },
];

// Moves each child of the ring around an ellipse that fills the ring's box.
// rx/ry are fractions of the ring's half-width/half-height (1 = the edge).
// Positions are set with transform in pixels, measured from the ring itself,
// so the items stay on the ring at any screen size. Items in the back half
// are drawn smaller and behind, which gives the ring some depth.
function useOrbit(ringRef, { rx, ry, degPerSec, depth = 0 }) {
  useEffect(() => {
    const ring = ringRef.current;
    if (!ring) return undefined;
    const items = Array.from(ring.children);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let halfW = ring.clientWidth / 2;
    let halfH = ring.clientHeight / 2;
    const resize = new ResizeObserver(() => {
      halfW = ring.clientWidth / 2;
      halfH = ring.clientHeight / 2;
      if (reduceMotion) place(0);
    });
    resize.observe(ring);

    function place(seconds) {
      items.forEach((item, i) => {
        const angle = ((i * 360) / items.length - 90 + seconds * degPerSec) * (Math.PI / 180);
        const x = Math.cos(angle) * halfW * rx;
        const y = Math.sin(angle) * halfH * ry;
        // 0 at the back of the ring, 1 at the front
        const front = (Math.sin(angle) + 1) / 2;
        const scale = 1 - depth + depth * front;
        item.style.transform = `translate(-50%, -50%) translate(${x}px, ${y}px) scale(${scale})`;
        item.style.zIndex = depth ? String(Math.round(front * 10)) : '';
      });
    }

    let frame = 0;
    const start = performance.now();
    const tick = (now) => {
      place((now - start) / 1000);
      frame = requestAnimationFrame(tick);
    };
    if (reduceMotion) place(0);
    else frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
    };
  }, [ringRef, rx, ry, degPerSec, depth]);
}

function LandingPage() {
  const headingRing = useRef(null);
  const logoRing = useRef(null);
  useOrbit(headingRing, { rx: 0.9, ry: 0.68, degPerSec: 9, depth: 0.2 });
  useOrbit(logoRing, { rx: 0.8, ry: 0.8, degPerSec: 7 });
  const { loggedIn } = useAuth();

  // Logged-in players skip the landing page
  if (loggedIn) {
    return <Navigate to="/home" replace />;
  }

  const logoSrc = `${import.meta.env.BASE_URL}casinologo-removebg-preview.png`;

  return (
    <div id="landing_page" className="landing">
      <header className="landing-topbar">
        <Link to="/" className="landing-brandmark">
          <img src={logoSrc} alt="" className="landing-brand-logo" />
          <span className="landing-brand-word">
            <span className="word-all">ALL</span>
            <span className="word-in">In</span>
          </span>
        </Link>

        <div className="landing-auth-buttons">
          {/* Sign Up (card 229) opens the create-account form directly, so
              new players don't have to find it inside the login page */}
          <SignUpButton id="landing_signup_button" className="landing-signup-btn" />
          {/* The shared Login button (task #100): a real <button>, so Space
              works too, and a fast double-click only adds /login once */}
          <LoginButton id="landing_login_button" className="btn-primary landing-login-btn" />
        </div>
      </header>

      <main className="landing-hero">
        <div className="landing-hero-copy">
          <p className="landing-eyebrow">Social Casino · Virtual Chips Only</p>

          {/* Mascots + coins orbit the wordmark. The stage leaves room around
              the heading for the ring, so nothing covers the text below. */}
          <div className="landing-heading-stage">
            <h1 id="landing_heading" className="landing-heading">
              <span className="word-all">ALL</span> <span className="word-in">In</span>
            </h1>
            <div ref={headingRing} className="landing-orbit" aria-hidden="true">
              {HEADING_ORBIT.map((item) => (
                <div key={item.key} className={`orbit-item orbit-item--${item.kind}`}>
                  <img
                    className={item.size ? `orbit-mascot orbit-mascot--${item.size}` : 'orbit-coin'}
                    src={item.src}
                    alt=""
                  />
                </div>
              ))}
            </div>
          </div>

          <p className="landing-subtitle">
            Spin the reels, deal the cards, and chase the jackpot — all with
            virtual chips. No real money, ever.
          </p>
          <p className="landing-badge">No Real Money · Just for Fun</p>

          <div className="landing-cta-row">
            <Link to="/login" className="btn-primary landing-cta-primary">
              Play Now
            </Link>
          </div>
        </div>

        {/* Games orbit the logo */}
        <div className="landing-hero-art" aria-hidden="true">
          <div className="landing-logo-stage">
            <div className="landing-logo-track" />
            <img src={logoSrc} alt="" className="landing-hero-logo" />
            <div ref={logoRing} className="landing-orbit">
              {games.map((game) => (
                <div key={game.id} className={`orbit-item orbit-chip orbit-chip--${game.id}`}>
                  <img src={GAME_ART[game.id]} alt="" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

export default LandingPage;