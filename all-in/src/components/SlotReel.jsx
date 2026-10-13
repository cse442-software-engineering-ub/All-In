import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import './SlotReel.css';

// Order of the pictures on every reel strip. The server picks the result
// (slotsGame.php); this order only decides what rolls past and which
// pictures sit just above and below the one on the middle row.
const ORDER = ['7', 'CHERRY', 'BELL', 'STAR', 'BAR'];

// One picture per symbol the server can send, drawn on a 100 x 100 grid
const PICTURES = {
  7: (
    <text x="50" y="84" textAnchor="middle" fontFamily="Bungee, sans-serif" fontSize="92" fill="#e0242f"
      stroke="#7a0d16" strokeWidth="5" paintOrder="stroke">7</text>
  ),
  BAR: (
    <>
      <rect x="6" y="30" width="88" height="40" rx="8" fill="#1b1640" stroke="#f0b429" strokeWidth="4" />
      <text x="50" y="61" textAnchor="middle" fontFamily="Bungee, sans-serif" fontSize="27" fill="#f0b429">BAR</text>
    </>
  ),
  BELL: (
    <>
      <path d="M50 12c-4 0-7 3-7 7v3C30 26 24 38 24 52v14l-9 11h70l-9-11V52c0-14-6-26-19-30v-3c0-4-3-7-7-7z"
        fill="#f6c343" stroke="#9a6a05" strokeWidth="4" strokeLinejoin="round" />
      <path d="M36 40c2-6 6-9 11-10" fill="none" stroke="#fff6c8" strokeWidth="5" strokeLinecap="round" />
      <circle cx="50" cy="85" r="8" fill="#9a6a05" />
    </>
  ),
  CHERRY: (
    <>
      <path d="M32 64C38 42 52 26 68 16M68 66C66 46 64 30 68 16" fill="none" stroke="#2f8a4f" strokeWidth="5"
        strokeLinecap="round" />
      <path d="M68 16c9-8 21-5 24 3-10 5-18 4-24-3z" fill="#4ade80" stroke="#2f8a4f" strokeWidth="2" />
      <circle cx="31" cy="72" r="17" fill="#d6202f" stroke="#7a0d16" strokeWidth="3" />
      <circle cx="69" cy="74" r="17" fill="#e0242f" stroke="#7a0d16" strokeWidth="3" />
      <circle cx="25" cy="66" r="4" fill="#fff" opacity=".8" />
      <circle cx="63" cy="68" r="4" fill="#fff" opacity=".8" />
    </>
  ),
  STAR: (
    <>
      <path d="M50 6l12.6 27.4 29.9 3.3-22.3 20.2 6.3 29.4L50 71.3 23.5 86.3l6.3-29.4L7.5 36.7l29.9-3.3z"
        fill="#ffd166" stroke="#c98a0b" strokeWidth="4" strokeLinejoin="round" />
      <path d="M50 22l6 13" stroke="#fff6c8" strokeWidth="4" strokeLinecap="round" />
    </>
  ),
};

function nextTo(symbol, step) {
  const i = Math.max(0, ORDER.indexOf(symbol));
  return ORDER[(i + step + ORDER.length * 2) % ORDER.length];
}

// The strip for each state, top to bottom, and which entry ends up on the
// middle row (the window shows that one fully, half of its neighbours).
function stripFor(mode, symbol) {
  if (mode === 'loop') return ORDER.concat(ORDER, ORDER);
  const list = [nextTo(symbol, -1), symbol, nextTo(symbol, 1)];
  // landing: a run of pictures above the result rolls down into the window
  if (mode === 'land') for (let i = 2; i < 11; i++) list.push(nextTo(symbol, i));
  return list;
}

// Strip position that puts entry `index` on the middle row, as a percentage
// of the strip's own height (so it stays right at any reel size)
function offset(index, length) {
  return `translateY(${(-(index - 0.5) / length) * 100}%)`;
}

// One slot reel. While `rolling` is true the pictures loop downward; when it
// turns false the strip rolls down and lands on `symbol` with a small bounce.
export default function SlotReel({ symbol, rolling }) {
  const stripRef = useRef(null);
  const [mode, setMode] = useState('rest'); // 'rest' | 'loop' | 'land'

  useEffect(() => {
    if (rolling) setMode('loop');
    else setMode((m) => (m === 'loop' ? 'land' : m));
  }, [rolling]);

  const list = stripFor(mode, symbol);

  useLayoutEffect(() => {
    const strip = stripRef.current;
    strip.style.transition = 'none';
    if (mode === 'loop') {
      strip.style.transform = '';
      return;
    }
    if (mode === 'land') {
      // start with the far end of the run in the window, then roll down to the result
      strip.style.transform = offset(list.length - 2, list.length);
      strip.getBoundingClientRect();
      strip.style.transition = 'transform 0.5s cubic-bezier(0.2, 0.9, 0.3, 1.15)';
    }
    strip.style.transform = offset(1, list.length);
    // list follows from mode and symbol
  }, [mode, symbol]);

  return (
    <div className="ls-reel" role="img" aria-label={rolling ? 'Spinning' : symbol}>
      <div
        ref={stripRef}
        className={`ls-strip${mode === 'loop' ? ' is-looping' : ''}`}
        style={{ '--loop': `${(ORDER.length / list.length) * 100}%` }}
      >
        {list.map((s, i) => (
          <div key={i} className="ls-sym">
            <svg viewBox="0 0 100 100" aria-hidden="true">{PICTURES[s] ?? <text x="50" y="60" textAnchor="middle">{s}</text>}</svg>
          </div>
        ))}
      </div>
    </div>
  );
}
