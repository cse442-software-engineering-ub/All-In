// The only two settings: Master Volume sets the volume of all sound
// (effects and music), Sound Effects turns the game sounds on or off.
// The site is always dark, so there is no theme setting.
export const DEFAULT_SETTINGS = {
  masterVolume: 100,
  soundEffects: true,
};

// Fills in missing or invalid values with the defaults, so a typo in
// mockSettings.js or an old saved setting can't break the app. Keys that
// aren't settings any more (music, muteAll, theme, ...) are dropped.
export function normalizeSettings(raw) {
  const s = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return s;

  if (typeof raw.soundEffects === 'boolean') s.soundEffects = raw.soundEffects;
  const volume = Number(raw.masterVolume);
  if (raw.masterVolume !== undefined && raw.masterVolume !== null && Number.isFinite(volume)) {
    s.masterVolume = Math.round(Math.min(100, Math.max(0, volume)));
  }

  return s;
}
