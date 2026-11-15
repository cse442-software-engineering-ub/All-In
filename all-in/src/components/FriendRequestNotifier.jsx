import { useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getFriendRequests } from '../api/friends';
import { notify } from '../audio/sharedPlayer';

// Friend request notifications (added with card 198). While the player is
// logged in it asks getFriendRequests.php every POLL_MS:
// - right after logging in, if requests are already waiting:
//   "You have 2 friend requests" (once)
// - after that, for each new one: "<name> sent you a friend request"
// Each notification is a link to the Friends page. The names already told
// about are kept for this tab and login (sessionStorage), so a reload or a
// page change doesn't repeat them. Renders nothing. Must sit inside
// AuthProvider.

const POLL_MS = 15000;
const SEEN_KEY = 'allInFriendRequestsSeen';
const FRIENDS = '#/friends';
// More new requests than this at once become one "You have N" notification
const MAX_ONE_BY_ONE = 3;

// Which login the saved names belong to: the start of the token is enough to
// tell logins apart, and the token itself isn't stored again
const loginTag = (token) => token.slice(0, 8);

function loadSeen(token) {
  try {
    const saved = JSON.parse(sessionStorage.getItem(SEEN_KEY));
    return saved && saved.login === loginTag(token) ? new Set(saved.names) : null;
  } catch {
    return null;
  }
}

function saveSeen(token, names) {
  try {
    sessionStorage.setItem(SEEN_KEY, JSON.stringify({ login: loginTag(token), names }));
  } catch {
    // storage blocked: the notifications may repeat after a reload
  }
}

const plural = (n) => `${n} friend request${n === 1 ? '' : 's'}`;

export default function FriendRequestNotifier() {
  const { authToken } = useAuth();

  useEffect(() => {
    if (!authToken) return undefined;
    let live = true;
    let timer = null;

    async function check() {
      // a hidden tab waits until it's looked at again
      if (document.hidden) {
        timer = setTimeout(check, POLL_MS);
        return;
      }
      try {
        const data = await getFriendRequests();
        if (!live) return;
        const names = (Array.isArray(data.requests) ? data.requests : []).map((r) => r.username);
        const seen = loadSeen(authToken);
        if (seen === null) {
          // first check for this login: one summary of what's waiting
          if (names.length > 0) notify(`You have ${plural(names.length)}`, 'friendRequest', { href: FRIENDS });
        } else {
          const fresh = names.filter((n) => !seen.has(n));
          if (fresh.length > MAX_ONE_BY_ONE) {
            notify(`You have ${plural(fresh.length)}`, 'friendRequest', { href: FRIENDS });
          } else {
            fresh.forEach((n) => notify(`${n} sent you a friend request`, 'friendRequest', { href: FRIENDS }));
          }
        }
        // only the requests still waiting, so one sent again later is news
        saveSeen(authToken, names);
      } catch {
        // not logged in any more or the server failed: try again later;
        // the pages themselves deal with an expired login
        if (!live) return;
      }
      timer = setTimeout(check, POLL_MS);
    }

    check();
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [authToken]);

  return null;
}
