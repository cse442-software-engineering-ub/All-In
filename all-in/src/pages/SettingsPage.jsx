import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../settings/SettingsContext';
import { THEMES } from '../settings/settingsSchema';
import { useSettingsSaver } from '../settings/useSettingsSaver';
import SaveToast from '../components/SaveToast';
import './SettingsPage.css';

// Settings page from the Figma design. The switches, slider and Theme
// dropdown change the shared settings (SettingsProvider), which start from
// src/data/mockSettings.js until SettingsLoader brings in the account's
// saved Master Volume and Sound Effects; the controls are locked while that
// loads. Each change is saved to the account
// (api/settings/saveSettings.php) with a "Settings saved" / "Settings not
// saved" pop-up (useSettingsSaver).
// Element IDs (settings_*) are the ones the acceptance tests look for.

// Target pages aren't built yet, so these open "coming soon" pages.
const LEGAL_LINKS = [
  { id: 'settings_terms', icon: '📄', label: 'Terms & Privacy', to: '/terms' },
];
const SOCIAL_LINKS = [
  { id: 'settings_friends', icon: '👥', label: 'Friends', to: '/friends' },
  { id: 'settings_responsible_play', icon: '🛡️', label: 'Responsible Play', to: '/responsible-play' },
];

// A real <button>, so Space and Enter flip it too.
function Toggle({ id, label, checked, disabled, onChange }) {
  return (
    <button
      type="button"
      role="switch"
      id={id}
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      className={`settings-toggle${checked ? ' is-on' : ''}`}
      onClick={() => onChange(!checked)}
    >
      <span className="settings-toggle-knob" />
    </button>
  );
}

function ToggleRow({ id, icon, label, settingKey, onSave }) {
  const { settings, loading } = useSettings();
  return (
    <div className="settings-row">
      <span className="settings-icon" aria-hidden="true">{icon}</span>
      <span className="settings-label">{label}</span>
      <Toggle
        id={id}
        label={label}
        checked={settings[settingKey]}
        disabled={loading}
        onChange={(value) => onSave(settingKey, value)}
      />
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
  const { loggedIn, logout } = useAuth();
  const { settings, updateSetting, loading } = useSettings();
  // An expired login goes to the login page instead of the landing page
  const [sessionExpired, setSessionExpired] = useState(false);
  const { saveSetting, commitSetting, toast, toastVisible } = useSettingsSaver({
    onNotLoggedIn: () => {
      setSessionExpired(true);
      logout();
    },
  });

  // The slider moves the volume live while dragging (React's onChange), but
  // only saves when it's let go: the browser's own "change" event fires on
  // release (and once per arrow-key press).
  const sliderRef = useRef(null);
  useEffect(() => {
    const el = sliderRef.current;
    if (!el) return undefined;
    const onRelease = () => commitSetting('masterVolume', Number(el.value));
    el.addEventListener('change', onRelease);
    return () => el.removeEventListener('change', onRelease);
  }, [commitSetting, loggedIn]);

  // Logged-out visitors (including right after Log Out) go to the landing
  // page; a save answered with "not logged in" goes to the login page.
  if (!loggedIn) return <Navigate to={sessionExpired ? '/login' : '/'} replace />;

  return (
    <div className="settings">
      <SaveToast toast={toast} visible={toastVisible} />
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
            <ToggleRow id="settings_sound_effects" icon="🔊" label="Sound Effects" settingKey="soundEffects" onSave={saveSetting} />
            <ToggleRow id="settings_music" icon="🎵" label="Music" settingKey="music" onSave={saveSetting} />
            <div className="settings-row">
              <span className="settings-icon" aria-hidden="true">🎚️</span>
              <label className="settings-label" htmlFor="settings_master_volume">Master Volume</label>
              <div className="settings-volume">
                <input
                  ref={sliderRef}
                  id="settings_master_volume"
                  type="range"
                  min="0"
                  max="100"
                  step="1"
                  value={settings.masterVolume}
                  disabled={loading}
                  onChange={(e) => updateSetting('masterVolume', Number(e.target.value))}
                  className="settings-slider"
                  style={{ '--fill': `${settings.masterVolume}%` }}
                />
                <span id="settings_master_volume_value" className="settings-volume-value">
                  {settings.masterVolume}%
                </span>
              </div>
            </div>
            <ToggleRow id="settings_mute_all" icon="🔇" label="Mute All" settingKey="muteAll" onSave={saveSetting} />
          </Section>

          <Section title="Notifications">
            <ToggleRow id="settings_notifications" icon="🔔" label="Notifications" settingKey="notifications" onSave={saveSetting} />
            <ToggleRow id="settings_daily_bonus_reminders" icon="🎁" label="Daily Bonus Reminders" settingKey="dailyBonusReminders" onSave={saveSetting} />
          </Section>

          <Section title="Display">
            <div className="settings-row">
              <span className="settings-icon" aria-hidden="true">🎨</span>
              <label className="settings-label" htmlFor="settings_theme">Theme</label>
              <select
                id="settings_theme"
                className="settings-select"
                value={settings.theme}
                disabled={loading}
                onChange={(e) => saveSetting('theme', e.target.value)}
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

          {/* Log Out drops the saved login; the guard above then sends the
              player to the landing page (Story 12) */}
          <button id="settings_logout" type="button" className="settings-logout" onClick={logout}>
            <span aria-hidden="true">⎋</span> Log Out
          </button>
        </div>
      </div>
    </div>
  );
}

export default SettingsPage;