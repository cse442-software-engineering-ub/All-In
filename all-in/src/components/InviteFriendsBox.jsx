import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getFriends } from '../api/friends';
import { inviteFriend } from '../api/poker';
import { usernameInitial } from '../utils/username';

// "Invite Friends" pop-up on the Lobby page (card 209), opened by the host's
// Invite button on an empty seat. It lists the host's friends who aren't in
// the lobby yet (getFriends.php), A to Z, each with its own Invite button
// that sends inviteFriend.php (card 206). A sent invite turns the button
// into "Invited"; the friend then sees the invite and joins without the
// lobby's password. Styles: LobbyPage.css ("Invite friends"). It is drawn
// on <body> (a portal): the Lobby page is its own stacking context, so
// inside it the pop-up would sit under the site header.
//
// members: the usernames already in the lobby, left out of the list
// invited: a Set of the usernames invited from this page, kept by the
//   Lobby page so reopening the pop-up still shows them as Invited
// onInvited(username), onClose(), onLoggedOut()

// The server's errorMsg in words for the host
const INVITE_ERRORS = {
  'lobby is full': 'The lobby is full',
  'game in progress, not joinable': 'The game has already started',
  'You can only invite friends': "You're no longer friends",
  'No player has that username': 'This player no longer exists',
  'lobby not found': 'This lobby is gone',
};
const INVITE_FAILED = "Couldn't send the invite. Try again.";

const byName = (a, b) => a.localeCompare(b, undefined, { sensitivity: 'base' });

export default function InviteFriendsBox({ lobbyId, members, invited, onInvited, onClose, onLoggedOut }) {
  // { status: 'loading' | 'loaded' | 'error', names: [usernames] }
  const [friends, setFriends] = useState({ status: 'loading', names: [] });
  const [sending, setSending] = useState(() => new Set()); // usernames being invited right now
  const [errors, setErrors] = useState({}); // username -> message under their name
  // Set at once, so a fast double-click can't send the same invite twice
  const sendLock = useRef(new Set());
  const closeRef = useRef(null);

  useEffect(() => {
    let live = true;
    getFriends()
      .then((data) => {
        if (!live) return;
        const names = (Array.isArray(data.friends) ? data.friends : []).map((f) => String(f.username));
        setFriends({ status: 'loaded', names: names.sort(byName) });
      })
      .catch((err) => {
        if (!live) return;
        if (err instanceof ApiError && err.message === 'not logged in') {
          onLoggedOut();
          return;
        }
        setFriends({ status: 'error', names: [] });
      });
    return () => { live = false; };
  }, [onLoggedOut]);

  // Esc closes it; the close button gets the focus first
  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  function setBusy(name, busy) {
    setSending((old) => {
      const next = new Set(old);
      if (busy) next.add(name);
      else next.delete(name);
      return next;
    });
  }

  async function invite(name) {
    if (sendLock.current.has(name) || invited.has(name)) return;
    sendLock.current.add(name);
    setBusy(name, true);
    setErrors(({ [name]: _gone, ...rest }) => rest);
    try {
      await inviteFriend({ lobbyId, username: name });
      onInvited(name);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : '';
      if (msg === 'not logged in') {
        onLoggedOut();
        return;
      }
      if (msg === 'Already invited') {
        // invited earlier (another tab, or before a reload): same as sent
        onInvited(name);
      } else if (msg === 'Already in the lobby') {
        setErrors((old) => ({ ...old, [name]: 'Already in the lobby' }));
      } else {
        setErrors((old) => ({ ...old, [name]: INVITE_ERRORS[msg] ?? INVITE_FAILED }));
      }
    } finally {
      sendLock.current.delete(name);
      setBusy(name, false);
    }
  }

  const here = new Set(members);
  const list = friends.names.filter((n) => !here.has(n));

  return createPortal((
    <div
      className="lb-invite-backdrop"
      role="presentation"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <section id="lobby_invite_box" className="lb-invite-box" role="dialog" aria-modal="true" aria-labelledby="lobby_invite_title">
        <div className="lb-invite-head">
          <h2 id="lobby_invite_title">Invite Friends</h2>
          <button ref={closeRef} type="button" id="lobby_invite_close" className="lb-invite-x" aria-label="Close" onClick={onClose}>×</button>
        </div>
        <p className="lb-invite-note">Invited friends can join without the lobby's password.</p>

        {friends.status === 'loading' && <p id="lobby_invite_loading" className="lb-invite-empty">Loading your friends…</p>}
        {friends.status === 'error' && (
          <p id="lobby_invite_load_error" className="lb-invite-empty is-error" role="alert">Couldn't load your friends. Try again later.</p>
        )}
        {friends.status === 'loaded' && friends.names.length === 0 && (
          <p id="lobby_invite_none" className="lb-invite-empty">
            You have no friends to invite yet. Add some on the <Link to="/friends">Friends</Link> page.
          </p>
        )}
        {friends.status === 'loaded' && friends.names.length > 0 && list.length === 0 && (
          <p id="lobby_invite_all_here" className="lb-invite-empty">All your friends are already in the lobby.</p>
        )}

        {list.length > 0 && (
          <ul id="lobby_invite_list" className="lb-invite-list">
            {list.map((name, i) => {
              const n = i + 1;
              const isInvited = invited.has(name);
              const busy = sending.has(name);
              return (
                <li key={name} id={`lobby_invite_row_${n}`} className="lb-invite-row">
                  <span className="lb-badge" aria-hidden="true">{usernameInitial(name)}</span>
                  <span className="lb-invite-who">
                    <span id={`lobby_invite_row_${n}_name`} className="lb-username" title={name}>{name}</span>
                    {errors[name] && (
                      <span id={`lobby_invite_row_${n}_error`} className="lb-invite-error" role="alert">{errors[name]}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    id={`lobby_invite_row_${n}_button`}
                    className={`lb-btn lb-btn-small ${isInvited ? 'lb-btn-ghost is-invited' : 'lb-btn-gold'}`}
                    disabled={isInvited || busy}
                    aria-label={isInvited ? `${name} is invited` : `Invite ${name}`}
                    onClick={() => invite(name)}
                  >
                    {isInvited ? 'Invited ✓' : busy ? 'Inviting…' : 'Invite'}
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="lb-invite-foot">
          <button type="button" id="lobby_invite_done" className="lb-btn lb-btn-ghost" onClick={onClose}>Done</button>
        </div>
      </section>
    </div>
  ), document.body);
}
