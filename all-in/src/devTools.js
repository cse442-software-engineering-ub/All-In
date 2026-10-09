// Dev-only console commands for testing settings before there is a Settings
// screen. Open the browser console and type e.g. allIn.set('soundEffects', false).
import * as player from './audio/sharedPlayer';

export function installDevTools(getSettings, updateSetting) {
  window.allIn = {
    settings: () => ({ ...getSettings() }),
    set: (key, value) => updateSetting(key, value),
    testSound: () => player.playSound(),
    testMusic: () => player.playMusic(),
    stopMusic: () => player.stopMusic(),
    testNotification: () => player.notify('Test notification'),
    testDailyBonus: () => player.notify('Your daily bonus is ready!', 'dailyBonus'),
  };
  return () => { delete window.allIn; };
}
