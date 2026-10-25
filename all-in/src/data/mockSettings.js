// The settings the app starts with before a player logs in, and goes back to
// on Log Out (SettingsLoader loads the account's own after a login).
// Edit these and reload the page to start with different settings.
//
// Defaults: masterVolume: 100, soundEffects: true
const mockSettings = {
  masterVolume: 100, // 0-100 (percent)
  soundEffects: true,
};

export default mockSettings;
