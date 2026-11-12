import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ApiError } from '../api/client';
import { getAvatars, getProfile, setAvatar } from '../api/profile';
import { useAuth } from '../context/AuthContext';
import { getLevelInfo } from '../utils/level';
import Medal from '../components/Medal';
import ProfileBackdrop from '../components/ProfileBackdrop';
import SoundSettings from '../components/SoundSettings';
import ChangePasswordModal from '../components/ChangePasswordModal';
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

// Collectible IDs 1-6, each drawn as a hexagon medal (glyph names are in
// components/Medal.jsx) in its own color.
const COLLECTIBLES = [
  { id: 1, glyph: 'sports', color: '#6c3fd6', name: 'Sports Medal' },
  { id: 2, glyph: 'gold', color: '#c98a0b', name: 'Gold Medal' },
  { id: 3, glyph: 'ring', color: '#c2307e', name: 'Ring' },
  { id: 4, glyph: 'military', color: '#2f8a5a', name: 'Military Medal' },
  { id: 5, glyph: 'crown', color: '#8a3fd6', name: 'Crown' },
  { id: 6, glyph: 'gem', color: '#1d8fa6', name: 'Gem' },
];

// Account Settings: Change Password opens a pop-up (card 184), Friends is a
// link, and the sound settings come below them (card 181).
const SETTINGS_LINKS = [
  { icon: '👥', label: 'Friends', to: '/friends' },
];

function ProfilePage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  // 'loading' until profile.php answers, then 'loaded' or 'error'
  const [status, setStatus] = useState('loading');
  // the Change Password pop-up (card 184)
  const [passwordOpen, setPasswordOpen] = useState(false);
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

  return (
    <div id="profile_page" className="profile">
      <ProfileBackdrop />
      <div className="profile-page">
        <div className="profile-titlerow">
          <Link to="/home" className="profile-back" aria-label="Back to Home">←</Link>
          <div>
            <h1 id="profile_heading">Profile</h1>
            <p>Manage your avatar, level, and account</p>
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
            onNotLoggedIn={sendToLogin}
            onChangePassword={() => setPasswordOpen(true)}
            onLogOut={() => {
              // Drop the saved login and go to the landing page (Story 12)
              logout();
              navigate('/', { replace: true });
            }}
          />
        )}
      </div>

      {passwordOpen && (
        <ChangePasswordModal
          onClose={() => setPasswordOpen(false)}
          onLoggedOut={sendToLogin}
          onDone={() => {
            // The server ended this login, so drop it and ask for the new
            // password on the login page
            navigate('/login', { replace: true, state: { passwordReset: true } });
            logout();
          }}
        />
      )}
    </div>
  );
}

// Everything below the page heading, drawn from profile.php's data, inside
// the gold frame: the player card on top, then Level and Collector Items on
// the left and Account Settings on the right (stacked on phones).
function ProfileDetails({
  profile, avatars, pickerOpen, onTogglePicker, onClosePicker, onPick, avatarMsg,
  onNotLoggedIn, onChangePassword, onLogOut,
}) {
  const { level, xp, xpNeeded } = getLevelInfo(profile.lifetimeGains);
  const title = profile.title || DEFAULT_TITLE;
  const currentAvatar = profile.avatar || DEFAULT_AVATAR;
  const avatarSrc = import.meta.env.BASE_URL + currentAvatar;
  const owned = Array.isArray(profile.collectables) ? profile.collectables : [];
  const ownedCount = COLLECTIBLES.filter((c) => owned.includes(c.id)).length;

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
          <div id="profile_username" className="profile-name" title={profile.username}>{profile.username}</div>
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

      <div className="profile-cols">
        <div className="profile-col">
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

          <div className="profile-section-head">
            <span className="profile-section-icon" aria-hidden="true">🏆</span>
            <h2>Collector Items</h2>
            <span id="profile_collect_count" className="profile-count">
              {ownedCount} / {COLLECTIBLES.length}
            </span>
          </div>
          <section className="profile-card profile-scrollbox">
            <div className="profile-scrollarea">
              <div id="profile_collectibles" className="profile-medals">
                {COLLECTIBLES.map((c) => (
                  <Medal key={c.id} name={c.name} glyph={c.glyph} color={c.color} owned={owned.includes(c.id)} />
                ))}
              </div>
            </div>
          </section>
        </div>

        <div className="profile-col">
          <div className="profile-section-head">
            <span className="profile-section-icon" aria-hidden="true">⚙️</span>
            <h2>Account Settings</h2>
          </div>
          <section className="profile-card profile-scrollbox profile-settings">
            <div className="profile-scrollarea">
              <button type="button" id="profile_change_password" className="profile-row" onClick={onChangePassword}>
                <span className="profile-row-icon">🔑</span>
                <span className="profile-row-text">Change Password</span>
                <span className="profile-row-chevron">›</span>
              </button>
              {SETTINGS_LINKS.map((row) => (
                <Link key={row.to} to={row.to} className="profile-row">
                  <span className="profile-row-icon">{row.icon}</span>
                  <span className="profile-row-text">{row.label}</span>
                  <span className="profile-row-chevron">›</span>
                </Link>
              ))}
              <SoundSettings onNotLoggedIn={onNotLoggedIn} />
            </div>
            <button id="profile_logout" type="button" className="profile-logout" onClick={onLogOut}>⎋ Log Out</button>
          </section>
        </div>
      </div>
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
