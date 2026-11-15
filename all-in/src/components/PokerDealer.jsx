import './PokerDealer.css'

// The dealer behind the middle of the poker table (card 172), drawn from the
// team's own character design: long, straight brunette hair parted in the
// middle, blue eyes, pink lips, a red sleeveless dress with a deep V, a slim
// waist and a little bow. Her right hand rests on the rail; her left elbow is
// on the rail with her chin resting on her hand. Soft, blurred shading.
//
// She moves a little while she waits (PokerDealer.css): she breathes, blinks,
// tilts her head towards her hand and her hair sways. thanks: a number that changes each time
// someone tips her, which plays a short "thank you" (a happy bounce and a
// heart). Decoration only, so screen readers skip it (what she says is in the
// dealer speech bubble).
export default function PokerDealer({ thanks = 0 }) {
  return (
    <div className="pk-dealer" aria-hidden="true">
      {thanks > 0 && <span key={thanks} className="pkd-heart">♥</span>}
      <svg viewBox="0 0 220 180" role="presentation" className={thanks > 0 ? 'is-thanks' : ''} key={thanks}>
        <defs>
          <filter id="pkd-blur1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1" /></filter>
          <filter id="pkd-blur2" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2" /></filter>

          <radialGradient id="pkd-face" cx="0.46" cy="0.42" r="0.62">
            <stop offset="0" stopColor="#fbe3d0" />
            <stop offset="0.6" stopColor="#f2c7a8" />
            <stop offset="1" stopColor="#d99c78" />
          </radialGradient>
          <linearGradient id="pkd-skin" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#f8d8c0" />
            <stop offset="0.6" stopColor="#ecb995" />
            <stop offset="1" stopColor="#d49673" />
          </linearGradient>
          <linearGradient id="pkd-hair" x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor="#8a4f2c" />
            <stop offset="0.5" stopColor="#5e3019" />
            <stop offset="1" stopColor="#3a1b0d" />
          </linearGradient>
          <linearGradient id="pkd-dress" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#e2364f" />
            <stop offset="0.5" stopColor="#c01c36" />
            <stop offset="1" stopColor="#7d0f22" />
          </linearGradient>
          <radialGradient id="pkd-iris" cx="0.5" cy="0.45" r="0.55">
            <stop offset="0" stopColor="#9fd0f2" />
            <stop offset="0.55" stopColor="#3f86c0" />
            <stop offset="1" stopColor="#1c3f63" />
          </radialGradient>
          <linearGradient id="pkd-lip" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#c23e55" />
            <stop offset="1" stopColor="#e2687b" />
          </linearGradient>
          <radialGradient id="pkd-glow">
            <stop offset="0" stopColor="rgba(150, 190, 255, 0.24)" />
            <stop offset="1" stopColor="rgba(150, 190, 255, 0)" />
          </radialGradient>
        </defs>

        <ellipse cx="110" cy="96" rx="104" ry="82" fill="url(#pkd-glow)" />

        {/* everything above the rail breathes together */}
        <g className="pkd-breathe">
          {/* her arms: the right one down by her side with the hand on the rail,
              the left one's upper arm (the forearm comes up to her face, below) */}
          <path d="M82 104 C70 108 63 122 61 140 L59 168 L73 170 L75 140 C77 128 81 118 86 112 Z" fill="url(#pkd-skin)" />
          <path d="M138 104 C150 108 157 122 159 140 L161 168 L147 170 L145 140 C143 128 139 118 134 112 Z" fill="url(#pkd-skin)" />
          <path d="M66 124 C63 138 62 152 62 166 M154 124 C157 138 158 152 158 166" fill="none" stroke="rgba(160, 85, 55, 0.35)" strokeWidth="2.4" filter="url(#pkd-blur1)" />

          {/* neck, shoulders and collarbones */}
          <path d="M102 76 L118 76 L120 100 L100 100 Z" fill="url(#pkd-skin)" />
          <ellipse cx="110" cy="84" rx="10" ry="5" fill="rgba(140, 70, 45, 0.45)" filter="url(#pkd-blur2)" />
          <path d="M76 114 C78 104 92 99 102 97 L118 97 C128 99 142 104 144 114 L142 134 L78 134 Z" fill="url(#pkd-skin)" />
          <path d="M92 106 Q100 109 106 105 M114 105 Q120 109 128 106" fill="none" stroke="rgba(150, 80, 55, 0.4)" strokeWidth="1.2" strokeLinecap="round" filter="url(#pkd-blur1)" />

          {/* red sleeveless dress with a deep V and a slim waist */}
          <path d="M80 108 L92 105 L110 142 L128 105 L140 108 C144 120 142 134 137 145 C133 153 130 159 129.5 167 L131 180 L89 180 L90.5 167 C90 159 87 153 83 145 C78 134 76 120 80 108 Z" fill="url(#pkd-dress)" />
          <path d="M92 105 L110 142 L128 105" fill="none" stroke="#7d0f22" strokeWidth="1.2" />
          <path d="M104.5 130 C107 135 113 135 115.5 130" fill="none" stroke="rgba(150, 70, 50, 0.35)" strokeWidth="1.4" filter="url(#pkd-blur1)" />
          {/* satin shine and the shading at her waist */}
          <path d="M90 116 C93 128 97 136 100 146" fill="none" stroke="rgba(255, 170, 180, 0.5)" strokeWidth="5" filter="url(#pkd-blur2)" />
          <path d="M126 122 C128 140 126 158 124 176" fill="none" stroke="rgba(255, 160, 170, 0.35)" strokeWidth="3" filter="url(#pkd-blur2)" />
          <path d="M88 158 C96 162 104 163 110 162 C116 163 124 162 132 158" fill="none" stroke="rgba(70, 0, 15, 0.45)" strokeWidth="2.4" filter="url(#pkd-blur2)" />
          {/* a little bow at her waist */}
          <path d="M122 166 L114 161 L115 171 Z M122 166 L130 161 L129 171 Z" fill="#a8142c" stroke="#6e0a1b" strokeWidth="0.6" />
          <circle cx="122" cy="166" r="1.8" fill="#c21d38" />

          {/* her right hand resting on the rail, a thin gold bracelet */}
          <path d="M57 166 C63 162 82 163 94 167 C98 169 98 175 94 177 L60 178 C55 176 54 170 57 166 Z" fill="url(#pkd-skin)" />
          <path d="M76 168 q4 -1 8 0 M80 172 q5 -1 10 0" fill="none" stroke="rgba(150, 80, 55, 0.4)" strokeWidth="0.7" />
          <path d="M60 163 L72 165" stroke="#e8b23a" strokeWidth="2" strokeLinecap="round" />
        </g>

        {/* her head tilts a little now and then, towards her hand */}
        <g className="pkd-head">
          {/* face, with soft contour shading */}
          <path d="M89 52 C89 36 98 27 110 27 C122 27 131 36 131 52 C131 62 128 70 123 77 C119 82 114 86 110 86 C106 86 101 82 97 77 C92 70 89 62 89 52 Z" fill="url(#pkd-face)" />
          <path d="M91 58 C92 68 97 77 104 82" fill="none" stroke="rgba(160, 85, 55, 0.35)" strokeWidth="4" filter="url(#pkd-blur2)" />
          <path d="M129 58 C128 68 123 77 116 82" fill="none" stroke="rgba(160, 85, 55, 0.35)" strokeWidth="4" filter="url(#pkd-blur2)" />
          <ellipse cx="110" cy="38" rx="11" ry="5" fill="rgba(255, 245, 235, 0.5)" filter="url(#pkd-blur2)" />

          {/* long, straight brunette hair parted in the middle */}
          <path d="M86 62 C79 30 94 13 110 13 C126 13 141 30 134 62 C132 45 124 33 112 30 L110 31.5 L108 30 C96 33 88 45 86 62 Z" fill="url(#pkd-hair)" />
          <path d="M110 14 L110 31" stroke="rgba(30, 12, 4, 0.6)" strokeWidth="1" />
          <g className="pkd-lock-l">
            <path d="M90 26 C82 44 80 80 82 108 C84 130 82 150 78 168 C82 172 90 172 94 168 C96 148 96 126 94 104 C92 80 91 56 96 42 C99 36 103 32 108 30 Z" fill="url(#pkd-hair)" />
            <path d="M88 50 C85 72 86 96 88 120 C89 138 88 152 86 164" fill="none" stroke="rgba(214, 150, 100, 0.55)" strokeWidth="1.2" strokeLinecap="round" />
          </g>
          <g className="pkd-lock-r">
            <path d="M130 26 C138 44 140 80 138 108 C136 130 138 150 142 168 C138 172 130 172 126 168 C124 148 124 126 126 104 C128 80 129 56 124 42 C121 36 117 32 112 30 Z" fill="url(#pkd-hair)" />
            <path d="M133 50 C136 72 135 96 133 120 C132 138 133 152 135 164" fill="none" stroke="rgba(214, 150, 100, 0.5)" strokeWidth="1.2" strokeLinecap="round" />
          </g>
          <g fill="none" strokeLinecap="round">
            <path d="M106 16 C98 20 92 30 89 46" stroke="rgba(214, 150, 100, 0.6)" strokeWidth="1.2" />
            <path d="M114 16 C122 20 128 30 131 46" stroke="rgba(214, 150, 100, 0.5)" strokeWidth="1.2" />
          </g>
          <path d="M98 19 C104 15.5 108 15 110 15.5" fill="none" stroke="rgba(230, 170, 120, 0.7)" strokeWidth="2.2" strokeLinecap="round" filter="url(#pkd-blur1)" />

          {/* brows */}
          <path d="M93 47.5 C96 44.5 101 43.5 106 45 C102 45 97 46 93.6 48.4 Z" fill="#3e1e10" />
          <path d="M127 47.5 C124 44.5 119 43.5 114 45 C118 45 123 46 126.4 48.4 Z" fill="#3e1e10" />

          {/* eyes */}
          <ellipse cx="100" cy="52.5" rx="7" ry="3" fill="rgba(150, 90, 80, 0.35)" filter="url(#pkd-blur1)" />
          <ellipse cx="120" cy="52.5" rx="7" ry="3" fill="rgba(150, 90, 80, 0.35)" filter="url(#pkd-blur1)" />
          <path d="M94.5 51.6 Q100 48.4 105.5 51.6" fill="none" stroke="rgba(130, 70, 50, 0.5)" strokeWidth="0.7" />
          <path d="M114.5 51.6 Q120 48.4 125.5 51.6" fill="none" stroke="rgba(130, 70, 50, 0.5)" strokeWidth="0.7" />
          <path d="M94.6 55 Q100 51.2 105.6 55 Q100 58.2 94.6 55 Z" fill="#fbf7f4" />
          <path d="M114.4 55 Q120 51.2 125.4 55 Q120 58.2 114.4 55 Z" fill="#fbf7f4" />
          <circle cx="100.4" cy="55" r="2.6" fill="url(#pkd-iris)" />
          <circle cx="120.4" cy="55" r="2.6" fill="url(#pkd-iris)" />
          <circle cx="100.4" cy="55" r="1.05" fill="#10202e" />
          <circle cx="120.4" cy="55" r="1.05" fill="#10202e" />
          <circle cx="101.3" cy="54.1" r="0.7" fill="#ffffff" />
          <circle cx="121.3" cy="54.1" r="0.7" fill="#ffffff" />
          {/* eyelids that close when she blinks */}
          <g className="pkd-lids">
            <path d="M94.2 55 Q100 50.8 106 55 Q100 58.6 94.2 55 Z" fill="#efc2a2" />
            <path d="M114 55 Q120 50.8 125.8 55 Q120 58.6 114 55 Z" fill="#efc2a2" />
          </g>
          <path d="M94.4 55 Q100 51 105.6 55" fill="none" stroke="#2a160e" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M114.4 55 Q120 51 125.6 55" fill="none" stroke="#2a160e" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M105.4 54.8 l1.6 -1.1 M125.4 54.8 l1.6 -1.1" stroke="#2a160e" strokeWidth="0.9" strokeLinecap="round" />
          <path d="M95.5 54 l-0.9 -1.2 M97.2 52.9 l-0.5 -1.3 M99.2 52.4 l-0.2 -1.3 M101.4 52.4 l0.2 -1.3 M103.4 52.9 l0.5 -1.2 M115.5 54 l-0.9 -1.2 M117.2 52.9 l-0.5 -1.3 M119.2 52.4 l-0.2 -1.3 M121.4 52.4 l0.2 -1.3 M123.4 52.9 l0.5 -1.2" stroke="#2a160e" strokeWidth="0.55" strokeLinecap="round" />

          {/* nose */}
          <path d="M107.4 56 C106.6 61 105.6 64 106.4 66.5" fill="none" stroke="rgba(160, 85, 55, 0.45)" strokeWidth="1.6" filter="url(#pkd-blur1)" />
          <path d="M111.1 58 C111.3 60.5 111.4 62 111.3 63.4" fill="none" stroke="rgba(255, 245, 235, 0.45)" strokeWidth="0.8" strokeLinecap="round" />
          <path d="M106.4 67 Q108 68.6 110 68 Q112 68.6 113.6 67" fill="none" stroke="rgba(150, 75, 50, 0.55)" strokeWidth="0.8" strokeLinecap="round" />

          {/* cheeks */}
          <ellipse cx="96" cy="64" rx="6" ry="3.4" fill="rgba(232, 112, 118, 0.32)" filter="url(#pkd-blur2)" />
          <ellipse cx="124" cy="64" rx="6" ry="3.4" fill="rgba(232, 112, 118, 0.32)" filter="url(#pkd-blur2)" />

          {/* lips: a soft, closed smile in pink */}
          <path d="M103.4 72 C105.6 70.2 108 70 110 71.2 C112 70 114.4 70.2 116.6 72 C114.4 73.2 112 73.6 110 73.4 C108 73.6 105.6 73.2 103.4 72 Z" fill="#c9506a" />
          <path d="M103.4 72 C105.6 73.4 114.4 73.4 116.6 72 C115.2 76 112.8 77.4 110 77.4 C107.2 77.4 104.8 76 103.4 72 Z" fill="url(#pkd-lip)" />
          <path d="M103.6 72.2 C106 73.4 114 73.4 116.4 72.2" fill="none" stroke="#8e2a40" strokeWidth="0.7" strokeLinecap="round" />
          <path d="M107 75.6 Q110 76.6 113 75.6" fill="none" stroke="rgba(255, 255, 255, 0.55)" strokeWidth="0.8" strokeLinecap="round" />
          <path d="M102.6 71.2 q-0.6 0.8 0 1.6 M117.4 71.2 q0.6 0.8 0 1.6" fill="none" stroke="rgba(150, 75, 50, 0.4)" strokeWidth="0.6" strokeLinecap="round" />
          <circle cx="121" cy="70.5" r="0.7" fill="#5a2a1c" />
        </g>

        {/* her left arm: elbow on the rail, chin resting on her hand */}
        <g className="pkd-breathe">
          <path d="M147 172 C145 150 134 122 125 99 L137 95 C144 118 158 148 162 168 Z" fill="url(#pkd-skin)" />
          <path d="M150 166 C146 146 138 124 131 104" fill="none" stroke="rgba(160, 85, 55, 0.3)" strokeWidth="2.4" filter="url(#pkd-blur1)" />
          <path d="M124 101 L137.5 96.5" stroke="#e8b23a" strokeWidth="2.4" strokeLinecap="round" />
          {/* her hand curled into a loose fist, her chin and cheek resting on it */}
          <path d="M113.5 87 C113.5 81.5 118.5 78 124.5 78 C131 78 136.5 82 136.5 88.5 C136.5 94.5 132.5 99.5 126 100 C119.5 100.5 114.5 95.5 113.5 90 Z" fill="url(#pkd-skin)" />
          <path d="M117.5 80.5 q2.2 3.4 0.2 7 M122.6 78.6 q2.4 3.6 0.2 7.4 M127.8 78.8 q2.4 3.6 0.2 7.4" fill="none" stroke="rgba(150, 80, 55, 0.5)" strokeWidth="0.8" strokeLinecap="round" />
          <path d="M116 92 C120 95 126 96 132 94" fill="none" stroke="rgba(150, 80, 55, 0.35)" strokeWidth="1.4" filter="url(#pkd-blur1)" />
          <path d="M120 80 q3 -1.4 6 -0.6" fill="none" stroke="rgba(255, 240, 230, 0.6)" strokeWidth="0.8" strokeLinecap="round" />
        </g>
      </svg>
    </div>
  )
}
