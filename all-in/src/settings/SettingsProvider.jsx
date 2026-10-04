import { useCallback, useLayoutEffect, useMemo, useState } from 'react';
import mockSettings from '../data/mockSettings';
import { applySettings } from '../audio/sharedPlayer';
import { SettingsContext } from './SettingsContext';
import { normalizeSettings } from './settingsSchema';

export default function SettingsProvider({ children }) {
  const [settings, setSettings] = useState(() => normalizeSettings(mockSettings));

  // Layout effect so the theme and the shared player are updated before the
  // browser paints and before the next click, so changes apply right away.
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = settings.theme.toLowerCase();
    applySettings(settings);
  }, [settings]);

  const updateSetting = useCallback((key, value) => {
    setSettings((prev) => normalizeSettings({ ...prev, [key]: value }));
  }, []);

  const value = useMemo(() => ({ settings, updateSetting }), [settings, updateSetting]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
