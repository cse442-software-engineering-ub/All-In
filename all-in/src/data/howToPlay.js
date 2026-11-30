// The "How to play" rules for each game (card 89), by game id (the same ids
// as mockData.js's games). Shown by HowToPlay.jsx; nothing here comes from
// the server.
export const HOW_TO_PLAY = {
  slots: {
    name: 'Lucky Sevens',
    steps: [
      'Pick a bet: 1000, 5000, 10K or 50K.',
      'Press Spin. The three reels stop one at a time.',
      'Three of the same picture wins 3 times your bet.',
      'Three 7s win 10 times your bet.',
      'Anything else loses your bet.',
    ],
  },
  'coin-flip': {
    name: 'Coin Flip',
    steps: [
      'Pick Heads or Tails.',
      'Pick a bet, or type your own (1,000 to 100,000, and no more than your balance) and press Set.',
      'Press the coin to flip it.',
      'If it lands on your side, you win your bet. If not, you lose it.',
    ],
  },
  blackjack: {
    name: 'Blackjack',
    steps: [
      'Click chips to build your bet (at least 1,000), then press Deal. Undo, Clear and Rebet change the bet.',
      'Cards count their number, J, Q and K count 10, and an Ace counts 11 or 1. Get closer to 21 than the dealer without going over.',
      'Hit (H) takes a card. Stand (S) keeps your hand. Double (D) doubles your bet for exactly one more card.',
      'Split (P) turns two cards of the same value into two hands, each with its own bet (up to 4 hands). Split Aces get one card each.',
      'Surrender (R), only as your first move, gives up the hand and returns half your bet.',
      'If the dealer shows an Ace you are offered Insurance (half your bet, pays 2 to 1 if the dealer has Blackjack).',
      'The dealer draws to 16 and stands on all 17s. Over 21 is a bust. A win pays 1 to 1, a tie returns your bet, and Blackjack (21 with your first two cards) pays 3 to 2.',
    ],
  },
  roulette: {
    name: 'Roulette',
    steps: [
      'Pick a chip: 1000, 5000, 10K or 50K.',
      'Pick one bet: Red, Black, Odd, Even, 1-18, 19-36, or one number from 0 to 36.',
      'Press Spin. The wheel stops on one number.',
      'Red, Black, Odd, Even, 1-18 and 19-36 pay 1 to 1. One number pays 35 to 1.',
      '0 loses every bet except a bet on 0.',
    ],
  },
  poker: {
    name: 'Poker',
    steps: [
      'Host a lobby or join one. Everyone pays the entry cost and starts with 1,000 table chips.',
      'Each hand you get 2 cards only you can see. Up to 5 shared cards are added in the middle.',
      'On your turn, Fold (give up the hand), Check or Call (match the bet), or Raise (bet more).',
      'The best 5-card hand from your 2 cards and the shared cards wins the pot.',
      "The blinds (forced bets) go up as you play. The last player with chips wins everyone's entry cost.",
    ],
  },
}
