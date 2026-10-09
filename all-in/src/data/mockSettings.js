// The settings the app starts with until they are loaded from the player's
// account (a separate task; see src/settings/settingsApi.js).
// Edit these and reload the page to start with different settings.
//
// Defaults:
//   soundEffects: true, music: true, muteAll: false, masterVolume: 100,
//   notifications: true, dailyBonusReminders: true, theme: 'Dark'
const mockSettings = {
  soundEffects: true,
  music: true,
  muteAll: false,
  masterVolume: 100, // 0-100 (percent)
  notifications: true,
  dailyBonusReminders: true,
  theme: 'Dark', // 'Dark' or 'Light'
};

export default mockSettings;

// Pretend save used by the Settings page (src/settings/mockSaveSettings.js)
// until saving to the account is wired up (separate task). Set to true and
// reload to see the "Settings not saved" message; the change is undone.
export const saveShouldFail = false;
