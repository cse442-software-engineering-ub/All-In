import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { MAX_PLAYERS, mockLobby } from '../data/mockLobby';
import './LobbyPage.css';

// Lobby (#/lobby, card 164): the lobby you created or joined on Poker
// Lobbies. Shows the host, "Players: N/4" and a table of the 4 seats (empty
// ones wait for a player), "Start Game" to the Poker table (#/poker, card
// 169) and "Leave Lobby" back to Poker Lobbies (#/lobbies). The lobby is the
// sample in src/data/mockLobby.js; no server requests are made yet.

const POKER_LOBBIES = '/lobbies';
const POKER_TABLE = '/poker';

export default function LobbyPage() {
  const { loggedIn } = useAuth();
  const navigate = useNavigate();

  // Poker is for signed-in players; send everyone else to log in first
  if (!loggedIn) return <Navigate to="/login" replace />;

  const { host, entryCost, players } = mockLobby;
  const seats = Array.from({ length: MAX_PLAYERS }, (_, i) => players[i] ?? null);

  return (
    <div id="lobby_page" className="lb">
      <div className="lb-inner">
        <h1 id="lobby_title" className="lb-title">Lobby</h1>

        <section className="lb-panel" aria-labelledby="lobby_title">
          <div className="lb-summary">
            <p id="lobby_host" className="lb-fact">Host: <strong>{host}</strong></p>
            <p id="lobby_players" className="lb-fact">Players: <strong>{players.length}/{MAX_PLAYERS}</strong></p>
            <p className="lb-fact">Entry: <strong>{entryCost.toLocaleString()} chips</strong></p>
          </div>

          <div className="lb-table-wrap">
            <table id="lobby_seats" className="lb-table">
              <thead>
                <tr>
                  <th scope="col" className="lb-col-seat">Seat</th>
                  <th scope="col" className="lb-col-player">Player</th>
                  <th scope="col" className="lb-col-level">Level</th>
                </tr>
              </thead>
              <tbody>
                {seats.map((p, i) => (
                  <tr key={i} className={p ? '' : 'is-empty'}>
                    <td className="lb-col-seat">{i + 1}</td>
                    {p ? (
                      <>
                        <td className="lb-col-player">
                          <span className="lb-player">
                            <img className="lb-avatar" src={import.meta.env.BASE_URL + p.avatar} alt="" />
                            <span className="lb-username" title={p.username}>{p.username}</span>
                            {p.username === host && <span className="lb-host-tag">Host</span>}
                          </span>
                        </td>
                        <td className="lb-col-level">Level {p.level}</td>
                      </>
                    ) : (
                      <>
                        <td className="lb-col-player lb-waiting">Waiting for a player…</td>
                        <td className="lb-col-level">—</td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="lb-footer">
            <button type="button" id="lobby_leave" className="lb-btn lb-btn-ghost" onClick={() => navigate(POKER_LOBBIES)}>
              Leave Lobby
            </button>
            <button type="button" id="lobby_start" className="lb-btn lb-btn-gold" onClick={() => navigate(POKER_TABLE)}>
              Start Game
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}
