import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { getBalanceGraph } from '../api/stats';
import { parsePlayedAt } from '../utils/gameStats';
import './BalanceGraph.css';

// Balance graph on the Statistics page (card 213, story 202). Two lines over
// the player's last 50 plays, oldest on the left:
// - Balance: chips right after each play ("where you are now")
// - Chips bet: every bet added up from the first play shown ("what you put in")
// Both are chips, so they share one y axis that starts at 0. Above the graph
// are the two latest numbers plus the change over these plays; under it a
// "Show table" button lists the same plays as text. Hover, tap or the arrow
// keys pick a play and show its details. The data comes from
// api/userStats/getBalanceGraph.php (card 215) and loads on its own, so a
// problem here doesn't hide the rest of the page.

const GAME_NAMES = {
  coinFlip: 'Coin Flip',
  slots: 'Lucky Sevens',
  blackjack: 'Blackjack',
  roulette: 'Roulette',
};

const SERIES = [
  { key: 'balanceAfter', id: 'balance', label: 'Balance' },
  { key: 'totalBet', id: 'bet', label: 'Chips bet' },
];

const HEIGHT = 240;
const PAD = { top: 16, right: 16, bottom: 30, left: 56 };
const LABEL_GAP = 14; // min px between the two end labels

const chips = (n) => Math.round(n).toLocaleString('en-US');
const signed = (n) => `${n > 0 ? '+' : n < 0 ? '-' : ''}${chips(Math.abs(n))}`;
const gameName = (key) => GAME_NAMES[key] ?? key;

// 12,400 → "12K", 1,500,000 → "1.5M"
function shortChips(n) {
  const abs = Math.abs(n);
  if (abs >= 1e6) return `${+(n / 1e6).toFixed(1)}M`;
  if (abs >= 1e3) return `${+(n / 1e3).toFixed(1)}K`;
  return String(n);
}

function formatWhen(value) {
  const d = parsePlayedAt(value);
  if (!d) return 'Date unknown';
  return `${d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} · ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

// Round steps (1, 2, 2.5 or 5 × a power of 10) from 0 to just above max
function niceTicks(max) {
  if (max <= 0) return [0, 1, 2, 3, 4];
  const raw = max / 5;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const count = Math.ceil(max / step);
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

// Keeps the two end-of-line labels from sitting on top of each other
function spreadLabels(ys) {
  const [a, b] = ys;
  if (Math.abs(a - b) >= LABEL_GAP) return ys;
  const mid = (a + b) / 2;
  const half = LABEL_GAP / 2;
  return a <= b ? [mid - half, mid + half] : [mid + half, mid - half];
}

function Chart({ points }) {
  const wrapRef = useRef(null);
  const [width, setWidth] = useState(640);
  const [active, setActive] = useState(null);

  // Draw at the real width so text never stretches
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const measure = () => setWidth(Math.max(280, el.clientWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const n = points.length;
  const plotW = width - PAD.left - PAD.right - 64; // room for end labels
  const plotH = HEIGHT - PAD.top - PAD.bottom;
  const ticks = niceTicks(Math.max(...points.map((p) => Math.max(p.balanceAfter, p.totalBet))));
  const top = ticks[ticks.length - 1];

  const x = (i) => PAD.left + (n === 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v) => PAD.top + plotH - (Math.max(0, v) / top) * plotH;
  const path = (key) => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join('');

  const last = points[n - 1];
  const endYs = spreadLabels(SERIES.map((s) => y(last[s.key])));

  const pickFromPointer = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - rect.left) / rect.width) * width;
    const i = n === 1 ? 0 : Math.round(((px - PAD.left) / plotW) * (n - 1));
    setActive(Math.min(n - 1, Math.max(0, i)));
  };

  const onKeyDown = (e) => {
    const moves = { ArrowLeft: -1, ArrowRight: 1, Home: -n, End: n };
    if (!(e.key in moves)) return;
    e.preventDefault();
    setActive((cur) => Math.min(n - 1, Math.max(0, (cur ?? n - 1) + moves[e.key])));
  };

  const p = active === null ? null : points[active];
  const tipLeft = p ? Math.min(Math.max(x(active), 90), width - 90) : 0;

  return (
    <div ref={wrapRef} className="bg-chart">
      <svg
        id="stats_graph_svg"
        width={width}
        height={HEIGHT}
        role="img"
        aria-label={`Line graph of your last ${n} ${n === 1 ? 'play' : 'plays'}: balance now ${chips(last.balanceAfter)} chips, chips bet ${chips(last.totalBet)}. Use the left and right arrow keys to read each play.`}
        tabIndex={0}
        onKeyDown={onKeyDown}
        onFocus={() => setActive((cur) => cur ?? n - 1)}
        onBlur={() => setActive(null)}
      >
        {/* grid and y axis */}
        {ticks.map((t) => (
          <g key={t}>
            <line className={t === 0 ? 'bg-baseline' : 'bg-grid'} x1={PAD.left} x2={PAD.left + plotW} y1={y(t)} y2={y(t)} />
            <text className="bg-axis" x={PAD.left - 8} y={y(t)} dy="0.32em" textAnchor="end">{shortChips(t)}</text>
          </g>
        ))}
        {/* x axis: first and last play */}
        <text className="bg-axis" x={x(0)} y={HEIGHT - 8} textAnchor={n === 1 ? 'middle' : 'start'}>
          {n === 1 ? formatWhen(points[0].playedAt) : `Play 1 · ${formatWhen(points[0].playedAt)}`}
        </text>
        {n > 1 && (
          <text className="bg-axis" x={x(n - 1)} y={HEIGHT - 8} textAnchor="end">Latest</text>
        )}

        {SERIES.map((s) => (
          <path key={s.id} className={`bg-line bg-line--${s.id}`} d={path(s.key)} />
        ))}

        {/* direct labels at the right end of each line */}
        {SERIES.map((s, i) => (
          <text key={s.id} className="bg-end-label" x={x(n - 1) + 8} y={endYs[i]} dy="0.32em">
            {s.label}
          </text>
        ))}

        {/* a lone play has no line, so show its dots */}
        {n === 1 && SERIES.map((s) => (
          <circle key={s.id} className={`bg-dot bg-dot--${s.id}`} cx={x(0)} cy={y(last[s.key])} r={4} />
        ))}

        {p && (
          <g aria-hidden="true">
            <line className="bg-crosshair" x1={x(active)} x2={x(active)} y1={PAD.top} y2={PAD.top + plotH} />
            {SERIES.map((s) => (
              <circle key={s.id} className={`bg-dot bg-dot--${s.id}`} cx={x(active)} cy={y(p[s.key])} r={5} />
            ))}
          </g>
        )}

        {/* hit area for mouse and touch, bigger than the lines */}
        <rect
          className="bg-hit"
          x={PAD.left - 12}
          y={0}
          width={plotW + 24}
          height={HEIGHT}
          onPointerMove={pickFromPointer}
          onPointerDown={pickFromPointer}
          onPointerLeave={() => setActive(null)}
        />
      </svg>

      {p && (
        <div id="stats_graph_tooltip" className="bg-tooltip" style={{ left: tipLeft }} role="status">
          <p className="bg-tip-head">Play {active + 1} · {gameName(p.game)}</p>
          <p className="bg-tip-when">{formatWhen(p.playedAt)}</p>
          <p className="bg-tip-row">
            <span>Bet {chips(p.betAmount)}</span>
            <span className={p.balanceChange > 0 ? 'is-up' : p.balanceChange < 0 ? 'is-down' : ''}>
              {p.balanceChange > 0 ? 'Won' : 'Result'} {signed(p.balanceChange)}
            </span>
          </p>
          <p className="bg-tip-row"><span><i className="bg-key bg-key--balance" />Balance</span><b>{chips(p.balanceAfter)}</b></p>
          <p className="bg-tip-row"><span><i className="bg-key bg-key--bet" />Chips bet</span><b>{chips(p.totalBet)}</b></p>
        </div>
      )}
    </div>
  );
}

function PlaysTable({ points }) {
  return (
    <div className="bg-table-wrap">
      <table id="stats_graph_table" className="bg-table">
        <caption className="bg-sr">Your last {points.length} plays, newest first</caption>
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Game</th>
            <th scope="col">When</th>
            <th scope="col">Bet</th>
            <th scope="col">Result</th>
            <th scope="col">Chips bet</th>
            <th scope="col">Balance</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p, i) => ({ p, i })).reverse().map(({ p, i }) => (
            <tr key={i}>
              <td>{i + 1}</td>
              <td>{gameName(p.game)}</td>
              <td>{formatWhen(p.playedAt)}</td>
              <td>{chips(p.betAmount)}</td>
              <td className={p.balanceChange > 0 ? 'is-up' : p.balanceChange < 0 ? 'is-down' : ''}>{signed(p.balanceChange)}</td>
              <td>{chips(p.totalBet)}</td>
              <td>{chips(p.balanceAfter)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function BalanceGraph({ onLoggedOut }) {
  // 'loading' until getBalanceGraph.php answers, then 'loaded' or 'error'
  const [status, setStatus] = useState('loading');
  const [data, setData] = useState({ balance: 0, points: [] });
  const [showTable, setShowTable] = useState(false);

  const load = useCallback(() => {
    let ignore = false;
    getBalanceGraph()
      .then((res) => {
        if (ignore) return;
        setData({
          balance: Number(res.balance) || 0,
          points: Array.isArray(res.points) ? res.points : [],
        });
        setStatus('loaded');
      })
      .catch((err) => {
        if (ignore) return;
        if (err.message === 'not logged in') {
          onLoggedOut?.();
          return;
        }
        setStatus('error');
      });
    return () => {
      ignore = true;
    };
  }, [onLoggedOut]);

  // one request when the page opens (load only changes if onLoggedOut does)
  useEffect(() => load(), [load]);

  const { points, balance } = data;
  const first = points[0];
  const last = points[points.length - 1];
  // balance before the first play shown → balance now
  const change = first ? balance - (first.balanceAfter - first.balanceChange) : 0;

  return (
    <section id="stats_graph" className="bg" aria-labelledby="stats_graph_heading">
      <h2 id="stats_graph_heading" className="bg-title">Balance Graph</h2>
      <p className="bg-sub">What you put in vs. where you are now</p>

      {status === 'loading' && <p id="stats_graph_loading" className="bg-note" role="status">Loading your graph…</p>}

      {status === 'error' && (
        <div className="bg-note bg-note--error" role="alert">
          <p id="stats_graph_error">Couldn't load your graph. Please try again.</p>
          <button
            id="stats_graph_retry"
            type="button"
            className="bg-btn"
            onClick={() => {
              setStatus('loading');
              load();
            }}
          >
            Try again
          </button>
        </div>
      )}

      {status === 'loaded' && points.length === 0 && (
        <p id="stats_graph_empty" className="bg-note">Play any game to start your graph.</p>
      )}

      {status === 'loaded' && points.length > 0 && (
        <>
          <div className="bg-tiles">
            <div className="bg-tile">
              <span className="bg-tile-label"><i className="bg-key bg-key--bet bg-key--dashed" />Chips bet</span>
              <span id="stats_graph_total_bet" className="bg-tile-value">{chips(last.totalBet)}</span>
            </div>
            <div className="bg-tile">
              <span className="bg-tile-label"><i className="bg-key bg-key--balance" />Balance now</span>
              <span id="stats_graph_balance" className="bg-tile-value">{chips(balance)}</span>
            </div>
            <div className="bg-tile">
              <span className="bg-tile-label">Change</span>
              <span id="stats_graph_change" className={`bg-tile-value ${change > 0 ? 'is-up' : change < 0 ? 'is-down' : ''}`}>
                {signed(change)}
              </span>
            </div>
          </div>
          <p id="stats_graph_count" className="bg-count">
            Your last {points.length} {points.length === 1 ? 'play' : 'plays'} across all games
          </p>

          <ul className="bg-legend" aria-label="Legend">
            <li><i className="bg-key bg-key--bet bg-key--dashed" />Chips bet</li>
            <li><i className="bg-key bg-key--balance" />Balance</li>
          </ul>

          <Chart points={points} />

          <button
            id="stats_graph_table_toggle"
            type="button"
            className="bg-btn bg-btn--quiet"
            aria-expanded={showTable}
            aria-controls="stats_graph_table"
            onClick={() => setShowTable((v) => !v)}
          >
            {showTable ? 'Hide table' : 'Show table'}
          </button>
          {showTable && <PlaysTable points={points} />}
        </>
      )}
    </section>
  );
}
