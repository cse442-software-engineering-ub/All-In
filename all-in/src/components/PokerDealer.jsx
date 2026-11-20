import './PokerDealer.css'

// The dealer behind the middle of the poker table (card 172): a high-limit
// room croupier. Glossy dark brunette waves swept over one shoulder and
// tucked behind the other ear, gold drop earrings, a smoky eye and red lips,
// a crisp white shirt with a red bow tie under a black satin vest trimmed in
// gold, a little gold spade pin, and both hands on the rail holding the deck.
//
// She moves a little while she waits (PokerDealer.css): she breathes, blinks,
// tilts her head now and then, her hair sways and her earring swings. thanks:
// a number that changes each time someone tips her, which plays a short
// "thank you" (a happy bounce, a wink and a heart). Decoration only, so
// screen readers skip it (what she says is in the dealer's speech bubble).
export default function PokerDealer({ thanks = 0 }) {
  return (
    <div className="pk-dealer" aria-hidden="true">
      {thanks > 0 && <span key={thanks} className="pkd-heart">♥</span>}
      <svg viewBox="0 0 220 180" role="presentation" className={thanks > 0 ? 'is-thanks' : ''} key={thanks}>
        <defs>
          <filter id="pkd-blur1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="0.9" /></filter>
          <filter id="pkd-blur2" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="2" /></filter>

          <radialGradient id="pkd-face" cx="0.45" cy="0.4" r="0.66">
            <stop offset="0" stopColor="#fde4d2" />
            <stop offset="0.55" stopColor="#f3c6a8" />
            <stop offset="1" stopColor="#d69673" />
          </radialGradient>
          <linearGradient id="pkd-skin" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f9dac4" />
            <stop offset="0.55" stopColor="#efbf9f" />
            <stop offset="1" stopColor="#d39472" />
          </linearGradient>
          <linearGradient id="pkd-hair" x1="0" y1="0" x2="0.35" y2="1">
            <stop offset="0" stopColor="#5c2f18" />
            <stop offset="0.45" stopColor="#3b1b0c" />
            <stop offset="1" stopColor="#1e0c05" />
          </linearGradient>
          <linearGradient id="pkd-hair-back" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#2e1408" />
            <stop offset="1" stopColor="#140703" />
          </linearGradient>
          <linearGradient id="pkd-vest" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#3a2a33" />
            <stop offset="0.35" stopColor="#17101a" />
            <stop offset="1" stopColor="#07040a" />
          </linearGradient>
          <linearGradient id="pkd-shirt" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset="0.6" stopColor="#ece6ee" />
            <stop offset="1" stopColor="#c9c0cf" />
          </linearGradient>
          <linearGradient id="pkd-gold" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff0b0" />
            <stop offset="0.5" stopColor="#f0b429" />
            <stop offset="1" stopColor="#a8700c" />
          </linearGradient>
          <radialGradient id="pkd-iris" cx="0.5" cy="0.4" r="0.6">
            <stop offset="0" stopColor="#c99a4a" />
            <stop offset="0.5" stopColor="#7a4a1e" />
            <stop offset="1" stopColor="#2e1606" />
          </radialGradient>
          <linearGradient id="pkd-lip" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#a3122a" />
            <stop offset="1" stopColor="#d8344c" />
          </linearGradient>
          <radialGradient id="pkd-glow">
            <stop offset="0" stopColor="rgba(255, 196, 120, 0.28)" />
            <stop offset="0.6" stopColor="rgba(255, 120, 170, 0.1)" />
            <stop offset="1" stopColor="rgba(255, 120, 170, 0)" />
          </radialGradient>
        </defs>

        {/* a warm spotlight behind her */}
        <ellipse cx="110" cy="92" rx="106" ry="86" fill="url(#pkd-glow)" />

        {/* the hair behind her head and shoulders */}
        <g className="pkd-head">
          <path d="M110 11 C82 11 69 31 71 57 C72 75 67 90 69 106 L151 106 C153 90 148 75 149 57 C151 31 138 11 110 11 Z" fill="url(#pkd-hair-back)" />
        </g>

        {/* everything above the rail breathes together */}
        <g className="pkd-breathe">
          {/* neck */}
          <path d="M101.5 72 L118.5 72 L119.5 95 L100.5 95 Z" fill="url(#pkd-skin)" />
          <path d="M101 76 C106 82 114 82 119 76 L119 84 C114 88 106 88 101 84 Z" fill="rgba(140, 70, 45, 0.4)" filter="url(#pkd-blur1)" />

          {/* white shirt: shoulders and chest */}
          <path d="M100.5 90 C91 93 82 95 75 99 C67 104 65 113 65 122 L67 160 L153 160 L155 122 C155 113 153 104 145 99 C138 95 129 93 119.5 90 Z" fill="url(#pkd-shirt)" />
          {/* the placket down the middle, and a gold stud */}
          <path d="M110 101 L110 128" stroke="rgba(150, 135, 160, 0.6)" strokeWidth="0.8" />
          <circle cx="110" cy="114" r="1" fill="url(#pkd-gold)" />

          {/* black satin vest with a deep V, a slim waist and gold trim */}
          <path d="M84 97 L101.5 92.5 L110 129 L118.5 92.5 L136 97 C139.5 107 141.5 116 141 125 C139.5 137 135 146 134 156 L136.5 180 L83.5 180 L86 156 C85 146 80.5 137 79 125 C78.5 116 80.5 107 84 97 Z" fill="url(#pkd-vest)" />
          <path d="M101.5 92.5 L110 129 L118.5 92.5" fill="none" stroke="url(#pkd-gold)" strokeWidth="1.6" strokeLinejoin="round" />
          {/* satin sheen */}
          <path d="M90 108 C92 124 96 136 100 150" fill="none" stroke="rgba(255, 220, 240, 0.22)" strokeWidth="4" filter="url(#pkd-blur2)" />
          <path d="M129 112 C129 128 127 142 125 156" fill="none" stroke="rgba(255, 220, 240, 0.12)" strokeWidth="3" filter="url(#pkd-blur2)" />
          {/* the waist seam and gold buttons */}
          <path d="M87 154 C96 157 104 158 110 158 C116 158 124 157 133 154" fill="none" stroke="rgba(240, 180, 41, 0.45)" strokeWidth="0.9" />
          <circle cx="110" cy="137" r="1.7" fill="url(#pkd-gold)" />
          <circle cx="110" cy="147" r="1.7" fill="url(#pkd-gold)" />
          {/* a little gold spade pin on the vest */}
          <path d="M127 107 C125 110 122.6 111.6 122.6 113.6 C122.6 115.2 124.4 116 126 114.8 L125.2 117.4 L128.8 117.4 L128 114.8 C129.6 116 131.4 115.2 131.4 113.6 C131.4 111.6 129 110 127 107 Z" fill="url(#pkd-gold)" />

          {/* collar points and a red bow tie */}
          <path d="M100.5 89 L110 99 L104 104 L96.5 93.5 Z" fill="#ffffff" stroke="rgba(150, 135, 160, 0.7)" strokeWidth="0.5" />
          <path d="M119.5 89 L110 99 L116 104 L123.5 93.5 Z" fill="#f2edf3" stroke="rgba(150, 135, 160, 0.7)" strokeWidth="0.5" />
          <path d="M110 100 L99.5 94.5 C98 97.5 98 102.5 99.5 105.5 Z" fill="#c0182f" />
          <path d="M110 100 L120.5 94.5 C122 97.5 122 102.5 120.5 105.5 Z" fill="#a3122a" />
          <rect x="107.4" y="97.4" width="5.2" height="5.2" rx="1.4" fill="#d22540" />
          <path d="M101 97.5 L106 99.6" stroke="rgba(255, 190, 200, 0.6)" strokeWidth="0.8" strokeLinecap="round" />

          {/* arms in white sleeves: down by her sides, elbows out, forearms on the rail */}
          <path d="M75 99 C65 103 60 113 59 127 C58 140 58 151 60 159 C62 167 67 171 74 172.5 L92 175 L93 160 L77 153 C76 142 77 130 80 118 Z" fill="url(#pkd-shirt)" />
          <path d="M145 99 C155 103 160 113 161 127 C162 140 162 151 160 159 C158 167 153 171 146 172.5 L128 175 L127 160 L143 153 C144 142 143 130 140 118 Z" fill="url(#pkd-shirt)" />
          <path d="M63.5 122 C62.5 136 62.5 150 65 161 M77 154 C71 158 68 164 70 170" fill="none" stroke="rgba(120, 105, 135, 0.45)" strokeWidth="1.6" filter="url(#pkd-blur1)" />
          <path d="M156.5 122 C157.5 136 157.5 150 155 161 M143 154 C149 158 152 164 150 170" fill="none" stroke="rgba(120, 105, 135, 0.45)" strokeWidth="1.6" filter="url(#pkd-blur1)" />
          {/* cuffs with gold cufflinks */}
          <path d="M86 159.5 L94 160.5 L93 175.5 L85 174.5 Z" fill="#f7f3f8" stroke="rgba(150, 135, 160, 0.6)" strokeWidth="0.5" />
          <path d="M134 159.5 L126 160.5 L127 175.5 L135 174.5 Z" fill="#ebe5ee" stroke="rgba(150, 135, 160, 0.6)" strokeWidth="0.5" />
          <circle cx="89.5" cy="167.5" r="1.3" fill="url(#pkd-gold)" />
          <circle cx="130.5" cy="167.5" r="1.3" fill="url(#pkd-gold)" />

          {/* the deck in her hands, red backs like the table's cards */}
          <path d="M98 166 L122 166 L122 175 L98 175 Z" fill="#f4eee6" />
          <path d="M98 168 L122 168 M98 170 L122 170 M98 172 L122 172" stroke="rgba(120, 100, 90, 0.35)" strokeWidth="0.5" />
          <rect x="97.5" y="159" width="25" height="8" rx="1.4" fill="#b3162f" stroke="#ffffff" strokeWidth="1.1" />
          <path d="M100 161 L120 161 M100 163 L120 163 M100 165 L120 165" stroke="rgba(255, 210, 210, 0.35)" strokeWidth="0.6" />
          {/* her hands on either side of the deck, nails in red */}
          <path d="M92.5 160 C96 156.5 101 156 103.5 158.5 C104.8 160 104.6 162 103.4 163 L104 170 C103.6 174 99.5 176.5 94 175.6 L92.5 175 Z" fill="url(#pkd-skin)" />
          <path d="M127.5 160 C124 156.5 119 156 116.5 158.5 C115.2 160 115.4 162 116.6 163 L116 170 C116.4 174 120.5 176.5 126 175.6 L127.5 175 Z" fill="url(#pkd-skin)" />
          <path d="M96.5 158.6 q3 1.4 6.6 4 M96 163 q3.6 1 7.4 2.6 M96 167.6 q3.6 0.6 7.6 1.6" fill="none" stroke="rgba(150, 80, 55, 0.45)" strokeWidth="0.6" strokeLinecap="round" />
          <path d="M123.5 158.6 q-3 1.4 -6.6 4 M124 163 q-3.6 1 -7.4 2.6 M124 167.6 q-3.6 0.6 -7.6 1.6" fill="none" stroke="rgba(150, 80, 55, 0.45)" strokeWidth="0.6" strokeLinecap="round" />
          <path d="M103.4 162.4 l0.5 0.4 M104 166.4 l0.5 0.3 M104 170.8 l0.5 0.2" stroke="#c0182f" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M116.6 162.4 l-0.5 0.4 M116 166.4 l-0.5 0.3 M116 170.8 l-0.5 0.2" stroke="#c0182f" strokeWidth="1.2" strokeLinecap="round" />
        </g>

        {/* her head, with the hair in front of it, tilts now and then */}
        <g className="pkd-head">
          {/* the strand tucked behind her ear, falling down her back */}
          <g className="pkd-lock-r">
            <path d="M124 22 C135 28 139 41 137 55 C136 63 139 72 143 82 C147 92 145 101 140 106 C138 97 132 89 130.5 79 C129.5 70 131.5 62 132.5 54 C133.5 44 130 34 122 28 Z" fill="url(#pkd-hair)" />
          </g>

          {/* face, with soft contour shading */}
          <path d="M88 47 C88 31 98 22 110 22 C122 22 132 31 132 47 C132 59 128 68 122 75 C118 80 114 82 110 82 C106 82 102 80 98 75 C92 68 88 59 88 47 Z" fill="url(#pkd-face)" />
          <path d="M90 56 C91 66 96 75 103 80" fill="none" stroke="rgba(160, 85, 55, 0.4)" strokeWidth="4" filter="url(#pkd-blur2)" />
          <path d="M130 56 C129 66 124 75 117 80" fill="none" stroke="rgba(160, 85, 55, 0.35)" strokeWidth="4" filter="url(#pkd-blur2)" />
          <ellipse cx="108" cy="34" rx="10" ry="4.5" fill="rgba(255, 245, 235, 0.45)" filter="url(#pkd-blur2)" />

          {/* her ear, tucked out of her hair, with a gold drop earring */}
          <path d="M130.6 49 C134.6 47.6 136.4 53.6 133 59.6 L130.6 58 Z" fill="#eab593" />
          <path d="M131.6 51 C133.4 51.4 133.6 54.6 132.2 56.6" fill="none" stroke="rgba(150, 80, 55, 0.5)" strokeWidth="0.6" />
          <g className="pkd-earring">
            <circle cx="132.6" cy="60.4" r="1.2" fill="url(#pkd-gold)" />
            <path d="M132.6 61.4 L132.6 64.6" stroke="#e8b23a" strokeWidth="0.7" />
            <path d="M132.6 64.2 C130.6 66.6 130.4 69 132.6 70.4 C134.8 69 134.6 66.6 132.6 64.2 Z" fill="url(#pkd-gold)" />
            <circle cx="132.6" cy="67.8" r="1.1" fill="#d22540" />
          </g>

          {/* brows: soft, arched */}
          <path d="M93 43.6 C96 40 101.4 39 106.2 40.8 C101.6 41 97.4 42 93.7 44.4 Z" fill="#2e160b" />
          <path d="M127 43.6 C124 40 118.6 39 113.8 40.8 C118.4 41 122.6 42 126.3 44.4 Z" fill="#2e160b" />

          {/* eyes: a smoky shadow, almond shape and a winged liner */}
          <g transform="translate(110 50) scale(1.12) translate(-110 -50)">
          <ellipse cx="99.6" cy="47.2" rx="7.6" ry="3.4" fill="rgba(120, 55, 70, 0.4)" filter="url(#pkd-blur1)" />
          <ellipse cx="120.4" cy="47.2" rx="7.6" ry="3.4" fill="rgba(120, 55, 70, 0.4)" filter="url(#pkd-blur1)" />
          <path d="M94.2 49.8 Q99.5 45.6 106 50.6 Q100 54.2 94.2 49.8 Z" fill="#fbf7f4" />
          <path d="M125.8 49.8 Q120.5 45.6 114 50.6 Q120 54.2 125.8 49.8 Z" fill="#fbf7f4" />
          <circle cx="100.2" cy="50.2" r="3" fill="url(#pkd-iris)" />
          <circle cx="119.8" cy="50.2" r="3" fill="url(#pkd-iris)" />
          <circle cx="100.2" cy="50.2" r="1.25" fill="#120804" />
          <circle cx="119.8" cy="50.2" r="1.25" fill="#120804" />
          <circle cx="101.3" cy="49.1" r="0.85" fill="#ffffff" />
          <circle cx="120.9" cy="49.1" r="0.85" fill="#ffffff" />
          <circle cx="99.2" cy="51.4" r="0.4" fill="rgba(255, 255, 255, 0.7)" />
          <circle cx="118.8" cy="51.4" r="0.4" fill="rgba(255, 255, 255, 0.7)" />
          {/* eyelids that close when she blinks (and for a wink when tipped) */}
          <g className="pkd-lids">
            <path d="M93.8 49.8 Q99.5 45.2 106.4 50.6 Q100 54.6 93.8 49.8 Z" fill="#eebd9c" />
          </g>
          <g className="pkd-lids pkd-lid-r">
            <path d="M126.2 49.8 Q120.5 45.2 113.6 50.6 Q120 54.6 126.2 49.8 Z" fill="#eebd9c" />
          </g>
          <path d="M106 50.6 Q99.5 45.4 94.2 49.8 L91.4 47.4 L94.8 48.6" fill="none" stroke="#150906" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M114 50.6 Q120.5 45.4 125.8 49.8 L128.6 47.4 L125.2 48.6" fill="none" stroke="#150906" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M94.6 48.8 l-1.8 -1.2 M96.4 47.6 l-1.4 -1.6 M125.4 48.8 l1.8 -1.2 M123.6 47.6 l1.4 -1.6" stroke="#150906" strokeWidth="0.6" strokeLinecap="round" />
          <path d="M95 50.6 Q100 53.6 105.4 51" fill="none" stroke="rgba(110, 50, 50, 0.45)" strokeWidth="0.5" />
          <path d="M125 50.6 Q120 53.6 114.6 51" fill="none" stroke="rgba(110, 50, 50, 0.45)" strokeWidth="0.5" />
          </g>

          {/* nose */}
          <path d="M108.2 52.5 C107.6 56.6 106.6 59.4 107.2 61.6" fill="none" stroke="rgba(160, 85, 55, 0.45)" strokeWidth="1.5" filter="url(#pkd-blur1)" />
          <path d="M111.2 53.6 C111.4 56.2 111.5 58 111.4 59.6" fill="none" stroke="rgba(255, 245, 235, 0.5)" strokeWidth="0.8" strokeLinecap="round" />
          <path d="M106.8 62.2 Q108.4 63.6 110 63 Q111.6 63.6 113.2 62.2" fill="none" stroke="rgba(150, 75, 50, 0.6)" strokeWidth="0.75" strokeLinecap="round" />

          {/* cheeks */}
          <ellipse cx="96.6" cy="60.4" rx="6" ry="3.2" fill="rgba(232, 104, 120, 0.3)" filter="url(#pkd-blur2)" />
          <ellipse cx="123.4" cy="60.4" rx="6" ry="3.2" fill="rgba(232, 104, 120, 0.3)" filter="url(#pkd-blur2)" />

          {/* lips: a confident red smile */}
          <path d="M102.6 68.4 C105 66.4 107.8 66.2 110 67.6 C112.2 66.2 115 66.4 117.4 68.4 C115 69.6 112.4 70 110 69.8 C107.6 70 105 69.6 102.6 68.4 Z" fill="#a3122a" />
          <path d="M102.6 68.4 C105.4 70 114.6 70 117.4 68.4 C116 72.8 113.2 74.4 110 74.4 C106.8 74.4 104 72.8 102.6 68.4 Z" fill="url(#pkd-lip)" />
          <path d="M102.8 68.6 C105.6 69.8 114.4 69.8 117.2 68.6" fill="none" stroke="#6a0716" strokeWidth="0.7" strokeLinecap="round" />
          <path d="M101.8 67.6 q0.4 1.2 1.2 1.4 M118.2 67.6 q-0.4 1.2 -1.2 1.4" fill="none" stroke="rgba(150, 75, 50, 0.55)" strokeWidth="0.6" strokeLinecap="round" />
          <path d="M106.6 71.8 Q108.4 72.6 110.2 72.4" fill="none" stroke="rgba(255, 235, 235, 0.45)" strokeWidth="0.8" strokeLinecap="round" />
          <path d="M106 67.4 q2 -0.6 3 0" fill="none" stroke="rgba(255, 220, 220, 0.5)" strokeWidth="0.6" strokeLinecap="round" />
          <circle cx="119.6" cy="64.6" r="0.6" fill="#4a2015" />

          {/* the top of her hair: a deep side part, swept across her forehead */}
          <path d="M87 52 C82 29 95 13 112 13 C129 13 139 28 134 52 C133 40 127 30 119.5 24.5 C112 32 99 36 91 45 C89 47.5 88 50 87 52 Z" fill="url(#pkd-hair)" />
          <path d="M119.5 14 L119.5 24.5" stroke="rgba(20, 8, 2, 0.6)" strokeWidth="0.9" />
          <path d="M118 25.6 C110 31 100 34.6 92.6 42" fill="none" stroke="rgba(190, 120, 70, 0.55)" strokeWidth="1.2" strokeLinecap="round" />
          <path d="M108 15.6 C100 17.4 92 24 89.6 36" fill="none" stroke="rgba(214, 150, 95, 0.6)" strokeWidth="1.8" strokeLinecap="round" filter="url(#pkd-blur1)" />
          <path d="M123 16.6 C129 19.6 133 26 134 34" fill="none" stroke="rgba(190, 120, 70, 0.45)" strokeWidth="1.2" strokeLinecap="round" />

          {/* the big glossy wave over her shoulder */}
          <g className="pkd-lock-l">
            <path d="M93 31 C84.5 39 82 52 84 64 C85.6 75 82 85 77.5 95 C73 105 76.5 116 83 124 C89.5 132 85.5 143 88.5 154 C93.5 147 97.5 138 97 127.5 C96.5 117 90 110 92 99.5 C94 91 98.4 83.6 96.4 71.6 C95 60 94.4 47 100.6 35 Z" fill="url(#pkd-hair)" />
            <path d="M90.6 38 C86.6 48 86.4 60 88 70 C89.4 79 85.4 89 81.6 98 C78.6 106 81.6 114 87 121 C91.6 127 90.4 136 90.6 144" fill="none" stroke="rgba(214, 150, 95, 0.7)" strokeWidth="1.3" strokeLinecap="round" />
            <path d="M94.4 44 C92 54 92.6 64 93.4 72" fill="none" stroke="rgba(255, 210, 160, 0.45)" strokeWidth="0.9" strokeLinecap="round" />
            <path d="M84 106 C86 112 90 116 93 120" fill="none" stroke="rgba(255, 210, 160, 0.35)" strokeWidth="0.9" strokeLinecap="round" />
          </g>
        </g>
      </svg>
    </div>
  )
}
