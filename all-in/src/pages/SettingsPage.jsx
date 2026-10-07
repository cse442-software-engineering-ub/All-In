import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../settings/SettingsContext';
import { THEMES } from '../settings/settingsSchema';
import './SettingsPage.css';

// Every control reads and writes the shared settings (SettingsProvider), so
// changes apply right away through the shared player and the theme.
// Settings aren't saved to the account yet (separate task), so they reset to
// src/data/mockSettings.js on reload.

// Target pages aren't built yet, so these links 404 for now.
const LEGAL_LINKS = [{ icon: '📄', label: 'Terms & Privacy', to: '/terms' }];
const SOCIAL_LINKS = [
  { icon: '👥', label: 'Friends', to: '/friends' },
  { icon: '🛡️', label: 'Responsible Play', to: '/responsible-play' },
];

function Toggle({ id, label, checked, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-label={label}
      aria-checked={checked}
      className={`settings-toggle${checked ? ' is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="settings-toggle-knob" />
    </button>
  );
}

function ToggleRow({ icon, label, settingKey }) {
  const { settings, updateSetting } = useSettings();
  return (
    <div className="settings-row">
      <span className="settings-icon" aria-hidden="true">{icon}</span>
      <span className="settings-label">{label}</span>
      <Toggle
        label={label}
        checked={settings[settingKey]}
        onChange={(value) => updateSetting(settingKey, value)}
      />
    </div>
  );
}

function LinkRow({ icon, label, to }) {
  return (
    <Link to={to} className="settings-row settings-link">
      <span className="settings-icon" aria-hidden="true">{icon}</span>
      <span className="settings-label">{label}</span>
      <span className="settings-chevron" aria-hidden="true">›</span>
    </Link>
  );
}

function SettingsPage() {
  const { loggedIn, logout } = useAuth();
  const { settings, updateSetting } = useSettings();

  // Logged-out visitors (including right after Log Out) go to the landing page.
  if (!loggedIn) return <Navigate to="/" replace />;

  return (
    <div className="settings">
      <div className="settings-page">
        <div className="settings-titlerow">
          <Link to="/home" className="settings-back" aria-label="Back to Home">←</Link>
          <div>
            <h1>Settings</h1>
            <p>Sound, notifications, display, and legal</p>
          </div>
        </div>

        <section className="settings-card">
          <h2 className="settings-section">Sound</h2>
          <ToggleRow icon="🔊" label="Sound Effects" settingKey="soundEffects" />
          <ToggleRow icon="🎵" label="Music" settingKey="music" />
          <div className="settings-row">
            <span className="settings-icon" aria-hidden="true">🎚️</span>
            <label className="settings-label" htmlFor="master-volume">Master Volume</label>
            <input
              id="master-volume"
              type="range"
              min="0"
              max="100"
              value={settings.masterVolume}
              onChange={(e) => updateSetting('masterVolume', Number(e.target.value))}
              className="settings-slider"
              style={{ '--fill': `${settings.masterVolume}%` }}
            />
          </div>
          <ToggleRow icon="🔇" label="Mute All" settingKey="muteAll" />

          <h2 className="settings-section">Notifications</h2>
          <ToggleRow icon="🔔" label="Notifications" settingKey="notifications" />
          <ToggleRow icon="🎁" label="Daily Bonus Reminders" settingKey="dailyBonusReminders" />

          <h2 className="settings-section">Display</h2>
          <div className="settings-row">
            <span className="settings-icon" aria-hidden="true">🎨</span>
            <label className="settings-label" htmlFor="theme">Theme</label>
            <select
              id="theme"
              className="settings-select"
              value={settings.theme}
              onChange={(e) => updateSetting('theme', e.target.value)}
            >
              {THEMES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          <h2 className="settings-section">Legal</h2>
          {LEGAL_LINKS.map((l) => <LinkRow key={l.to} {...l} />)}

          <h2 className="settings-section">Social &amp; Safety</h2>
          {SOCIAL_LINKS.map((l) => <LinkRow key={l.to} {...l} />)}

          <button type="button" className="settings-logout" onClick={logout}>
            <span aria-hidden="true">⎋</span> Log Out
          </button>
        </section>
      </div>
    </div>
  );
}

export default SettingsPage;
