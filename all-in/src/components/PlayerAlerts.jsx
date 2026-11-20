import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/client';
import { getFriendRequests, getRecentDMs, respondFriendRequest } from '../api/friends';
import { getInvites, loadCurrentLobby, respondInvite, saveCurrentLobby } from '../api/poker';
import { markSeen, onSeenChange, seenFor, unreadStart } from '../utils/dmSeen';
import './PlayerAlerts.css';

// Invites, friend requests and new direct messages for the player, as
// gold-bordered cards just below the coin amount in the top-right corner, each
// with a check mark (yes) and an X (no). Mounted once in App.jsx, so they show
// on every page.
// - Poker lobby invites (card 209, using card 206's getInvites.php and
//   respondInvite.php): "LobbyA invited you to their poker lobby". Yes seats
//   the player and opens the Lobby page; no turns the invite down.
// - Friend requests (card 198's notification, now with answers):
//   "LobbyB sent you a friend request". Yes and no go to
//   respondFriendRequest.php, like Accept and Decline on the Friends page.
// - New direct messages (card 207): "LobbyB sent you a message" and the
//   newest one. The speech bubble opens the chat (Friends page) and the X
//   dismisses the card. Every check asks for the newest messages of each
//   chat (getRecentDMs.php), and utils/dmSeen.js remembers in this browser
//   what was already seen. No card shows for the chat that's open on the
//   Friends page.
// While logged in, all three are asked for every POLL_MS (not while the tab
// is hidden). A card stays until it is answered, or the server stops
// listing it. Nothing shows while the player is in a game (the poker table).
// Invites also wait while this tab is in a lobby, since accepting one would
// put the player in two lobbies at once.

const POLL_MS = 15000;
const GAME_PATHS = ['/poker'];
const MAX_CARDS = 4; // more than this: "and N more"
const DONE_MS = 3000; // how long a "now friends" or "no longer open" card stays

// The server's errorMsg in words
const INVITE_ERRORS = {
  'lobby is full': 'This lobby is full',
  'game in progress, not joinable': 'This game has already started',
  'insufficient funds to join lobby': "You don't have enough chips for the entry cost",
};
// these mean the invite is gone: the card says so, then goes away
const INVITE_GONE = ['lobby not found', 'No invite to this lobby', 'Already in the lobby'];
const FRIEND_GONE = ['No request from that player', 'No player has that username'];
const FAILED = "Couldn't send your answer. Try again.";

export default function PlayerAlerts() {
  const { authToken, logout } = useAuth();
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const [invites, setInvites] = useState([]); // [{ lobbyId, host, entryCost, players }]
  const [requests, setRequests] = useState([]); // [usernames]
  // the newest messages of each chat: { me, chats: [{ username, total, messages }] }
  const [dms, setDms] = useState({ me: null, chats: [] });
  const [, setSeenVersion] = useState(0); // a chat was marked seen: draw again
  // per card key ('invite:<lobbyId>' or 'friend:<username>'):
  const [busy, setBusy] = useState({}); // an answer is being sent
  const [notes, setNotes] = useState({}); // { text, kind: 'error' | 'done' } under the card
  const [hidden, setHidden] = useState(() => new Set()); // answered: hidden until the server drops it
  // short "now friends" / "no longer open" cards: [{ key, id, text }], shown
  // for DONE_MS whatever the server lists by then
  const [settled, setSettled] = useState([]);
  const sendLock = useRef(new Set()); // set at once, so a double-click answers once
  const reloadNow = useRef(() => {});

  const inGame = GAME_PATHS.includes(pathname);

  // a chat marked seen (here, on the Friends page, or in another tab)
  useEffect(() => onSeenChange(() => setSeenVersion((v) => v + 1)), []);

  // Ask for both lists now and every POLL_MS while logged in
  useEffect(() => {
    if (!authToken) {
      setInvites([]);
      setRequests([]);
      setDms({ me: null, chats: [] });
      return undefined;
    }
    let live = true;
    let timer = null;

    async function load() {
      clearTimeout(timer);
      if (!document.hidden) {
        const [inv, req, chats] = await Promise.allSettled([getInvites(), getFriendRequests(), getRecentDMs()]);
        if (!live) return;
        if (chats.status === 'fulfilled') setDms(chats.value);
        const keys = new Set();
        if (inv.status === 'fulfilled') {
          setInvites(inv.value);
          inv.value.forEach((i) => keys.add(`invite:${i.lobbyId}`));
        }
        if (req.status === 'fulfilled') {
          const names = (Array.isArray(req.value.requests) ? req.value.requests : []).map((r) => String(r.username));
          setRequests(names);
          names.forEach((n) => keys.add(`friend:${n}`));
        }
        // forget answered cards the server no longer lists, so a new invite
        // or request from the same player shows again
        if (inv.status === 'fulfilled' && req.status === 'fulfilled') {
          setHidden((old) => {
            const next = new Set([...old].filter((k) => keys.has(k)));
            return next.size === old.size ? old : next;
          });
        }
        // an expired login: the pages themselves send the player to log in
      }
      if (live) timer = setTimeout(load, POLL_MS);
    }

    reloadNow.current = load;
    load();
    return () => {
      live = false;
      clearTimeout(timer);
      reloadNow.current = () => {};
    };
  }, [authToken]);

  const setKey = (setter, key, value) => setter((old) => {
    const next = { ...old };
    if (value === undefined) delete next[key];
    else next[key] = value;
    return next;
  });

  // Swaps the card for a short message without buttons, gone after DONE_MS
  const finish = useCallback((key, id, text) => {
    setHidden((old) => new Set(old).add(key));
    setSettled((old) => [...old.filter((s) => s.key !== key), { key, id, text }]);
    setTimeout(() => setSettled((old) => old.filter((s) => s.key !== key)), DONE_MS);
  }, []);

  async function answer(key, id, send, onYes) {
    if (sendLock.current.has(key)) return;
    sendLock.current.add(key);
    setKey(setBusy, key, true);
    setKey(setNotes, key, undefined);
    try {
      const result = await send();
      onYes(result);
      reloadNow.current();
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : '';
      if (msg === 'not logged in') {
        logout();
      } else if (key.startsWith('invite:') && INVITE_GONE.includes(msg)) {
        finish(key, id, 'This invite is no longer open');
      } else if (key.startsWith('friend:') && FRIEND_GONE.includes(msg)) {
        finish(key, id, 'This request is no longer open');
      } else {
        setKey(setNotes, key, { text: INVITE_ERRORS[msg] ?? FAILED, kind: 'error' });
      }
    } finally {
      sendLock.current.delete(key);
      setKey(setBusy, key, undefined);
    }
  }

  function answerInvite(invite, id, accept) {
    const key = `invite:${invite.lobbyId}`;
    answer(key, id, () => respondInvite({ lobbyId: invite.lobbyId, accept }), (joined) => {
      setHidden((old) => new Set(old).add(key));
      if (!accept) return;
      // the same lobby details the Poker Lobbies page saves on Join
      saveCurrentLobby({ ...joined, isHost: false, host: invite.host, entryCost: invite.entryCost });
      navigate('/lobby');
    });
  }

  function answerRequest(name, id, accept) {
    const key = `friend:${name}`;
    answer(key, id, () => respondFriendRequest(name, accept), () => {
      if (accept) finish(key, id, `You and ${name} are now friends`);
      else setHidden((old) => new Set(old).add(key));
    });
  }

  if (!authToken || inGame) return null;

  // Friends with new messages, newest first (the server's order); not the
  // chat that's open. more: there may be new ones older than those sent.
  const openChat = pathname === '/friends' ? new URLSearchParams(search).get('chat') : null;
  const seen = dms.me ? seenFor(dms.me) : {};
  const unread = dms.me === null ? [] : dms.chats
    .filter((c) => c.username !== openChat)
    .map((c) => {
      const start = unreadStart(c.messages, c.username, seen[c.username]);
      return {
        name: c.username,
        log: c.messages,
        news: c.messages.slice(start).filter((m) => m.author === c.username),
        more: start === 0 && c.total > c.messages.length,
      };
    })
    .filter((c) => c.news.length > 0);

  // invites wait while this tab is in a lobby (or its Lobby page is open)
  const inLobby = pathname === '/lobby' || Boolean(loadCurrentLobby());
  const cards = [
    ...(inLobby ? [] : invites.map((inv) => ({ kind: 'invite', key: `invite:${inv.lobbyId}`, inv }))),
    ...requests.map((name) => ({ kind: 'friend', key: `friend:${name}`, name })),
    ...unread.map((chat) => ({ kind: 'message', key: `message:${chat.name}`, chat })),
  ].filter((c) => !hidden.has(c.key));
  if (cards.length === 0 && settled.length === 0) return null;

  const shown = cards.slice(0, MAX_CARDS);
  return (
    <div id="player_alerts" className="pa-tray" role="region" aria-label="Invites, friend requests and messages" aria-live="polite">
      {shown.map((c) => {
        const note = notes[c.key];
        const isBusy = Boolean(busy[c.key]);
        if (c.kind === 'invite') {
          const n = invites.indexOf(c.inv) + 1;
          const id = `alert_invite_${n}`;
          return (
            <div key={c.key} id={id} className="pa-card">
              <div className="pa-body">
                <p className="pa-text"><b>{c.inv.host}</b> invited you to their poker lobby</p>
                <p className="pa-sub">
                  Entry {c.inv.entryCost.toLocaleString()} chips
                  {c.inv.players !== null && <> · {c.inv.players} {c.inv.players === 1 ? 'player' : 'players'}</>}
                </p>
                {note && <p id={`${id}_note`} className={`pa-note is-${note.kind}`} role="alert">{note.text}</p>}
              </div>
              <div className="pa-actions">
                <button type="button" id={`${id}_yes`} className="pa-btn pa-yes" disabled={isBusy}
                  aria-label={`Join ${c.inv.host}'s lobby`} onClick={() => answerInvite(c.inv, id, true)}>✓</button>
                <button type="button" id={`${id}_no`} className="pa-btn pa-no" disabled={isBusy}
                  aria-label={`Turn down ${c.inv.host}'s invite`} onClick={() => answerInvite(c.inv, id, false)}>✕</button>
              </div>
            </div>
          );
        }
        if (c.kind === 'message') {
          const { name, log, news, more } = c.chat;
          const id = `alert_message_${unread.indexOf(c.chat) + 1}`;
          return (
            <div key={c.key} id={id} className="pa-card">
              <div className="pa-body">
                <p className="pa-text">
                  <b>{name}</b> sent you {news.length === 1 && !more ? 'a message' : `${news.length}${more ? '+' : ''} messages`}
                </p>
                <p id={`${id}_text`} className="pa-sub pa-preview">{news.at(-1).content}</p>
              </div>
              <div className="pa-actions">
                <button type="button" id={`${id}_open`} className="pa-btn pa-yes"
                  aria-label={`Open your chat with ${name}`} title="Open chat"
                  onClick={() => navigate({ pathname: '/friends', search: `?chat=${encodeURIComponent(name)}` })}>
                  <svg className="pa-icon" viewBox="0 0 24 24" aria-hidden="true">
                    <path d="M4 3h16a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H10l-5 4v-4H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" fill="currentColor" />
                  </svg>
                </button>
                <button type="button" id={`${id}_no`} className="pa-btn pa-no"
                  aria-label={`Dismiss ${name}'s message`} title="Dismiss"
                  onClick={() => markSeen(dms.me, name, log)}>✕</button>
              </div>
            </div>
          );
        }
        const n = requests.indexOf(c.name) + 1;
        const id = `alert_request_${n}`;
        return (
          <div key={c.key} id={id} className="pa-card">
            <div className="pa-body">
              <p className="pa-text"><b>{c.name}</b> sent you a friend request</p>
              {note && <p id={`${id}_note`} className={`pa-note is-${note.kind}`} role="alert">{note.text}</p>}
            </div>
            <div className="pa-actions">
              <button type="button" id={`${id}_yes`} className="pa-btn pa-yes" disabled={isBusy}
                aria-label={`Accept ${c.name}'s friend request`} onClick={() => answerRequest(c.name, id, true)}>✓</button>
              <button type="button" id={`${id}_no`} className="pa-btn pa-no" disabled={isBusy}
                aria-label={`Decline ${c.name}'s friend request`} onClick={() => answerRequest(c.name, id, false)}>✕</button>
            </div>
          </div>
        );
      })}
      {settled.map((s) => (
        <div key={`done:${s.key}`} id={s.id} className="pa-card is-settled">
          <p id={`${s.id}_note`} className="pa-note is-done" role="status">{s.text}</p>
        </div>
      ))}
      {cards.length > MAX_CARDS && (
        <p id="player_alerts_more" className="pa-more">and {cards.length - MAX_CARDS} more</p>
      )}
    </div>
  );
}
