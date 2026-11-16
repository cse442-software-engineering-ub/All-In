// Strategy tips for each game, shown under the game rows on the Statistics
// page, by game id (the same ids as howToPlay.js and gameArt.js). The odds
// match the PHP game code: slotsGame.php picks 3 of 5 symbols at random,
// coinFlipGame.php is random_int(0, 1), rouletteRules.php spins 0 to 36, and
// blackjackHands.php deals from a 6-deck shoe and the dealer stands on all
// 17s (you choose Hit, Stand, Double, Split, Surrender). Nothing here
// comes from the server.
export const STRATEGIES = [
  {
    gameId: 'coin-flip',
    name: 'Coin Flip',
    odds: 'You win 1 flip in 2 (50%).',
    tips: [
      'Heads and Tails are equally likely, and past flips never change the next one.',
      'Doubling your bet after a loss can empty your balance fast. Keep bets steady.',
      'Small bets let you play more flips before you run low.',
    ],
  },
  {
    gameId: 'slots',
    name: 'Lucky Sevens',
    odds: 'Three matching pictures come up about 1 spin in 25 (4%). Three 7s about 1 in 125.',
    tips: [
      'Most spins lose, so pick a bet you can repeat many times.',
      'A machine is never "due" for a win. Every spin is new.',
      'Set a number of spins before you start, and stop when you reach it.',
    ],
  },
  {
    gameId: 'blackjack',
    name: 'Blackjack',
    odds: 'Your choices matter here: playing each hand well keeps the house edge under 1%.',
    tips: [
      'Stand on 17 or more (but hit Ace + 6, where the Ace can still count as 1). Always hit on 11 or less: you can\'t bust.',
      'When the dealer shows 2 to 6, stand on 13 or more and let the dealer risk busting.',
      'When the dealer shows 7 or higher, keep hitting until you reach 17.',
      'Double on 11, and on 10 unless the dealer shows a 10 or an Ace.',
      'Always split Aces and 8s. Never split 10s or 5s.',
      'Skip insurance: over time it loses more than it saves.',
    ],
  },
  {
    gameId: 'roulette',
    name: 'Roulette',
    odds: 'Red, Black, Odd, Even, 1-18 or 19-36 wins 18 spins in 37 (about 49%). One number wins 1 in 37 (about 3%).',
    tips: [
      'Outside bets (Red, Black, Odd, Even, 1-18, 19-36) win often but pay 1 to 1.',
      'One number pays 35 to 1 but wins rarely. Use small chips for it.',
      'The 0 is why outside bets win a little less than half the time.',
    ],
  },
  {
    gameId: 'poker',
    name: 'Poker',
    odds: 'Skill matters here: your choices change how much you win or lose.',
    tips: [
      'Fold weak starting cards. Pairs and high cards like A, K and Q are worth playing.',
      'Raise with strong hands so other players pay to stay in.',
      'Watch the blinds go up. With few chips left, wait for a good hand and go all in.',
    ],
  },
]
