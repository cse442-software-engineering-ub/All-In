import { useEffect, useRef } from 'react';
import { useSettings } from '../settings/SettingsContext';
import { useSettingsSaver } from '../settings/useSettingsSaver';
import { SOUNDS, playSound } from '../audio/sharedPlayer';
import SaveToast from './SaveToast';
import './SoundSettings.css';

// The two sound settings as rows of Profile's Account Settings box (card
// 181): Sound Effects (game sounds on or off) and Master Volume (all sound).
// They change the shared settings (SettingsProvider), which start from
// src/data/mockSettings.js until SettingsLoader brings in the account's
// saved ones; the controls are locked while that loads. Each change is saved
// to the account (api/settings/saveSettings.php) with a "Settings saved" /
// "Settings not saved" pop-up (useSettingsSaver).
// onNotLoggedIn runs when a save finds the login expired.
export default function SoundSettings({ onNotLoggedIn }) {
  const { settings, updateSetting, loading } = useSettings();
  const { saveSetting, commitSetting, toast, toastVisible } = useSettingsSaver({ onNotLoggedIn });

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
  }, [commitSetting]);

  // Turning Sound Effects on plays a ding at the current Master Volume, so
  // the player hears straight away what the game sounds will be like.
  function toggleSoundEffects() {
    const value = !settings.soundEffects;
    saveSetting('soundEffects', value);
    if (value) playSound(SOUNDS.ding);
  }

  return (
    <>
      <SaveToast toast={toast} visible={toastVisible} />

      <div className="profile-row">
        <span className="profile-row-icon" aria-hidden="true">🔊</span>
        <span className="profile-row-text">Sound Effects</span>
        {/* A real <button>, so Space and Enter flip it too */}
        <button
          type="button"
          role="switch"
          id="profile_sound_effects"
          aria-label="Sound Effects"
          aria-checked={settings.soundEffects}
          disabled={loading}
          className="profile-switch"
          onClick={toggleSoundEffects}
        />
      </div>

      <div className="profile-row profile-volume-row">
        <span className="profile-row-icon" aria-hidden="true">🎚️</span>
        <label className="profile-row-text" htmlFor="profile_master_volume">Master Volume</label>
        <div className="profile-volume">
          <input
            ref={sliderRef}
            id="profile_master_volume"
            type="range"
            min="0"
            max="100"
            step="1"
            value={settings.masterVolume}
            disabled={loading}
            onChange={(e) => updateSetting('masterVolume', Number(e.target.value))}
            className="profile-slider"
            style={{ '--fill': `${settings.masterVolume}%` }}
          />
          <span id="profile_master_volume_value" className="profile-volume-value">
            {settings.masterVolume}%
          </span>
        </div>
      </div>
    </>
  );
}
