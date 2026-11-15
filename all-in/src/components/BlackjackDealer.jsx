// The Blackjack dealer (card 142): an original SVG character seen from the
// chest up behind the table, in a white shirt, black vest, red bow tie and a
// DEALER name tag. Blackjack.css animates it: slow breathing, a blink every
// few seconds, and the right arm flicking toward the table while `dealing`.
// mood: 'neutral' | 'smile' | 'smirk'. `say` shows a speech bubble.

const MOUTHS = {
  neutral: 'M88 79 Q100 83 112 79',
  smile: 'M86 76 Q100 90 114 76',
  smirk: 'M88 80 Q102 82 113 74',
}

export default function BlackjackDealer({ mood = 'neutral', dealing = false, say = '' }) {
  return (
    <div className={`bjd${dealing ? ' is-dealing' : ''}`}>
      <svg className="bjd-svg" viewBox="0 0 200 170" role="img" aria-label="The dealer">
        <defs>
          <linearGradient id="bjd_skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f2c9a0" />
            <stop offset="1" stopColor="#e2ad83" />
          </linearGradient>
          <linearGradient id="bjd_vest" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#23252f" />
            <stop offset="1" stopColor="#0d0e14" />
          </linearGradient>
        </defs>

        <g className="bjd-body">
          {/* shoulders and shirt */}
          <path d="M30 170 Q34 118 72 108 L128 108 Q166 118 170 170 Z" fill="#f4f5f8" />
          {/* vest panels */}
          <path d="M44 170 Q48 126 76 112 L96 160 L96 170 Z" fill="url(#bjd_vest)" />
          <path d="M156 170 Q152 126 124 112 L104 160 L104 170 Z" fill="url(#bjd_vest)" />
          <circle cx="100" cy="150" r="2.2" fill="#c9a227" />
          <circle cx="100" cy="162" r="2.2" fill="#c9a227" />
          {/* name tag */}
          <rect x="120" y="134" width="30" height="11" rx="2" fill="#c9a227" />
          <text x="135" y="142.2" textAnchor="middle" fontSize="7" fontWeight="700" fill="#1a1205" fontFamily="sans-serif">DEALER</text>
          {/* collar and bow tie */}
          <path d="M84 106 L100 120 L116 106 Z" fill="#ffffff" stroke="#d7d9e0" strokeWidth="1" />
          <path d="M100 118 L86 110 L86 126 Z M100 118 L114 110 L114 126 Z" fill="#c0262f" />
          <circle cx="100" cy="118" r="3.4" fill="#9b1c24" />
          {/* left arm resting */}
          <path d="M36 170 Q38 140 52 128" fill="none" stroke="#e9eaef" strokeWidth="14" strokeLinecap="round" />
        </g>

        {/* right arm: flicks toward the table when dealing */}
        <g className="bjd-arm">
          <path d="M160 168 Q164 142 150 128" fill="none" stroke="#e9eaef" strokeWidth="14" strokeLinecap="round" />
          <circle cx="148" cy="126" r="7" fill="url(#bjd_skin)" />
        </g>

        <g className="bjd-head">
          <rect x="91" y="92" width="18" height="16" rx="6" fill="url(#bjd_skin)" />
          <ellipse cx="100" cy="64" rx="27" ry="31" fill="url(#bjd_skin)" />
          <ellipse cx="73" cy="66" rx="4" ry="7" fill="#e2ad83" />
          <ellipse cx="127" cy="66" rx="4" ry="7" fill="#e2ad83" />
          {/* hair */}
          <path d="M72 58 Q70 28 100 30 Q130 28 128 58 Q124 42 104 41 Q86 40 76 50 Z" fill="#2b1d14" />
          {/* eyebrows */}
          <path d={mood === 'smirk' ? 'M84 52 L95 50 M106 49 L117 53' : 'M84 51 L95 50 M105 50 L116 51'} stroke="#2b1d14" strokeWidth="2.4" strokeLinecap="round" />
          {/* eyes with blinking lids */}
          <g className="bjd-eyes">
            <ellipse cx="90" cy="60" rx="3.2" ry="3.6" fill="#1e1e28" />
            <ellipse cx="110" cy="60" rx="3.2" ry="3.6" fill="#1e1e28" />
          </g>
          <g className="bjd-lids" fill="#e8b78d">
            <rect x="85" y="55" width="10" height="10" />
            <rect x="105" y="55" width="10" height="10" />
          </g>
          {/* nose and mouth */}
          <path d="M100 63 Q97 71 101 72" fill="none" stroke="#c48a63" strokeWidth="1.8" strokeLinecap="round" />
          <path d={MOUTHS[mood] ?? MOUTHS.neutral} fill="none" stroke="#7a3328" strokeWidth="2.6" strokeLinecap="round" />
        </g>
      </svg>

      {say && (
        <p key={say} className="bjd-bubble" aria-hidden="true">{say}</p>
      )}
    </div>
  )
}
