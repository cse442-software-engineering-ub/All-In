import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import mockStats from '../data/mockStats';
import './StatisticsPage.css';

// Statistics page (Figma "All In — Statistics"), opened from Profile's
// Account Settings. One row per game with wins, losses, win rate and net
// coins; pressing a row opens that game's history right under it. Rows open
// and close on their own, so several can be open at once. Uses sample data
// from src/data/mockStats.js until a stats endpoint exists.

// "+10 Coins", "-3,240 Coins" or "0 Coins"
function formatCoins(amount) {
  const sign = amount > 0 ? '+' : amount < 0 ? '-' : '';
  return `${sign}${Math.abs(amount).toLocaleString('en-US')} Coins`;
}

// Whole-number percent; 0 games played is 0%, never NaN%
function winRate(wins, losses) {
  const played = wins + losses;
  return played > 0 ? Math.round((wins / played) * 100) : 0;
}

// Colour for a coin amount: green up, red down, grey even
function tone(amount) {
  if (amount > 0) return 'up';
  if (amount < 0) return 'down';
  return 'even';
}

// "Oct 14, 2026 · 9:45 PM"
function formatPlayedAt(iso) {
  const d = new Date(iso);
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date} · ${time}`;
}

function GameRow({ game, open, onToggle }) {
  const rate = winRate(game.wins, game.losses);
  const t = tone(game.net);
  const panelId = `stats_history_${game.gameId}`;
  const history = [...game.history].sort((a, b) => new Date(b.playedAt) - new Date(a.playedAt));

  return (
    <li className={`stats-game stats-game--${t}${open ? ' is-open' : ''}`}>
      <button
        type="button"
        id={`stats_row_${game.gameId}`}
        className="stats-row"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
      >
        <span className="stats-strip" aria-hidden="true" />
        <span className="stats-icon" aria-hidden="true">{game.icon}</span>
        <span className="stats-info">
          <span className="stats-name">{game.name}</span>
          <span className="stats-meta">{game.wins}W · {game.losses}L</span>
          <span className="stats-meta">{rate}% win rate</span>
        </span>
        <span className="stats-result">
          <span className="stats-net">{formatCoins(game.net)}</span>
          <span className="stats-badge">{rate}% WR</span>
        </span>
        <span className="stats-chevron" aria-hidden="true">›</span>
      </button>

      {open && (
        <div id={panelId} className="stats-history" role="region" aria-label={`${game.name} history`}>
          {history.length === 0 ? (
            <p className="stats-empty">No games played yet</p>
          ) : (
            <ul className="stats-history-list">
              {history.map((entry) => (
                <li key={entry.id} className="stats-entry">
                  <span className="stats-entry-time">{formatPlayedAt(entry.playedAt)}</span>
                  <span className={`stats-entry-amount stats-entry-amount--${tone(entry.amount)}`}>
                    {formatCoins(entry.amount)}
                  </span>
                  <span className={`stats-entry-tag stats-entry-tag--${entry.result}`}>
                    {entry.result === 'win' ? 'WIN' : 'LOSS'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </li>
  );
}

export default function StatisticsPage() {
  const { loggedIn } = useAuth();
  // ids of the games whose history is open
  const [openIds, setOpenIds] = useState(() => new Set());

  // Stats belong to an account; send logged-out visitors to log in
  if (!loggedIn) return <Navigate to="/login" replace />;

  const toggle = (gameId) => {
    setOpenIds((prev) => {
      const next = new Set(prev);
      if (next.has(gameId)) next.delete(gameId);
      else next.add(gameId);
      return next;
    });
  };

  return (
    <div id="stats_page" className="stats">
      <div className="stats-glow" aria-hidden="true" />
      <div className="stats-inner">
        <header className="stats-header">
          <Link id="stats_back" to="/profile" className="stats-back">← Profile</Link>
          <p className="stats-eyebrow">ALL IN</p>
          <h1 id="stats_heading" className="stats-title">Statistics</h1>
          <p className="stats-subtitle">PERFORMANCE BY GAME</p>
          <div className="stats-divider" />
        </header>

        <p className="stats-count">
          {mockStats.length} {mockStats.length === 1 ? 'GAME' : 'GAMES'} TRACKED
        </p>

        <ul id="stats_list" className="stats-list" aria-label="Games">
          {mockStats.map((game) => (
            <GameRow
              key={game.gameId}
              game={game}
              open={openIds.has(game.gameId)}
              onToggle={() => toggle(game.gameId)}
            />
          ))}
        </ul>
      </div>
    </div>
  );
}