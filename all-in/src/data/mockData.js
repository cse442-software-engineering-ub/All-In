// TEMPORARY mock data for the home page. There's no backend for these yet;
// once there is, they get replaced by fetch() calls to PHP endpoints.
// The username, avatar and level come from src/data/mockProfiles.js and the
// balance from BalanceContext, the same as the rest of the site.

export const mockHome = {
  recentlyPlayed: { gameId: 'coin-flip', name: 'Coin Flip', lastPlayed: 'today' },
  dailyBonusClaimed: false,
}

export const DAILY_BONUS_AMOUNT = 250

// Games shown in the home grid. `path` overrides /games/<id> for games that
// already have their own page. `featured: false` games are playable
// (e.g. via Recently Played) but not shown as a tile.
export const games = [
  { id: 'slots', name: 'Slots', icon: '🎰', theme: 'slots', featured: true, path: '/games/lucky-sevens' },
  { id: 'poker', name: 'Poker', icon: '♠️', theme: 'poker', featured: true, path: '/lobbies' },
  { id: 'blackjack', name: 'Blackjack', icon: '🃏', theme: 'blackjack', featured: true, path: '/games/blackjack' },
  { id: 'roulette', name: 'Roulette', icon: '🎡', theme: 'roulette', featured: true, path: '/games/roulette' },
  { id: 'coin-flip', name: 'Coin Flip', icon: '🪙', theme: 'coin', featured: false, path: '/games/coin-flip' },
]

export function gamePath(game) {
  return game.path ?? `/games/${game.id}`
}
