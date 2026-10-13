import { useId } from 'react';
import './Medal.css';

// Rounded hexagon (the white rim's round joins round its corners)
const HEX = 'M50 6 L93 31 L93 79 L50 104 L7 79 L7 31 Z';
const INNER_HEX = 'M50 17 L83 36 L83 74 L50 93 L17 74 L17 36 Z';

// White glyph for each collectible, drawn on a 48 x 48 grid
const GLYPHS = {
  sports: (
    <>
      <path d="M16 3h16l-5 14h-6z" fill="#fff" />
      <circle cx="24" cy="31" r="13" fill="#fff" />
      <circle cx="24" cy="31" r="8" fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="2.5" />
    </>
  ),
  gold: (
    <>
      <path d="M13 3h8l6 15h-8zM35 3h-8l-6 15h8z" fill="#fff" />
      <circle cx="24" cy="31" r="13" fill="#fff" />
      <path d="M24 22l2.6 5.3 5.8.8-4.2 4.1 1 5.8L24 35.3 18.8 38l1-5.8-4.2-4.1 5.8-.8z" fill="#000" fillOpacity=".22" />
    </>
  ),
  ring: (
    <>
      <circle cx="24" cy="31" r="11" fill="none" stroke="#fff" strokeWidth="5" />
      <path d="M24 3l7 7-7 9-7-9z" fill="#fff" />
    </>
  ),
  military: (
    <>
      <path d="M14 3h20v12H14z" fill="#fff" />
      <path d="M19 3h4v12h-4zM27 3h2v12h-2z" fill="#000" fillOpacity=".2" />
      <path d="M24 18l4 8.3 9 1.3-6.5 6.4 1.6 9L24 38.7 15.9 43l1.6-9L11 27.6l9-1.3z" fill="#fff" />
    </>
  ),
  crown: (
    <>
      <path d="M5 36L7 13l9.5 10L24 8l7.5 15L41 13l2 23z" fill="#fff" />
      <rect x="5" y="38" width="38" height="6" rx="1.5" fill="#fff" />
      <circle cx="24" cy="29" r="3" fill="#000" fillOpacity=".2" />
    </>
  ),
  gem: (
    <>
      <path d="M9 17l8-10h14l8 10-15 25z" fill="#fff" />
      <path d="M9 17h30M17 7l7 10 7-10M24 17v25" fill="none" stroke="#000" strokeOpacity=".2" strokeWidth="2" />
    </>
  ),
  lock: (
    <>
      <path d="M16 22v-6a8 8 0 0 1 16 0v6" fill="none" stroke="#fff" strokeWidth="4.5" />
      <rect x="11" y="21" width="26" height="21" rx="4" fill="#fff" />
      <circle cx="24" cy="30" r="3" fill="#000" fillOpacity=".3" />
    </>
  ),
};

// A collectible as a hexagon medal: colored face with faint triangles, a
// light-to-dark shine, a light sweep every few seconds, a thin inner line,
// a thick white rim and a white glyph. Locked ones are a faint outline with
// a lock instead.
export default function Medal({ name, glyph, color, owned }) {
  // ids for the gradients / pattern, unique per medal on the page (useId's
  // own characters aren't safe inside url(#...), so keep letters and digits)
  const id = 'medal' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const tri = `${id}-tri`;
  const shade = `${id}-shade`;
  const rim = `${id}-rim`;
  const shine = `${id}-shine`;
  const clip = `${id}-clip`;

  return (
    <div className={`medal${owned ? '' : ' medal--locked'}`} title={owned ? name : 'Locked'}>
      <svg className="medal-badge" viewBox="0 0 100 110" aria-hidden="true" style={owned ? { '--medal-color': color } : undefined}>
        <defs>
          <pattern id={tri} width="24" height="21" patternUnits="userSpaceOnUse">
            <path d="M0 21 L12 0 L24 21 Z" fill="rgba(255,255,255,.09)" />
          </pattern>
          <linearGradient id={shade} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity=".32" />
            <stop offset=".5" stopColor="#fff" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity=".38" />
          </linearGradient>
          <linearGradient id={rim} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#ffffff" />
            <stop offset=".55" stopColor="#f3ecff" />
            <stop offset="1" stopColor="#c9bde6" />
          </linearGradient>
          <linearGradient id={shine} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#fff" stopOpacity="0" />
            <stop offset=".5" stopColor="#fff" stopOpacity=".5" />
            <stop offset="1" stopColor="#fff" stopOpacity="0" />
          </linearGradient>
          <clipPath id={clip}>
            <path d={HEX} />
          </clipPath>
        </defs>

        <path className="medal-face" d={HEX} />
        <path className="medal-tri" d={HEX} fill={`url(#${tri})`} />
        {owned && (
          <>
            <path d={HEX} fill={`url(#${shade})`} />
            <g className="medal-shine" clipPath={`url(#${clip})`}>
              <rect x="-40" y="-10" width="26" height="130" fill={`url(#${shine})`} transform="skewX(-20)">
                <animateTransform
                  attributeName="transform"
                  type="translate"
                  values="-20 0; 170 0; 170 0"
                  keyTimes="0; .45; 1"
                  dur="4s"
                  repeatCount="indefinite"
                  additive="sum"
                />
              </rect>
            </g>
            <path d={INNER_HEX} fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.6" strokeLinejoin="round" />
          </>
        )}
        <path className="medal-rim" d={HEX} stroke={owned ? `url(#${rim})` : undefined} />
        {owned ? (
          <g className="medal-glyph" transform="translate(28 31) scale(0.9167)">{GLYPHS[glyph]}</g>
        ) : (
          <g className="medal-glyph" transform="translate(33 36) scale(0.7083)">{GLYPHS.lock}</g>
        )}
      </svg>
      <span className="medal-name">{owned ? name : 'Locked'}</span>
    </div>
  );
}
