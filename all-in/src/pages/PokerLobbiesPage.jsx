import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  MAX_PLAYERS,
  clearCurrentLobby,
  createLobby,
  getLobbies,
  getMyLobby,
  isLoggedOut,
  joinLobby,
  leaveCurrentLobby,
  loadCurrentLobby,
  lobbyErrorText,
  saveCurrentLobby,
} from '../api/poker';
import './PokerLobbiesPage.css';
import HowToPlayButton from '../components/HowToPlay.jsx';
import GameTips from '../components/GameTips.jsx'

// Poker Lobbies (#/lobbies, cards 163 and 165), opened from the Poker card on
// Home. A table of lobbies waiting for players from api/poker/getLobbies.php,
// asked for again every 2 seconds, with a Join button on each row (a disabled
// "Full" one once 5 players are in). Each row says whether the lobby is Open
// or 🔒 Closed (has_password). Joining an Open lobby goes straight in; a
// Closed one asks for its password first (joinLobby.php). Host Game picks Open
// or Closed (Closed needs a password) and an entry cost (createLobby.php; an
// open lobby is sent an empty password). Both then open the Lobby page (#/lobby) with the lobby_id
// and player_id the server returned. A player already in a lobby sees it at
// the top with "Back to lobby" and "Leave it", and can't join or host another
// until they leave. "not logged in" logs the player out.

const LOBBY = '/lobby';
const REFRESH_MS = 2000;

// A centred box over the dimmed page. Esc and clicking outside close it.
function Dialog({ id, title, onCancel, onSubmit, children }) {
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="pl-backdrop" onClick={onCancel}>
      <form
        id={id}
        className="pl-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${id}_title`}
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => { e.preventDefault(); onSubmit(); }}
        noValidate
      >
        <h2 id={`${id}_title`} className="pl-modal-title">{title}</h2>
        {children}
      </form>
    </div>
  );
}

// Join a Closed lobby: asks for its password
function JoinBox({ lobby, onJoined, onLoggedOut, onCancel }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const submit = () => {
    if (busy) return;
    if (password === '') {
      setError("Enter the lobby's password");
      return;
    }
    setBusy(true);
    setError('');
    joinLobby({ lobbyId: lobby.id, gamePassword: password })
      .then((joined) => onJoined({ ...joined, isHost: false, host: lobby.host, entryCost: lobby.entryCost }))
      .catch((err) => {
        if (isLoggedOut(err)) {
          onLoggedOut();
          return;
        }
        setError(lobbyErrorText(err, "Couldn't join the lobby. Try again."));
        setBusy(false);
      });
  };

  return (
    <Dialog id="lobbies_join_box" title="Join Lobby" onCancel={onCancel} onSubmit={submit}>
      <p className="pl-modal-sub" title={lobby.host}>Host: <strong>{lobby.host}</strong></p>
      <label className="pl-field-label" htmlFor="lobbies_join_password">Password</label>
      <input
        id="lobbies_join_password"
        ref={inputRef}
        type="password"
        className="pl-input"
        autoComplete="off"
        value={password}
        onChange={(e) => { setPassword(e.target.value); setError(''); }}
      />
      <p id="lobbies_join_error" className="pl-field-error" role="alert">{error}</p>
      <div className="pl-modal-actions">
        <button type="submit" id="lobbies_join_go" className="pl-btn pl-btn-gold" disabled={busy}>
          {busy ? 'Joining…' : 'Join'}
        </button>
        <button type="button" id="lobbies_join_cancel" className="pl-btn pl-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </Dialog>
  );
}

// Host Game: Open or Closed (Closed needs a password) and the entry cost
// every player pays
function HostBox({ onCreated, onLoggedOut, onCancel }) {
  const [closed, setClosed] = useState(false);
  const [password, setPassword] = useState('');
  const [cost, setCost] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const pickType = (isClosed) => {
    setClosed(isClosed);
    setError('');
    // Closed: go straight to the password box that just appeared
    if (isClosed) setTimeout(() => passwordRef.current?.focus(), 0);
  };

  const submit = () => {
    if (busy) return;
    if (closed && password === '') {
      setError('Enter a password for a closed lobby.');
      return;
    }
    const text = cost.trim();
    if (text === '') {
      setError('Enter an entry cost');
      return;
    }
    if (!/^\d+$/.test(text) || Number(text) <= 0) {
      setError('Entry cost must be a whole number above 0');
      return;
    }
    setBusy(true);
    setError('');
    createLobby({ gamePassword: closed ? password : '', entryCost: Number(text) })
      .then((created) => onCreated({ ...created, isHost: true, entryCost: Number(text) }))
      .catch((err) => {
        if (isLoggedOut(err)) {
          onLoggedOut();
          return;
        }
        // Already hosting one (e.g. after a reload): go back to it
        if (err.message === 'you already have a lobby, cannot make new one') {
          getMyLobby()
            .then((mine) => onCreated({ ...mine, isHost: true }))
            .catch(() => { setError(lobbyErrorText(err, "Couldn't create the lobby. Try again.")); setBusy(false); });
          return;
        }
        setError(lobbyErrorText(err, "Couldn't create the lobby. Try again."));
        setBusy(false);
      });
  };

  return (
    <Dialog id="lobbies_host_box" title="Host Game" onCancel={onCancel} onSubmit={submit}>
      <fieldset className="pl-type">
        <legend className="pl-field-label">Lobby type</legend>
        <div className="pl-type-options">
          <label className={`pl-type-option${closed ? '' : ' is-on'}`}>
            <input
              id="lobbies_host_open"
              ref={inputRef}
              type="radio"
              name="lobbies_host_type"
              checked={!closed}
              onChange={() => pickType(false)}
            />
            <span className="pl-type-name">Open</span>
            <span className="pl-type-hint">Anyone can join</span>
          </label>
          <label className={`pl-type-option${closed ? ' is-on' : ''}`}>
            <input
              id="lobbies_host_closed"
              type="radio"
              name="lobbies_host_type"
              checked={closed}
              onChange={() => pickType(true)}
            />
            <span className="pl-type-name">🔒 Closed</span>
            <span className="pl-type-hint">Password needed</span>
          </label>
        </div>
      </fieldset>
      {closed && (
        <>
          <label className="pl-field-label" htmlFor="lobbies_host_password">Password</label>
          <input
            id="lobbies_host_password"
            ref={passwordRef}
            type="password"
            className="pl-input"
            autoComplete="new-password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setError(''); }}
          />
        </>
      )}
      <label className="pl-field-label" htmlFor="lobbies_host_cost">Entry cost (chips)</label>
      <input
        id="lobbies_host_cost"
        className="pl-input"
        inputMode="numeric"
        autoComplete="off"
        value={cost}
        onChange={(e) => { setCost(e.target.value); setError(''); }}
      />
      <p id="lobbies_host_error" className="pl-field-error" role="alert">{error}</p>
      <div className="pl-modal-actions">
        <button type="submit" id="lobbies_host_create" className="pl-btn pl-btn-gold" disabled={busy}>
          {busy ? 'Creating…' : 'Create'}
        </button>
        <button type="button" id="lobbies_host_cancel" className="pl-btn pl-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </Dialog>
  );
}

export default function PokerLobbiesPage() {
  const { loggedIn, logout } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [joining, setJoining] = useState(null); // the lobby whose Join box is open
  const [hosting, setHosting] = useState(false);
  // 'loading' until the first reply; a failed refresh keeps the last list
  const [lobbies, setLobbies] = useState({ status: 'loading', items: [] });
  // The lobby this tab is already in ({ lobbyId, playerId, isHost }), if any
  const [current, setCurrent] = useState(loadCurrentLobby);
  const [leavingCurrent, setLeavingCurrent] = useState(false);
  // Joining an Open lobby straight from its row: { id } while it's sent, and
  // the server's reason if it fails
  const [quickJoin, setQuickJoin] = useState(null);
  const [quickError, setQuickError] = useState('');

  // Expired or missing login: drop the old token; the guard below then
  // opens the login page
  const goToLogin = useCallback(() => logout(), [logout]);

  // getLobbies now and every 2 seconds. A new request waits for the last one.
  useEffect(() => {
    if (!loggedIn) return undefined;
    let stopped = false;
    let waiting = false;
    const load = () => {
      if (waiting) return;
      waiting = true;
      getLobbies()
        .then((items) => { if (!stopped) setLobbies({ status: 'loaded', items }); })
        .catch((err) => {
          if (stopped) return;
          if (isLoggedOut(err)) {
            goToLogin();
            return;
          }
          setLobbies((prev) => (prev.status === 'loaded' ? prev : { status: 'error', items: [] }));
        })
        .finally(() => { waiting = false; });
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => { stopped = true; clearInterval(timer); };
  }, [loggedIn, goToLogin]);

  // A saved lobby that is no longer listed is gone, so forget it
  const currentRow = current ? lobbies.items.find((l) => l.id === current.lobbyId) : null;
  useEffect(() => {
    if (current && lobbies.status === 'loaded' && !currentRow) {
      clearCurrentLobby();
      setCurrent(null);
    }
  }, [current, currentRow, lobbies.status]);

  // Poker is for signed-in players; send everyone else to log in first
  if (!loggedIn) return <Navigate to="/login" replace />;

  const leaveCurrent = () => {
    if (leavingCurrent) return;
    setLeavingCurrent(true);
    leaveCurrentLobby(current)
      .then(() => setCurrent(null))
      .catch((err) => { if (isLoggedOut(err)) goToLogin(); })
      .finally(() => setLeavingCurrent(false));
  };

  const enterLobby = (lobby) => {
    saveCurrentLobby(lobby);
    navigate(LOBBY);
  };

  // Join: an Open lobby goes straight in; a Closed one opens the password box
  const join = (lobby) => {
    setQuickError('');
    if (lobby.closed) {
      setJoining(lobby);
      return;
    }
    if (quickJoin) return;
    setQuickJoin({ id: lobby.id });
    joinLobby({ lobbyId: lobby.id, gamePassword: '' })
      .then((joined) => enterLobby({ ...joined, isHost: false, host: lobby.host, entryCost: lobby.entryCost }))
      .catch((err) => {
        if (isLoggedOut(err)) {
          goToLogin();
          return;
        }
        setQuickError(lobbyErrorText(err, "Couldn't join the lobby. Try again."));
        setQuickJoin(null);
      });
  };

  const query = search.trim().toLowerCase();
  const shown = lobbies.items.filter((l) => query === '' || l.host.toLowerCase().includes(query));

  return (
    <div id="lobbies_page" className="pl">
      <div className="pl-inner">
        <div className="pl-titlerow">
          <Link id="lobbies_back" to="/home" className="pl-back" aria-label="Back to Home">
            <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </Link>
          <h1 id="lobbies_title" className="pl-title">Poker Lobbies</h1>
          <HowToPlayButton gameId="poker" />
        </div>

        <section className="pl-panel" aria-labelledby="lobbies_title">
          {current && (
            <div id="lobbies_current" className="pl-current" role="status">
              <span>
                {/* card 235: a long host name is cut with "…" (full name on hover) */}
                You're in {currentRow ? (
                  <strong><span id="lobbies_current_host" className="pl-inline-name" title={currentRow.host}>{currentRow.host}</span>'s lobby</strong>
                ) : 'a lobby'}.
                {' '}Leave it before joining or hosting another.
              </span>
              <span className="pl-current-actions">
                <button type="button" id="lobbies_current_back" className="pl-btn pl-btn-small pl-btn-gold" onClick={() => navigate(LOBBY)}>
                  Back to lobby
                </button>
                <button type="button" id="lobbies_current_leave" className="pl-btn pl-btn-small pl-btn-ghost" disabled={leavingCurrent} onClick={leaveCurrent}>
                  {leavingCurrent ? 'Leaving…' : 'Leave it'}
                </button>
              </span>
            </div>
          )}

          <div className="pl-toolbar">
            <label className="pl-search">
              <span className="pl-search-label">Search</span>
              <input
                id="lobbies_search"
                type="search"
                className="pl-input"
                placeholder="Host name"
                autoComplete="off"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>

          {quickError && <p id="lobbies_quick_join_error" className="pl-quick-error" role="alert">{quickError}</p>}

          <div className="pl-table-wrap">
            <table id="lobbies_table" className="pl-table">
              <thead>
                <tr>
                  <th scope="col" className="pl-col-name">Host</th>
                  <th scope="col" className="pl-col-entry">Entry</th>
                  <th scope="col" className="pl-col-players">Players</th>
                  <th scope="col" className="pl-col-action"><span className="pl-sr">Join</span></th>
                </tr>
              </thead>
              <tbody>
                {shown.map((lobby, i) => {
                  const n = i + 1; // rows are numbered from 1, top to bottom
                  const full = lobby.players !== null && lobby.players >= MAX_PLAYERS;
                  return (
                    <tr key={lobby.id} id={`lobbies_row_${n}`} className={full ? 'is-closed' : ''}>
                      <td className="pl-col-name">
                        <span id={`lobbies_row_${n}_name`} className="pl-name" title={lobby.host}>{lobby.host}</span>
                        <span id={`lobbies_row_${n}_type`} className={`pl-lobby-type ${lobby.closed ? 'is-locked' : 'is-open'}`}>
                          {lobby.closed ? '🔒 Closed' : 'Open'}
                        </span>
                        {/* on narrow phones the Entry column is hidden and shown here instead */}
                        <span className="pl-entry-under">Entry {lobby.entryCost.toLocaleString()}</span>
                      </td>
                      <td className="pl-col-entry">{lobby.entryCost.toLocaleString()}</td>
                      <td className="pl-col-players">{lobby.players ?? '—'}/{MAX_PLAYERS}</td>
                      <td className="pl-col-action">
                        <button
                          type="button"
                          id={`lobbies_row_${n}_join`}
                          className={`pl-btn pl-btn-small ${full ? 'pl-btn-ghost' : 'pl-btn-gold'}`}
                          disabled={full || Boolean(current) || Boolean(quickJoin)}
                          onClick={() => join(lobby)}
                        >
                          {full ? 'Full' : quickJoin?.id === lobby.id ? 'Joining…' : 'Join'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            {lobbies.status === 'loading' && <p id="lobbies_loading" className="pl-empty">Loading lobbies…</p>}
            {lobbies.status === 'error' && <p id="lobbies_load_error" className="pl-empty is-error">Couldn't load the lobbies. Trying again…</p>}
            {lobbies.status === 'loaded' && shown.length === 0 && (
              <p id="lobbies_empty" className="pl-empty">
                {lobbies.items.length === 0 ? 'No open lobbies yet. Host one!' : 'No lobbies match your search.'}
              </p>
            )}
          </div>

          <div className="pl-footer">
            <button type="button" id="lobbies_host_game" className="pl-btn pl-btn-gold" disabled={Boolean(current)} onClick={() => setHosting(true)}>
              Host Game
            </button>
          </div>
        </section>
        <GameTips gameId="poker" />
      </div>

      {joining && (
        <JoinBox lobby={joining} onJoined={enterLobby} onLoggedOut={goToLogin} onCancel={() => setJoining(null)} />
      )}
      {hosting && (
        <HostBox onCreated={enterLobby} onLoggedOut={goToLogin} onCancel={() => setHosting(false)} />
      )}
    </div>
  );
}
