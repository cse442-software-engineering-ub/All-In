// Collector items a game reply can unlock ("newCollectable" in
// coinFlipGame.php, slotsGame.php, rouletteGame.php and blackjackGame.php;
// the rules are in api/gameLogic/collectables.php), by id. Ids and names
// match the Profile page's COLLECTIBLES. An id missing here shows no unlock
// message. The Crown (5) is given when a Poker game ends, so it only shows
// on Profile.
export const COLLECTIBLE_ITEMS = {
  1: { icon: '🏅', name: 'Sports Medal' },
  2: { icon: '🥇', name: 'Gold Medal' },
  3: { icon: '💍', name: 'Ring' },
  4: { icon: '🎖️', name: 'Military Medal' },
  5: { icon: '👑', name: 'Crown' },
  6: { icon: '💎', name: 'Gem' },
}
