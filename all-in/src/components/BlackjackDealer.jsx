// The Blackjack dealer (card 142): an original SVG character, a woman with
// long wavy hair in the casino uniform (white shirt, black vest, red bow
// tie, DEALER name tag). She stands behind the table: the page places her
// above the table's top rail, which hides her from the waist down, and her
// forearms and hands (a second drawing, in front of the rail) rest on the
// felt. Blackjack.css animates her: slow breathing, a blink every few
// seconds, and the right hand flicking toward the table while `dealing`.
// mood: 'neutral' | 'smile' | 'smirk'. `say` shows a speech bubble.

const MOUTHS = {
  neutral: { lips: 'M90 92 Q100 96 110 92 Q100 99 90 92 Z', line: 'M90 92 Q100 95 110 92' },
  smile: { lips: 'M87 90 Q100 97 113 90 Q100 104 87 90 Z', line: 'M87 90 Q100 98 113 90' },
  smirk: { lips: 'M90 93 Q101 96 112 89 Q102 99 90 93 Z', line: 'M90 93 Q101 95 112 89' },
}

export default function BlackjackDealer({ mood = 'neutral', dealing = false, say = '' }) {
  const mouth = MOUTHS[mood] ?? MOUTHS.neutral
  return (
    <div className={`bjd${dealing ? ' is-dealing' : ''}`}>
      <svg className="bjd-svg" viewBox="0 0 200 210" role="img" aria-label="The dealer">
        <defs>
          <linearGradient id="bjd_skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6d2b4" />
            <stop offset="1" stopColor="#e9b893" />
          </linearGradient>
          <linearGradient id="bjd_hair" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6b2f1a" />
            <stop offset="1" stopColor="#3a160b" />
          </linearGradient>
          <linearGradient id="bjd_vest" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#23252f" />
            <stop offset="1" stopColor="#0d0e14" />
          </linearGradient>
        </defs>

        {/* long hair behind the shoulders */}
        <path d="M60 58 Q48 96 58 124 Q50 146 62 170 Q78 178 92 168 L108 168 Q122 178 138 170 Q150 146 142 124 Q152 96 140 58 Q100 18 60 58 Z" fill="url(#bjd_hair)" />

        <g className="bjd-body">
          {/* shoulders, shirt and upper arms */}
          <path d="M40 210 Q38 150 70 136 L130 136 Q162 150 160 210 Z" fill="#f7f7fa" />
          <path d="M44 210 Q42 168 54 150" fill="none" stroke="#e6e7ee" strokeWidth="3" />
          <path d="M156 210 Q158 168 146 150" fill="none" stroke="#e6e7ee" strokeWidth="3" />
          {/* fitted vest */}
          <path d="M60 210 Q60 160 80 140 L97 192 L97 210 Z" fill="url(#bjd_vest)" />
          <path d="M140 210 Q140 160 120 140 L103 192 L103 210 Z" fill="url(#bjd_vest)" />
          <circle cx="100" cy="182" r="2" fill="#c9a227" />
          <circle cx="100" cy="196" r="2" fill="#c9a227" />
          {/* name tag */}
          <rect x="114" y="160" width="28" height="10" rx="2" fill="#c9a227" />
          <text x="128" y="167.6" textAnchor="middle" fontSize="6.4" fontWeight="700" fill="#1a1205" fontFamily="sans-serif">DEALER</text>
          {/* collar and bow tie */}
          <path d="M86 134 L100 148 L114 134 Z" fill="#ffffff" stroke="#d7d9e0" strokeWidth="1" />
          <path d="M100 146 L88 139 L88 153 Z M100 146 L112 139 L112 153 Z" fill="#c0262f" />
          <circle cx="100" cy="146" r="3" fill="#9b1c24" />
        </g>

        <g className="bjd-head">
          {/* neck */}
          <path d="M91 108 L91 134 Q100 140 109 134 L109 108 Z" fill="url(#bjd_skin)" />
          {/* face */}
          <path d="M74 70 Q74 104 100 114 Q126 104 126 70 Q126 42 100 42 Q74 42 74 70 Z" fill="url(#bjd_skin)" />
          {/* earrings */}
          <circle cx="75" cy="84" r="2.6" fill="#e0b84a" />
          <circle cx="125" cy="84" r="2.6" fill="#e0b84a" />
          {/* hair on top: side part and waves framing the face */}
          <path d="M68 78 Q60 34 100 31 Q142 32 133 78 Q130 54 114 47 Q98 62 76 58 Q71 66 68 78 Z" fill="url(#bjd_hair)" />
          <path d="M84 40 Q100 33 118 40" fill="none" stroke="#a5583a" strokeWidth="2.4" strokeLinecap="round" opacity="0.7" />
          <path d="M70 68 Q58 96 66 116 Q60 130 70 142 Q76 120 75 86 Z" fill="url(#bjd_hair)" />
          <path d="M130 68 Q142 96 134 116 Q140 130 130 142 Q124 120 125 86 Z" fill="url(#bjd_hair)" />
          {/* eyebrows */}
          <path d={mood === 'smirk' ? 'M84 63 Q90 60 96 63 M104 61 Q110 59 116 64' : 'M84 64 Q90 61 96 64 M104 64 Q110 61 116 64'} fill="none" stroke="#3a160b" strokeWidth="1.8" strokeLinecap="round" />
          {/* eyes, lashes and blinking lids */}
          <g className="bjd-eyes">
            <ellipse cx="90" cy="72" rx="4" ry="3.4" fill="#ffffff" />
            <ellipse cx="110" cy="72" rx="4" ry="3.4" fill="#ffffff" />
            <circle cx="90" cy="72" r="2.4" fill="#4a2c1d" />
            <circle cx="110" cy="72" r="2.4" fill="#4a2c1d" />
            <path d="M85 70 Q90 66.5 95 70 M105 70 Q110 66.5 115 70" fill="none" stroke="#1e1214" strokeWidth="1.6" strokeLinecap="round" />
            <path d="M85 70 L83 68.5 M115 70 L117 68.5" stroke="#1e1214" strokeWidth="1.2" strokeLinecap="round" />
          </g>
          <g className="bjd-lids" fill="#ecc2a0">
            <rect x="85" y="67" width="10" height="9" />
            <rect x="105" y="67" width="10" height="9" />
          </g>
          {/* cheeks, nose, red lips */}
          <ellipse cx="84" cy="85" rx="5" ry="3" fill="#f2a6a0" opacity="0.45" />
          <ellipse cx="116" cy="85" rx="5" ry="3" fill="#f2a6a0" opacity="0.45" />
          <path d="M100 76 Q98 83 101 85" fill="none" stroke="#c98d6c" strokeWidth="1.4" strokeLinecap="round" />
          <path d={mouth.lips} fill="#c4213a" />
          <path d={mouth.line} fill="none" stroke="#8e1528" strokeWidth="0.9" strokeLinecap="round" />
        </g>
      </svg>

      {/* forearms and hands, drawn in front of the table rail */}
      <svg className="bjd-hands" viewBox="0 0 200 70" aria-hidden="true">
        <defs>
          <linearGradient id="bjd_skin_h" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6d2b4" />
            <stop offset="1" stopColor="#e2ad83" />
          </linearGradient>
        </defs>
        <g>
          <path d="M44 0 Q50 22 70 40" fill="none" stroke="#f7f7fa" strokeWidth="19" strokeLinecap="round" />
          <path d="M62 34 L76 46" stroke="#d9dbe3" strokeWidth="20" strokeLinecap="butt" />
          <path d="M72 44 Q84 52 90 50 Q94 47 88 44 L80 40 Q86 40 84 36 Q76 36 70 40 Z" fill="url(#bjd_skin_h)" />
        </g>
        <g className="bjd-arm">
          <path d="M156 0 Q150 22 130 40" fill="none" stroke="#f7f7fa" strokeWidth="19" strokeLinecap="round" />
          <path d="M138 34 L124 46" stroke="#d9dbe3" strokeWidth="20" strokeLinecap="butt" />
          <path d="M128 44 Q116 52 110 50 Q106 47 112 44 L120 40 Q114 40 116 36 Q124 36 130 40 Z" fill="url(#bjd_skin_h)" />
          {/* the card she is about to deal */}
          <rect x="100" y="46" width="15" height="21" rx="2" fill="#b3122e" stroke="#ffffff" strokeWidth="1.6" transform="rotate(14 107 56)" />
        </g>
      </svg>

      {say && (
        <p key={say} className="bjd-bubble" aria-hidden="true">{say}</p>
      )}
    </div>
  )
}
