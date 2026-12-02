import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/client';
import {
  getFriends,
  getFriendRequests,
  sendFriendRequest,
  respondFriendRequest,
  removeFriend,
} from '../api/friends';
import { getLevelInfo } from '../utils/level';
import DirectMessages from '../components/DirectMessages';
import './FriendsPage.css';

// Friends page (card 137), opened from the Friends row in Profile's Account Settings. Three
// tabs: All (your friends, each with Remove, which asks first), Pending
// (requests sent to you, with Accept and Decline) and Add Friend (a username
// box). Both lists load when the page opens and again whenever their tab is
// pressed, and every action goes to the friends endpoints (src/api/friends.js).
// A successful action changes the row on screen; a refused one shows the
// server's message and reloads that list. "not logged in" logs the player out.
//
// Card 207: each friend has a Message button that opens the chat with them
// (DirectMessages.jsx). The open chat is in the address (#/friends?chat=name),
// so a reload keeps it open and the phone's back button closes it. On a wide
// screen it sits to the right of the list, like Discord; on a phone it covers
// the whole screen. Its back arrow goes back to the list.

const DEFAULT_AVATAR = 'avatars/default.png';

const TABS = ['all', 'pending', 'add'];

// The longest username a friend request can name (card 219): the same 100
// characters sendFriendRequest.php allows, so the box can't hold a name the
// server will refuse with "Username too long"
const MAX_USERNAME_LENGTH = 100;

// where the chat sits beside the list instead of covering the screen (the
// same width as the media queries in FriendsPage.css and DirectMessages.css)
const WIDE_SCREEN = '(min-width: 860px)';

// A list from the server: 'loading' until the first reply, then 'loaded' or 'error'
const NOT_LOADED = { status: 'loading', items: [] };

// The server's errorMsg, or the page's own wording when it sent none (or
// didn't send JSON at all)
function refusalText(err, fallback) {
  const msg = err instanceof ApiError ? err.data?.errorMsg : null;
  return typeof msg === 'string' && msg.trim() !== '' ? msg : fallback;
}

const isLoggedOut = (err) => err instanceof ApiError && err.message === 'not logged in';

// A speech bubble, for the Message button
const ChatIcon = () => (
  <svg className="fr-btn-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H10l-5 4v-4H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="currentColor" />
  </svg>
);

// onClick (optional): runs when the row itself is clicked, not one of its buttons
function PlayerRow({ player, className = '', onClick, children }) {
  const src = import.meta.env.BASE_URL + (player.avatar || DEFAULT_AVATAR);
  const handleClick = onClick && ((e) => { if (!e.target.closest('button')) onClick(); });
  return (
    <li className={`fr-row ${className}`} onClick={handleClick}>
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
  const { loggedIn, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const chatWith = searchParams.get('chat'); // username of the open chat, or null
  const [tab, setTab] = useState('all');
  const [friends, setFriends] = useState(NOT_LOADED);
  const [requests, setRequests] = useState(NOT_LOADED);
  const [removing, setRemoving] = useState(null); // username waiting on the confirm box
  const [message, setMessage] = useState(null); // { text, error }
  const [addName, setAddName] = useState('');
  const [busy, setBusy] = useState(false); // an action is waiting on the server

  // Only the latest load of each list may update the page, so an older,
  // slower reply can't replace a newer one
  const friendsLoad = useRef(0);
  const requestsLoad = useRef(0);

  // Expired or missing login: drop the old token and sign in again
  const goToLogin = useCallback(() => {
    logout();
    navigate('/login', { replace: true });
  }, [logout, navigate]);

  const loadList = useCallback((fetchList, field, setList, counter) => {
    const id = ++counter.current;
    fetchList()
      .then((data) => {
        if (id !== counter.current) return;
        const items = data[field];
        // rows keep the server's order
        setList(Array.isArray(items) ? { status: 'loaded', items } : { status: 'error', items: [] });
      })
      .catch((err) => {
        if (id !== counter.current) return;
        if (isLoggedOut(err)) {
          goToLogin();
          return;
        }
        setList({ status: 'error', items: [] });
      });
  }, [goToLogin]);

  const loadFriends = useCallback(
    () => loadList(getFriends, 'friends', setFriends, friendsLoad), [loadList]);
  const loadRequests = useCallback(
    () => loadList(getFriendRequests, 'requests', setRequests, requestsLoad), [loadList]);

  // Opening a chat adds a step to the browser's history, so Back (the
  // arrow, or the phone's own) closes it; going from one chat to another
  // replaces that step
  const openChat = (username) => {
    navigate(
      { pathname: '/friends', search: `?chat=${encodeURIComponent(username)}` },
      { replace: chatWith !== null, state: chatWith !== null ? location.state : { chatOpened: true } },
    );
  };
  // On a wide screen (the chat beside the list) clicking anywhere on a
  // friend's box opens their chat, or switches to it, like Discord's list.
  // Phones keep to the Message button, so scrolling can't open a chat.
  const openChatFromRow = (username) => {
    if (username !== chatWith && window.matchMedia?.(WIDE_SCREEN).matches) openChat(username);
  };
  const chatOpenedHere = Boolean(location.state?.chatOpened);
  const closeChat = useCallback(() => {
    // opened from this page: step back; opened from a link: just drop it
    if (chatOpenedHere) navigate(-1);
    else navigate('/friends', { replace: true });
  }, [chatOpenedHere, navigate]);

  // both lists load when the page opens (the Pending tab shows the count)
  useEffect(() => {
    if (!loggedIn) return;
    loadFriends();
    loadRequests();
    // run once when the page opens
  }, []);

  // Friends belong to an account; send logged-out visitors to log in
  if (!loggedIn) return <Navigate to="/login" replace />;

  const switchTab = (next) => {
    setTab(next);
    setMessage(null);
    if (next === 'all') loadFriends();
    if (next === 'pending') loadRequests();
  };

  // Runs one action. On success onDone updates the page; on a refusal the
  // server's message (or fallback) shows in red and reload, if given, asks
  // for that list again.
  const runAction = (call, onDone, fallback, reload) => {
    setBusy(true);
    call()
      .then(onDone)
      .catch((err) => {
        if (isLoggedOut(err)) {
          goToLogin();
          return;
        }
        setMessage({ text: refusalText(err, fallback), error: true });
        if (reload) reload();
      })
      .finally(() => setBusy(false));
  };

  const withoutPlayer = (list, username) => ({
    ...list,
    items: list.items.filter((p) => p.username !== username),
  });

  const answer = (player, accept) => {
    runAction(
      () => respondFriendRequest(player.username, accept),
      () => {
        setRequests((prev) => withoutPlayer(prev, player.username));
        if (accept) {
          setFriends((prev) => (prev.status === 'loaded' ? { ...prev, items: [...prev.items, player] } : prev));
        }
        setMessage({
          text: accept ? `You are now friends with ${player.username}` : 'Request declined',
          error: false,
        });
      },
      "Couldn't answer the request",
      loadRequests,
    );
  };

  const confirmRemove = () => {
    const username = removing;
    setRemoving(null);
    runAction(
      () => removeFriend(username),
      () => {
        setFriends((prev) => withoutPlayer(prev, username));
        setMessage({ text: `${username} removed`, error: false });
        if (username === chatWith) closeChat();
      },
      'Friend not removed',
      loadFriends,
    );
  };

  const sendRequest = (e) => {
    e.preventDefault();
    const username = addName.trim();
    if (username === '') {
      setMessage({ text: 'Type a username first', error: true });
      return;
    }
    // the box keeps what was typed unless the request was sent
    runAction(
      () => sendFriendRequest(username),
      () => {
        setAddName('');
        setMessage({ text: `Friend request sent to ${username}`, error: false });
      },
      'Request not sent',
    );
  };

  const pendingCount = requests.status === 'loaded' ? requests.items.length : 0;
  const tabLabel = {
    all: 'All',
    pending: pendingCount > 0 ? `Pending (${pendingCount})` : 'Pending',
    add: 'Add Friend',
  };

  // the open chat's friend, with their picture and level once the list has them
  const chatFriend = chatWith === null ? null
    : friends.items.find((f) => f.username === chatWith) ?? { username: chatWith };

  return (
    <div id="friends_page" className={`fr${chatFriend ? ' has-chat' : ''}`}>
      <div className="fr-inner">
        <div className="fr-titlerow">
          <Link id="friends_back" to="/profile" className="fr-back" aria-label="Back to Profile">←</Link>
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
            {friends.status === 'error' && (
              <p id="friends_load_error" className="fr-empty is-error">Couldn't load your friends</p>
            )}
            {friends.status === 'loaded' && (friends.items.length === 0 ? (
              <p id="friends_empty" className="fr-empty">You have no friends yet.</p>
            ) : (
              <ul id="friends_list" className="fr-list">
                {friends.items.map((f, i) => (
                  <PlayerRow
                    key={`${i}-${f.username}`}
                    player={f}
                    className={`fr-row--friend${f.username === chatWith ? ' is-chatting' : ''}`}
                    onClick={() => openChatFromRow(f.username)}
                  >
                    <button
                      type="button"
                      id={`friends_message_${i + 1}`}
                      className="fr-btn fr-btn-gold fr-btn-small fr-btn-message"
                      aria-label={`Message ${f.username}`}
                      aria-current={f.username === chatWith ? 'true' : undefined}
                      title="Message"
                      onClick={() => openChat(f.username)}
                    >
                      <ChatIcon />
                      <span className="fr-btn-label">Message</span>
                    </button>
                    <button
                      type="button"
                      className="fr-btn fr-btn-ghost fr-btn-small"
                      disabled={busy}
                      onClick={() => setRemoving(f.username)}
                    >
                      Remove
                    </button>
                  </PlayerRow>
                ))}
              </ul>
            ))}
          </section>
        )}

        {tab === 'pending' && (
          <section id="friends_panel_pending" role="tabpanel" aria-labelledby="friends_tab_pending">
            {requests.status === 'error' && (
              <p id="friends_load_error" className="fr-empty is-error">Couldn't load your requests</p>
            )}
            {requests.status === 'loaded' && (requests.items.length === 0 ? (
              <p id="requests_empty" className="fr-empty">No pending requests.</p>
            ) : (
              <ul id="requests_list" className="fr-list">
                {requests.items.map((r, i) => (
                  <PlayerRow key={`${i}-${r.username}`} player={r} className="fr-row--request">
                    <button
                      type="button"
                      className="fr-btn fr-btn-gold fr-btn-small"
                      disabled={busy}
                      onClick={() => answer(r, true)}
                    >
                      Accept
                    </button>
                    <button
                      type="button"
                      className="fr-btn fr-btn-ghost fr-btn-small"
                      disabled={busy}
                      onClick={() => answer(r, false)}
                    >
                      Decline
                    </button>
                  </PlayerRow>
                ))}
              </ul>
            ))}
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
                maxLength={MAX_USERNAME_LENGTH}
                value={addName}
                onChange={(e) => setAddName(e.target.value)}
              />
              <button type="submit" id="friends_add_send" className="fr-btn fr-btn-gold" disabled={busy}>
                Send Friend Request
              </button>
            </form>
          </section>
        )}
      </div>

      {chatFriend && (
        <DirectMessages key={chatFriend.username} friend={chatFriend} onClose={closeChat} onLoggedOut={goToLogin} />
      )}

      {removing && (
        <ConfirmRemove username={removing} onConfirm={confirmRemove} onCancel={() => setRemoving(null)} />
      )}
    </div>
  );
}
