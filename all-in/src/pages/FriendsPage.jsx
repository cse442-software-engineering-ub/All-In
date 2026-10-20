import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { mockFriends, mockRequests } from '../data/mockFriends';
import { getLevelInfo } from '../utils/level';
import './FriendsPage.css';

// Friends page (card 137), opened from the Friends row on Settings. Three
// tabs: All (your friends, each with Remove, which asks first), Pending
// (requests sent to you, with Accept and Decline) and Add Friend (a username
// box). Uses sample data from src/data/mockFriends.js until card 145
// connects it, so changes last only until the page is opened again, and
// Send Friend Request only checks for an empty box.

const DEFAULT_AVATAR = 'avatars/default.png';

const TABS = ['all', 'pending', 'add'];

// A to Z, ignoring capitals
const byName = (a, b) => a.username.toLowerCase().localeCompare(b.username.toLowerCase());
const sorted = (players) => [...players].sort(byName);

function PlayerRow({ player, className = '', children }) {
  const src = import.meta.env.BASE_URL + (player.avatar || DEFAULT_AVATAR);
  return (
    <li className={`fr-row ${className}`}>
      <img className="fr-avatar" src={src} alt={`${player.username}'s avatar`} />
      <span className="fr-info">
        <span className="fr-name" title={player.username}>{player.username}</span>
        <span className="fr-level">Level {getLevelInfo(player.lifetimeGains).level}</span>
      </span>
      <span className="fr-actions">{children}</span>
    </li>
  );
}

// "Remove name from your friends?" with Remove and Cancel, so a mis-tap
// doesn't delete a friend. Esc and clicking outside the box also cancel.
function ConfirmRemove({ username, onConfirm, onCancel }) {
  const cancelRef = useRef(null);

  useEffect(() => {
    cancelRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onCancel(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="fr-backdrop" onClick={onCancel}>
      <div
        id="friends_confirm"
        className="fr-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="friends_confirm_text"
        onClick={(e) => e.stopPropagation()}
      >
        <p id="friends_confirm_text" className="fr-modal-text">
          Remove <strong>{username}</strong> from your friends?
        </p>
        <div className="fr-modal-actions">
          <button type="button" id="friends_confirm_remove" className="fr-btn fr-btn-danger" onClick={onConfirm}>
            Remove
          </button>
          <button type="button" id="friends_confirm_cancel" className="fr-btn fr-btn-ghost" onClick={onCancel} ref={cancelRef}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}

export default function FriendsPage() {
  const { loggedIn } = useAuth();
  const [tab, setTab] = useState('all');
  const [friends, setFriends] = useState(() => sorted(mockFriends));
  const [requests, setRequests] = useState(() => sorted(mockRequests));
  const [removing, setRemoving] = useState(null); // username waiting on the confirm box
  const [message, setMessage] = useState(null); // { text, error }
  const [addName, setAddName] = useState('');

  // Friends belong to an account; send logged-out visitors to log in
  if (!loggedIn) return <Navigate to="/login" replace />;

  const switchTab = (next) => {
    setTab(next);
    setMessage(null);
  };

  const accept = (player) => {
    setRequests((prev) => prev.filter((r) => r.username !== player.username));
    setFriends((prev) => sorted([...prev, player]));
    setMessage({ text: `You are now friends with ${player.username}`, error: false });
  };

  const decline = (player) => {
    setRequests((prev) => prev.filter((r) => r.username !== player.username));
    setMessage({ text: `Declined ${player.username}'s request`, error: false });
  };

  const confirmRemove = () => {
    const username = removing;
    setFriends((prev) => prev.filter((f) => f.username !== username));
    setRemoving(null);
    setMessage(null);
  };

  // Until card 145 this only checks that a username was typed
  const sendRequest = (e) => {
    e.preventDefault();
    if (addName.trim() === '') {
      setMessage({ text: 'Type a username first', error: true });
      return;
    }
    setMessage(null);
  };

  const tabLabel = {
    all: 'All',
    pending: requests.length > 0 ? `Pending (${requests.length})` : 'Pending',
    add: 'Add Friend',
  };

  return (
    <div id="friends_page" className="fr">
      <div className="fr-inner">
        <div className="fr-titlerow">
          <Link id="friends_back" to="/settings" className="fr-back" aria-label="Back to Settings">←</Link>
          <h1 id="friends_title" className="fr-title">Friends</h1>
        </div>

        <div className="fr-tabs" role="tablist" aria-label="Friends">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              role="tab"
              id={`friends_tab_${t}`}
              className={`fr-tab fr-tab--${t}`}
              aria-selected={tab === t}
              aria-controls={`friends_panel_${t}`}
              onClick={() => switchTab(t)}
            >
              {tabLabel[t]}
            </button>
          ))}
        </div>

        <p
          id="friends_message"
          className={`fr-message${message?.error ? ' is-error' : ''}`}
          role="status"
          aria-live="polite"
        >
          {message?.text}
        </p>

        {tab === 'all' && (
          <section id="friends_panel_all" role="tabpanel" aria-labelledby="friends_tab_all">
            {friends.length === 0 ? (
              <p id="friends_empty" className="fr-empty">You have no friends yet.</p>
            ) : (
              <ul id="friends_list" className="fr-list">
                {friends.map((f) => (
                  <PlayerRow key={f.username} player={f}>
                    <button type="button" className="fr-btn fr-btn-ghost fr-btn-small" onClick={() => setRemoving(f.username)}>
                      Remove
                    </button>
                  </PlayerRow>
                ))}
              </ul>
            )}
          </section>
        )}

        {tab === 'pending' && (
          <section id="friends_panel_pending" role="tabpanel" aria-labelledby="friends_tab_pending">
            {requests.length === 0 ? (
              <p id="requests_empty" className="fr-empty">No pending requests.</p>
            ) : (
              <ul id="requests_list" className="fr-list">
                {requests.map((r) => (
                  <PlayerRow key={r.username} player={r} className="fr-row--request">
                    <button type="button" className="fr-btn fr-btn-gold fr-btn-small" onClick={() => accept(r)}>
                      Accept
                    </button>
                    <button type="button" className="fr-btn fr-btn-ghost fr-btn-small" onClick={() => decline(r)}>
                      Decline
                    </button>
                  </PlayerRow>
                ))}
              </ul>
            )}
          </section>
        )}

        {tab === 'add' && (
          <section id="friends_panel_add" role="tabpanel" aria-labelledby="friends_tab_add">
            <form className="fr-add" onSubmit={sendRequest}>
              <input
                id="friends_add_input"
                type="text"
                className="fr-add-input"
                placeholder="Enter a username"
                aria-label="Username"
                autoComplete="off"
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
              />
              <button type="submit" id="friends_add_send" className="fr-btn fr-btn-gold">
                Send Friend Request
              </button>
            </form>
          </section>
        )}
      </div>

      {removing && (
        <ConfirmRemove username={removing} onConfirm={confirmRemove} onCancel={() => setRemoving(null)} />
      )}
    </div>
  );
}
