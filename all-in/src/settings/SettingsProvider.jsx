import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import mockSettings from '../data/mockSettings';
import { applySettings } from '../audio/sharedPlayer';
import { installDevTools } from '../devTools';
import { SettingsContext } from './SettingsContext';
import { normalizeSettings } from './settingsSchema';

export default function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => normalizeSettings(mockSettings));
  const settingsRef = useRef(settings);
  // True while the logged-in player's saved settings are being loaded
  // (SettingsLoader); the Settings page locks its controls until then.
  const [loading, setLoading] = useState(false);
  // The settings the account last gave the app (or the defaults after a log
  // out); useSettingsSaver starts its saves from these.
  const [accountSettings, setAccountSettings] = useState(null);

  // The site is always dark: drop the Light/Dark mark an older version put
  // on <html>, so no light colors can come back.
  useLayoutEffect(() => {
    delete document.documentElement.dataset.theme;
  }, []);

  // Layout effect so the shared player is updated before the browser paints
  // and before the next click, so changes apply right away.
  useLayoutEffect(() => {
    settingsRef.current = settings;
    applySettings(settings);
  }, [settings]);

  const updateSetting = useCallback((key, value) => {
    const next = normalizeSettings({ ...settingsRef.current, [key]: value });
    // Tell the player now, so a sound played in the same click obeys it.
    settingsRef.current = next;
    applySettings(next);
    setSettings(next);
  }, []);

  // Swaps in a whole set of settings at once and ends the loading.
  const replaceSettings = useCallback((raw) => {
    const next = normalizeSettings(raw);
    settingsRef.current = next;
    applySettings(next);
    setSettings(next);
    setAccountSettings(next);
    setLoading(false);
  }, []);

  useEffect(() => {
    if (import.meta.env.DEV) return installDevTools(() => settingsRef.current, updateSetting);
  }, [updateSetting]);

  const value = useMemo(
    () => ({ settings, updateSetting, loading, setLoading, accountSettings, replaceSettings }),
    [settings, updateSetting, loading, accountSettings, replaceSettings],
  );
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
