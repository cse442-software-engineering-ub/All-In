import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getBlackjackHabits, getGameStats } from '../api/stats';
import { summarizeGames } from '../utils/gameStats';
import { GAME_ART } from '../data/gameArt';
import { STRATEGIES } from '../data/strategies';
import { STATS_KEYS, tipFor } from '../utils/gameTips';
import BalanceGraph from '../components/BalanceGraph';
import './StatisticsPage.css';

// Statistics page in the casino theme, opened from the bottom bar; its
// back link goes to Home. One row per game with wins, losses, win rate and net
// coins; pressing a row opens that game's history right under it. Rows open
// and close on their own, so several can be open at once. The plays come
// from api/userStats/getGameStats.php (src/api/stats.js) and are grouped per
// game by src/utils/gameStats.js.

const LOAD_ERROR = "Couldn't load your statistics. Please try again.";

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
function formatPlayedAt(d) {
  if (!d) return 'Date unknown';
  const date = d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  const time = d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  return `${date} · ${time}`;
}

function GameRow({ game, open, onToggle }) {
  const rate = winRate(game.wins, game.losses);
  const t = tone(game.net);
  const panelId = `stats_history_${game.gameId}`;
  const { history } = game;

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
        {/* The same game picture as the Game Selection card; emoji if there isn't one */}
        <span className="stats-icon" aria-hidden="true">
          {GAME_ART[game.gameId] ? <img src={GAME_ART[game.gameId]} alt="" /> : game.icon}
        </span>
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

// Personalized strategies (card 201): one tip per game, picked from this
// player's own results in it (src/utils/gameTips.js), in a purple box above
// the general Strategies. Card 238: the tip is one of the game's fixed tips,
// chosen to fit the player's numbers, with a "Based on" line naming the stat
// that picked it and a key explaining win rate and net; before the first
// play it's the game's first tip. `games` is the page's summarizeGames()
// list; it's empty until getGameStats.php answers. Games of chance can't be
// beaten, so the tips are about betting smarter, never promises to win.
function PersonalStrategies({ games, loaded }) {
  // Blackjack moves compared with the best move (getBlackjackHabits.php);
  // without them Blackjack falls back to its win/loss tips
  const [habits, setHabits] = useState(null);
  useEffect(() => {
    let ignore = false;
    getBlackjackHabits()
      .then((res) => { if (!ignore) setHabits(res.habits ?? null); })
      .catch(() => {});
    return () => { ignore = true; };
  }, []);

  return (
    <section id="stats_personal" className="stats-personal" aria-labelledby="stats_personal_heading">
      <h2 id="stats_personal_heading" className="stats-personal-title">
        <span aria-hidden="true">✨</span> Personalized Strategies
      </h2>
      <p className="stats-personal-sub">Based on how you've played each game so far</p>
      {/* what the numbers on each card mean (card 238) */}
      <dl id="stats_personal_legend" className="stats-personal-legend">
        <div><dt>Win rate</dt><dd>the share of your plays you won. Compare it with the game's real chance in its tips.</dd></div>
        <div><dt>Net</dt><dd>coins won minus coins lost in that game. Below 0 means you're down.</dd></div>
        <div><dt>Based on</dt><dd>the stat each tip was picked for.</dd></div>
      </dl>
      {!loaded ? (
        <p className="stats-personal-empty">Your tips appear once your statistics load.</p>
      ) : (
        <ul className="stats-personal-list">
          {STRATEGIES.map((s) => {
            const summary = games.find((g) => g.key === STATS_KEYS[s.gameId]) ?? null;
            const played = summary ? summary.wins + summary.losses : 0;
            const { stats, tip, tone, reason } = tipFor(s.gameId, summary, s, 0, 0, s.gameId === 'blackjack' ? habits : null);
            // Poker games aren't saved per player: show its basic tips instead
            if (STATS_KEYS[s.gameId] === null) {
              return (
                <li key={s.gameId} id={`stats_personal_${s.gameId}`} className="stats-personal-item is-neutral">
                  {GAME_ART[s.gameId] && <img className="stats-strategy-art" src={GAME_ART[s.gameId]} alt="" aria-hidden="true" />}
                  <div>
                    <p className="stats-personal-name">{s.name}</p>
                    <p className="stats-personal-stats">Basic tips</p>
                    <ol className="stats-personal-basics">
                      {s.tips.slice(0, 3).map((t) => <li key={t}>{t}</li>)}
                    </ol>
                    <p className="stats-personal-more">More {s.name} tips are in Strategies below.</p>
                  </div>
                </li>
              );
            }
            return (
              <li key={s.gameId} id={`stats_personal_${s.gameId}`} className={`stats-personal-item is-${tone}`}>
                {GAME_ART[s.gameId] && <img className="stats-strategy-art" src={GAME_ART[s.gameId]} alt="" aria-hidden="true" />}
                <div>
                  <p className="stats-personal-name">{s.name}</p>
                  <p className="stats-personal-stats">{played ? stats : 'Not played yet'}</p>
                  {played ? (
                    <>
                      <p className="stats-personal-tip">{tip}</p>
                      {reason && (
                        <p id={`stats_personal_reason_${s.gameId}`} className="stats-personal-reason">
                          <span aria-hidden="true">📊</span> Based on: {reason}
                        </p>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="stats-personal-reason">
                        Play a few rounds and this tip will be picked from your own win rate and net coins. To start:
                      </p>
                      <p className="stats-personal-tip">{s.tips[0]}</p>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

// Strategy tips for every game, under the game rows. The tips are fixed
// text from src/data/strategies.js, so they show even if the stats fail to load.
function Strategies() {
  return (
    <section id="stats_strategies" className="stats-strategies" aria-labelledby="stats_strategies_heading">
      <h2 id="stats_strategies_heading" className="stats-section-title">Strategies</h2>
      <ul className="stats-strategy-list">
        {STRATEGIES.map((s) => (
          <li key={s.gameId} id={`stats_strategy_${s.gameId}`} className="stats-strategy">
            <div className="stats-strategy-head">
              {GAME_ART[s.gameId] && (
                <img className="stats-strategy-art" src={GAME_ART[s.gameId]} alt="" aria-hidden="true" />
              )}
              <h3 className="stats-strategy-name">{s.name}</h3>
            </div>
            <ol className="stats-strategy-tips">
              {s.tips.map((tip) => (
                <li key={tip}>{tip}</li>
              ))}
            </ol>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function StatisticsPage() {
  const { loggedIn, logout } = useAuth();
  const navigate = useNavigate();
  // ids of the games whose history is open
  const [openIds, setOpenIds] = useState(() => new Set());
  // 'loading' until getGameStats.php answers, then 'loaded' or 'error'
  const [status, setStatus] = useState('loading');
  const [games, setGames] = useState([]);

  // Asks getGameStats.php for the plays; the caller sets 'loading' first
  const load = useCallback(() => {
    let ignore = false;
    getGameStats()
      .then((data) => {
        if (ignore) return;
        setGames(summarizeGames(data.gameHistory));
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

  // One getGameStats.php request each time the page opens
  useEffect(() => {
    if (!loggedIn) return undefined;
    return load();
    // run once when the page opens
  }, []);

  // The graph's request found the login expired: same as the stats request
  const onLoggedOut = useCallback(() => {
    logout();
    navigate('/login', { replace: true });
  }, [logout, navigate]);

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
          <Link id="stats_back" to="/home" className="stats-back">← Home</Link>
          <p className="stats-eyebrow">ALL IN</p>
          <h1 id="stats_heading" className="stats-title">Statistics</h1>
          <p className="stats-subtitle">PERFORMANCE BY GAME</p>
          <div className="stats-divider" />
        </header>

        {status === 'loading' && (
          <p id="stats_loading" className="stats-status" role="status">Loading your statistics…</p>
        )}

        {status === 'error' && (
          <div className="stats-status stats-status--error" role="alert">
            <p id="stats_error">{LOAD_ERROR}</p>
            <button
              id="stats_retry"
              type="button"
              className="stats-retry"
              onClick={() => {
                setStatus('loading');
                load();
              }}
            >
              Try again
            </button>
          </div>
        )}

        {status === 'loaded' && (
          <>
            <p className="stats-count">
              {games.length} {games.length === 1 ? 'GAME' : 'GAMES'} TRACKED
            </p>

            <ul id="stats_list" className="stats-list" aria-label="Games">
              {games.map((game) => (
                <GameRow
                  key={game.gameId}
                  game={game}
                  open={openIds.has(game.gameId)}
                  onToggle={() => toggle(game.gameId)}
                />
              ))}
            </ul>
          </>
        )}

        {/* Balance graph (card 210): loads on its own, under the game rows */}
        <BalanceGraph onLoggedOut={onLoggedOut} />

        <PersonalStrategies games={games} loaded={status === 'loaded'} />
        <Strategies />
      </div>
    </div>
  );
}