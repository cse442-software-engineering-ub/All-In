// Sample data for the Friends page until card 145 connects it to the
// friends endpoints. Field names match what those endpoints send:
// avatar is a path relative to the site root (all-in/public/), the same way
// userData.avatar stores it, and null means "use avatars/default.png".
// lifetimeGains is what the page turns into "Level N" (src/utils/level.js).
// Any order is fine; the page sorts both lists A to Z, ignoring capitals.

// Already the player's friends (Levels 1, 3 and 5)
export const mockFriends = [
  { username: 'ChipMaster99', avatar: 'avatars/sample.png', lifetimeGains: 300 },
  { username: 'aceOfSpades', avatar: null, lifetimeGains: 0 },
  { username: 'LuckyLuke_with_a_really_long_username_that_keeps_going', avatar: null, lifetimeGains: 900 },
];

// Players who sent the player a friend request (Levels 4 and 2)
export const mockRequests = [
  { username: 'newbie42', avatar: null, lifetimeGains: 120 },
  { username: 'HighRoller', avatar: 'avatars/sample.png', lifetimeGains: 500 },
];
