import { useEffect, useRef, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../settings/SettingsContext';
import { useSettingsSaver } from '../settings/useSettingsSaver';
import { playSound } from '../audio/sharedPlayer';
import SaveToast from '../components/SaveToast';
import dingSound from '../assets/sounds/ding.mp3';
import './SettingsPage.css';

// Settings page from the Figma design, trimmed to the two settings: Master
// Volume (all sound) and Sound Effects (game sounds on or off). They change
// the shared settings (SettingsProvider), which start from
// src/data/mockSettings.js until SettingsLoader brings in the account's
// saved ones; the controls are locked while that loads. Each change is saved
// to the account
// (api/settings/saveSettings.php) with a "Settings saved" / "Settings not
// saved" pop-up (useSettingsSaver).
// Element IDs (settings_*) are the ones the acceptance tests look for.

// Target pages aren't built yet, so these open "coming soon" pages.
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

  // Turning Sound Effects on plays a ding at the current Master Volume, so
  // the player hears straight away what the game sounds will be like.
  const saveSoundEffects = (key, value) => {
    saveSetting(key, value);
    if (value) playSound(dingSound);
  };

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
            <p id="settings_subtitle">Sound and safety</p>
          </div>
        </div>

        {/* One box on desktop; on phones each section is its own box and
            Log Out sits below the last one (see SettingsPage.css) */}
        <div className="settings-card">
          <Section title="Sound">
            <ToggleRow id="settings_sound_effects" icon="🔊" label="Sound Effects" settingKey="soundEffects" onSave={saveSoundEffects} />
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