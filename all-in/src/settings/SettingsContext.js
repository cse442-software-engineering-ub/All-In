import { createContext, useContext } from 'react';

export const SettingsContext = createContext(null);

// Returns { settings, updateSetting(key, value) }.
export function useSettings() {
  const ctx = useContext(SettingsContext);
  if (!ctx) throw new Error('useSettings must be used inside <SettingsProvider>');
  return ctx;
}
