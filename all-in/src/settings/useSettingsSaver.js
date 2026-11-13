import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSettings } from './SettingsContext';
import { saveSettings } from '../api/settings';

const SHOW_MS = 2000; // how long the pop-up stays before fading
const FADE_MS = 300; // must match the fade in SaveToast.css

// Used by Profile's sound settings (SoundSettings). saveSetting(key, value) changes a setting, saves
// it to the account (api/settings/saveSettings.php) and shows "Settings
// saved" or "Settings not saved". A failed save puts the setting back to its
// last saved value. A 401 (not logged in) answer calls onNotLoggedIn instead
// of showing a pop-up.
//
// Saves go out one at a time, in click order. Each one sends the last
// settings the account stored plus that one change, so a save that finishes
// late can't undo a newer one, and a failed change is never sent along with
// a later one. Each key also counts its saves: a save that a newer one for
// the same key has replaced while waiting is skipped (e.g. arrow-key presses
// on the slider), and only the newest save decides what the control shows.
export function useSettingsSaver({ onNotLoggedIn } = {}) {
  const { settings, updateSetting, accountSettings } = useSettings();

  const stored = useRef({ ...settings }); // what the account last stored
  const requested = useRef({ ...settings }); // last value sent for each key

  // Settings loaded at login while the page is open replace what it started
  // with, so later saves build on them instead of the defaults. Only a new
  // load counts: on opening the page, `settings` already includes any saves
  // made since the login.
  const seenAccountSettings = useRef(accountSettings);
  useEffect(() => {
    if (accountSettings === seenAccountSettings.current) return;
    seenAccountSettings.current = accountSettings;
    stored.current = { ...accountSettings };
    requested.current = { ...accountSettings };
  }, [accountSettings]);
  const counts = useRef({});
  const queue = useRef(Promise.resolve());
  const timers = useRef([]);
  const mounted = useRef(true);
  const onNotLoggedInRef = useRef(onNotLoggedIn);
  useLayoutEffect(() => {
    onNotLoggedInRef.current = onNotLoggedIn;
  }, [onNotLoggedIn]);
  const [toast, setToast] = useState(null); // { id, ok }
  const [visible, setVisible] = useState(false);

  const clearTimers = () => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      clearTimers();
    };
  }, []);

  const showToast = useCallback((ok) => {
    if (!mounted.current) return;
    clearTimers();
    setToast({ id: Date.now(), ok });
    setVisible(true);
    timers.current.push(setTimeout(() => setVisible(false), SHOW_MS));
    timers.current.push(setTimeout(() => setToast(null), SHOW_MS + FADE_MS));
  }, []);

  // Saves a value that is already showing on the page (e.g. the slider after
  // a drag). Does nothing if it's the value last sent, so letting go of the
  // slider without moving it shows no message.
  const commitSetting = useCallback((key, value) => {
    if (requested.current[key] === value) return;
    requested.current[key] = value;
    const mine = (counts.current[key] = (counts.current[key] || 0) + 1);

    const job = async () => {
      if (counts.current[key] !== mine) return; // a newer save replaced it
      const next = { ...stored.current, [key]: value };
      try {
        await saveSettings(next);
        stored.current = next;
        showToast(true);
      } catch (err) {
        // The settings are shared by the whole app, so put the control back
        // even if the player has already left the page.
        if (counts.current[key] === mine) {
          requested.current[key] = stored.current[key];
          updateSetting(key, stored.current[key]);
        }
        if (err.status === 401) {
          if (mounted.current) onNotLoggedInRef.current?.();
        } else {
          showToast(false);
        }
      }
    };
    // Catch so one error can't break the line and stop every later save
    queue.current = queue.current.then(job).catch(() => {});
  }, [showToast, updateSetting]);

  const saveSetting = useCallback((key, value) => {
    updateSetting(key, value);
    commitSetting(key, value);
  }, [updateSetting, commitSetting]);

  return { saveSetting, commitSetting, toast, toastVisible: visible };
}
