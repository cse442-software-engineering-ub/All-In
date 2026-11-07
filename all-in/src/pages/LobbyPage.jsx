import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  MAX_PLAYERS,
  clearCurrentLobby,
  getLobbies,
  isLoggedOut,
  leaveCurrentLobby,
  loadCurrentLobby,
  lobbyErrorText,
} from '../api/poker';
import { isLobbyGone, messageKind, openGameStream, startGame } from '../api/pokerGame';
import './LobbyPage.css';

// Lobby (#/lobby, cards 164, 165 and 170): the lobby you created or joined on
// Poker Lobbies. It keeps the lobby_id and player_id the server returned
// (src/api/poker.js saves them for this tab) and asks getLobbies.php every
// 2 seconds for the host, the entry cost and how many have joined. "Leave
// Lobby" sends deleteLobby.php for the host and leaveLobby.php for anyone
// else, then goes back to Poker Lobbies.
// Card 170: the page also follows getGameState.php. A game starting moves
// everyone who was waiting here to the Poker table (#/poker); "The host
// closed the lobby" shows only when that stream says the lobby is gone (a
// lobby in a game also leaves getLobbies, so that list can't tell). Only the
// host sees "Start Game", which sends startGame.php. Coming back here during
// a game shows "Game in progress" and "Back to the game".

const POKER_LOBBIES = '/lobbies';
const POKER_TABLE = '/poker';
const REFRESH_MS = 2000;
const CLOSED_MS = 3000;
const RECONNECT_MS = 2000; // reopen the game stream after it drops

export default function LobbyPage() {
  const { loggedIn, logout } = useAuth();
  const navigate = useNavigate();
  const [saved] = useState(loadCurrentLobby); // { lobbyId, playerId, isHost }
  const [lobby, setLobby] = useState(null); // this lobby's row from getLobbies
  const [closed, setClosed] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const [inProgress, setInProgress] = useState(false); // a game was already running when this page opened
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState('');
  const leavingRef = useRef(false); // set at once, so a refresh can't call it "closed"

  const goToLogin = useCallback(() => logout(), [logout]);

  // getLobbies now and every 2 seconds, for the host, entry cost and player count
  useEffect(() => {
    if (!loggedIn || !saved) return undefined;
    let stopped = false;
    let waiting = false;
    const load = () => {
      if (waiting || leavingRef.current) return;
      waiting = true;
      getLobbies()
        .then((items) => {
          if (stopped || leavingRef.current) return;
          const mine = items.find((l) => l.id === saved.lobbyId);
          // Not listed: the game started or the lobby closed; the game
          // stream below tells which
          if (mine) setLobby(mine);
        })
        .catch((err) => {
          if (!stopped && isLoggedOut(err)) goToLogin();
          // anything else: keep what's shown and try again next time
        })
        .finally(() => { waiting = false; });
    };
    load();
    const timer = setInterval(load, REFRESH_MS);
    return () => { stopped = true; clearInterval(timer); };
  }, [loggedIn, saved, goToLogin]);

  // getGameState.php: notices the game starting and the lobby closing
  useEffect(() => {
    if (!loggedIn || !saved) return undefined;
    let stopped = false;
    let stop = () => {};
    let retry = null;
    let closeTimer = null;
    let sawWaiting = false; // a game that starts after this moves us to the table

    const lobbyClosed = () => {
      stopped = true;
      stop();
      clearCurrentLobby();
      setClosed(true);
      closeTimer = setTimeout(() => navigate(POKER_LOBBIES, { replace: true }), CLOSED_MS);
    };

    const open = () => {
      stop = openGameStream(saved, {
        onMessage: (data) => {
          if (stopped || leavingRef.current) return;
          const kind = messageKind(data);
          if (kind === 'waiting') {
            sawWaiting = true;
            setInProgress(false);
          } else if (kind === 'game') {
            if (sawWaiting) {
              stopped = true;
              stop();
              navigate(POKER_TABLE);
            } else {
              setInProgress(true);
            }
          } else if (isLobbyGone(data)) {
            lobbyClosed();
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

  const start = () => {
    if (starting) return;
    setStarting(true);
    setStartError('');
    startGame({ lobbyId: saved.lobbyId })
      .then(() => navigate(POKER_TABLE))
      .catch((err) => {
        if (isLoggedOut(err)) {
          goToLogin();
          return;
        }
        setStartError(lobbyErrorText(err, 'The game could not start. Try again.'));
        setStarting(false);
      });
  };

  // Poker is for signed-in players; send everyone else to log in first
  if (!loggedIn) return <Navigate to="/login" replace />;
  // Not in a lobby (e.g. the address was typed): pick one first
  if (!saved) return <Navigate to={POKER_LOBBIES} replace />;

  const leave = () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    // leaveCurrentLobby forgets the lobby even if the server refused (it may
    // already be gone); only an expired login stops the player going back
    leaveCurrentLobby(saved)
      .then(() => navigate(POKER_LOBBIES))
      .catch((err) => { if (isLoggedOut(err)) goToLogin(); });
  };

  const host = lobby?.host;
  // Until the first reply, the host knows they are alone
  const count = lobby?.players ?? (saved.isHost ? 1 : null);
  // Never fewer seats than players, even if the server let an extra one in
  const seats = Array.from({ length: Math.max(MAX_PLAYERS, count ?? 0) }, (_, i) => (count !== null && i < count ? i : null));

  return (
    <div id="lobby_page" className="lb">
      <div className="lb-inner">
        <h1 id="lobby_title" className="lb-title">Lobby</h1>

        <section className="lb-panel" aria-labelledby="lobby_title">
          {closed && (
            <p id="lobby_closed" className="lb-closed" role="alert">The host closed the lobby</p>
          )}

          <div className="lb-summary">
            <p id="lobby_host" className="lb-fact">Host: <strong>{host ?? '…'}</strong></p>
            <p id="lobby_players" className="lb-fact">Players: <strong>{count ?? '…'}/{MAX_PLAYERS}</strong></p>
            {lobby && <p className="lb-fact">Entry: <strong>{lobby.entryCost.toLocaleString()} chips</strong></p>}
          </div>

          <div className="lb-table-wrap">
            <table id="lobby_seats" className="lb-table">
              <thead>
                <tr>
                  <th scope="col" className="lb-col-seat">Seat</th>
                  <th scope="col" className="lb-col-player">Player</th>
                </tr>
              </thead>
              <tbody>
                {seats.map((taken, i) => (
                  <tr key={i} className={taken === null ? 'is-empty' : ''}>
                    <td className="lb-col-seat">{i + 1}</td>
                    {taken === null ? (
                      <td className="lb-col-player lb-waiting">Waiting for a player…</td>
                    ) : (
                      <td className="lb-col-player">
                        {/* getLobbies only says how many have joined, so other players
                            show as "Player" until it sends their names */}
                        <span className="lb-player">
                          <span className="lb-username" title={i === 0 ? host : undefined}>
                            {i === 0 ? host ?? '…' : 'Player'}
                          </span>
                          {i === 0 && <span className="lb-host-tag">Host</span>}
                        </span>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lb-footer">
            <button type="button" id="lobby_leave" className="lb-btn lb-btn-ghost" disabled={leaving || closed} onClick={leave}>
              {leaving ? 'Leaving…' : 'Leave Lobby'}
            </button>
            {inProgress ? (
              <>
                <p id="lobby_in_progress" className="lb-waiting-host">Game in progress</p>
                <button type="button" id="lobby_back_to_game" className="lb-btn lb-btn-gold" disabled={leaving || closed} onClick={() => navigate(POKER_TABLE)}>
                  Back to the game
                </button>
              </>
            ) : saved.isHost ? (
              <button type="button" id="lobby_start" className="lb-btn lb-btn-gold" disabled={leaving || closed || starting} onClick={start}>
                {starting ? 'Starting…' : 'Start Game'}
              </button>
            ) : (
              <p id="lobby_waiting" className="lb-waiting-host">Waiting for the host to start…</p>
            )}
          </div>
          {startError && <p id="lobby_start_error" className="lb-closed" role="alert">{startError}</p>}
        </section>
      </div>
    </div>
  );
}
