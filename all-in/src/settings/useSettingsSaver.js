import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useSettings } from './SettingsContext';
import { mockSaveSettings } from './mockSaveSettings';

const SHOW_MS = 2000; // how long the pop-up stays before fading
const FADE_MS = 300; // must match the fade in SettingsPage.css

// Used by the Settings page. saveSetting(key, value) changes a setting, saves
// it (pretend save for now) and shows "Settings saved" or "Settings not
// saved". A failed save puts the setting back to its last saved value.
//
// Each key counts its saves, so with fast clicks only the newest save for a
// key decides what happens; an older one finishing late can't undo it.
export function useSettingsSaver() {
  const { settings, updateSetting } = useSettings();
  const settingsRef = useRef(settings);
  useLayoutEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  const saved = useRef({ ...settings }); // last value of each key that saved
  const requested = useRef({ ...settings }); // last value sent to the save
  const counts = useRef({});
  const timers = useRef([]);
  const mounted = useRef(true);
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
    mockSaveSettings({ ...settingsRef.current, [key]: value }).then(
      () => {
        if (!mounted.current) return;
        if (counts.current[key] === mine) saved.current[key] = value;
        showToast(true);
      },
      () => {
        if (!mounted.current) return;
        if (counts.current[key] === mine) {
          requested.current[key] = saved.current[key];
          updateSetting(key, saved.current[key]);
        }
        showToast(false);
      },
    );
  }, [showToast, updateSetting]);

  const saveSetting = useCallback((key, value) => {
    updateSetting(key, value);
    commitSetting(key, value);
  }, [updateSetting, commitSetting]);

  return { saveSetting, commitSetting, toast, toastVisible: visible };
}
