import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../settings/SettingsContext';
import { THEMES } from '../settings/settingsSchema';
import './SettingsPage.css';

// Settings page from the Figma design. Looks only: the controls show the
// shared settings (SettingsProvider), which start from
// src/data/mockSettings.js because nothing is loaded or saved yet, but they
// don't change anything. Making them respond (and Log Out) is card 81.
// Element IDs (settings_*) are the ones the acceptance tests look for.

// Display only until card 81: controlled inputs need an onChange, so this
// keeps them showing the current setting.
const displayOnly = () => {};

// Target pages aren't built yet, so these open "coming soon" pages.
const LEGAL_LINKS = [
  { id: 'settings_terms', icon: '📄', label: 'Terms & Privacy', to: '/terms' },
];
const SOCIAL_LINKS = [
  { id: 'settings_friends', icon: '👥', label: 'Friends', to: '/friends' },
  { id: 'settings_responsible_play', icon: '🛡️', label: 'Responsible Play', to: '/responsible-play' },
];

function Toggle({ id, label, checked }) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-label={label}
      aria-checked={checked}
      className={`settings-toggle${checked ? ' is-on' : ''}`}
      onClick={displayOnly}
    >
      <span className="settings-toggle-knob" />
    </button>
  );
}

function ToggleRow({ id, icon, label, settingKey }) {
  const { settings } = useSettings();
  return (
    <div className="settings-row">
      <span className="settings-icon" aria-hidden="true">{icon}</span>
      <span className="settings-label">{label}</span>
      <Toggle id={id} label={label} checked={settings[settingKey]} />
    </div>
  );
}

function LinkRow({ id, icon, label, to }) {
  return (
    <Link id={id} to={to} className="settings-row settings-link">
      <span className="settings-icon" aria-hidden="true">{icon}</span>
      <span className="settings-label">{label}</span>
      <span className="settings-chevron" aria-hidden="true">›</span>
    </Link>
  );
}

function Section({ title, children }) {
  return (
    <section className="settings-section">
      <h2 className="settings-section-title">{title}</h2>
      {children}
    </section>
  );
}

function SettingsPage() {
  const { loggedIn } = useAuth();
  const { settings } = useSettings();

  // Logged-out visitors (including right after Log Out) go to the landing page.
  if (!loggedIn) return <Navigate to="/" replace />;

  return (
    <div className="settings">
      <div className="settings-page">
        <div className="settings-titlerow">
          <Link id="settings_back" to="/home" className="settings-back" aria-label="Back to Home">←</Link>
          <div>
            <h1 id="settings_title">Settings</h1>
            <p id="settings_subtitle">Sound, notifications, display, and legal</p>
          </div>
        </div>

        {/* One box on desktop; on phones each section is its own box and
            Log Out sits below the last one (see SettingsPage.css) */}
        <div className="settings-card">
          <Section title="Sound">
            <ToggleRow id="settings_sound_effects" icon="🔊" label="Sound Effects" settingKey="soundEffects" />
            <ToggleRow id="settings_music" icon="🎵" label="Music" settingKey="music" />
            <div className="settings-row">
              <span className="settings-icon" aria-hidden="true">🎚️</span>
              <label className="settings-label" htmlFor="settings_master_volume">Master Volume</label>
              <div className="settings-volume">
                <input
                  id="settings_master_volume"
                  type="range"
                  min="0"
                  max="100"
                  value={settings.masterVolume}
                  onChange={displayOnly}
                  className="settings-slider"
                  style={{ '--fill': `${settings.masterVolume}%` }}
                />
                <span id="settings_master_volume_value" className="settings-volume-value">
                  {settings.masterVolume}%
                </span>
              </div>
            </div>
            <ToggleRow id="settings_mute_all" icon="🔇" label="Mute All" settingKey="muteAll" />
          </Section>

          <Section title="Notifications">
            <ToggleRow id="settings_notifications" icon="🔔" label="Notifications" settingKey="notifications" />
            <ToggleRow id="settings_daily_bonus_reminders" icon="🎁" label="Daily Bonus Reminders" settingKey="dailyBonusReminders" />
          </Section>

          <Section title="Display">
            <div className="settings-row">
              <span className="settings-icon" aria-hidden="true">🎨</span>
              <label className="settings-label" htmlFor="settings_theme">Theme</label>
              <select
                id="settings_theme"
                className="settings-select"
                value={settings.theme}
                onChange={displayOnly}
              >
                {THEMES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
          </Section>

          <Section title="Legal">
            {LEGAL_LINKS.map((l) => <LinkRow key={l.id} {...l} />)}
          </Section>

          <Section title={'Social & Safety'}>
            {SOCIAL_LINKS.map((l) => <LinkRow key={l.id} {...l} />)}
          </Section>

          <button id="settings_logout" type="button" className="settings-logout" onClick={displayOnly}>
            <span aria-hidden="true">⎋</span> Log Out
          </button>
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;
