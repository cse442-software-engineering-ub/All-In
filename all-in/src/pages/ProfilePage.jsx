import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getAvatars, getProfile, setAvatar, setUsername } from '../api/profile';
import { useAuth } from '../context/AuthContext';
import { getLevelInfo } from '../utils/level';
import Medal from '../components/Medal';
import ProfileBackdrop from '../components/ProfileBackdrop';
import './ProfilePage.css';

const DEFAULT_AVATAR = 'avatars/default.png';
// Shown when the player has no title yet (register.php saves "").
const DEFAULT_TITLE = 'Rookie';
const LOAD_ERROR = "Couldn't load your profile. Try again later.";
const AVATAR_SAVED = 'Avatar updated';
// Shown when a save fails without a message from setAvatar.php (no answer,
// or an answer that isn't JSON)
const AVATAR_NOT_SAVED = 'Avatar not saved';
const AVATAR_LOCKED = 'This avatar is locked';

// Change Username (card 227): the same limit as setUsername.php (card 228)
const MAX_USERNAME_LENGTH = 100;
const USERNAME_SAVED = 'Username updated';
// what setUsername.php's refusals say on the page
const USERNAME_ERRORS = {
  'Username taken': 'That username is taken. Try another one.',
  'Type a username first': 'Type a username first.',
  'Username too long': 'Usernames can be at most 100 characters.',
};
const USERNAME_NOT_SAVED = "Couldn't change your username. Try again.";

// Collectible IDs 1-6, each drawn as a hexagon medal (glyph names are in
// components/Medal.jsx) in its own color. how: what the medal is for and how
// to earn it, shown when the medal is pressed (card 226). The games give
// them; the rules are in api/gameLogic/collectables.php.
const COLLECTIBLES = [
  { id: 1, glyph: 'sports', color: '#6c3fd6', name: 'Sports Medal', how: 'Your first win. Win a Coin Flip or a Lucky Sevens spin to earn it.' },
  { id: 2, glyph: 'gold', color: '#c98a0b', name: 'Gold Medal', how: 'The jackpot. Spin three 7s on Lucky Sevens (1 spin in 125).' },
  { id: 3, glyph: 'ring', color: '#c2307e', name: 'Ring', how: 'Get a Blackjack: an Ace and a 10, J, Q or K as your first two cards.' },
  { id: 4, glyph: 'military', color: '#2f8a5a', name: 'Military Medal', how: 'Win 5 Coin Flips in a row.' },
  { id: 5, glyph: 'crown', color: '#8a3fd6', name: 'Crown', how: 'Win a Poker game: be the last player with chips at the table.' },
  { id: 6, glyph: 'gem', color: '#1d8fa6', name: 'Gem', how: 'Hit a single number on Roulette (a 35 to 1 bet).' },
];

function ProfilePage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  // 'loading' until profile.php answers, then 'loaded' or 'error'
  const [status, setStatus] = useState('loading');
  const [profile, setProfile] = useState(null);

  // api/avatars.json: null while loading, false if it couldn't be loaded
  const [avatars, setAvatars] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  // { text, kind: 'ok' | 'error' } under the player's name, or null
  const [avatarMsg, setAvatarMsg] = useState(null);
  // Saves go out one after another, so two quick picks reach the server in
  // order and the last pick is the one that stays saved.
  const saveQueue = useRef(Promise.resolve());
  // Only the newest pick's answer shows a message.
  const latestPick = useRef(0);

  // Change Username (card 227): the box is open while renaming is true
  const [renaming, setRenaming] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [nameError, setNameError] = useState('');
  const [savingName, setSavingName] = useState(false);

  function sendToLogin() {
    logout();
    navigate('/login', { replace: true });
  }

  useEffect(() => {
    let ignore = false;

    getProfile()
      .then((data) => {
        if (ignore) return;
        if (!data.profile || typeof data.profile !== 'object') {
          setStatus('error');
          return;
        }
        setProfile(data.profile);
        setStatus('loaded');
      })
      .catch((err) => {
        if (ignore) return;
        // Expired or missing login: drop the old token and sign in again.
        if (err.message === 'not logged in') {
          sendToLogin();
          return;
        }
        setStatus('error');
      });

    getAvatars()
      .then((list) => {
        if (!ignore) setAvatars(list);
      })
      .catch(() => {
        if (!ignore) setAvatars(false);
      });

    return () => {
      ignore = true;
    };
    // run once when the page opens
  }, []);

  function handlePick(entry, level) {
    if (level < entry.unlockLevel) {
      // stay in the menu and send nothing; setAvatar.php would refuse it anyway
      setAvatarMsg({ text: AVATAR_LOCKED, kind: 'error' });
      return;
    }

    setPickerOpen(false);
    setAvatarMsg(null);
    const pick = ++latestPick.current;

    saveQueue.current = saveQueue.current.then(() =>
      setAvatar(entry.id).then(
        () => {
          // the server has stored it, so the picture can change now
          setProfile((p) => ({ ...p, avatar: entry.image }));
          if (pick === latestPick.current) setAvatarMsg({ text: AVATAR_SAVED, kind: 'ok' });
        },
        (err) => {
          if (err instanceof ApiError && err.status === 401) {
            sendToLogin();
            return;
          }
          if (pick !== latestPick.current) return;
          // the server's own reason when it sent one, e.g. "This avatar is locked"
          const reason = err instanceof ApiError ? err.data?.errorMsg : '';
          setAvatarMsg({ text: reason || AVATAR_NOT_SAVED, kind: 'error' });
        },
      ),
    );
  }

  function startRename() {
    setPickerOpen(false);
    setAvatarMsg(null);
    setNameError('');
    setNameDraft(profile.username);
    setRenaming(true);
  }

  function cancelRename() {
    if (savingName) return;
    setRenaming(false);
    setNameError('');
  }

  function saveName(e) {
    e.preventDefault();
    if (savingName) return;
    const name = nameDraft.trim();
    if (name === '') {
      setNameError(USERNAME_ERRORS['Type a username first']);
      return;
    }
    // nothing changed: close without asking the server
    if (name === profile.username) {
      setRenaming(false);
      setNameError('');
      return;
    }
    setSavingName(true);
    setNameError('');
    setUsername(name).then(
      () => {
        setSavingName(false);
        setProfile((p) => ({ ...p, username: name }));
        setRenaming(false);
        setAvatarMsg({ text: USERNAME_SAVED, kind: 'ok' });
      },
      (err) => {
        setSavingName(false);
        if (err instanceof ApiError && err.status === 401) {
          sendToLogin();
          return;
        }
        const reason = err instanceof ApiError ? err.data?.errorMsg : '';
        setNameError(USERNAME_ERRORS[reason] || USERNAME_NOT_SAVED);
      },
    );
  }

  return (
    <div id="profile_page" className="profile">
      <ProfileBackdrop />
      <div className="profile-page">
        <div className="profile-titlerow">
          <Link to="/home" className="profile-back" aria-label="Back to Home">←</Link>
          <div>
            <h1 id="profile_heading">Profile</h1>
            <p>Manage your avatar, level, and friends</p>
          </div>
        </div>

        {status === 'error' && (
          <p id="profile_error" className="profile-error" role="alert">{LOAD_ERROR}</p>
        )}

        {status === 'loaded' && (
          <ProfileDetails
            profile={profile}
            avatars={avatars}
            pickerOpen={pickerOpen}
            onTogglePicker={() => setPickerOpen((open) => !open)}
            onClosePicker={() => setPickerOpen(false)}
            onPick={handlePick}
            avatarMsg={avatarMsg}
            rename={{
              open: renaming,
              draft: nameDraft,
              error: nameError,
              saving: savingName,
              onStart: startRename,
              onChange: setNameDraft,
              onSave: saveName,
              onCancel: cancelRename,
            }}
          />
        )}
      </div>

    </div>
  );
}

// Change Username (card 227): a box with the current name, Save and Cancel.
// Enter saves, Esc cancels. Errors from setUsername.php show under it.
function UsernameEditor({ draft, error, saving, onChange, onSave, onCancel }) {
  const input = useRef(null);
  useEffect(() => {
    input.current?.focus();
    input.current?.select();
  }, []);
  return (
    <form id="profile_username_form" className="profile-rename" onSubmit={onSave} noValidate>
      <label htmlFor="profile_username_input" className="profile-rename-label">New username</label>
      <div className="profile-rename-row">
        <input
          ref={input}
          id="profile_username_input"
          className="profile-rename-input"
          type="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={MAX_USERNAME_LENGTH}
          value={draft}
          disabled={saving}
          aria-invalid={error ? 'true' : undefined}
          aria-describedby={error ? 'profile_username_error' : undefined}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              e.preventDefault();
              onCancel();
            }
          }}
        />
        <button type="submit" id="profile_username_save" className="profile-rename-save" disabled={saving}>
          {saving ? 'Saving…' : 'Save'}
        </button>
        <button type="button" id="profile_username_cancel" className="profile-rename-cancel" onClick={onCancel} disabled={saving}>
          Cancel
        </button>
      </div>
      {error && <p id="profile_username_error" className="profile-rename-error" role="alert">{error}</p>}
    </form>
  );
}

// Everything below the page heading, drawn from profile.php's data, inside
// the gold frame: the player card on top, then Level and Friends side by
// side, then Collector Items across the whole width (stacked on phones).
function ProfileDetails({
  profile, avatars, pickerOpen, onTogglePicker, onClosePicker, onPick, avatarMsg, rename,
}) {
  const { level, xp, xpNeeded } = getLevelInfo(profile.lifetimeGains);
  const title = profile.title || DEFAULT_TITLE;
  const currentAvatar = profile.avatar || DEFAULT_AVATAR;
  const avatarSrc = import.meta.env.BASE_URL + currentAvatar;
  const owned = Array.isArray(profile.collectables) ? profile.collectables : [];
  const ownedCount = COLLECTIBLES.filter((c) => owned.includes(c.id)).length;
  // the medal whose description is open under Collector Items (card 226)
  const [medalOpen, setMedalOpen] = useState(null);

  return (
    <div className="profile-stage">
      <section className="profile-identity">
        <button
          type="button"
          id="profile_avatar_button"
          className="profile-avatar"
          aria-label="Change avatar"
          aria-haspopup="dialog"
          aria-expanded={pickerOpen}
          onClick={onTogglePicker}
        >
          <img id="profile_avatar" src={avatarSrc} alt={`${profile.username}'s avatar`} />
          <span className="profile-avatar-edit" aria-hidden="true">✎</span>
        </button>
        <div className="profile-who">
          <div id="profile_title" className="profile-title">{title}</div>
          {rename.open ? (
            <UsernameEditor {...rename} />
          ) : (
            <div className="profile-namerow">
              <div id="profile_username" className="profile-name" title={profile.username}>{profile.username}</div>
              <button
                type="button"
                id="profile_username_change"
                className="profile-name-change"
                onClick={rename.onStart}
                aria-label="Change username"
              >
                <span aria-hidden="true">✎</span> Change
              </button>
            </div>
          )}
          <div className="profile-pills">
            <span id="profile_level_badge" className="profile-pill">LEVEL {level}</span>
            <span id="profile_balance" className="profile-balance">
              <span className="profile-chip" aria-hidden="true" />
              Current balance: {profile.balance} chips
            </span>
          </div>
          <p
            id="profile_avatar_message"
            className={`profile-avatar-message${avatarMsg ? ` is-${avatarMsg.kind}` : ''}`}
            role="status"
          >
            {avatarMsg?.text}
          </p>
        </div>

        {pickerOpen && (
          <AvatarPicker
            avatars={avatars}
            level={level}
            current={currentAvatar}
            onPick={(entry) => onPick(entry, level)}
            onClose={onClosePicker}
          />
        )}
      </section>

      {/* Level and Friends side by side, Collector Items across the whole
          width under them (card 198); on phones they stack */}
      <div className="profile-cols">
        <div className="profile-col profile-col-level">
          <div className="profile-section-head">
            <span className="profile-section-icon" aria-hidden="true">⭐</span>
            <h2>Level</h2>
          </div>
          <section className="profile-card profile-levelcard">
            <div className="profile-levelbadge" aria-hidden="true">{level}</div>
            <div className="profile-levelinfo">
              <div className="profile-levelrow">
                <span id="profile_level" className="profile-level">Level {level}</span>
                <span id="profile_xp" className="profile-xp">{xp} / {xpNeeded} XP</span>
              </div>
              <div className="profile-track">
                <div className="profile-fill" style={{ width: `${(xp / xpNeeded) * 100}%` }} />
              </div>
              <div className="profile-levelnext">
                <b>{xpNeeded - xp} XP</b> to Level {level + 1}
              </div>
            </div>
          </section>
        </div>

        <div className="profile-col profile-col-collect">
          <div className="profile-section-head">
            <span className="profile-section-icon" aria-hidden="true">🏆</span>
            <h2>Collector Items</h2>
            <span id="profile_collect_count" className="profile-count">
              {ownedCount} / {COLLECTIBLES.length}
            </span>
          </div>
          <section className="profile-card profile-scrollbox">
            <div className="profile-scrollarea">
              {/* Press a medal to see what it is and how to earn it, locked
                  ones too (card 226); pressing it again closes it */}
              <div id="profile_collectibles" className="profile-medals">
                {COLLECTIBLES.map((c) => {
                  const has = owned.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      id={`profile_medal_${c.id}`}
                      type="button"
                      className={`profile-medal-btn${medalOpen === c.id ? ' is-open' : ''}`}
                      aria-expanded={medalOpen === c.id}
                      aria-controls="profile_medal_info"
                      aria-label={`${c.name}, ${has ? 'unlocked' : 'locked'}. How to earn it`}
                      title={`${c.name}: ${c.how}`}
                      onClick={() => setMedalOpen(medalOpen === c.id ? null : c.id)}
                    >
                      <Medal name={c.name} glyph={c.glyph} color={c.color} owned={has} />
                    </button>
                  );
                })}
              </div>
              <MedalInfo medal={COLLECTIBLES.find((c) => c.id === medalOpen)} owned={owned} />
            </div>
          </section>
        </div>

        <div className="profile-col profile-col-friends">
          <div className="profile-section-head">
            <span className="profile-section-icon" aria-hidden="true">👥</span>
            <h2 id="profile_friends_heading">Friends</h2>
          </div>
          {/* The Friends box (card 198) holds one link to the Friends page.
              It used to repeat the heading's icon and "Friends" label, so
              Friends showed twice (card 230). */}
          <section className="profile-card profile-scrollbox profile-settings">
            <div className="profile-scrollarea">
              <Link id="profile_friends_link" to="/friends" className="profile-row">
                <span className="profile-row-text">See your friends, requests and messages</span>
                <span className="profile-row-chevron" aria-hidden="true">›</span>
              </Link>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}

// What the pressed medal is and how to earn it, under the medals (card 226).
// Before any medal is pressed it says how to open one.
function MedalInfo({ medal, owned }) {
  return (
    <div id="profile_medal_info" className="profile-medal-info" aria-live="polite">
      {medal ? (
        <>
          <p className="profile-medal-info-name">
            {medal.name}
            <span className={`profile-medal-tag${owned.includes(medal.id) ? ' is-owned' : ''}`}>
              {owned.includes(medal.id) ? 'Unlocked' : 'Locked'}
            </span>
          </p>
          <p className="profile-medal-info-how">{medal.how}</p>
        </>
      ) : (
        <p className="profile-medal-info-hint">Tap a medal to see what it is and how to earn it.</p>
      )}
    </div>
  );
}

// The menu of avatars under the player card. Locked ones (unlockLevel above
// the player's level) show a lock and the level they open at; picking one
// only shows "This avatar is locked".
function AvatarPicker({ avatars, level, current, onPick, onClose }) {
  const panel = useRef(null);

  // close on Escape or a click anywhere outside the menu and the avatar
  useEffect(() => {
    function onKey(e) {
      if (e.key === 'Escape') onClose();
    }
    function onPointer(e) {
      if (panel.current?.contains(e.target)) return;
      if (e.target.closest?.('#profile_avatar_button')) return;
      onClose();
    }
    document.addEventListener('keydown', onKey);
    document.addEventListener('mousedown', onPointer);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('mousedown', onPointer);
    };
  }, [onClose]);

  return (
    <div id="profile_avatar_picker" className="profile-picker" role="dialog" aria-label="Choose an avatar" ref={panel}>
      <div className="profile-picker-head">
        <h2>Choose an avatar</h2>
        <button type="button" className="profile-picker-close" aria-label="Close" onClick={onClose}>×</button>
      </div>

      {avatars === null && <p className="profile-picker-note">Loading avatars...</p>}
      {avatars === false && <p className="profile-picker-note">Couldn't load avatars. Try again later.</p>}

      {Array.isArray(avatars) && (
        <ul className="profile-picker-grid">
          {avatars.map((entry) => {
            const locked = level < entry.unlockLevel;
            const chosen = entry.image === current;
            return (
              <li key={entry.id}>
                <button
                  type="button"
                  className={`profile-picker-item${locked ? ' is-locked' : ''}${chosen ? ' is-chosen' : ''}`}
                  data-avatar-id={entry.id}
                  aria-pressed={chosen}
                  aria-disabled={locked}
                  aria-label={locked ? `${entry.name}, locked until level ${entry.unlockLevel}` : entry.name}
                  onClick={() => onPick(entry)}
                >
                  <span className="profile-picker-pic">
                    <img src={import.meta.env.BASE_URL + entry.image} alt="" />
                    {locked && <span className="profile-picker-lock" aria-hidden="true">🔒</span>}
                  </span>
                  <span className="profile-picker-name">{locked ? `Level ${entry.unlockLevel}` : entry.name}</span>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default ProfilePage;
