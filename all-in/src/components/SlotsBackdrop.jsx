import jackpotWall from '../assets/slots/jackpot-wall.svg';
import './SlotsBackdrop.css';

// Left edges (in % of the page) of the light columns, four on each side of
// the machine; they alternate gold and pink
const COLUMNS = [3, 8, 13, 18, 82, 87, 92, 97];
const BULBS_PER_COLUMN = 20;

// Background for the Lucky Sevens page: a still, darkened jackpot wall
// (light rays, gold coin piles) and columns of bulbs beside the machine.
// The bulbs twinkle at rest; the page adds is-spinning / is-won to ls_page
// so they race downward while the reels spin and flash on a win
// (LuckySevens.css). Decoration only.
export default function SlotsBackdrop() {
  return (
    <div className="ls-backdrop" style={{ '--wall-bg': `url(${jackpotWall})` }} aria-hidden="true">
      <div className="ls-lights">
        {COLUMNS.map((left, c) => (
          <div
            key={left}
            className="ls-col"
            style={{ left: `${left}%`, '--c': c % 2 ? '#ff2d95' : '#f0b429' }}
          >
            {Array.from({ length: BULBS_PER_COLUMN }, (_, i) => (
              <i key={i} style={{ '--i': i }} />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
