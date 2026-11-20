import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getProfile } from '../api/profile';
import { ApiError } from '../api/client';
import { clearCurrentLobby, deleteLobby, loadCurrentLobby } from '../api/poker';
import { LEAVE_REFUSED, abandonLobby, isLobbyGone, makeMove, messageKind, openGameStream, toTable } from '../api/pokerGame';
import { getLevelInfo } from '../utils/level';
import PokerChat, { MUTE_NOTICE } from '../components/PokerChat';
import PokerHandStrength from '../components/PokerHandStrength';
import PokerDealer from '../components/PokerDealer';
import GameTips from '../components/GameTips';
import PokerWinPopup, { PokerGameWin } from '../components/PokerWinPopup';
import { playPokerSound, playPokerSounds, pokerSoundsFor } from '../audio/pokerSounds';
import { dealerLine, pokerEventsFor } from '../api/pokerEvents';
import './PokerTable.css';

// Poker table (#/poker, cards 169 and 170): an oval table with up to 5 seats
// (avatar, title, name, level, chips, bet), the shared cards and pot in the
// middle, your two cards and hand name, and Fold, Check/Call and a Raise
// dropdown. The game comes from getGameState.php (one update every 2
// seconds, see src/api/pokerGame.js) for the lobby saved by the Lobby page;
// moves are sent to makeMove.php. When the game ends the server goes back to
// the waiting room, which shows the Game over box here.

const LOBBY = '/lobby';
const HOME = '/home';
const TURN_SECONDS = 20; // abandon branch: getGameState folds a player after 20 s
const POKER_LOBBIES = '/lobbies';
const CLOSED_MS = 3000;
// at this width and up the chat sits beside the table (PokerTable.css)
const RECONNECT_MS = 2000; // reopen the game stream after it drops
const DEFAULT_AVATAR = 'avatars/default.png';
const DEFAULT_TITLE = 'Rookie';

// Where each seat sits around the oval, in % of the table, by player count.
// Index 0 is you (bottom middle, drawn under the table instead). The top
// middle is kept free for the dealer (card 172), so no seat goes there.
const SPOTS = {
  2: [[50, 100], [84, 4]],
  3: [[50, 100], [6, 30], [94, 30]],
  4: [[50, 100], [2, 56], [16, 4], [98, 56]],
  5: [[50, 100], [4, 72], [18, 6], [82, 6], [96, 72]],
};

const SUITS = {
  S: { symbol: '♠', name: 'Spades', red: false },
  H: { symbol: '♥', name: 'Hearts', red: true },
  D: { symbol: '♦', name: 'Diamonds', red: true },
  C: { symbol: '♣', name: 'Clubs', red: false },
};
const RANK_NAMES = { J: 'Jack', Q: 'Queen', K: 'King', A: 'Ace' };
// The server writes a ten as "T" (e.g. "TH"); "10H" is accepted too. Both show as 10.
const CARD_PATTERN = /^(10|[2-9TJQKA])([SHDC])$/;

const fmt = (n) => n.toLocaleString('en-US');

// One playing card: a code like "QH" face up, null face down, '' an empty space
function PlayingCard({ card, mark }) {
  const m = typeof card === 'string' ? card.match(CARD_PATTERN) : null;
  if (card === null) return <span className="pk-card is-down" aria-label="Face-down card" />;
  if (!m) return <span className="pk-card is-empty" aria-hidden="true" />;
  const rank = m[1] === 'T' ? '10' : m[1];
  const suitCode = m[2];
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

// Avatar with a chip-count bubble, then title, name and LEVEL pill, styled
// like the Profile page
// children: shown on the avatar (your win chip)
function Who({ idBase, player, smallBlind, bigBlind, children }) {
  const pr = { title: player.title, level: getLevelInfo(player.lifetimeGains).level };
  const avatar = import.meta.env.BASE_URL + (player.avatar || DEFAULT_AVATAR);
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
        {/* how many chips they have, in a bubble under the avatar */}
        <span id={`${idBase}_chips`} className="pk-chips">
          {fmt(player.balance)}<span className="pk-sr"> chips</span>
        </span>
        {children}
      </div>
      <div className="pk-who-text">
        <div id={`${idBase}_title`} className="pk-ptitle">{pr.title || DEFAULT_TITLE}</div>
        <div id={`${idBase}_name`} className="pk-name" title={player.username}>{player.username}</div>
        <div className="pk-pills">
          <span id={`${idBase}_level`} className="pk-level">LEVEL {pr.level ?? 1}</span>
        </div>
      </div>
    </div>
  );
}

function BetChip({ id, amount }) {
  // The slot always takes room, so cards don't move when a bet appears
  return (
    <div id={id} className="pk-bet" style={amount ? undefined : { visibility: 'hidden' }}>
      {fmt(amount || 0)}
    </div>
  );
}

// Countdown ring on the avatar of the player whose turn it is: the ring
// empties and the seconds count down to the server's deadline (curr_time_left,
// counted on locally between updates). Red and pulsing for the last 5 s.
// mine: it's your turn, so the last 5 seconds tick (card 195). tickRef keeps
// the last tick across server updates (each one restarts the timer), so a
// second never ticks twice: { key: the turn, secs }.
function TurnTimer({ deadline, mine = false, tickRef, turnKey }) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, []);
  const secs = Math.max(0, Math.ceil((deadline.at - now) / 1000));
  useEffect(() => {
    if (!mine || !tickRef || secs < 1 || secs > 5) return;
    const last = tickRef.current;
    if (last && last.key === turnKey && secs >= last.secs) return;
    tickRef.current = { key: turnKey, secs };
    playPokerSound('tick');
  }, [mine, secs, tickRef, turnKey]);
  const frac = Math.min(1, Math.max(0, (deadline.at - now) / (Math.max(TURN_SECONDS, deadline.total) * 1000)));
  return (
    <>
      <span className={`pk-timer-ring${secs <= 5 ? ' is-low' : ''}`} style={{ '--frac': frac }} aria-hidden="true" />
      <span id="poker_turn_timer" className={`pk-timer${secs <= 5 ? ' is-low' : ''}`} aria-label={`${secs} seconds left`}>{secs}</span>
    </>
  );
}

function Seat({ n, player, spot, game, deadline }) {
  const [x, y] = spot;
  const id = `poker_seat_${n}`;
  const out = player.balance === 0;
  const gone = player.left; // left the game with the back arrow
  const isTurn = game.turn === player.username && !gone;
  const won = game.result?.winner === player.username;
  const status = gone ? 'Left' : out ? 'Out' : player.folded ? 'Folded' : isTurn ? 'Thinking…' : '';
  const shown = game.showdown?.[player.username];
  const cards = player.folded || out || gone ? null : (
    <div id={`${id}_cards`} className="pk-hole">
      {(shown ?? [null, null]).map((c, i) => <PlayingCard key={i} card={c} />)}
    </div>
  );
  const plate = (
    <div className="pk-plate">
      <Who idBase={id} player={player} smallBlind={game.smallBlind === player.username}
        bigBlind={game.bigBlind === player.username}>
        {isTurn && deadline && <TurnTimer key={deadline.at} deadline={deadline} />}
      </Who>
      <div id={`${id}_status`} className={`pk-status${gone ? ' is-gone' : ''}`}>{status}</div>
    </div>
  );
  const bet = <BetChip id={`${id}_bet`} amount={player.bet} />;
  const side = x < 10 ? 'is-left' : x > 90 ? 'is-right' : null; // pushed to the very edge on narrow phones
  const cls = ['pk-seat', side, y < 50 ? 'is-top' : 'is-bottom', isTurn && 'is-turn', player.folded && 'is-folded', out && 'is-out', gone && 'is-gone', won && 'is-winner']
    .filter(Boolean).join(' ');
  return (
    <div id={id} className={cls} style={{ left: `${x}%`, top: `${y}%` }}>
      {/* top seats: name first, cards and bet toward the middle; bottom seats the other way */}
      {y < 50 ? <>{plate}{cards}{bet}</> : <>{bet}{cards}{plate}</>}
    </div>
  );
}

// Raise (card 172 move bar): the bar's Raise button opens a panel above it
// with a slider from the smallest raise to all your chips, quick Min, ½ Pot,
// Pot and All-in amounts, and a button to confirm. Same rules as before:
// low is the smallest raise, max is all your chips. Esc or Cancel closes it.
function RaisePanel({ options, low, max, enabled, onRaise }) {
  const [open, setOpen] = useState(false);
  const [value, setValue] = useState(low);
  const boxRef = useRef(null);
  const sliderRef = useRef(null);

  useEffect(() => { if (!enabled) setOpen(false); }, [enabled]);
  useEffect(() => {
    if (!open) return undefined;
    sliderRef.current?.focus({ preventScroll: true });
    const onDown = (e) => { if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const amount = Math.min(max, Math.max(low, Math.round(Number(value) || low)));
  const allIn = amount >= max;
  const fill = max > low ? ((amount - low) / (max - low)) * 100 : 100;
  const confirm = () => { setOpen(false); onRaise(amount); };

  return (
    <div className="pk-raisebox" ref={boxRef}>
      <button
        type="button"
        id="poker_raise_open"
        className={`pk-btn is-raise${open ? ' is-open' : ''}`}
        aria-expanded={open}
        aria-controls="poker_raise_panel"
        disabled={!enabled}
        onClick={() => { setValue(low); setOpen((o) => !o); }}
      >
        Raise
      </button>
      {open && (
        <div id="poker_raise_panel" className="pk-raisepanel" role="dialog" aria-label="Raise">
          <div className="pk-raise-top">
            <span className="pk-raise-label">Raise to</span>
            <output id="poker_raise_amount" htmlFor="poker_raise_slider" className="pk-raise-amount">
              {allIn ? `All-in ${fmt(max)}` : fmt(amount)}
            </output>
            <button type="button" id="poker_raise_cancel" className="pk-raise-x" aria-label="Cancel" onClick={() => setOpen(false)}>×</button>
          </div>
          <input
            id="poker_raise_slider"
            ref={sliderRef}
            className="pk-slider"
            type="range"
            min={low}
            max={max}
            step="1"
            value={amount}
            disabled={max <= low}
            style={{ '--fill': `${fill}%` }}
            aria-label="Raise amount"
            aria-valuetext={`${fmt(amount)} chips`}
            onChange={(e) => setValue(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') confirm(); }}
          />
          <div className="pk-raise-ends" aria-hidden="true"><span>{fmt(low)}</span><span>{fmt(max)}</span></div>
          <div className="pk-presets">
            {options.map((o) => (
              <button key={o.key} type="button" id={`poker_raise_${o.key}`}
                className={`pk-preset${o.amount === amount ? ' is-on' : ''}`} onClick={() => setValue(o.amount)}>
                {o.label}
              </button>
            ))}
          </div>
          <div className="pk-raise-go">
            <button type="button" id="poker_raise" className="pk-btn is-raise" onClick={confirm}>
              {allIn ? `All-in ${fmt(max)}` : `Raise to ${fmt(amount)}`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// The back arrow's box. Stay has focus, so Enter doesn't leave by accident;
// Esc and clicking outside close it.
//   'confirm': a player leaving (Leave or Stay)
//   'host':    the host leaving (card 192): a warning that it ends the game
//              for everyone, then Leave & end game or Stay
function LeaveBox({ kind, leaving, error, onLeave, onClose }) {
  const firstRef = useRef(null);
  useEffect(() => { firstRef.current?.focus({ preventScroll: true }); }, [kind]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  const host = kind === 'host';
  return (
    <div className="pk-overlay" onClick={onClose}>
      <div id={host ? 'poker_host_box' : 'poker_leave_box'} className="pk-overlay-box pk-leave" role="alertdialog" aria-modal="true"
        aria-labelledby="poker_leave_title" aria-describedby="poker_leave_text" onClick={(e) => e.stopPropagation()}>
        <h2 id="poker_leave_title">{host ? "You're the host" : 'Leave the game?'}</h2>
        <p id="poker_leave_text">
          {host
            ? 'If you leave, the game ends for everyone and the lobby closes. No one wins or loses their entry cost.'
            : "You'll lose the chips you've put in."}
        </p>
        {error && <p id="poker_leave_error" className="pk-leave-error" role="alert">{error}</p>}
        <div className="pk-leave-btns">
          <button ref={firstRef} type="button" id="poker_leave_stay" className="pk-btn is-call" onClick={onClose} disabled={leaving}>Stay</button>
          <button type="button" id={host ? 'poker_host_leave' : 'poker_leave_go'} className="pk-btn is-fold" onClick={onLeave} disabled={leaving}>
            {leaving ? 'Leaving…' : host ? 'Leave & end game' : 'Leave'}
          </button>
        </div>
      </div>
    </div>
  );
}

export default function PokerTable() {
  const { loggedIn } = useAuth();
  const navigate = useNavigate();
  const [saved] = useState(loadCurrentLobby); // { lobbyId, playerId, isHost } from the Lobby page
  const [myName, setMyName] = useState(null); // your username, to find your seat
  const [raw, setRaw] = useState(null); // the newest game update from the server
  const [gameOver, setGameOver] = useState(null); // { winner } once the server goes back to the waiting room
  // The lobby was deleted: 'game' (the host left mid-game, card 192) or 'lobby'
  const [closed, setClosed] = useState(null);
  // The chat starts closed. On wide screens it slides in from the right when
  // its Chat tab is clicked; smaller screens open it above the chat bar.
  // Its "-" button closes it too (card 199).
  const [chatOpen, setChatOpen] = useState(false);
  const chatToggle = useRef(null);
  const [lastChat, setLastChat] = useState(null); // the newest chat message, for the chat bar
  // Unread messages (card 150): the new messages that came in while the
  // chat was closed. Clicking the Chat tab or bar clears the count. Muting
  // closes the chat and clears it too, and the chat doesn't count messages
  // sent during the mute.
  const [unreadCount, setUnreadCount] = useState(0);
  const [chatMuted, setChatMuted] = useState(false);
  const chatOpenNow = useRef(chatOpen);
  useEffect(() => {
    chatOpenNow.current = chatOpen;
  }, [chatOpen]);
  const onChatNew = useCallback((n) => {
    if (!chatOpenNow.current) setUnreadCount((u) => u + n);
  }, []);
  const onChatMuted = useCallback((m) => {
    setChatMuted(m);
    if (m) {
      setChatOpen(false);
      setUnreadCount(0);
    }
  }, []);
  const unread = chatOpen || chatMuted ? 0 : unreadCount;
  const [moved, setMoved] = useState(null); // { text, turnKey }: your move was sent; buttons stay off until the turn moves on
  const [notice, setNotice] = useState(''); // makeMove refused: the server's reason
  const sending = useRef(false);
  const lastRaw = useRef(null); // the update before this one, to work out what to play
  const lastTick = useRef(null); // the turn timer's last tick (see TurnTimer)
  // What the dealer is saying: the last two moves, { id, text } (card 172)
  const [says, setSays] = useState([]);
  const sayId = useRef(0);
  const sayTimer = useRef(null);
  // Tip the dealer (card 172): only an animation, it never costs real chips.
  // tip: the chip in flight { id, x, y, dx, dy } and where the -25 shows;
  // thanks: counts tips, so the dealer plays her thank-you each time
  const [tip, setTip] = useState(null);
  const [thanks, setThanks] = useState(0);
  const [tipOpen, setTipOpen] = useState(false); // the "Tip the dealer?" bubble
  const tipBoxRef = useRef(null);
  const tipTimers = useRef([]);

  useEffect(() => {
    if (!tipOpen) return undefined;
    const onDown = (e) => { if (tipBoxRef.current && !tipBoxRef.current.contains(e.target)) setTipOpen(false); };
    const onKey = (e) => { if (e.key === 'Escape') setTipOpen(false); };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [tipOpen]);

  // Adds a line to what the dealer is saying: she keeps the last two and
  // goes quiet 5 s after the last one
  const dealerSays = useCallback((text) => {
    setSays((old) => [...old, { id: ++sayId.current, text }].slice(-2));
    clearTimeout(sayTimer.current);
    sayTimer.current = setTimeout(() => setSays([]), 5000);
  }, []);
  const [win, setWin] = useState(null); // { amount, key }: you just won a hand
  const lastBalance = useRef(null); // your chips in the previous update
  const closeWin = useCallback(() => setWin(null), []);
  // Back arrow: 'confirm' (Leave or Stay), 'host' (the host can't leave), or null
  const [leaveBox, setLeaveBox] = useState(null);
  const [leaving, setLeaving] = useState(false);
  const [leaveError, setLeaveError] = useState('');
  // When the current turn runs out: { at: ms, total: s }, from curr_time_left
  const [deadline, setDeadline] = useState(null);

  // Your username (the game updates name players, not ids)
  useEffect(() => {
    if (!loggedIn || !saved) return undefined;
    let live = true;
    getProfile()
      .then((res) => { if (live) setMyName(res.profile?.username ?? null); })
      .catch(() => {});
    return () => { live = false; };
  }, [loggedIn, saved]);

  // Follow the game through getGameState.php
  useEffect(() => {
    if (!loggedIn || !saved) return undefined;
    let stopped = false;
    let stop = () => {};
    let retry = null;
    let closeTimer = null;
    let sawGame = false;
    const open = () => {
      stop = openGameStream(saved, {
        onMessage: (data) => {
          if (stopped) return;
          const kind = messageKind(data);
          if (kind === 'game') {
            sawGame = true;
            setRaw(data);
          } else if (kind === 'waiting') {
            // Back in the waiting room: the game is over (or hasn't started)
            stopped = true;
            stop();
            if (sawGame) setGameOver({ winner: data.last_winner ?? '' });
            else navigate(LOBBY, { replace: true });
          } else if (isLobbyGone(data)) {
            stopped = true;
            stop();
            clearCurrentLobby();
            setClosed(sawGame ? 'game' : 'lobby');
            closeTimer = setTimeout(() => navigate(POKER_LOBBIES, { replace: true }), CLOSED_MS);
          }
        },
        onEnd: () => {
          if (!stopped) retry = setTimeout(open, RECONNECT_MS);
        },
      });
    };
    open();
    return () => { stopped = true; stop(); clearTimeout(retry); clearTimeout(closeTimer); };
  }, [loggedIn, saved, navigate]);

  // Win pop-up: your chips only go up when you win a pot (at a showdown or
  // because everyone else folded), so a rise between two updates is a win.
  // The first update just sets the starting point.
  useEffect(() => {
    if (!raw || !myName) return;
    const mine = raw.player_states?.find((p) => p.username === myName);
    if (!mine) return;
    const balance = Number(mine.balance) || 0;
    const before = lastBalance.current;
    lastBalance.current = balance;
    if (before !== null && balance > before) setWin({ amount: balance - before, key: Date.now() });
  }, [raw, myName]);

  // Sound effects for what changed since the last update (card 195)
  useEffect(() => {
    if (!raw || messageKind(raw) !== 'game' || !myName) return;
    const before = lastRaw.current;
    lastRaw.current = raw;
    playPokerSounds(pokerSoundsFor(before, raw, myName));
    // ...and the dealer says what happened (card 172). Her bubble keeps the
    // last two lines and goes quiet 5 s after the last one.
    pokerEventsFor(before, raw, myName).map(dealerLine).filter(Boolean).forEach(dealerSays);
  }, [raw, myName, dealerSays]);
  useEffect(() => () => {
    clearTimeout(sayTimer.current);
    tipTimers.current.forEach(clearTimeout);
  }, []);

  // Turn timer: every update says how many seconds the current player has left
  useEffect(() => {
    if (!raw || messageKind(raw) !== 'game') return;
    const left = Number(raw.curr_time_left);
    if (raw.showdown || raw.curr_time_left == null || !Number.isFinite(left)) { setDeadline(null); return; }
    setDeadline({ at: Date.now() + Math.max(0, left) * 1000, total: left });
  }, [raw]);

  // Poker is for signed-in players; send everyone else to log in first
  if (!loggedIn) return <Navigate to="/login" replace />;
  // Not in a lobby (e.g. the address was typed): pick one first
  if (!saved) return <Navigate to={POKER_LOBBIES} replace />;

  if (!raw || !myName || closed) {
    return (
      <div id="poker_page" className="pk">
        <div className="pk-inner">
          {closed === 'game' ? (
            // The host left mid-game (card 192)
            <div className="pk-overlay-box pk-ended" role="status">
              <h2 id="poker_status">The host left, so the game has ended.</h2>
              <p id="poker_status_detail">No one wins or loses their entry cost. Taking you back to Poker Lobbies…</p>
            </div>
          ) : (
            <p id="poker_status" className="pk-message" role="status">
              {closed ? 'The host closed the lobby' : 'Joining the game…'}
            </p>
          )}
        </div>
      </div>
    );
  }

  const game = toTable(raw, myName);
  const me = game.players.find((p) => p.username === game.me)
    ?? { username: myName, balance: 0, bet: 0, folded: true, title: '', avatar: '', lifetimeGains: 0 };
  const others = (() => {
    const i = game.players.indexOf(me);
    return [...game.players.slice(i + 1), ...game.players.slice(0, i)];
  })();
  const spots = SPOTS[game.players.length];

  // A move counts as answered once the turn, stage or bet to match changes
  const turnKey = `${game.turn}|${game.shown.length}|${game.betNeeded}|${game.myBet}`;
  const waitingOnMove = moved && moved.turnKey === turnKey;
  const myTurn = game.turn === game.me && !game.out && !waitingOnMove && !gameOver;
  const toCall = Math.max(0, game.betNeeded - me.bet);
  const max = me.balance;
  // Smallest raise (team rule): the big blind when nothing has been bet this
  // round, otherwise 1 chip more than the current bet
  const low = Math.min(game.betNeeded > 0 ? game.betNeeded + 1 : game.blinds[1], max);
  const clamp = (v) => Math.min(max, Math.max(low, v));
  const options = [
    { key: 'min', label: 'Min', amount: low },
    { key: 'half', label: '½ Pot', amount: clamp(game.betNeeded + Math.round(game.pot / 2 / 10) * 10) },
    { key: 'pot', label: 'Pot', amount: clamp(game.betNeeded + game.pot) },
    { key: 'allin', label: 'All-in', amount: max },
  ];

  // Send a move. bet is your total for this round. A fold still sends the
  // bet to match (makeMove.php checks the bet before it looks at the fold).
  // sound: what your move sounds like, played straight away (card 195)
  const send = (folded, bet, text, sound) => {
    if (sending.current) return;
    sending.current = true;
    playPokerSound(sound);
    setNotice('');
    setMoved({ text, turnKey });
    makeMove({ lobbyId: saved.lobbyId, playerId: saved.playerId, folded, bet })
      .catch((err) => {
        setMoved(null);
        setNotice(err instanceof ApiError ? err.message : 'Your move was not sent. Try again.');
      })
      .finally(() => { sending.current = false; });
  };
  const foldBet = Math.min(Math.max(game.betNeeded, me.bet), max);

  let message = '';
  if (waitingOnMove) message = moved.text;
  else if (notice) message = notice;
  else if (game.out) message = "You're out of chips. You can keep watching.";
  else if (myTurn) message = toCall ? `Your turn: ${fmt(toCall)} to call` : 'Your turn';
  else if (game.result) message = 'Next hand starts in a moment…';
  // whose turn it is already shows on their seat (Thinking… and the timer)

  let banner = '';
  if (game.result) {
    const who = game.result.winner === game.me ? 'You win' : `${game.result.winner} wins`;
    banner = `${who} ${fmt(game.result.amount)}`;
  }

  // The server doesn't say which 5 cards won, so nothing is highlighted
  const markOf = () => undefined;
  const community = [...game.shown, ...Array(5 - game.shown.length).fill('')];
  const callText = toCall ? (toCall >= max ? `All-in ${fmt(max)}` : `Call ${fmt(toCall)}`) : 'Check';

  const iWon = gameOver?.winner === game.me;

  // The back arrow leaves the game. Players confirm and go Home
  // (abandonLobby: the game skips them). The host is warned that leaving ends
  // the game for everyone, then deleteLobby closes it (card 192); the other
  // players' tables see the lobby is gone and say the host left.
  const onBack = () => {
    if (gameOver) { navigate(LOBBY); return; }
    setLeaveError('');
    setLeaveBox(saved.isHost ? 'host' : 'confirm');
  };
  const closeLeaveBox = () => { if (!leaving) setLeaveBox(null); };

  // Tip the dealer: a chip flies from your chip bubble to her, "-25" floats
  // off your chips and she thanks you. Just for fun: nothing is sent to the
  // server and your chips don't change.
  const tipDealer = () => {
    setTipOpen(false);
    if (tip) return;
    const from = document.getElementById('poker_my_chips')?.getBoundingClientRect();
    const to = document.querySelector('.pk-dealer')?.getBoundingClientRect();
    if (!from || !to) return;
    const x = from.left + from.width / 2;
    const y = from.top + from.height / 2;
    setTip({ id: Date.now(), x, y, dx: to.left + to.width * 0.5 - x, dy: to.top + to.height * 0.62 - y });
    playPokerSound('chips');
    tipTimers.current.push(setTimeout(() => {
      setThanks((n) => n + 1);
      dealerSays('Thank you, darling! ♥');
    }, 850));
    tipTimers.current.push(setTimeout(() => setTip(null), 1500));
  };
  const leaveGame = () => {
    if (leaving) return;
    setLeaving(true);
    setLeaveError('');
    const host = leaveBox === 'host';
    const done = () => {
      clearCurrentLobby();
      navigate(HOME);
    };
    const leave = host
      ? deleteLobby({ lobbyId: saved.lobbyId })
      : abandonLobby({ lobbyId: saved.lobbyId, playerId: saved.playerId });
    leave
      .then(done)
      .catch((err) => {
        setLeaving(false);
        const msg = err instanceof ApiError ? err.message : '';
        if (host && msg === 'lobby does not exist') done(); // already gone
        else if (msg === LEAVE_REFUSED.host) setLeaveBox('host'); // the server says you're the host
        else if (msg === LEAVE_REFUSED.waiting) navigate(LOBBY);
        else setLeaveError("Couldn't leave the game. Try again.");
      });
  };

  return (
    <div id="poker_page" className="pk">
      <div className="pk-inner">
        <div className="pk-titlerow">
          <button type="button" id="poker_back" className="pk-back" onClick={onBack} aria-label="Leave the game">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <h1 id="poker_title" className="pk-heading">Poker</h1>
          <div id="poker_blinds" className="pk-blinds">Blinds {game.blinds[0]} / {game.blinds[1]}</div>
        </div>

        {/* Wide screens: the table across the top with your seat and buttons
            on its bottom rail; the chat slides in from the right edge when
            its Chat tab is clicked (card 150). Narrower screens stack them,
            and the chat opens from the chat bar. The chat's "-" closes it on
            both (card 199). */}
        <div className={`pk-layout${chatOpen ? '' : ' is-chat-closed'}`}>
        <div className="pk-main">
        <div id="poker_table" className="pk-table">
          <PokerDealer thanks={thanks} />
          {/* click the dealer to tip her (just for fun, it doesn't use your chips) */}
          <div className="pk-tipwrap" ref={tipBoxRef}>
            <button type="button" id="poker_dealer" className="pk-dealer-hit" aria-label="The dealer: tip her"
              aria-expanded={tipOpen} aria-controls="poker_tip_box" disabled={Boolean(gameOver)}
              onClick={() => setTipOpen((o) => !o)} />
            {tipOpen && (
              <div id="poker_tip_box" className="pk-tipbox" role="dialog" aria-label="Tip the dealer">
                <p>Tip the dealer? <span aria-hidden="true">♥</span></p>
                <div className="pk-tipbox-btns">
                  <button type="button" id="poker_tip" className="pk-btn is-raise" onClick={tipDealer} disabled={Boolean(tip)}>Tip 25</button>
                  <button type="button" id="poker_tip_close" className="pk-btn is-ghost" onClick={() => setTipOpen(false)}>No thanks</button>
                </div>
                <small>Just for fun: it doesn't use your chips.</small>
              </div>
            )}
          </div>
          {/* the dealer calls out every move */}
          <div id="poker_dealer_says" className={`pk-says${says.length ? ' is-on' : ''}`} role="status" aria-live="polite">
            {/* key: each new line pops the bubble again */}
            <div key={says.length ? says[says.length - 1].id : 0} className="pk-says-pop">
              <span className="pk-says-tag" aria-hidden="true">Dealer</span>
              {says.map((s, i) => (
                <p key={s.id} className={i === says.length - 1 ? 'is-new' : 'is-old'}>{s.text}</p>
              ))}
            </div>
          </div>
          <div className="pk-center">
            <div id="poker_stage" className="pk-stage">{game.stage}</div>
            {banner && <div id="poker_hand_result" className="pk-banner" role="status">{banner}</div>}
            {/* the pot above the board, where your own cards never cover it */}
            {game.pot > 0 && <div id="poker_pot" className="pk-pot">Pot: {fmt(game.pot)}</div>}
            <div id="poker_community" className="pk-community">
              {community.map((c, i) => <PlayingCard key={i} card={c} mark={markOf(c)} />)}
            </div>
          </div>
          {others.map((p, i) => <Seat key={p.username} n={i + 1} player={p} spot={spots[i + 1]} game={game} deadline={deadline} />)}
          <div className="pk-mybet"><BetChip id="poker_my_bet" amount={me.bet} /></div>
        </div>

        <div id="poker_my_cards" className="pk-mycards">
          {game.out ? null : game.myCards.map((c) => <PlayingCard key={c} card={c} mark={markOf(c)} />)}
        </div>

        </div>

        <section className={`pk-you${myTurn ? ' is-turn' : ''}`} aria-label="Your seat">
          <div className="pk-yourinfo">
            <Who idBase="poker_my" player={me} smallBlind={game.smallBlind === game.me}
              bigBlind={game.bigBlind === game.me}>
              {win && !gameOver && (
                <PokerWinPopup key={win.key} amount={win.amount} bigBlind={game.blinds[1]} onClose={closeWin} />
              )}
              {game.turn === game.me && !game.out && deadline && <TurnTimer key={deadline.at} deadline={deadline} mine tickRef={lastTick} turnKey={turnKey} />}
            </Who>
          </div>
          <div className="pk-actions">
            <div className="pk-bar-top">
              <p id="poker_message" className={`pk-message${myTurn ? ' is-turn' : ''}`} role="status">{message}</p>
            </div>
            <div className="pk-btns">
              <button type="button" id="poker_fold" className="pk-btn is-fold" disabled={!myTurn}
                onClick={() => send(true, foldBet, 'You folded.', 'fold')}>Fold</button>
              <button type="button" id="poker_call" className="pk-btn is-call" disabled={!myTurn}
                onClick={() => send(false, Math.min(game.betNeeded, max), toCall ? `You called ${fmt(Math.min(toCall, max))}.` : 'You checked.', toCall ? 'chips' : 'check')}>
                {callText}
              </button>
              {/* key: each new turn starts the slider fresh at the smallest raise */}
              <RaisePanel key={turnKey} options={options} low={low} max={max} enabled={myTurn}
                onRaise={(v) => send(false, v, v >= max ? `You went all in for ${fmt(v)}.` : `You raised to ${fmt(v)}.`, 'chips')} />
            </div>
          </div>
          {/* your hand and how strong it is (card 211), while you're in the hand:
              the bottom-right corner on wide screens, under your seat on smaller ones */}
          {!game.out && !me.folded && game.myCards.length > 0 && (
            <div className="pk-strength">
              <PokerHandStrength cards={[...game.myCards, ...game.shown]} hand={game.myHand} />
            </div>
          )}
        </section>

        <aside id="poker_chat_panel" className={`pk-side${chatOpen ? ' is-open' : ''}`} aria-label="Chat">
          <PokerChat
            lobbyId={saved.lobbyId}
            playerId={saved.playerId}
            onLatest={setLastChat}
            onNew={onChatNew}
            onMuted={onChatMuted}
            onMinimize={() => {
              setChatOpen(false);
              // keyboard players land on the chat bar that brings it back
              setTimeout(() => chatToggle.current?.focus(), 0);
            }}
          />
        </aside>
        </div>
        <GameTips gameId="poker" />

        <button
          type="button"
          id="poker_chat_toggle"
          ref={chatToggle}
          className={`pk-chat-toggle${chatOpen ? ' is-open' : ''}${unread ? ' has-unread' : ''}`}
          aria-expanded={chatOpen}
          aria-controls="poker_chat_panel"
          onClick={() => {
            setChatOpen((o) => !o);
            setUnreadCount(0);
          }}
        >
          {/* smaller screens: a bar along the bottom with the newest message;
              tap it to open every message above it */}
          <svg className="pk-chat-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M4 5h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H9l-4 3.5V17H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z" />
          </svg>
          <span className="pk-chat-last">
            {lastChat
              ? (lastChat.contents === MUTE_NOTICE
                ? <span className="pk-chat-notice">{lastChat.author} muted the chat</span>
                : <><b>{lastChat.author}:</b> {lastChat.contents}</>)
              : <span className="pk-chat-none">Chat</span>}
          </span>
          {/* wide screens: the tab on the right edge just says Chat */}
          <span className="pk-chat-label" aria-hidden="true">Chat</span>
          {unread > 0 && (
            <span id="poker_chat_unread" className="pk-chat-badge">
              {unread > 9 ? '9+' : unread}
              <span className="pk-sr"> new {unread === 1 ? 'message' : 'messages'}</span>
            </span>
          )}
          {chatMuted && <span className="pk-chat-mutedmark" aria-hidden="true">🔇</span>}
          <span className="pk-sr">{chatMuted ? ' (muted)' : ''}{chatOpen ? ' (close chat)' : ' (open chat)'}</span>
          <span className={`pk-chat-caret${chatOpen ? ' is-open' : ''}`} aria-hidden="true">▴</span>
        </button>
      </div>

      {/* the tip in flight, and the -25 off your chips (just an animation) */}
      {tip && (
        <>
          <span key={`c${tip.id}`} className="pk-tipcoin" aria-hidden="true"
            style={{ left: tip.x, top: tip.y, '--dx': `${tip.dx}px`, '--dy': `${tip.dy}px` }} />
          <span key={`m${tip.id}`} id="poker_tip_minus" className="pk-tipminus" aria-hidden="true"
            style={{ left: tip.x, top: tip.y }}>−25</span>
        </>
      )}

      {leaveBox && (
        <LeaveBox kind={leaveBox} leaving={leaving} error={leaveError} onLeave={leaveGame} onClose={closeLeaveBox} />
      )}

      {/* You won the game: the big celebration instead of the plain box */}
      {gameOver && iWon && <PokerGameWin onBack={() => navigate(LOBBY)} />}

      {gameOver && !iWon && (
        <div id="poker_gameover" className="pk-overlay" role="dialog" aria-modal="true" aria-labelledby="poker_gameover_title">
          <div className="pk-overlay-box">
            <h2 id="poker_gameover_title">{gameOver.winner} wins the game</h2>
            <p id="poker_gameover_text">You lose your entry cost. Better luck next time!</p>
            <button type="button" id="poker_gameover_back" className="pk-btn is-raise" onClick={() => navigate(LOBBY)}>
              Back to lobby
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
