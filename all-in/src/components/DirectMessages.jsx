import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ApiError } from '../api/client';
import { dmLength, getDMs, MAX_DM_LENGTH, sendDM } from '../api/friends';
import { getProfile } from '../api/profile';
import { getLevelInfo } from '../utils/level';
import { parseServerTime } from '../utils/serverTime';
import { markSeen } from '../utils/dmSeen';
import './DirectMessages.css';

// Direct messages with one friend (card 207), opened by the Message button on
// the Friends page, using card 214's getDMs.php and sendDM.php. Laid out like
// Discord: a header with the friend's name, the history with the newest at
// the bottom (a run of messages from one player within GROUP_MS shows their
// name and picture once, and each day starts with its date), and a message
// box at the bottom. Enter sends, Shift+Enter starts a new line.
// On a wide screen it sits to the right of the friends list; on a narrow one
// (phones) it covers the whole screen. The back arrow closes it either way
// (onClose). Styles: DirectMessages.css.
//
// The history reloads every RELOAD_MS while the tab is in view. A sent
// message shows greyed out until the server has it. Sends go one at a time,
// in order, since sendDM.php rewrites the whole history each time.
//
// friend: { username, avatar?, lifetimeGains? } from getFriends.php
// onClose(), onLoggedOut()

const RELOAD_MS = 3000;
const GROUP_MS = 7 * 60 * 1000;
const SHOW_COUNT_AT = 200; // the "n/250" counter shows from here on
const KEPT = 1000; // sendDM.php keeps the newest 1,000 messages
const DEFAULT_AVATAR = 'avatars/default.png';
const NOT_FRIENDS = 'user not friend';
const TOO_LONG = `This message is too long (${MAX_DM_LENGTH} characters at most)`;
const SEND_FAILED = "Couldn't send your message. Try again.";

const avatarSrc = (path) => import.meta.env.BASE_URL + (path || DEFAULT_AVATAR);
const errorOf = (err) => (err instanceof ApiError ? err.message : '');
const wide = () => window.matchMedia?.('(min-width: 860px)').matches ?? true;

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const clock = (d) => d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
const longDate = (d) => d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });

// "Today at 2:13 PM", "Yesterday at 9:05 AM" or "11/17/2026 3:30 PM"
function stamp(d) {
  const today = new Date();
  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  if (dayKey(d) === dayKey(today)) return `Today at ${clock(d)}`;
  if (dayKey(d) === dayKey(yesterday)) return `Yesterday at ${clock(d)}`;
  return `${d.toLocaleDateString('en-US')} ${clock(d)}`;
}

const sameLog = (a, b) => Array.isArray(a) && a.length === b.length && JSON.stringify(a) === JSON.stringify(b);

export default function DirectMessages({ friend, onClose, onLoggedOut }) {
  const name = friend.username;
  const [messages, setMessages] = useState(null); // null until the first load
  const [loadError, setLoadError] = useState('');
  const [gone, setGone] = useState(false); // no longer friends
  // sent from this page but not seen in a load yet: [{ id, content, at, sentAt }]
  // sentAt: when the server accepted it (null while sending)
  const [pending, setPending] = useState([]);
  const [draft, setDraft] = useState('');
  const [sendError, setSendError] = useState('');
  const [me, setMe] = useState(null); // { username, avatar } from profile.php
  const [showJump, setShowJump] = useState(false);

  const scrollRef = useRef(null);
  const inputRef = useRef(null);
  const atBottom = useRef(true); // keep the newest message in view
  const reloadNow = useRef(() => {});
  const sendChain = useRef(Promise.resolve());
  const nextId = useRef(0);
  const tell = useRef({ onLoggedOut });
  useEffect(() => { tell.current = { onLoggedOut }; });

  // The player's own name and picture, for their messages
  useEffect(() => {
    let live = true;
    getProfile()
      .then((data) => { if (live && data.profile) setMe({ username: data.profile.username, avatar: data.profile.avatar }); })
      .catch(() => {});
    return () => { live = false; };
  }, []);

  // Load the history now, then every RELOAD_MS while the tab is in view
  useEffect(() => {
    let live = true;
    let timer = null;
    let run = 0; // only the newest load may change the page

    async function load() {
      clearTimeout(timer);
      const mine = ++run;
      if (document.hidden) return; // starts again when the tab is shown
      const started = performance.now();
      try {
        const log = await getDMs(name);
        if (!live || mine !== run) return;
        setMessages((old) => (sameLog(old, log) ? old : log));
        // messages the server had accepted before this load began are in it
        setPending((old) => {
          const next = old.filter((p) => p.sentAt === null || p.sentAt > started);
          return next.length === old.length ? old : next;
        });
        setLoadError('');
      } catch (err) {
        if (!live || mine !== run) return;
        const msg = errorOf(err);
        if (msg === 'not logged in') {
          tell.current.onLoggedOut();
          return;
        }
        if (msg === NOT_FRIENDS) {
          setGone(true);
          return; // nothing more to load
        }
        setLoadError("Couldn't load messages. Trying again…");
      }
      if (live && mine === run) timer = setTimeout(load, RELOAD_MS);
    }

    const onShown = () => { if (!document.hidden) load(); };
    reloadNow.current = load;
    load();
    document.addEventListener('visibilitychange', onShown);
    return () => {
      live = false;
      clearTimeout(timer);
      reloadNow.current = () => {};
      document.removeEventListener('visibilitychange', onShown);
    };
  }, [name]);

  // What's on screen counts as seen, so no new-message card shows for it
  // (PlayerAlerts.jsx)
  useEffect(() => {
    if (me?.username && messages && !document.hidden) markSeen(me.username, name, messages);
  }, [me, messages, name]);

  // On a wide screen the message box is ready to type in (on a phone that
  // would pop the keyboard up over the history)
  useEffect(() => {
    if (wide()) inputRef.current?.focus();
  }, []);

  // The message box grows with its text, up to a few lines
  useLayoutEffect(() => {
    const box = inputRef.current;
    if (!box) return;
    box.style.height = 'auto';
    box.style.height = `${Math.min(box.scrollHeight, 168)}px`;
  }, [draft]);

  // Messages and day lines in order; a message starts a group (name, picture
  // and time) unless the one before is the same player's, the same day and
  // within GROUP_MS
  const myName = me?.username ?? (messages ?? []).find((m) => m.author !== name)?.author ?? 'You';
  const rows = useMemo(() => {
    const all = [
      ...(messages ?? []).map((m, i) => ({
        id: `dm_message_${i + 1}`,
        author: String(m.author ?? ''),
        text: String(m.content ?? ''),
        date: parseServerTime(m.timestamp),
        raw: String(m.timestamp ?? ''),
      })),
      ...pending.map((p, i) => ({
        id: `dm_pending_${i + 1}`,
        author: myName,
        text: p.content,
        date: new Date(p.at),
        raw: '',
        pending: true,
      })),
    ];
    const out = [];
    let prev = null;
    for (const m of all) {
      const day = m.date ? dayKey(m.date) : null;
      const newDay = Boolean(day) && (!prev || !prev.date || dayKey(prev.date) !== day);
      if (newDay) out.push({ type: 'day', key: `day-${m.id}`, label: longDate(m.date) });
      const head = !prev || newDay || prev.author !== m.author || !m.date || !prev.date
        || m.date - prev.date > GROUP_MS;
      out.push({ type: 'msg', ...m, mine: m.author !== name, head });
      prev = m;
    }
    return out;
  }, [messages, pending, myName, name]);

  // Stay at the newest message unless the player scrolled up to read
  useLayoutEffect(() => {
    const box = scrollRef.current;
    if (box && atBottom.current) box.scrollTop = box.scrollHeight;
  }, [rows]);

  function handleScroll() {
    const box = scrollRef.current;
    const fromBottom = box.scrollHeight - box.scrollTop - box.clientHeight;
    atBottom.current = fromBottom < 40;
    setShowJump(fromBottom > 240);
  }

  function jumpToNewest() {
    const box = scrollRef.current;
    atBottom.current = true;
    box?.scrollTo({ top: box.scrollHeight, behavior: 'smooth' });
    setShowJump(false);
  }

  const length = dmLength(draft.trim());
  const tooLong = length > MAX_DM_LENGTH;
  const canSend = !gone && length > 0 && !tooLong;

  function send(e) {
    e?.preventDefault();
    if (!canSend) return;
    const text = draft.trim();
    const id = ++nextId.current;
    setPending((old) => [...old, { id, content: text, at: Date.now(), sentAt: null }]);
    setDraft('');
    setSendError('');
    atBottom.current = true;
    // one send at a time, in order
    sendChain.current = sendChain.current.then(async () => {
      try {
        await sendDM(name, text);
        // read the clock now, before the reload below starts: inside the
        // updater it could run later than that (React may wait to apply it),
        // and the reload wouldn't count the message as arrived
        const sentAt = performance.now();
        setPending((old) => old.map((p) => (p.id === id ? { ...p, sentAt } : p)));
        reloadNow.current();
      } catch (err) {
        setPending((old) => old.filter((p) => p.id !== id));
        const msg = errorOf(err);
        if (msg === 'not logged in') {
          tell.current.onLoggedOut();
        } else if (msg === NOT_FRIENDS) {
          setGone(true);
        } else {
          setSendError(msg === 'message invalid' ? TOO_LONG : SEND_FAILED);
          // the text comes back so it can be sent again
          setDraft((cur) => (cur === '' ? text : cur));
        }
      }
    });
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      send();
    }
  }

  const level = friend.lifetimeGains == null ? null : getLevelInfo(friend.lifetimeGains).level;
  const error = tooLong ? TOO_LONG : sendError || loadError;

  return (
    <section id="dm_panel" className="dm" aria-labelledby="dm_title">
      <header className="dm-head">
        <button type="button" id="dm_back" className="dm-back" aria-label="Back to Friends" title="Back to Friends" onClick={onClose}>
          <span aria-hidden="true">←</span>
        </button>
        <img className="dm-head-avatar" src={avatarSrc(friend.avatar)} alt="" />
        <div className="dm-head-who">
          <h2 id="dm_title" className="dm-head-name" title={name}>{name}</h2>
          {level !== null && <span className="dm-head-level">Level {level}</span>}
        </div>
      </header>

      <div className="dm-scroll-wrap">
        <div id="dm_messages" ref={scrollRef} className="dm-scroll" onScroll={handleScroll} role="log" aria-live="polite" aria-label={`Messages with ${name}`}>
          {messages !== null && messages.length < KEPT && (
            <div id="dm_intro" className="dm-intro">
              <img className="dm-intro-avatar" src={avatarSrc(friend.avatar)} alt="" />
              <h3 className="dm-intro-name">{name}</h3>
              <p>This is the beginning of your direct message history with <b>{name}</b>.</p>
            </div>
          )}
          {messages !== null && messages.length >= KEPT && (
            <p id="dm_older_note" className="dm-note">Only your newest {KEPT.toLocaleString()} messages with {name} are kept.</p>
          )}
          {messages === null && !gone && !loadError && <p id="dm_loading" className="dm-note">Loading messages…</p>}

          <ol className="dm-list">
            {rows.map((r) => (r.type === 'day' ? (
              <li key={r.key} className="dm-day" role="separator"><span>{r.label}</span></li>
            ) : (
              <li
                key={r.id}
                id={r.id}
                className={`dm-msg${r.head ? ' is-head' : ''}${r.mine ? ' is-mine' : ''}${r.pending ? ' is-pending' : ''}`}
              >
                {r.head ? (
                  <img className="dm-avatar" src={avatarSrc(r.mine ? me?.avatar : friend.avatar)} alt="" />
                ) : (
                  <time className="dm-gutter-time" aria-hidden="true">{r.date ? clock(r.date) : ''}</time>
                )}
                <div className="dm-msg-body">
                  {r.head && (
                    <div className="dm-meta">
                      <span id={`${r.id}_author`} className="dm-author">{r.author}</span>
                      <time id={`${r.id}_time`} className="dm-time">{r.date ? stamp(r.date) : r.raw}</time>
                    </div>
                  )}
                  <p id={`${r.id}_text`} className="dm-text">{r.text}</p>
                </div>
              </li>
            )))}
          </ol>
        </div>

        {showJump && (
          <button type="button" id="dm_jump" className="dm-jump" onClick={jumpToNewest}>
            Jump to newest <span aria-hidden="true">↓</span>
          </button>
        )}
      </div>

      {gone ? (
        <p id="dm_gone" className="dm-gone" role="alert">
          You and <b>{name}</b> are no longer friends, so you can't send them messages.
        </p>
      ) : (
        <form className="dm-form" onSubmit={send}>
          {error && <p id="dm_error" className="dm-error" role="alert">{error}</p>}
          <div className="dm-composer">
            <label htmlFor="dm_input" className="dm-hidden">Message {name}</label>
            <textarea
              id="dm_input"
              ref={inputRef}
              className="dm-input"
              rows={1}
              maxLength={MAX_DM_LENGTH}
              placeholder={`Message @${name}`}
              autoComplete="off"
              value={draft}
              onChange={(e) => {
                setDraft(e.target.value);
                if (sendError) setSendError('');
              }}
              onKeyDown={handleKeyDown}
            />
            {length >= SHOW_COUNT_AT && (
              <span id="dm_count" className={`dm-count${tooLong ? ' is-over' : ''}`}>{length}/{MAX_DM_LENGTH}</span>
            )}
            <button type="submit" id="dm_send" className="dm-send" disabled={!canSend} aria-label="Send" title="Send">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z" fill="currentColor" /></svg>
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
