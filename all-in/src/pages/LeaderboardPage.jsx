import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getLeaderboard } from '../api/leaderboard';
import { getLevelInfo } from '../utils/level';
import './LeaderboardPage.css';

// Leaderboard page (story 205), opened from the 🏆 in the bottom bar. Two
// tabs: Balance (chips players have now) and Lifetime Gains (all chips ever
// won). Each shows the top 10 players from api/leaderboard/getLeaderboard.php
// (src/api/leaderboard.js); 1st to 3rd get gold, silver and bronze badges,
// and players with the same number share a rank. Your own row is
// highlighted with a YOU tag; if you aren't in the top 10, it is shown
// under the list with your rank. A tab loads each time it is pressed, so
// the numbers are never stale.

const TABS = [
  { id: 'balance', label: 'Balance', unit: 'chips now' },
  { id: 'lifetimeGains', label: 'Lifetime Gains', unit: 'chips won' },
];

const DEFAULT_AVATAR = 'avatars/default.png';
const LOAD_ERROR = "Couldn't load the leaderboard. Please try again.";
const PLACES = { 1: 'gold', 2: 'silver', 3: 'bronze' };

const chips = (n) => Number(n || 0).toLocaleString('en-US');

function PlayerRow({ player, unit }) {
  const place = PLACES[player.rank];
  const src = import.meta.env.BASE_URL + (player.avatar || DEFAULT_AVATAR);
  const name = player.username || 'Player';
  return (
    <li
      className={`ldr-row${place ? ` ldr-row--${place}` : ''}${player.isYou ? ' ldr-row--you' : ''}`}
      aria-current={player.isYou ? 'true' : undefined}
    >
      <span className="ldr-rank" aria-label={`Rank ${player.rank}`}>
        {place ? <span className="ldr-badge">{player.rank}</span> : player.rank}
      </span>
      <img className="ldr-avatar" src={src} alt={`${name}'s avatar`} />
      <span className="ldr-info">
        <span className="ldr-name" title={name}>
          {name}
          {player.isYou && <span className="ldr-you">YOU</span>}
        </span>
        <span className="ldr-level">Level {getLevelInfo(player.lifetimeGains).level}</span>
      </span>
      <span className="ldr-value">
        <span className="ldr-amount">{chips(player.value)}</span>
        <span className="ldr-unit">{unit}</span>
      </span>
    </li>
  );
}

export default function LeaderboardPage() {
  const { loggedIn, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState('balance');
  // 'loading' until the server answers, then 'loaded' or 'error'
  const [status, setStatus] = useState('loading');
  const [board, setBoard] = useState(null);

  const load = useCallback((sort) => {
    let ignore = false;
    getLeaderboard(sort)
      .then((data) => {
        if (ignore) return;
        setBoard(data);
        setStatus('loaded');
      })
      .catch((err) => {
        if (ignore) return;
        // Expired or missing login: drop the old token and sign in again
        if (err.message === 'not logged in') {
          logout();
          navigate('/login', { replace: true });
          return;
        }
        setStatus('error');
      });
    return () => {
      ignore = true;
    };
  }, [logout, navigate]);

  // Loads when the page opens and whenever the tab changes
  useEffect(() => {
    if (!loggedIn) return undefined;
    return load(tab);
  }, [loggedIn, tab, load]);

  // The leaderboard marks your own rank, so it needs a login
  if (!loggedIn) return <Navigate to="/login" replace />;

  // A new tab shows "Loading" until its list arrives
  const chooseTab = (id) => {
    if (id === tab) return;
    setStatus('loading');
    setTab(id);
  };

  const current = TABS.find((t) => t.id === tab);
  const players = board?.players ?? [];
  const you = board?.you;
  const youInTop = players.some((p) => p.isYou);

  // Arrow keys move between the two tabs, like other tab bars
  const onTabKey = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const i = TABS.findIndex((t) => t.id === tab);
    const next = TABS[(i + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length];
    chooseTab(next.id);
    document.getElementById(`ldr_tab_${next.id}`)?.focus();
  };

  return (
    <div id="leaderboard_page" className="ldr">
      <div className="ldr-glow" aria-hidden="true" />
      <div className="ldr-inner">
        <header className="ldr-header">
          <Link id="leaderboard_back" to="/home" className="ldr-back">← Home</Link>
          <p className="ldr-eyebrow">ALL IN</p>
          <h1 id="leaderboard_heading" className="ldr-title">Leaderboard</h1>
          <p className="ldr-subtitle">TOP 10 PLAYERS</p>
          <div className="ldr-divider" />
        </header>

        <div className="ldr-tabs" role="tablist" aria-label="Rank players by" onKeyDown={onTabKey}>
          {TABS.map((t) => (
            <button
              key={t.id}
              id={`ldr_tab_${t.id}`}
              type="button"
              role="tab"
              className="ldr-tab"
              aria-selected={tab === t.id}
              aria-controls="leaderboard_panel"
              tabIndex={tab === t.id ? 0 : -1}
              onClick={() => chooseTab(t.id)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <section
          id="leaderboard_panel"
          className="ldr-panel"
          role="tabpanel"
          aria-labelledby={`ldr_tab_${tab}`}
        >
          <p className="ldr-hint">
            {tab === 'balance'
              ? 'Ranked by the chips each player has right now.'
              : 'Ranked by all the chips each player has ever won.'}
          </p>

          {status === 'loading' && (
            <p id="leaderboard_loading" className="ldr-status" role="status">Loading the leaderboard…</p>
          )}

          {status === 'error' && (
            <div className="ldr-status ldr-status--error" role="alert">
              <p id="leaderboard_error">{LOAD_ERROR}</p>
              <button id="leaderboard_retry" type="button" className="ldr-retry" onClick={() => { setStatus('loading'); load(tab); }}>
                Try again
              </button>
            </div>
          )}

          {status === 'loaded' && players.length === 0 && (
            <p id="leaderboard_empty" className="ldr-status">No players yet.</p>
          )}

          {status === 'loaded' && players.length > 0 && (
            <>
              <ol id="leaderboard_list" className="ldr-list" aria-label={`Top players by ${current.label}`}>
                {players.map((p) => (
                  <PlayerRow key={`${p.rank}-${p.username}`} player={p} unit={current.unit} />
                ))}
              </ol>

              {you && !youInTop && (
                <div id="leaderboard_you" className="ldr-you-block">
                  <p className="ldr-you-label">Your rank</p>
                  <ol className="ldr-list" aria-label="Your rank">
                    <PlayerRow player={you} unit={current.unit} />
                  </ol>
                </div>
              )}

              <p id="leaderboard_total" className="ldr-total">
                {chips(board.totalPlayers)} {board.totalPlayers === 1 ? 'player' : 'players'} in total
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  );
}
