import casinoFloor from '../assets/profile/casino-floor.svg';
import './ProfileBackdrop.css';

// Neon chips and cards (drawn around 0,0)
function Chip({ color }) {
  return (
    <>
      <circle r="15" fill="#1b1640" stroke={color} strokeWidth="2.2" />
      <circle r="10" fill="none" stroke={color} strokeWidth="2" strokeDasharray="4 3.85" opacity=".8" />
      <circle r="3" fill={color} />
    </>
  );
}

function Card({ suit, color }) {
  return (
    <>
      <rect x="-15" y="-21" width="30" height="42" rx="3" fill="#1b1640" stroke="#f0b429" strokeWidth="1.6" />
      <text x="0" y="7" fontSize="18" textAnchor="middle" fontFamily="Georgia, serif" fill={color}>{suit}</text>
    </>
  );
}

const PINK = '#ff2d95';
const BLUE = '#7dd3fc';
const GOLD = '#f0b429';

// Drifting objects in the left and right margins, beside the gold frame:
// [x, y, rotation, scale, animation delay (s), drawing]
const FLOATERS = [
  [110, 200, 0, 1.4, 0, <Chip color={GOLD} />],
  [190, 380, -12, 1.5, -3, <Card suit="♠" color={BLUE} />],
  [80, 560, 0, 1.3, -2, <Chip color={PINK} />],
  [200, 720, 0, 1.2, -4, <Chip color={BLUE} />],
  [150, 820, 10, 1.3, -1.5, <Card suit="♥" color={PINK} />],
  [1480, 150, 14, 1.5, -1, <Card suit="♥" color={PINK} />],
  [1400, 300, 0, 1.3, -2.5, <Chip color={BLUE} />],
  [1500, 420, 0, 1.2, -3.5, <Chip color={GOLD} />],
];

// Page background for the Profile page: a still, darkened casino floor
// (chandeliers, neon arches, slot machines) with a slowly turning neon
// roulette wheel half off the right edge and chips and cards drifting in
// the margins. Decoration only.
export default function ProfileBackdrop() {
  return (
    <div className="profile-backdrop" style={{ '--floor-bg': `url(${casinoFloor})` }} aria-hidden="true">
      <svg className="profile-backdrop-scene" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <defs>
          <radialGradient id="profile-backdrop-glow">
            <stop offset="0" stopColor={PINK} stopOpacity=".45" />
            <stop offset="1" stopColor={PINK} stopOpacity="0" />
          </radialGradient>
          <filter id="profile-backdrop-neon" x="-50%" y="-50%" width="200%" height="200%">
            <feGaussianBlur stdDeviation="2.2" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* neon roulette wheel */}
        <circle cx="1560" cy="660" r="330" fill="url(#profile-backdrop-glow)" opacity=".5" />
        <g transform="translate(1560 660) scale(1.7)">
          <circle r="120" fill="#120a2e" stroke={GOLD} strokeWidth="3" filter="url(#profile-backdrop-neon)" />
          <g className="profile-backdrop-wheel">
            <circle r="104" fill="none" stroke={PINK} strokeWidth="16" strokeDasharray="21.8 21.8" opacity=".35" />
            <circle r="104" fill="none" stroke={BLUE} strokeWidth="16" strokeDasharray="21.8 21.8" strokeDashoffset="21.8" opacity=".18" />
            {Array.from({ length: 30 }, (_, i) => (
              <line key={i} x1="0" y1="-96" x2="0" y2="-112" stroke={GOLD} strokeWidth="1" opacity=".55" transform={`rotate(${i * 12})`} />
            ))}
            <circle r="112" fill="none" stroke={GOLD} strokeWidth="1.2" opacity=".7" />
            <circle r="96" fill="none" stroke={GOLD} strokeWidth="1.2" opacity=".7" />
            <circle r="72" fill="#1b1640" stroke={BLUE} strokeWidth="1.8" opacity=".95" filter="url(#profile-backdrop-neon)" />
            <circle r="50" fill="none" stroke={BLUE} strokeWidth="1" opacity=".35" />
            <g stroke={GOLD} strokeWidth="2.5" strokeLinecap="round" filter="url(#profile-backdrop-neon)">
              <line x1="0" y1="-46" x2="0" y2="46" />
              <line x1="-46" y1="0" x2="46" y2="0" />
            </g>
            <circle r="11" fill="#1b1640" stroke={GOLD} strokeWidth="2.5" filter="url(#profile-backdrop-neon)" />
            <circle cx="0" cy="-88" r="5" fill="#fff3c4" filter="url(#profile-backdrop-neon)" />
          </g>
        </g>

        {FLOATERS.map(([x, y, rot, scale, delay, drawing], i) => (
          <g key={i} transform={`translate(${x} ${y}) rotate(${rot}) scale(${scale})`}>
            <g className="profile-backdrop-float" style={{ animationDelay: `${delay}s` }}>{drawing}</g>
          </g>
        ))}
      </svg>
    </div>
  );
}
