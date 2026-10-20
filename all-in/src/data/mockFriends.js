// Sample players for the Friends page until the friends endpoints exist.
// lifetimeGains is what the page turns into "Level N" (src/utils/level.js),
// the same field the friends endpoints will send. Edit and save to try other
// cases, e.g. an empty friends list or a long one.

// Already the player's friends when the page opens, in list order
export const mockFriends = [
  { username: 'ChipMaster99', lifetimeGains: 3300 },
  { username: 'LuckyRiver', lifetimeGains: 500 },
  { username: 'PocketAces_Jo', lifetimeGains: 120 },
];

// Players who aren't friends yet; search finds these and the friends above
export const mockOtherPlayers = [
  { username: 'FoldOrFight', lifetimeGains: 900 },
  { username: 'RiverRunner', lifetimeGains: 260 },
  { username: 'RiverQueen', lifetimeGains: 0 },
];
