import { createContext, useContext } from 'react';

export const SettingsContext = createContext(null);

// Returns { settings, updateSetting(key, value), loading, setLoading(bool),
// accountSettings, replaceSettings(settings) }; see SettingsProvider.
export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
