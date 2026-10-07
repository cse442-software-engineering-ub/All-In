import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import mockProfiles from '../data/mockProfiles';
import { getLevelInfo } from '../utils/level';
import './ProfilePage.css';

const DEFAULT_AVATAR = 'avatars/default.png';

// Collectible IDs 1-6. Emoji match the Figma, which draws them as text.
const COLLECTIBLES = [
  { id: 1, icon: '🏅', name: 'Sports Medal' },
  { id: 2, icon: '🥇', name: 'Gold Medal' },
  { id: 3, icon: '💍', name: 'Ring' },
  { id: 4, icon: '🎖️', name: 'Military Medal' },
  { id: 5, icon: '👑', name: 'Crown' },
  { id: 6, icon: '💎', name: 'Gem' },
];

// Target pages aren't built yet, so these links 404 for now.
const SETTINGS_LINKS = [
  { icon: '🔑', label: 'Change Password', to: '/change-password' },
  { icon: '👤', label: 'Account Details', to: '/account-details' },
  { icon: '📜', label: 'Game History', to: '/game-history' },
  { icon: '📊', label: 'Statistics', to: '/statistics' },
  { icon: '✉️', label: 'Email Address', to: '/email' },
];

function ProfilePage() {
  const [searchParams] = useSearchParams();
  const profile = mockProfiles[searchParams.get('mock')] ?? mockProfiles.full;
  const { level, xp, xpNeeded } = getLevelInfo(profile.lifetimeGains);

  // Visual only for now; nothing is saved.
  const [twoFactorOn, setTwoFactorOn] = useState(false);

  const avatarSrc = import.meta.env.BASE_URL + (profile.avatar || DEFAULT_AVATAR);

  return (
    <div className="profile">
      <div className="profile-page">
        <div className="profile-titlerow">
          <Link to="/home" className="profile-back" aria-label="Back to Home">←</Link>
          <div>
            <h1>Profile</h1>
            <p>Manage your avatar, level, and account</p>
          </div>
        </div>

        <section className="profile-card profile-identity">
          <div className="profile-avatar">
            <img src={avatarSrc} alt={`${profile.username}'s avatar`} />
            <div className="profile-avatar-edit" aria-hidden="true">✎</div>
          </div>
          <div className="profile-who">
            <div className="profile-title">{profile.title}</div>
            <div className="profile-name">{profile.username}</div>
            <span className="profile-pill">LEVEL {level}</span>
          </div>
          <button type="button" className="profile-editbtn">Edit Profile</button>
        </section>

        <div className="profile-cols">
          <section className="profile-card">
            <div className="profile-label">LEVEL &amp; COLLECTIBLES</div>
            <div className="profile-balance">Current balance: {profile.balance} chips</div>
            <div className="profile-levelrow">
              <span className="profile-level">Level {level}</span>
              <span className="profile-xp">{xp} / {xpNeeded} XP</span>
            </div>
            <div className="profile-track">
              <div className="profile-fill" style={{ width: `${(xp / xpNeeded) * 100}%` }} />
            </div>
            <div className="profile-sub">Collector Items</div>
            <div className="profile-collect">
              {COLLECTIBLES.map((c) =>
                profile.collectables.includes(c.id) ? (
                  <div key={c.id} className="profile-item" title={c.name}>{c.icon}</div>
                ) : (
                  <div key={c.id} className="profile-item locked" title="Locked">🔒</div>
                )
              )}
            </div>
            <div className="profile-caption">
              Collector items are yours to keep for good, even after your balance drops.
            </div>
          </section>

          <section className="profile-card profile-settings">
            <div className="profile-label">ACCOUNT SETTINGS</div>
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
                onClick={() => setTwoFactorOn((on) => !on)}
              />
            </div>
            <div className="profile-settings-spacer" />
            <button type="button" className="profile-logout">⎋ Log Out</button>
          </section>
        </div>
      </div>
    </div>
  );
}

export default ProfilePage;
