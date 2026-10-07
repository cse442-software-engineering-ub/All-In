import { normalizeSettings } from './settingsSchema';

// Loads a player's saved settings from the userData table through
// api/settings.php. Not called yet: the app starts from src/data/mockSettings.js
// until loading settings from the account is wired up (separate task).
// Resolves to null when the player has no saved settings.
export async function fetchAccountSettings(uid) {
  const url = `${import.meta.env.BASE_URL}api/settings.php?uid=${encodeURIComponent(uid)}`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Loading settings failed (${res.status})`);
  const body = await res.json();
  return body.settings ? normalizeSettings(body.settings) : null;
}
