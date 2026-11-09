import './PokerDealer.css'

// The dealer standing behind the middle of the poker table (card 172): an
// original flat illustration of a glamorous Vegas croupier (big burgundy
// waves, smoky eyes and a playful wink, glossy red lips, gold drop earrings,
// a black satin corset with gold lacing, a choker with a red bow), hands
// resting on the table's rail. Decoration only, so screen readers skip it.
export default function PokerDealer() {
  return (
    <div className="pk-dealer" aria-hidden="true">
      <svg viewBox="0 0 220 180" role="presentation">
        <defs>
          <linearGradient id="pkd-skin" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f7d5b8" />
            <stop offset="1" stopColor="#e6ac85" />
          </linearGradient>
          <linearGradient id="pkd-hair" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9c2433" />
            <stop offset="0.5" stopColor="#5a0f1d" />
            <stop offset="1" stopColor="#25050c" />
          </linearGradient>
          <linearGradient id="pkd-shine" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="rgba(255, 170, 170, 0)" />
            <stop offset="0.5" stopColor="rgba(255, 170, 170, 0.55)" />
            <stop offset="1" stopColor="rgba(255, 170, 170, 0)" />
          </linearGradient>
          <linearGradient id="pkd-corset" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#0c060b" />
            <stop offset="0.45" stopColor="#3a1630" />
            <stop offset="0.55" stopColor="#3a1630" />
            <stop offset="1" stopColor="#0c060b" />
          </linearGradient>
          <radialGradient id="pkd-glow">
            <stop offset="0" stopColor="rgba(255, 120, 170, 0.32)" />
            <stop offset="1" stopColor="rgba(255, 120, 170, 0)" />
          </radialGradient>
        </defs>

        {/* soft pink spotlight behind her */}
        <ellipse cx="110" cy="104" rx="104" ry="76" fill="url(#pkd-glow)" />

        {/* big wavy hair falling behind the shoulders */}
        <path d="M78 44 C62 70 60 104 54 132 C50 150 62 160 74 154 C80 140 82 120 86 100 L134 100 C138 120 140 140 146 154 C158 160 170 150 166 132 C160 104 158 70 142 44 Z" fill="url(#pkd-hair)" />

        {/* neck, bare shoulders and arms reaching down to the rail */}
        <path d="M102 74 L118 74 L121 98 L99 98 Z" fill="url(#pkd-skin)" />
        <path d="M68 106 C56 120 50 146 50 174 L64 174 C64 152 68 136 78 122 Z" fill="url(#pkd-skin)" />
        <path d="M152 106 C164 120 170 146 170 174 L156 174 C156 152 152 136 142 122 Z" fill="url(#pkd-skin)" />
        <path d="M66 118 C64 103 84 95 100 95 L120 95 C136 95 156 103 154 118 L146 140 L74 140 Z" fill="url(#pkd-skin)" />
        <path d="M90 104 Q99 107 106 103 M114 103 Q121 107 130 104" fill="none" stroke="rgba(170, 95, 70, 0.4)" strokeWidth="1.1" strokeLinecap="round" />

        {/* gold bangles and hands on the rail, red nails */}
        <rect x="49" y="154" width="16.5" height="4" rx="2" fill="#f0b429" />
        <rect x="154.5" y="154" width="16.5" height="4" rx="2" fill="#f0b429" />
        <ellipse cx="56" cy="174" rx="13" ry="7" fill="url(#pkd-skin)" />
        <ellipse cx="164" cy="174" rx="13" ry="7" fill="url(#pkd-skin)" />
        <path d="M47 176 h4 M53 177 h4 M59 177 h4" stroke="#d1123f" strokeWidth="2.4" strokeLinecap="round" />
        <path d="M157 177 h4 M163 177 h4 M169 176 h4" stroke="#d1123f" strokeWidth="2.4" strokeLinecap="round" />

        {/* black satin corset with a sweetheart neckline and thin straps */}
        <path d="M88 119 L91 98 M132 119 L129 98" stroke="#140a10" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M70 124 C78 118 92 115 100 119 C104 121 108 125 110 128 C112 125 116 121 120 119 C128 115 142 118 150 124 C148 140 140 150 142 162 L144 180 L76 180 L78 162 C80 150 72 140 70 124 Z" fill="url(#pkd-corset)" />
        <path d="M70 124 C78 118 92 115 100 119 C104 121 108 125 110 128 C112 125 116 121 120 119 C128 115 142 118 150 124" fill="none" stroke="#f0b429" strokeWidth="1.6" />
        <path d="M106 134 L114 140 L106 146 L114 152 L106 158 L114 164 L106 170 L114 176" fill="none" stroke="#f0b429" strokeWidth="1.1" />
        <path d="M88 132 C86 148 88 164 90 180 M132 132 C134 148 132 164 130 180" fill="none" stroke="rgba(240, 180, 41, 0.35)" strokeWidth="1" />

        {/* face */}
        <path d="M86 54 C86 36 98 28 110 28 C122 28 134 36 134 54 C134 70 124 84 110 86 C96 84 86 70 86 54 Z" fill="url(#pkd-skin)" />

        {/* choker with a little red bow */}
        <rect x="101.5" y="88" width="17" height="3.6" rx="1.8" fill="#140a10" />
        <path d="M110 92 L104 89 L104 96 Z M110 92 L116 89 L116 96 Z" fill="#d1123f" />
        <circle cx="110" cy="92.4" r="1.8" fill="#8f0f2a" />

        {/* hair: deep side part, volume on top, waves falling over both shoulders */}
        <path d="M84 56 C78 28 98 14 117 16 C136 18 146 34 141 60 C137 44 128 34 114 32 C104 38 94 44 84 56 Z" fill="url(#pkd-hair)" />
        <path d="M86 46 C74 64 78 90 72 108 C68 122 76 134 70 148 C82 140 86 124 86 108 C85 88 84 70 88 54 Z" fill="url(#pkd-hair)" />
        <path d="M133 38 C147 50 149 72 145 92 C141 110 150 126 144 148 C134 130 132 108 136 90 C138 72 137 56 131 44 Z" fill="url(#pkd-hair)" />
        <path d="M95 29 C106 22 121 22 132 31" fill="none" stroke="url(#pkd-shine)" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M140 70 C143 84 140 98 141 110" fill="none" stroke="url(#pkd-shine)" strokeWidth="2" strokeLinecap="round" />

        {/* gold drop earrings with ruby gems */}
        <path d="M87 70 v5 M133 70 v5" stroke="#f0b429" strokeWidth="1.2" />
        <path d="M87 75 C84.6 78 85 81 87 81 C89 81 89.4 78 87 75 Z M133 75 C130.6 78 131 81 133 81 C135 81 135.4 78 133 75 Z" fill="#d1123f" stroke="#f0b429" strokeWidth="0.8" />
        <path className="pkd-sparkle" d="M138 74 l1 2.6 l2.6 1 l-2.6 1 l-1 2.6 l-1 -2.6 l-2.6 -1 l2.6 -1 Z" fill="#fff6d6" />

        {/* arched brows */}
        <path d="M93 47 Q99 41.5 106 45" fill="none" stroke="#3a1a10" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M114 45 Q121 41.5 127 46" fill="none" stroke="#3a1a10" strokeWidth="1.8" strokeLinecap="round" />

        {/* smoky shadow on the lids */}
        <path d="M93.5 54.4 Q100 46.4 106.5 54.4 Q100 51.2 93.5 54.4 Z" fill="rgba(150, 50, 125, 0.55)" />
        <path d="M113.8 54.6 Q120 49.6 126.2 54.6 Q120 54.6 113.8 54.6 Z" fill="rgba(150, 50, 125, 0.45)" />

        {/* her right eye: open, heavy-lidded, with a long wing and lashes */}
        <ellipse cx="100" cy="55.4" rx="5" ry="2.9" fill="#ffffff" />
        <circle cx="101.6" cy="55.8" r="2.3" fill="#3b2a1c" />
        <circle cx="102.4" cy="55" r="0.75" fill="#ffffff" />
        <path d="M94.5 54.6 Q100 50.8 105.5 54.6 L109 52.4" fill="none" stroke="#1a0d08" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M95.6 52.8 l-1.4 -2.2 M98 51.6 l-0.9 -2.5 M100.6 51.2 l-0.2 -2.6 M103 51.6 l0.5 -2.5" stroke="#1a0d08" strokeWidth="1" strokeLinecap="round" />

        {/* her left eye: a wink */}
        <path d="M114.5 54.6 Q120 58.6 125.5 54.6 L128.6 53" fill="none" stroke="#1a0d08" strokeWidth="2.1" strokeLinecap="round" />
        <path d="M116.4 56.4 l-0.8 2.2 M119 57.4 l-0.2 2.4 M121.6 57.3 l0.4 2.3 M124 56.4 l0.9 2" stroke="#1a0d08" strokeWidth="1" strokeLinecap="round" />

        {/* blush and a beauty mark */}
        <ellipse cx="95" cy="65" rx="5.5" ry="2.8" fill="rgba(232, 80, 110, 0.32)" />
        <ellipse cx="125" cy="65" rx="5.5" ry="2.8" fill="rgba(232, 80, 110, 0.32)" />
        <circle cx="124" cy="71" r="0.95" fill="#5a2a1c" />

        {/* full glossy red lips in a smirk */}
        <path d="M102 71.5 Q106.5 68.4 110 70.4 Q113.5 68.4 118.5 71 Q114.5 78.6 110 78.6 Q105.8 78.6 102 71.5 Z" fill="#d1123f" />
        <path d="M102 71.5 Q110 74.4 118.5 71" fill="none" stroke="#7d0c24" strokeWidth="1" />
        <path d="M106.5 75.4 Q109.5 76.8 112.5 75.6" fill="none" stroke="rgba(255, 255, 255, 0.6)" strokeWidth="1.1" strokeLinecap="round" />
      </svg>
    </div>
  )
}
