// TEMPORARY mock data. Once the database schema is settled, this gets
// replaced by fetch() calls to PHP endpoints (e.g. api/me.php).
// Keep field names in sync with whatever the PHP API ends up returning.

export const mockUser = {
  username: 'teststu',
  avatarUrl: null, // URL of an uploaded picture, or null to show initials
  level: 3,
  chips: 0,
  recentlyPlayed: { gameId: 'coin-flip', name: 'Coin Flip', lastPlayed: 'today' },
  dailyBonusClaimed: false,
}

export const DAILY_BONUS_AMOUNT = 250

// Games shown in the home grid. `featured: false` games are playable
// (e.g. via Recently Played) but not shown as a tile.
export const games = [
  { id: 'slots', name: 'Slots', icon: '🎰', theme: 'slots', featured: true },
  { id: 'poker', name: 'Poker', icon: '♠️', theme: 'poker', featured: true },
  { id: 'blackjack', name: 'Blackjack', icon: '🃏', theme: 'blackjack', featured: true },
  { id: 'roulette', name: 'Roulette', icon: '🎡', theme: 'roulette', featured: true },
  { id: 'coin-flip', name: 'Coin Flip', icon: '🪙', theme: 'coin', featured: false },
]
