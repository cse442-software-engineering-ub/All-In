import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { mockFriends, mockOtherPlayers } from '../data/mockFriends';
import { getLevelInfo } from '../utils/level';
import './FriendsPage.css';

// Friends page (the Friends Figma, with card 137's changes), opened from
// Home's bottom bar and the Friends row on Settings. One search box: it
// filters your friends list (and the friend requests list, once that card
// adds it), and after pressing Add Friend (like Discord's) it searches every
// player by part of their username instead, with Add for players who aren't
// friends yet. Remove asks first. Uses sample
// data from src/data/mockFriends.js, so Add and Remove only change the page
// until it's reloaded; saving them to the account is a separate card.

const MIN_SEARCH = 2; // letters needed before the Players list shows
const MESSAGE_MS = 2500; // how long "X added" / "X removed" stays

const ALL_PLAYERS = [...mockFriends, ...mockOtherPlayers];

// Round picture with the first letter of the username
function Initial({ username }) {
  return (
    <span className="fr-initial" aria-hidden="true">
      {username.charAt(0).toUpperCase()}
    </span>
  );
}

function PlayerInfo({ player }) {
  return (
    <span className="fr-info">
      <span className="fr-name">{player.username}</span>
      <span className="fr-level">Level {getLevelInfo(player.lifetimeGains).level}</span>
    </span>
  );
}

// "Remove name from your friends?" with Remove and Cancel, so a mis-tap
// doesn't delete a friend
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
  const [friends, setFriends] = useState(mockFriends);
  const [query, setQuery] = useState('');
  // false: the box filters your lists. true (Add Friend pressed): it
  // searches every player
  const [adding, setAdding] = useState(false);
  const searchRef = useRef(null);
  const [removing, setRemoving] = useState(null); // username waiting on the confirm box
  const [message, setMessage] = useState(null); // { id, text }
  const timer = useRef(null);

  useEffect(() => () => clearTimeout(timer.current), []);

  // Friends belong to an account; send logged-out visitors to log in
  if (!loggedIn) return <Navigate to="/login" replace />;

  const isFriend = (username) => friends.some((f) => f.username === username);

  const showMessage = (text) => {
    clearTimeout(timer.current);
    setMessage({ id: Date.now(), text });
    timer.current = setTimeout(() => setMessage(null), MESSAGE_MS);
  };

  const addFriend = (player) => {
    if (isFriend(player.username)) return;
    setFriends((prev) => [...prev, player]);
    showMessage(`${player.username} added`);
  };

  const confirmRemove = () => {
    const username = removing;
    setFriends((prev) => prev.filter((f) => f.username !== username));
    setRemoving(null);
    showMessage(`${username} removed`);
  };

  // any part of the username, in any case
  const matches = (username, term) => username.toLowerCase().includes(term);

  const term = query.trim().toLowerCase();
  const searching = adding && term.length >= MIN_SEARCH;
  const results = searching ? ALL_PLAYERS.filter((p) => matches(p.username, term)) : [];

  // In Add Friend mode the text is a player search, so the list shows everyone
  const shownFriends = adding ? friends : friends.filter((f) => matches(f.username, term));

  // Switching modes starts a new search in the same box
  const toggleAdding = () => {
    setAdding((open) => !open);
    setQuery('');
    searchRef.current?.focus();
  };

  return (
    <div id="friends_page" className="fr">
      <div className="fr-inner">
        <header className="fr-header">
          <Link id="friends_back" to="/home" className="fr-back">← Home</Link>
          <div className="fr-titlerow">
            <h1 id="friends_heading" className="fr-title">Friends</h1>
            <button
              type="button"
              id="friends_add_friend"
              className={`fr-btn fr-btn-small fr-add-toggle${adding ? ' is-open' : ''}`}
              aria-pressed={adding}
              onClick={toggleAdding}
            >
              Add Friend
            </button>
          </div>
          <p className="fr-subtitle">Find players and keep track of your friends.</p>
        </header>

        <div className="fr-search">
          <span className="fr-search-icon" aria-hidden="true">🔍</span>
          <input
            id="friends_search"
            ref={searchRef}
            type="search"
            className="fr-search-input"
            placeholder={adding ? 'Search players by username' : 'Search your friends'}
            aria-label={adding ? 'Search players by username' : 'Search your friends'}
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        {searching && (
          <section className="fr-section" aria-labelledby="friends_results_heading">
            <h2 id="friends_results_heading" className="fr-section-title">Players</h2>
            {results.length === 0 ? (
              <p id="friends_no_results" className="fr-empty">No players found</p>
            ) : (
              <ul id="friends_results" className="fr-list">
                {results.map((p) => (
                  <li key={p.username} className="fr-row">
                    <Initial username={p.username} />
                    <PlayerInfo player={p} />
                    {isFriend(p.username) ? (
                      <span className="fr-tag">Friend</span>
                    ) : (
                      <button
                        type="button"
                        id={`friends_add_${p.username}`}
                        className="fr-btn fr-btn-gold fr-btn-small"
                        onClick={() => addFriend(p)}
                      >
                        Add
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        )}

        <section className="fr-section" aria-labelledby="friends_list_heading">
          <h2 id="friends_list_heading" className="fr-section-title">Your friends ({friends.length})</h2>
          {friends.length === 0 ? (
            <p id="friends_empty" className="fr-empty">
              You have no friends yet. Press Add Friend to find a player.
            </p>
          ) : shownFriends.length === 0 ? (
            <p id="friends_no_match" className="fr-empty">No friends match</p>
          ) : (
            <ul id="friends_list" className="fr-list">
              {shownFriends.map((f) => (
                <li key={f.username} className="fr-row">
                  <Initial username={f.username} />
                  <PlayerInfo player={f} />
                  <button
                    type="button"
                    id={`friends_remove_${f.username}`}
                    className="fr-btn fr-btn-ghost fr-btn-small"
                    onClick={() => setRemoving(f.username)}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <p id="friends_message" className={`fr-toast${message ? ' is-visible' : ''}`} role="status" aria-live="polite">
        {message?.text}
      </p>

      {removing && (
        <ConfirmRemove username={removing} onConfirm={confirmRemove} onCancel={() => setRemoving(null)} />
      )}
    </div>
  );
}
