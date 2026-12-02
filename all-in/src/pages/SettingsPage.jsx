import { useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../settings/SettingsContext';
import { useSettingsSaver } from '../settings/useSettingsSaver';
import { SOUNDS, playSound } from '../audio/sharedPlayer';
import SaveToast from '../components/SaveToast';
import ChangePasswordModal from '../components/ChangePasswordModal';
import BottomNav from '../components/BottomNav';
import './SettingsPage.css';

// Settings page (card 198; first built for cards 119 and 124, moved onto
// Profile by card 181 and back here by card 198). It is a tab in the bottom
// bar again and holds everything from Profile's old Account Settings box
// except Friends:
// - Sound: Sound Effects (game sounds on or off) and Master Volume, now a
//   switch: on saves 100, off saves 0 (the account still stores a number).
//   They change the shared settings (SettingsProvider), which start from
//   src/data/mockSettings.js until SettingsLoader brings in the account's
//   saved ones; the switches are locked while that loads. Each change is
//   saved to the account (api/settings/saveSettings.php) with a "Settings
//   saved" / "Settings not saved" pop-up (useSettingsSaver).
// - Account: Change Password opens the pop-up from card 184, and Log Out.
// Element IDs (settings_*) are the ones the acceptance tests look for.

const VOLUME_ON = 100;
const VOLUME_OFF = 0;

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

function ToggleRow({ id, icon, label, checked, onChange }) {
  const { loading } = useSettings();
  return (
    <div className="settings-row">
      <span className="settings-icon" aria-hidden="true">{icon}</span>
      <span className="settings-label">{label}</span>
      <Toggle id={id} label={label} checked={checked} disabled={loading} onChange={onChange} />
    </div>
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
  const { settings } = useSettings();
  // Where to go once logged out: the landing page after Log Out, the login
  // page when the login expired or the password was just changed
  const [leaveTo, setLeaveTo] = useState({ to: '/' });
  const [passwordOpen, setPasswordOpen] = useState(false);

  function sendToLogin(state) {
    setLeaveTo({ to: '/login', state });
    logout();
  }

  const { saveSetting, toast, toastVisible } = useSettingsSaver({ onNotLoggedIn: () => sendToLogin() });

  // Turning Sound Effects on plays a ding at the current Master Volume, so
  // the player hears straight away what the game sounds will be like.
  const setSoundEffects = (value) => {
    saveSetting('soundEffects', value);
    if (value) playSound(SOUNDS.ding);
  };

  // Logged-out visitors (including right after Log Out) go to the landing
  // page; an expired login or a changed password goes to the login page.
  if (!loggedIn) return <Navigate to={leaveTo.to} state={leaveTo.state} replace />;

  return (
    <div className="settings">
      <SaveToast toast={toast} visible={toastVisible} />
      <div className="settings-page">
        <div className="settings-titlerow">
          <Link id="settings_back" to="/home" className="settings-back" aria-label="Back to Home">←</Link>
          <div>
            <h1 id="settings_title">Settings</h1>
            <p id="settings_subtitle">Sound and account</p>
          </div>
        </div>

        {/* One box on desktop; on phones each section is its own box and
            Log Out sits below the last one (see SettingsPage.css) */}
        <div className="settings-card">
          <Section title="Sound">
            <ToggleRow
              id="settings_sound_effects"
              icon="🔊"
              label="Sound Effects"
              checked={settings.soundEffects}
              onChange={setSoundEffects}
            />
            <ToggleRow
              id="settings_master_volume"
              icon="🎚️"
              label="Master Volume"
              checked={settings.masterVolume > 0}
              onChange={(on) => saveSetting('masterVolume', on ? VOLUME_ON : VOLUME_OFF)}
            />
          </Section>

          <Section title="Account">
            <button type="button" id="settings_change_password" className="settings-row settings-link" onClick={() => setPasswordOpen(true)}>
              <span className="settings-icon" aria-hidden="true">🔑</span>
              <span className="settings-label">Change Password</span>
              <span className="settings-chevron" aria-hidden="true">›</span>
            </button>
          </Section>

          {/* Log Out drops the saved login; the guard above then sends the
              player to the landing page (Story 12) */}
          <button id="settings_logout" type="button" className="settings-logout" onClick={logout}>
            <span aria-hidden="true">⎋</span> Log Out
          </button>
        </div>
      </div>
      <BottomNav />

      {passwordOpen && (
        <ChangePasswordModal
          onClose={() => setPasswordOpen(false)}
          onLoggedOut={() => sendToLogin()}
          // The server ended this login, so drop it and ask for the new
          // password on the login page
          onDone={() => sendToLogin({ passwordReset: true })}
        />
      )}
    </div>
  );
}

export default SettingsPage;
