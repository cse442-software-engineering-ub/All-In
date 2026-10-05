// Mock profiles for building the profile page before the profile
// endpoint exists. Pick one with ?mock=<name> (defaults to "full").
// Field names match the profile endpoint's planned response.
//
// avatar is a path relative to the site root (all-in/public/), the same
// way userData.avatar stores it. null means "use the default avatar".
// collectables lists the IDs (1-6) of collectibles the player owns.

const full = {
  username: 'ChipMaster99',
  title: 'High Roller',
  balance: 250,
  lifetimeGains: 300,
  avatar: 'avatars/sample.png',
  collectables: [1, 2, 3],
};

const newPlayer = {
  username: 'NewPlayer',
  title: 'Rookie',
  balance: 0,
  lifetimeGains: 0,
  avatar: 'avatars/sample.png',
  collectables: [],
};

const mockProfiles = {
  full,
  noAvatar: { ...full, avatar: null },
  newPlayer,
  edge99: { ...newPlayer, balance: 99, lifetimeGains: 99 },
  edge100: { ...newPlayer, balance: 100, lifetimeGains: 100 },
  longName: { ...full, username: 'W'.repeat(100) },
  huge: { ...full, lifetimeGains: 1000000000 },
  negative: { ...newPlayer, lifetimeGains: -50 },
};

export default mockProfiles;
