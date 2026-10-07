export const THEMES = ['Dark', 'Light'];

export const DEFAULT_SETTINGS = {
  soundEffects: true,
  music: true,
  muteAll: false,
  masterVolume: 100,
  notifications: true,
  dailyBonusReminders: true,
  theme: 'Dark',
};

// Fills in missing or invalid values with the defaults, so a typo in
// mockSettings.js (or a partial row from the database later) can't break the app.
export function normalizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return s;

  for (const key of ['soundEffects', 'music', 'muteAll', 'notifications', 'dailyBonusReminders']) {
    if (typeof raw[key] === 'boolean') s[key] = raw[key];
  }
  const volume = Number(raw.masterVolume);
  if (raw.masterVolume !== undefined && raw.masterVolume !== null && Number.isFinite(volume)) {
    s.masterVolume = Math.round(Math.min(100, Math.max(0, volume)));
  }
  const theme = THEMES.find((t) => t.toLowerCase() === String(raw.theme).toLowerCase());
  if (theme) s.theme = theme;

  return s;
}
