import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import mockSettings from '../data/mockSettings';
import { applySettings } from '../audio/sharedPlayer';
import { installDevTools } from '../devTools';
import { SettingsContext } from './SettingsContext';
import { normalizeSettings } from './settingsSchema';

export default function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => normalizeSettings(mockSettings));
  const settingsRef = useRef(settings);

  // Layout effect so the theme and the shared player are updated before the
  // browser paints and before the next click, so changes apply right away.
  useLayoutEffect(() => {
    settingsRef.current = settings;
    document.documentElement.dataset.theme = settings.theme.toLowerCase();
    applySettings(settings);
  }, [settings]);

  const updateSetting = useCallback((key, value) => {
    const next = normalizeSettings({ ...settingsRef.current, [key]: value });
    // Tell the player now, so a sound played in the same click obeys it.
    settingsRef.current = next;
    applySettings(next);
    setSettings(next);
  }, []);

  useEffect(() => {
    if (import.meta.env.DEV) return installDevTools(() => settingsRef.current, updateSetting);
  }, [updateSetting]);

  const value = useMemo(() => ({ settings, updateSetting }), [settings, updateSetting]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
