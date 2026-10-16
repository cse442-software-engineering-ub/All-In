// Sample statistics for the Statistics page until a stats endpoint exists.
// One entry per game: totals plus that game's history (any order; the page
// sorts newest first). amount is the coins won (+) or lost (-) that round.
// Edit and save to try other cases, e.g. an empty game or a long history.
const mockStats = [
  {
    gameId: 'coin-flip',
    name: 'Coin Flip',
    icon: '🪙',
    wins: 3,
    losses: 2,
    net: 10,
    history: [
      { id: 'cf-1', playedAt: '2026-10-11T14:05:00', result: 'win', amount: 10 },
      { id: 'cf-2', playedAt: '2026-10-11T14:07:00', result: 'loss', amount: -10 },
      { id: 'cf-3', playedAt: '2026-10-12T19:30:00', result: 'win', amount: 10 },
      { id: 'cf-4', playedAt: '2026-10-13T09:12:00', result: 'loss', amount: -10 },
      { id: 'cf-5', playedAt: '2026-10-14T21:45:00', result: 'win', amount: 10 },
    ],
  },
  {
    gameId: 'slots',
    name: 'Slots',
    icon: '🎰',
    wins: 1,
    losses: 0,
    net: 50,
    history: [
      { id: 'sl-1', playedAt: '2026-10-13T18:20:00', result: 'win', amount: 50 },
    ],
  },
];

export default mockStats;