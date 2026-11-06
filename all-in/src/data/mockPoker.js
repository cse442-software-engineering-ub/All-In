// TEMPORARY sample game for the Poker table page (card 169). Nothing here
// comes from the server yet; a later connection task replaces it with
// api/poker/getGameState.php (card 167). Each "moment" is one snapshot of a
// game, shaped like what the page needs from the server. In the browser
// console, allInPoker.show('showdown') (etc.) switches between them.
//
// Chips are what a player has at the table, including what they have bet
// this round (the server only takes bets out when the round ends), so a
// raise, which is your TOTAL bet this round, can be at most your chips.

// Who is who: avatar file in public/avatars/, title ('' shows "Rookie"), level
export const mockProfiles = {
  HighRoller: { avatar: 'avatars/crown.png', title: 'High Roller', level: 9 },
  Ana: { avatar: 'avatars/lucky_cat.png', title: 'Card Shark', level: 12 },
  Bo: { avatar: 'avatars/dice.png', title: '', level: 3 },
  LuckyLuke_with_a_really_long_name: { avatar: 'avatars/cherries.png', title: 'Lucky Streak', level: 5 },
  Cy: { avatar: '', title: 'Rookie', level: 1 },
};

const ME = 'HighRoller';
const LONG = 'LuckyLuke_with_a_really_long_name';

// The 5 players in seat order, you first. bet = chips in this round.
function players(over = {}) {
  const base = [
    { username: ME, balance: 860, bet: 40, folded: false },
    { username: 'Ana', balance: 1240, bet: 40, folded: false },
    { username: 'Bo', balance: 610, bet: 40, folded: false },
    { username: LONG, balance: 980, bet: 0, folded: true },
    { username: 'Cy', balance: 310, bet: 40, folded: false },
  ];
  return base.map((p) => ({ ...p, ...(over[p.username] ?? {}) }));
}

const table = {
  me: ME,
  blinds: [20, 40],
  smallBlind: 'Ana',
  bigBlind: 'Bo',
};

export const mockMoments = {
  yourTurn: {
    ...table,
    stage: 'Flop',
    shown: ['QH', '7S', '2D'],
    pot: 200,
    betNeeded: 40,
    myCards: ['QS', 'QD'],
    myHand: 'Three of a kind',
    turn: ME,
    players: players(),
  },
  facingRaise: {
    ...table,
    stage: 'Turn',
    shown: ['QH', '7S', '2D', 'JC'],
    pot: 360,
    betNeeded: 120,
    myCards: ['QS', 'QD'],
    myHand: 'Three of a kind',
    turn: ME,
    players: players({ [ME]: { bet: 0 }, Ana: { bet: 120 }, Bo: { bet: 0 }, Cy: { bet: 0 } }),
  },
  othersTurn: {
    ...table,
    stage: 'Pre-flop',
    shown: [],
    pot: 0,
    betNeeded: 40,
    myCards: ['AH', '9C'],
    myHand: 'Ace high',
    turn: 'Bo',
    players: players(),
  },
  showdown: {
    ...table,
    stage: 'Showdown',
    shown: ['QH', '7S', '2D', 'JC', 'QC'],
    pot: 520,
    betNeeded: 0,
    myCards: ['QS', 'QD'],
    myHand: 'Four of a kind',
    turn: null,
    result: { winner: ME, amount: 520, hand: 'Four of a kind' },
    bestFive: ['QS', 'QD', 'QH', 'QC', 'JC'],
    showdown: { Ana: ['JH', 'JD'], Bo: ['7H', '7D'], Cy: ['AS', 'KD'] },
    players: players({ [ME]: { bet: 0 }, Ana: { bet: 0 }, Bo: { bet: 0 }, Cy: { bet: 0 } }),
  },
  allFolded: {
    ...table,
    stage: 'Flop',
    shown: ['QH', '7S', '2D'],
    pot: 240,
    betNeeded: 0,
    myCards: ['4S', '9D'],
    myHand: '',
    turn: null,
    result: { winner: 'Ana', amount: 240, hand: null },
    players: players({
      [ME]: { bet: 0, folded: true },
      Ana: { bet: 0 },
      Bo: { bet: 0, folded: true },
      Cy: { bet: 0, folded: true },
    }),
  },
  youreOut: {
    ...table,
    stage: 'River',
    shown: ['QH', '7S', '2D', 'JC', '3S'],
    pot: 300,
    betNeeded: 80,
    myCards: [],
    myHand: '',
    turn: 'Cy',
    out: true,
    players: players({ [ME]: { balance: 0, bet: 0, folded: true } }),
  },
  gameOver: {
    ...table,
    stage: '',
    shown: [],
    pot: 0,
    betNeeded: 0,
    myCards: [],
    myHand: '',
    turn: null,
    gameOver: { winner: 'Ana' },
    players: players({ [ME]: { bet: 0 }, Ana: { bet: 0 }, Bo: { bet: 0 }, Cy: { bet: 0 } }),
  },
  twoPlayers: {
    ...table,
    smallBlind: ME,
    bigBlind: 'Ana',
    stage: 'Pre-flop',
    shown: [],
    pot: 0,
    betNeeded: 40,
    myCards: ['KH', 'KC'],
    myHand: 'Pair of Kings',
    turn: ME,
    players: [
      { username: ME, balance: 980, bet: 20, folded: false },
      { username: 'Ana', balance: 960, bet: 40, folded: false },
    ],
  },
};

// The moment the page opens on
export const FIRST_MOMENT = 'yourTurn';
