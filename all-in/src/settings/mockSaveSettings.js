import { saveShouldFail } from '../data/mockSettings';

const MOCK_DELAY_MS = 150;
const browserSwitchOn = () => { try { return localStorage.getItem('saveShouldFail') === 'true'; } catch { return false; } };

// Pretend save for the Settings page. Resolves after a short delay, or
// rejects when saveShouldFail is true in src/data/mockSettings.js, or when
// the browser switch is on (for testing on aptitude): in the console run
// localStorage.setItem('saveShouldFail', 'true'); removeItem to turn it off.
// Replace with a real call to the save endpoint (separate task); the
// Settings page only needs it to resolve on success and reject on failure.
export function mockSaveSettings(settings) {
  return new Promise((resolve, reject) => {
    setTimeout(() => {
      if (saveShouldFail || browserSwitchOn()) reject(new Error('Settings not saved'));
      else resolve(settings);
    }, MOCK_DELAY_MS);
  });
}
