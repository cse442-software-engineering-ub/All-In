import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  LOBBY_GONE,
  MAX_PLAYERS,
  NOT_A_MEMBER,
  clearCurrentLobby,
  isLoggedOut,
  leaveCurrentLobby,
  loadCurrentLobby,
  lobbyErrorText,
  watchGameState,
} from '../api/poker';
import { startGame } from '../api/pokerGame';
import { getProfile } from '../api/profile';
import InviteFriendsBox from '../components/InviteFriendsBox';
import { usernameInitial } from '../utils/username';
import './LobbyPage.css';

// Lobby (#/lobby, cards 164, 165 and 170): the lobby you created or joined on
// Poker Lobbies. It keeps the lobby_id and player_id the server returned
// (src/api/poker.js saves them for this tab, with the entry cost) and follows
// the lobby through getGameState.php, which keeps sending the players' names
// (host first) and the last game's winner. "Leave Lobby" sends deleteLobby.php
// for the host and leaveLobby.php for anyone else, then goes back to Poker
// Lobbies. When getGameState says the lobby is gone, "The host closed the
// lobby" shows for 3 seconds before going back; when it says a game started,
// everyone goes to the Poker table. Only the host sees "Start Game", which
// asks startGame.php to start the game (card 170) and then opens the Poker
// table (#/poker); a refusal (e.g. "must have at least 2 lobby members")
// shows under the buttons. Everyone else waits for the host.
// Card 209: the host has an "Invite" button on each empty seat; it opens the
// Invite Friends pop-up (components/InviteFriendsBox.jsx), which sends
// invites to the host's friends through inviteFriend.php (card 206).

const POKER_LOBBIES = '/lobbies';
const POKER_TABLE = '/poker';
const RETRY_MS = 2000; // wait before following again if the stream drops
const CLOSED_MS = 3000;

export default function LobbyPage() {
  const { loggedIn, logout } = useAuth();
  const navigate = useNavigate();
  const [saved] = useState(loadCurrentLobby); // { lobbyId, playerId, isHost }
  // { members: [usernames, host first], lastWinner } from getGameState
  const [room, setRoom] = useState(null);
  const [myName, setMyName] = useState(null); // your username, for when you're the host
  const [closed, setClosed] = useState(''); // why the player is being sent back
  const [leaving, setLeaving] = useState(false);
  const [starting, setStarting] = useState(false);
  const [startError, setStartError] = useState(''); // why startGame.php refused
  const [inviteOpen, setInviteOpen] = useState(false); // the Invite Friends pop-up (card 209)
  // usernames the host invited from this page, so reopening shows them as Invited
  const [invited, setInvited] = useState(() => new Set());
  const leavingRef = useRef(false); // set at once, so a late update can't call it "closed"
  const streamRef = useRef(null); // the AbortController of the open stream

  const goToLogin = useCallback(() => logout(), [logout]);
  const closeInvite = useCallback(() => setInviteOpen(false), []);
  const markInvited = useCallback((name) => setInvited((old) => new Set(old).add(name)), []);

  // Follow this lobby through getGameState.php's stream of updates
  // If you made the lobby, you're the host: get your username to mark you
  useEffect(() => {
    if (!saved?.isHost) return undefined;
    let cancelled = false;
    getProfile()
      .then((res) => { if (!cancelled) setMyName(res.profile?.username ?? null); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [saved]);

  useEffect(() => {
    if (!loggedIn || !saved) return undefined;
    const controller = new AbortController();
    streamRef.current = controller;
    let done = false;
    let lastSeen = ''; // the stream repeats itself; only changes update the page
    let retryTimer = null;
    let closeTimer = null;

    // The lobby is over for this player: say why, then go back to the list
    const sendBack = (why) => {
      done = true;
      controller.abort();
      clearCurrentLobby();
      setClosed(why);
      closeTimer = setTimeout(() => navigate(POKER_LOBBIES, { replace: true }), CLOSED_MS);
    };

    const onUpdate = (update) => {
      if (done || leavingRef.current) return;
      if (Array.isArray(update.members)) {
        const key = JSON.stringify([update.members, update.last_winner ?? null]);
        if (key !== lastSeen) {
          lastSeen = key;
          setRoom({ members: update.members.map(String), lastWinner: update.last_winner ?? null, host: update.host ?? null });
        }
      } else if (Array.isArray(update.player_states)) {
        // the host started a game
        done = true;
        controller.abort();
        navigate(POKER_TABLE);
      } else if (LOBBY_GONE.includes(update.errorMsg)) {
        sendBack('The host closed the lobby');
      } else if (update.errorMsg === NOT_A_MEMBER) {
        sendBack("You're no longer in this lobby");
      }
    };

    const follow = () => {
      watchGameState(saved, onUpdate, controller.signal)
        .catch(() => {}) // network trouble: follow again below
        .finally(() => {
          if (!done && !controller.signal.aborted) retryTimer = setTimeout(follow, RETRY_MS);
        });
    };
    follow();

    return () => {
      done = true;
      controller.abort();
      clearTimeout(retryTimer);
      clearTimeout(closeTimer);
    };
  }, [loggedIn, saved, navigate]);

  // Poker is for signed-in players; send everyone else to log in first
  if (!loggedIn) return <Navigate to="/login" replace />;
  // Not in a lobby (e.g. the address was typed): pick one first
  if (!saved) return <Navigate to={POKER_LOBBIES} replace />;

  const leave = () => {
    if (leavingRef.current) return;
    leavingRef.current = true;
    setLeaving(true);
    streamRef.current?.abort(); // stop following before the lobby goes away
    // leaveCurrentLobby forgets the lobby even if the server refused (it may
    // already be gone); only an expired login stops the player going back
    leaveCurrentLobby(saved)
      .then(() => navigate(POKER_LOBBIES))
      .catch((err) => { if (isLoggedOut(err)) goToLogin(); });
  };

  // Host only: start the game, then open the table (the stream above moves
  // everyone else there once the game's first update arrives)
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

  // Who the host is. getGameState's member list can't be trusted for this: the
  // server keeps members in a MySQL JSON column, which re-sorts them by their
  // random player ids, so the host isn't always first (card 190 bug: the
  // player who joined showed as the host). So use, in order: the server's
  // "host" if it sends one; your own name if you made the lobby; the host
  // name saved when you joined (from the lobby list).
  const host = room?.host ?? (saved.isHost ? myName : saved.host) ?? null;
  // List the host first, then everyone else in the server's order
  const members = room?.members
    ? (host && room.members.includes(host) ? [host, ...room.members.filter((m) => m !== host)] : room.members)
    : null;
  const count = members ? members.length : null;
  // Never fewer seats than players, even if the server let an extra one in
  // Only the host can invite (inviteFriend.php refuses anyone else), and only
  // while the lobby is open and its players are known
  const canInvite = Boolean(saved.isHost && members && !closed && !leaving && !starting);
  const seats = Array.from({ length: Math.max(MAX_PLAYERS, count ?? 0) }, (_, i) => members?.[i] ?? null);

  return (
    <div id="lobby_page" className="lb">
      <div className="lb-inner">
        <h1 id="lobby_title" className="lb-title">Lobby</h1>

        <section className="lb-panel" aria-labelledby="lobby_title">
          {closed && (
            <p id="lobby_closed" className="lb-closed" role="alert">{closed}</p>
          )}

          <div className="lb-summary">
            {/* card 235: long names stay on one line, cut with "…" (full name on hover) */}
            <p id="lobby_host" className="lb-fact lb-name-line" title={host ?? undefined}>Host: <strong>{host ?? '…'}</strong></p>
            <p id="lobby_players" className="lb-fact">Players: <strong>{count ?? '…'}/{MAX_PLAYERS}</strong></p>
            {Number.isFinite(saved.entryCost) && (
              <p className="lb-fact">Entry: <strong>{saved.entryCost.toLocaleString()} chips</strong></p>
            )}
          </div>

          {room?.lastWinner && (
            <p id="lobby_last_winner" className="lb-last-winner lb-name-line" title={room.lastWinner}>Last game's winner: <strong>{room.lastWinner}</strong></p>
          )}

          <div className="lb-table-wrap">
            <table id="lobby_seats" className="lb-table">
              <thead>
                <tr>
                  <th scope="col" className="lb-col-seat">Seat</th>
                  <th scope="col" className="lb-col-player">Player</th>
                </tr>
              </thead>
              <tbody>
                {seats.map((name, i) => (
                  <tr key={i} className={name === null ? 'is-empty' : ''}>
                    <td className="lb-col-seat">{i + 1}</td>
                    {name === null ? (
                      <td className="lb-col-player lb-waiting">
                        <span className="lb-empty-seat">
                          <span>{members ? 'Waiting for a player…' : '…'}</span>
                          {canInvite && (
                            <button
                              type="button"
                              id={`lobby_seat_${i + 1}_invite`}
                              className="lb-btn lb-btn-gold lb-btn-small"
                              onClick={() => setInviteOpen(true)}
                            >
                              Invite
                            </button>
                          )}
                        </span>
                      </td>
                    ) : (
                      <td className="lb-col-player">
                        <span className="lb-player">
                          <span className="lb-badge" aria-hidden="true">{usernameInitial(name)}</span>
                          <span id={`lobby_seat_${i + 1}_name`} className="lb-username" title={name}>{name}</span>
                          {name === host && <span id={`lobby_seat_${i + 1}_host`} className="lb-host-tag">Host</span>}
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
            {saved.isHost ? (
              <button type="button" id="lobby_start" className="lb-btn lb-btn-gold" disabled={leaving || Boolean(closed) || starting} onClick={start}>
                {starting ? 'Starting…' : 'Start Game'}
              </button>
            ) : (
              <p id="lobby_waiting" className="lb-waiting-host">Waiting for the host to start…</p>
            )}
          </div>
          {startError && <p id="lobby_start_error" className="lb-closed" role="alert">{startError}</p>}
        </section>
      </div>

      {inviteOpen && canInvite && (
        <InviteFriendsBox
          lobbyId={saved.lobbyId}
          members={members}
          invited={invited}
          onInvited={markInvited}
          onClose={closeInvite}
          onLoggedOut={goToLogin}
        />
      )}
    </div>
  );
}
