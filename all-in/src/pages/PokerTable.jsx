import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { FIRST_MOMENT, mockMoments, mockProfiles } from '../data/mockPoker';
import './PokerTable.css';

// Poker table (#/poker, card 169): an oval table with up to 5 seats (avatar,
// title, name, level, chips, bet), the shared cards and pot in the middle,
// your two cards and hand name, and Fold, Check/Call and a Raise dropdown.
// Everything comes from the sample in src/data/mockPoker.js; moves only
// change the message here and send nothing to the server yet. In the
// browser console, allInPoker.show('showdown') switches sample moments.

const LOBBY = '/lobby';
const DEFAULT_AVATAR = 'avatars/default.png';
const DEFAULT_TITLE = 'Rookie';

// Where each seat sits around the oval, in % of the table, by player count.
// Index 0 is you (bottom middle, drawn under the table instead).
const SPOTS = {
  2: [[50, 100], [50, 0]],
  3: [[50, 100], [6, 30], [94, 30]],
  4: [[50, 100], [0, 50], [50, 0], [100, 50]],
  5: [[50, 100], [4, 72], [18, 6], [82, 6], [96, 72]],
};

const SUITS = {
  S: { symbol: '♠', name: 'Spades', red: false },
  H: { symbol: '♥', name: 'Hearts', red: true },
  D: { symbol: '♦', name: 'Diamonds', red: true },
  C: { symbol: '♣', name: 'Clubs', red: false },
};
const RANK_NAMES = { J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' };
const CARD_PATTERN = /^(10|[2-9JQKA])([SHDC])$/;

const fmt = (n) => n.toLocaleString('en-US');

// One playing card: a code like "QH" face up, null face down, '' an empty space
function PlayingCard({ card, mark }) {
  const m = typeof card === 'string' ? card.match(CARD_PATTERN) : null;
  if (card === null) return <span className="pk-card is-down" aria-label="Face-down card" />;
  if (!m) return <span className="pk-card is-empty" aria-hidden="true" />;
  const [, rank, suitCode] = m;
  const suit = SUITS[suitCode];
  return (
    <span
      className={`pk-card${suit.red ? ' is-red' : ''}${mark ? ` is-${mark}` : ''}`}
      aria-label={`${RANK_NAMES[rank] ?? rank} of ${suit.name}`}
      data-card={card}
    >
      <span className="pk-card-corner" aria-hidden="true">{rank}<br />{suit.symbol}</span>
      <span className="pk-card-suit" aria-hidden="true">{suit.symbol}</span>
    </span>
  );
}

// Avatar, title, name, LEVEL pill and chips, styled like the Profile page
function Who({ idBase, player, smallBlind, bigBlind }) {
  const pr = mockProfiles[player.username] ?? {};
  const avatar = import.meta.env.BASE_URL + (pr.avatar || DEFAULT_AVATAR);
  return (
    <div className="pk-who">
      <div className="pk-avatar">
        <img id={`${idBase}_avatar`} src={avatar} alt={`${player.username}'s avatar`} />
        {(smallBlind || bigBlind) && (
          <span className="pk-tags">
            {smallBlind && <span className="pk-tag is-sb">SB</span>}
            {bigBlind && <span className="pk-tag is-bb">BB</span>}
          </span>
        )}
      </div>
      <div className="pk-who-text">
        <div id={`${idBase}_title`} className="pk-ptitle">{pr.title || DEFAULT_TITLE}</div>
        <div id={`${idBase}_name`} className="pk-name" title={player.username}>{player.username}</div>
        <div className="pk-pills">
          <span id={`${idBase}_level`} className="pk-level">LEVEL {pr.level ?? 1}</span>
          <span id={`${idBase}_chips`} className="pk-chips">{fmt(player.balance)} chips</span>
        </div>
      </div>
    </div>
  );
}

function BetChip({ id, amount }) {
  // The slot always takes room, so cards don't move when a bet appears
  return (
    <div id={id} className="pk-bet" style={amount ? undefined : { visibility: 'hidden' }}>
      <i aria-hidden="true" />{fmt(amount || 0)}
    </div>
  );
}

function Seat({ n, player, spot, game }) {
  const [x, y] = spot;
  const id = `poker_seat_${n}`;
  const out = player.balance === 0;
  const isTurn = game.turn === player.username;
  const won = game.result?.winner === player.username;
  const status = out ? 'Out' : player.folded ? 'Folded' : isTurn ? 'Thinking…' : '';
  const shown = game.showdown?.[player.username];
  const cards = player.folded || out ? null : (
    <div id={`${id}_cards`} className="pk-hole">
      {(shown ?? [null, null]).map((c, i) => <PlayingCard key={i} card={c} />)}
    </div>
  );
  const plate = (
    <div className="pk-plate">
      <Who idBase={id} player={player} smallBlind={game.smallBlind === player.username}
        bigBlind={game.bigBlind === player.username} />
      <div id={`${id}_status`} className="pk-status">{status}</div>
    </div>
  );
  const bet = <BetChip id={`${id}_bet`} amount={player.bet} />;
  const side = x < 10 ? 'is-left' : x > 90 ? 'is-right' : null; // pushed to the very edge on narrow phones
  const cls = ['pk-seat', side, isTurn && 'is-turn', player.folded && 'is-folded', out && 'is-out', won && 'is-winner']
    .filter(Boolean).join(' ');
  return (
    <div id={id} className={cls} style={{ left: `${x}%`, top: `${y}%` }}>
      {/* top seats: name first, cards and bet toward the middle; bottom seats the other way */}
      {y < 50 ? <>{plate}{cards}{bet}</> : <>{bet}{cards}{plate}</>}
    </div>
  );
}

// The raise dropdown: Min, ½ Pot, Pot, All-in and a Custom box
function RaisePicker({ options, low, max, enabled, onRaise }) {
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState('min');
  const [custom, setCustom] = useState('');
  const boxRef = useRef(null);

  // Click anywhere else, or press Escape, to close the menu
  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => { if (!enabled) setOpen(false); }, [enabled]);

  const choice = options.find((o) => o.key === pick);
  let value = choice ? choice.amount : Number(custom.trim());
  let error = '';
  if (!choice) {
    const raw = custom.trim();
    if (raw === '' || !/^-?\d+$/.test(raw)) error = 'Enter a whole number of chips.';
    else if (value < low) error = `The smallest raise is to ${fmt(low)}.`;
    else if (value > max) error = `You only have ${fmt(max)} chips.`;
  }
  if (error) value = null;

  const label = choice ? `${choice.label} · ${fmt(choice.amount)}` : `Custom${custom.trim() ? ` · ${custom.trim()}` : ''}`;
  const buttonText = value === null ? 'Raise' : value >= max ? `All-in ${fmt(max)}` : `Raise to ${fmt(value)}`;

  return (
    <div className="pk-raise">
      <div className="pk-raise-row">
        <div className="pk-dd" ref={boxRef}>
          <button
            type="button"
            id="poker_raise_choice"
            className={`pk-dd-btn${error && enabled ? ' is-bad' : ''}`}
            aria-haspopup="listbox"
            aria-expanded={open}
            disabled={!enabled}
            onClick={() => setOpen((o) => !o)}
          >
            <span>{label}</span><span aria-hidden="true">▾</span>
          </button>
          {open && (
            <div id="poker_raise_menu" className="pk-dd-menu" role="listbox">
              <div className="pk-dd-title">Raise your total bet to</div>
              {options.map((o) => (
                <button
                  key={o.key}
                  type="button"
                  id={`poker_raise_${o.key}`}
                  className="pk-dd-opt"
                  role="option"
                  aria-selected={pick === o.key}
                  onClick={() => { setPick(o.key); setCustom(''); setOpen(false); }}
                >
                  <span>{o.label}</span><b>{fmt(o.amount)}</b>
                </button>
              ))}
              <label className="pk-dd-custom">
                <span>Custom</span>
                <input
                  id="poker_raise_input"
                  type="text"
                  inputMode="numeric"
                  placeholder="Amount"
                  value={custom}
                  onChange={(e) => { setPick('custom'); setCustom(e.target.value); }}
                  onKeyDown={(e) => { if (e.key === 'Enter') setOpen(false); }}
                />
              </label>
            </div>
          )}
        </div>
        <button
          type="button"
          id="poker_raise"
          className="pk-btn is-raise"
          disabled={!enabled || value === null}
          onClick={() => onRaise(value)}
        >
          {buttonText}
        </button>
      </div>
      <p id="poker_raise_error" className="pk-raise-error" role="alert">{enabled ? error : ''}</p>
    </div>
  );
}

export default function PokerTable() {
  const { loggedIn } = useAuth();
  const navigate = useNavigate();
  const [momentName, setMomentName] = useState(FIRST_MOMENT);
  const [moved, setMoved] = useState(null); // the message after your move; buttons are off until the next moment

  // Console command for testing: allInPoker.show('showdown')
  useEffect(() => {
    window.allInPoker = {
      show(name) {
        if (!mockMoments[name]) {
          console.warn(`Unknown moment "${name}". Try: ${Object.keys(mockMoments).join(', ')}`);
          return;
        }
        setMomentName(name);
        setMoved(null);
      },
    };
    return () => { delete window.allInPoker; };
  }, []);

  // Poker is for signed-in players; send everyone else to log in first
  if (!loggedIn) return <Navigate to="/login" replace />;

  const game = mockMoments[momentName];
  const me = game.players.find((p) => p.username === game.me);
  const others = (() => {
    const i = game.players.indexOf(me);
    return [...game.players.slice(i + 1), ...game.players.slice(0, i)];
  })();
  const spots = SPOTS[game.players.length];

  const myTurn = game.turn === game.me && !game.out && !moved;
  const toCall = Math.max(0, game.betNeeded - me.bet);
  const max = me.balance;
  const low = Math.min(game.betNeeded + game.blinds[1], max);
  const clamp = (v) => Math.min(max, Math.max(low, v));
  const options = [
    { key: 'min', label: 'Min', amount: low },
    { key: 'half', label: '½ Pot', amount: clamp(game.betNeeded + Math.round(game.pot / 2 / 10) * 10) },
    { key: 'pot', label: 'Pot', amount: clamp(game.betNeeded + game.pot) },
    { key: 'allin', label: 'All-in', amount: max },
  ];

  let message = '';
  if (moved) message = moved;
  else if (game.out) message = "You're out of chips. You can keep watching.";
  else if (myTurn) message = toCall ? `Your turn: ${fmt(toCall)} to call` : 'Your turn';
  else if (game.result) message = 'Next hand starts in a moment…';
  else if (game.turn) message = `Waiting for ${game.turn}…`;

  let banner = '';
  if (game.result) {
    const who = game.result.winner === game.me ? 'You win' : `${game.result.winner} wins`;
    banner = game.result.hand
      ? `${who} ${fmt(game.result.amount)} with ${game.result.hand}`
      : `${who} ${fmt(game.result.amount)}, everyone else folded`;
  }

  const best = game.bestFive;
  const markOf = (c) => (best && c ? (best.includes(c) ? 'best' : 'dim') : undefined);
  const community = [...game.shown, ...Array(5 - game.shown.length).fill('')];
  const callText = toCall ? (toCall >= max ? `All-in ${fmt(max)}` : `Call ${fmt(toCall)}`) : 'Check';

  const gameOver = game.gameOver;
  const iWon = gameOver?.winner === game.me;

  return (
    <div id="poker_page" className="pk">
      <div className="pk-inner">
        <div className="pk-titlerow">
          <button type="button" id="poker_back" className="pk-back" onClick={() => navigate(LOBBY)} aria-label="Back to lobby">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h1 id="poker_title" className="pk-heading">Poker</h1>
          <div id="poker_blinds" className="pk-blinds">Blinds {game.blinds[0]} / {game.blinds[1]}</div>
        </div>

        <div id="poker_table" className="pk-table">
          <div className="pk-center">
            <div id="poker_stage" className="pk-stage">{game.stage}</div>
            {banner && <div id="poker_hand_result" className="pk-banner" role="status">{banner}</div>}
            <div id="poker_community" className="pk-community">
              {community.map((c, i) => <PlayingCard key={i} card={c} mark={markOf(c)} />)}
            </div>
            {game.pot > 0 && <div id="poker_pot" className="pk-pot">Pot {fmt(game.pot)}</div>}
          </div>
          {others.map((p, i) => <Seat key={p.username} n={i + 1} player={p} spot={spots[i + 1]} game={game} />)}
          <div className="pk-mybet"><BetChip id="poker_my_bet" amount={me.bet} /></div>
        </div>

        <div id="poker_my_cards" className="pk-mycards">
          {game.out ? null : game.myCards.map((c) => <PlayingCard key={c} card={c} mark={markOf(c)} />)}
        </div>

        <section className="pk-you" aria-label="Your seat">
          <div className="pk-yourinfo">
            <div id="poker_my_hand_name" className="pk-handname">{game.out ? '' : game.myHand}</div>
            <Who idBase="poker_my" player={me} smallBlind={game.smallBlind === game.me}
              bigBlind={game.bigBlind === game.me} />
          </div>
          <div className="pk-actions">
            <p id="poker_message" className={`pk-message${myTurn ? ' is-turn' : ''}`} role="status">{message}</p>
            <div className="pk-btns">
              <button type="button" id="poker_fold" className="pk-btn is-fold" disabled={!myTurn}
                onClick={() => setMoved('You folded.')}>Fold</button>
              <button type="button" id="poker_call" className="pk-btn is-call" disabled={!myTurn}
                onClick={() => setMoved(toCall ? `You called ${fmt(toCall)}.` : 'You checked.')}>{callText}</button>
            </div>
            {/* key: a new moment starts the dropdown fresh on Min */}
            <RaisePicker key={momentName + (moved ?? '')} options={options} low={low} max={max} enabled={myTurn}
              onRaise={(v) => setMoved(`You raised to ${fmt(v)}.`)} />
          </div>
        </section>
      </div>

      {gameOver && (
        <div id="poker_gameover" className="pk-overlay" role="dialog" aria-modal="true" aria-labelledby="poker_gameover_title">
          <div className="pk-overlay-box">
            <h2 id="poker_gameover_title">{iWon ? 'You won the game!' : `${gameOver.winner} wins the game`}</h2>
            <p id="poker_gameover_text">
              {iWon ? 'You win the entry cost from every other player.' : 'You lose your entry cost. Better luck next time!'}
            </p>
            <button type="button" id="poker_gameover_back" className="pk-btn is-raise" onClick={() => navigate(LOBBY)}>
              Back to lobby
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
