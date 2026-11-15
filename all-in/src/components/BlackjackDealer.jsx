// The Blackjack dealer (card 142): an original SVG character, a glamorous
// woman in an elegant red dress (cap sleeves, gold necklace, DEALER name
// tag) with her dark hair done up in a bun, side-swept bangs and loose
// curls, light blue eyes, winged liner and red lips. She is always smiling;
// `mood` changes how much ('neutral' a soft smile, 'smile' a big one,
// 'smirk' a sly one). She stands behind the table: the page places her
// above the table's top rail, which hides her from the waist down.
// Blackjack.css animates her: slow breathing, a blink every few seconds,
// and a small lean toward the table while `dealing`. `say` shows a speech
// bubble.

const MOUTHS = {
  neutral: { lips: 'M88 90 Q94 88.5 100 90 Q106 88.5 112 90 Q100 101 88 90 Z', line: 'M88 90 Q100 96 112 90' },
  smile: {
    lips: 'M85 88 Q100 91 115 88 Q100 106 85 88 Z',
    teeth: 'M88 89.6 Q100 92.4 112 89.6 Q100 96.5 88 89.6 Z',
    line: 'M85 88 Q100 98 115 88',
  },
  smirk: { lips: 'M88 92 Q96 90 102 91 Q108 88 113 87 Q103 100 88 92 Z', line: 'M88 92 Q102 95 113 87' },
}

export default function BlackjackDealer({ mood = 'neutral', dealing = false, say = '' }) {
  const mouth = MOUTHS[mood] ?? MOUTHS.neutral
  return (
    <div className={`bjd${dealing ? ' is-dealing' : ''}`}>
      <svg className="bjd-svg" viewBox="0 0 200 210" role="img" aria-label="The dealer, smiling">
        <defs>
          <linearGradient id="bjd_skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f6d2b4" />
            <stop offset="1" stopColor="#e9b893" />
          </linearGradient>
          <linearGradient id="bjd_hair" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3a2a24" />
            <stop offset="1" stopColor="#120b09" />
          </linearGradient>
          <linearGradient id="bjd_dress" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#e2283f" />
            <stop offset="1" stopColor="#8f0f22" />
          </linearGradient>
        </defs>

        <g className="bjd-body">
          {/* bare arms below the cap sleeves */}
          <path d="M40 210 Q36 162 58 144 L68 152 Q52 172 55 210 Z" fill="url(#bjd_skin)" />
          <path d="M160 210 Q164 162 142 144 L132 152 Q148 172 145 210 Z" fill="url(#bjd_skin)" />
          {/* skin above the neckline */}
          <path d="M84 126 L116 126 L114 136 Q100 148 86 136 Z" fill="url(#bjd_skin)" />
          {/* red dress with a soft scoop neckline */}
          <path d="M53 210 Q50 162 64 142 Q76 134 87 134 Q100 148 113 134 Q124 134 136 142 Q150 162 147 210 Z" fill="url(#bjd_dress)" />
          {/* cap sleeves */}
          <path d="M57 147 Q58 134 76 133 L72 154 Q63 156 57 147 Z" fill="#c81c34" />
          <path d="M143 147 Q142 134 124 133 L128 154 Q137 156 143 147 Z" fill="#c81c34" />
          {/* seams and a little shine on the fabric */}
          <path d="M80 160 Q100 168 120 160" fill="none" stroke="#7d0c1c" strokeWidth="1.4" opacity="0.6" />
          <path d="M72 150 Q70 176 74 206" fill="none" stroke="#ff7a8a" strokeWidth="2" opacity="0.35" strokeLinecap="round" />
          {/* gold necklace */}
          <path d="M89 133 Q100 143 111 133" fill="none" stroke="#e0b84a" strokeWidth="0.9" />
          <circle cx="100" cy="140.6" r="1.8" fill="#e0b84a" />
          {/* name tag */}
          <rect x="114" y="160" width="28" height="10" rx="2" fill="#e0b84a" />
          <text x="128" y="167.6" textAnchor="middle" fontSize="6.4" fontWeight="700" fill="#1a1205" fontFamily="sans-serif">DEALER</text>
        </g>

        <g className="bjd-head">
          {/* bun on top, behind the head */}
          <ellipse cx="100" cy="28" rx="19" ry="14" fill="url(#bjd_hair)" />
          <path d="M88 26 Q100 16 112 28 Q100 22 92 30" fill="none" stroke="#6e5249" strokeWidth="1.6" opacity="0.7" />
          {/* neck */}
          <path d="M91 108 L91 132 Q100 138 109 132 L109 108 Z" fill="url(#bjd_skin)" />
          {/* face */}
          <path d="M74 70 Q74 104 100 114 Q126 104 126 70 Q126 42 100 42 Q74 42 74 70 Z" fill="url(#bjd_skin)" />
          {/* drop earrings */}
          <path d="M75 82 L75 90" stroke="#e0b84a" strokeWidth="0.9" />
          <circle cx="75" cy="91.5" r="2.4" fill="#e0b84a" />
          <path d="M125 82 L125 90" stroke="#e0b84a" strokeWidth="0.9" />
          <circle cx="125" cy="91.5" r="2.4" fill="#e0b84a" />
          {/* hair swept up, side-swept bangs and two loose curls */}
          <path d="M70 74 Q64 36 100 33 Q138 34 131 74 Q128 52 112 47 Q98 60 78 57 Q73 64 70 74 Z" fill="url(#bjd_hair)" />
          <path d="M74 66 Q80 44 104 40 Q122 40 128 52 Q112 46 96 52 Q84 58 74 66 Z" fill="url(#bjd_hair)" />
          <path d="M84 39 Q100 33 118 39" fill="none" stroke="#6e5249" strokeWidth="2.2" strokeLinecap="round" opacity="0.7" />
          <path d="M72 70 Q66 82 72 92 Q76 100 70 108" fill="none" stroke="url(#bjd_hair)" strokeWidth="3" strokeLinecap="round" />
          <path d="M128 70 Q134 82 128 92 Q124 100 130 108" fill="none" stroke="url(#bjd_hair)" strokeWidth="3" strokeLinecap="round" />
          {/* eyebrows */}
          <path d={mood === 'smirk' ? 'M84 63.5 Q90 59.5 96 62 M104 60.5 Q110 58 116 63' : 'M84 63 Q90 59.5 96 61.5 M104 61.5 Q110 59.5 116 63'} fill="none" stroke="#1c1210" strokeWidth="1.9" strokeLinecap="round" />
          {/* eyes, liner and blinking lids */}
          <g className="bjd-eyes">
            <ellipse cx="90" cy="72" rx="4" ry="3.4" fill="#ffffff" />
            <ellipse cx="110" cy="72" rx="4" ry="3.4" fill="#ffffff" />
            <circle cx="90" cy="72" r="2.6" fill="#5b9fcf" />
            <circle cx="110" cy="72" r="2.6" fill="#5b9fcf" />
            <circle cx="90" cy="72" r="1.2" fill="#10181f" />
            <circle cx="110" cy="72" r="1.2" fill="#10181f" />
            <circle cx="90.9" cy="71.1" r="0.6" fill="#ffffff" />
            <circle cx="110.9" cy="71.1" r="0.6" fill="#ffffff" />
            <path d="M95 70.2 Q90 66.6 85.2 70 L81.5 67.6 M105 70.2 Q110 66.6 114.8 70 L118.5 67.6" fill="none" stroke="#120b0c" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            {/* smiling eyes: a soft lift under each one */}
            <path d="M86 75.5 Q90 77.5 94 75.5 M106 75.5 Q110 77.5 114 75.5" fill="none" stroke="#d9a07d" strokeWidth="0.9" strokeLinecap="round" />
          </g>
          <g className="bjd-lids" fill="#ecc2a0">
            <rect x="85" y="67" width="10" height="9" />
            <rect x="105" y="67" width="10" height="9" />
          </g>
          {/* cheeks, nose, smile */}
          <ellipse cx="84" cy="84" rx="5.5" ry="3.2" fill="#f2a0a0" opacity="0.5" />
          <ellipse cx="116" cy="84" rx="5.5" ry="3.2" fill="#f2a0a0" opacity="0.5" />
          <path d="M100 76 Q98 83 101 85" fill="none" stroke="#c98d6c" strokeWidth="1.4" strokeLinecap="round" />
          <path d={mouth.lips} fill="#c2203a" />
          {mouth.teeth && <path d={mouth.teeth} fill="#ffffff" />}
          <path d={mouth.line} fill="none" stroke="#8e1528" strokeWidth="0.9" strokeLinecap="round" />
        </g>
      </svg>

      {say && (
        <p key={say} className="bjd-bubble" aria-hidden="true">{say}</p>
      )}
    </div>
  )
}
