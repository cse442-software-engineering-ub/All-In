import { useEffect, useLayoutEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { ApiError } from '../api/client';
import { getSettings } from '../api/settings';
import mockSettings from '../data/mockSettings';
import { useSettings } from './SettingsContext';
import { normalizeSettings } from './settingsSchema';

// Loads the player's saved settings (api/settings/getSettings.php) each time
// they log in, or when the site opens already logged in. Only Master Volume
// and Sound Effects come from the account; everything else keeps its
// starting value. Log Out puts every setting back to the start.
// If loading fails the player keeps the defaults and nothing is saved; an
// expired login goes to the login page, like the other pages.
// Renders nothing. Must sit inside AuthProvider and the router.
export default function SettingsLoader() {
  const { authToken, logout } = useAuth();
  const { setLoading, replaceSettings } = useSettings();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  // Set when the load finds the login expired
  const expired = useRef(false);

  // navigate changes between renders; keep the latest one so the effect
  // below only re-runs when the login itself changes
  const navigateRef = useRef(navigate);
  useLayoutEffect(() => {
    navigateRef.current = navigate;
  }, [navigate]);

  // Log out only once the login page is showing: logging out first would
  // let a page's own "logged out" check (e.g. Settings) send the player to
  // the landing page instead
  useEffect(() => {
    if (!expired.current || pathname !== '/login') return;
    expired.current = false;
    logout();
  }, [pathname, logout]);

  useEffect(() => {
    if (!authToken) {
      replaceSettings(mockSettings);
      return undefined;
    }

    // A reply that arrives after a log out or another login is ignored
    let current = true;
    setLoading(true);
    getSettings().then(
      (reply) => {
        if (!current) return;
        const saved = normalizeSettings(reply.settings);
        replaceSettings({
          ...mockSettings,
          masterVolume: saved.masterVolume,
          soundEffects: saved.soundEffects,
        });
      },
      (err) => {
        if (!current) return;
        replaceSettings(mockSettings);
        if (err instanceof ApiError && err.message === 'not logged in') {
          expired.current = true;
          navigateRef.current('/login', { replace: true });
        }
      },
    );
    return () => {
      current = false;
    };
  }, [authToken, setLoading, replaceSettings]);

  return null;
}
