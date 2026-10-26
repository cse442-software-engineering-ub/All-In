import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { getProfile } from '../api/profile';
import { useAuth } from '../context/AuthContext';
import { getLevelInfo } from '../utils/level';
import Medal from '../components/Medal';
import ProfileBackdrop from '../components/ProfileBackdrop';
import './ProfilePage.css';

const DEFAULT_AVATAR = 'avatars/default.png';
// Shown when the player has no title yet (register.php saves "").
const DEFAULT_TITLE = 'Rookie';
const LOAD_ERROR = "Couldn't load your profile. Try again later.";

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

// Target pages aren't built yet, so these links 404 for now.
const SETTINGS_LINKS = [
  { icon: '🔑', label: 'Change Password', to: '/change-password' },
  { icon: '👤', label: 'Account Details', to: '/account-details' },
  { icon: '📜', label: 'Game History', to: '/game-history' },
  { icon: '📊', label: 'Statistics', to: '/statistics' },
  { icon: '👥', label: 'Friends', to: '/friends' },
  { icon: '✉️', label: 'Email Address', to: '/email' },
];

function ProfilePage() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  // 'loading' until profile.php answers, then 'loaded' or 'error'
  const [status, setStatus] = useState('loading');
  const [profile, setProfile] = useState(null);

  // Visual only for now; nothing is saved.
  const [twoFactorOn, setTwoFactorOn] = useState(false);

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
          logout();
          navigate('/login', { replace: true });
          return;
        }
        setStatus('error');
      });

    return () => {
      ignore = true;
    };
    // run once when the page opens
  }, []);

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
            twoFactorOn={twoFactorOn}
            onToggleTwoFactor={() => setTwoFactorOn((on) => !on)}
            onLogOut={() => {
              // Drop the saved login and go to the landing page (Story 12)
              logout();
              navigate('/', { replace: true });
            }}
          />
        )}
      </div>
    </div>
  );
}

// Everything below the page heading, drawn from profile.php's data, inside
// the gold frame: the player card on top, then Level and Collector Items on
// the left and Account Settings on the right (stacked on phones).
function ProfileDetails({ profile, twoFactorOn, onToggleTwoFactor, onLogOut }) {
  const { level, xp, xpNeeded } = getLevelInfo(profile.lifetimeGains);
  const title = profile.title || DEFAULT_TITLE;
  const avatarSrc = import.meta.env.BASE_URL + (profile.avatar || DEFAULT_AVATAR);
  const owned = Array.isArray(profile.collectables) ? profile.collectables : [];
  const ownedCount = COLLECTIBLES.filter((c) => owned.includes(c.id)).length;

  return (
    <div className="profile-stage">
      <section className="profile-identity">
        <div className="profile-avatar">
          <img id="profile_avatar" src={avatarSrc} alt={`${profile.username}'s avatar`} />
          <div className="profile-avatar-edit" aria-hidden="true">✎</div>
        </div>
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
        </div>
        <button type="button" id="profile_edit_button" className="profile-editbtn">Edit Profile</button>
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
              {SETTINGS_LINKS.map((row) => (
                <Link key={row.to} to={row.to} className="profile-row">
                  <span className="profile-row-icon">{row.icon}</span>
                  <span className="profile-row-text">{row.label}</span>
                  <span className="profile-row-chevron">›</span>
                </Link>
              ))}
              <div className="profile-row">
                <span className="profile-row-icon">🛡️</span>
                <span className="profile-row-text">Two-Factor Authentication</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={twoFactorOn}
                  aria-label="Two-Factor Authentication"
                  className="profile-switch"
                  onClick={onToggleTwoFactor}
                />
              </div>
            </div>
            <button id="profile_logout" type="button" className="profile-logout" onClick={onLogOut}>⎋ Log Out</button>
          </section>
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;