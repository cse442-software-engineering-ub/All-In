import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { MAX_PLAYERS, mockLobbies } from '../data/mockLobbies';
import './PokerLobbiesPage.css';

// Poker Lobbies (#/lobbies, card 163), opened from the Poker card on "Choose
// your game". A table of lobbies (host, entry cost, players out of 4, a lock
// when it needs a password) with a Join button on each row, or a disabled
// "Full" one. Join asks for the password; Host Game asks for a password and
// an entry cost. Both then open the Lobby page (#/lobby). The lobbies are the
// sample in src/data/mockLobbies.js; no server requests are made yet.

const LOBBY = '/lobby';

function LockIcon() {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" fill="currentColor" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" fill="none" stroke="currentColor" strokeWidth="2.2" />
    </svg>
  );
}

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

// Join: the lobby's password (left blank for an open lobby)
function JoinBox({ lobby, onJoin, onCancel }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const submit = () => {
    if (lobby.password !== null && password !== lobby.password) {
      setError('Wrong password');
      return;
    }
    onJoin();
  };

  return (
    <Dialog id="lobbies_join_box" title="Join Lobby" onCancel={onCancel} onSubmit={submit}>
      <p className="pl-modal-sub" title={lobby.host}>Host: <strong>{lobby.host}</strong></p>
      <label className="pl-field-label" htmlFor="lobbies_join_password">
        Password{lobby.password === null && ' (leave blank, this lobby is open)'}
      </label>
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
        <button type="submit" id="lobbies_join_go" className="pl-btn pl-btn-gold">Join</button>
        <button type="button" id="lobbies_join_cancel" className="pl-btn pl-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </Dialog>
  );
}

// Host Game: an optional password and the entry cost every player pays
function HostBox({ onCreate, onCancel }) {
  const [password, setPassword] = useState('');
  const [cost, setCost] = useState('');
  const [error, setError] = useState('');
  const inputRef = useRef(null);

  useEffect(() => { inputRef.current?.focus(); }, []);

  const submit = () => {
    const text = cost.trim();
    if (text === '') {
      setError('Enter an entry cost');
      return;
    }
    const amount = Number(text);
    if (!/^\d+$/.test(text) || amount <= 0) {
      setError('Entry cost must be a whole number above 0');
      return;
    }
    onCreate();
  };

  return (
    <Dialog id="lobbies_host_box" title="Host Game" onCancel={onCancel} onSubmit={submit}>
      <label className="pl-field-label" htmlFor="lobbies_host_password">Password (optional)</label>
      <input
        id="lobbies_host_password"
        ref={inputRef}
        type="password"
        className="pl-input"
        autoComplete="new-password"
        value={password}
        onChange={(e) => { setPassword(e.target.value); setError(''); }}
      />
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
        <button type="submit" id="lobbies_host_create" className="pl-btn pl-btn-gold">Create</button>
        <button type="button" id="lobbies_host_cancel" className="pl-btn pl-btn-ghost" onClick={onCancel}>Cancel</button>
      </div>
    </Dialog>
  );
}

export default function PokerLobbiesPage() {
  const { loggedIn } = useAuth();
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [joining, setJoining] = useState(null); // the lobby whose Join box is open
  const [hosting, setHosting] = useState(false);

  // Poker is for signed-in players; send everyone else to log in first
  if (!loggedIn) return <Navigate to="/login" replace />;

  const query = search.trim().toLowerCase();

  return (
    <div id="lobbies_page" className="pl">
      <div className="pl-inner">
        <div className="pl-titlerow">
          <Link id="lobbies_back" to="/games" className="pl-back" aria-label="Back to games">←</Link>
          <h1 id="lobbies_title" className="pl-title">Poker Lobbies</h1>
        </div>

        <section className="pl-panel" aria-labelledby="lobbies_title">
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

          <div className="pl-table-wrap">
            <table id="lobbies_table" className="pl-table">
              <thead>
                <tr>
                  <th scope="col" className="pl-col-name">Host</th>
                  <th scope="col" className="pl-col-entry">Entry</th>
                  <th scope="col" className="pl-col-players">Players</th>
                  <th scope="col" className="pl-col-lock"><span className="pl-sr">Password</span><LockIcon /></th>
                  <th scope="col" className="pl-col-action"><span className="pl-sr">Join</span></th>
                </tr>
              </thead>
              <tbody>
                {mockLobbies.map((lobby, i) => {
                  // rows are numbered from 1 in the sample's order, and keep
                  // their number while the search hides others
                  const n = i + 1;
                  if (query !== '' && !lobby.host.toLowerCase().includes(query)) return null;
                  return (
                    <tr key={lobby.id} id={`lobbies_row_${n}`} className={lobby.joinable ? '' : 'is-closed'}>
                      <td className="pl-col-name">
                        <span id={`lobbies_row_${n}_name`} className="pl-name" title={lobby.host}>{lobby.host}</span>
                        {/* on narrow phones the Entry column is hidden and shown here instead */}
                        <span className="pl-entry-under">Entry {lobby.entryCost.toLocaleString()}</span>
                      </td>
                      <td className="pl-col-entry">{lobby.entryCost.toLocaleString()}</td>
                      <td className="pl-col-players">{lobby.players}/{MAX_PLAYERS}</td>
                      <td className="pl-col-lock">
                        {lobby.password !== null && <span title="Needs a password"><LockIcon /></span>}
                      </td>
                      <td className="pl-col-action">
                        <button
                          type="button"
                          id={`lobbies_row_${n}_join`}
                          className={`pl-btn pl-btn-small ${lobby.joinable ? 'pl-btn-gold' : 'pl-btn-ghost'}`}
                          disabled={!lobby.joinable}
                          onClick={() => setJoining(lobby)}
                        >
                          {lobby.joinable ? 'Join' : 'Full'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="pl-footer">
            <button type="button" id="lobbies_host_game" className="pl-btn pl-btn-gold" onClick={() => setHosting(true)}>
              Host Game
            </button>
          </div>
        </section>
      </div>

      {joining && (
        <JoinBox lobby={joining} onJoin={() => navigate(LOBBY)} onCancel={() => setJoining(null)} />
      )}
      {hosting && (
        <HostBox onCreate={() => navigate(LOBBY)} onCancel={() => setHosting(false)} />
      )}
    </div>
  );
}
