// Strategy tips for each game, shown under the game rows on the Statistics
// page, by game id (the same ids as howToPlay.js and gameArt.js). The odds
// match the PHP game code: slotsGame.php picks 3 of 5 symbols at random,
// coinFlipGame.php is random_int(0, 1), rouletteRules.php spins 0 to 36, and
// blackjackGame.php plays both hands by itself (draw to 17). Nothing here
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
    odds: 'Both hands play by themselves and draw to 17, so luck decides each round.',
    tips: [
      'The only choice you make is the bet, so keep it a small part of your balance.',
      'Blackjack (21 on the first two cards) pays 1.5 times your bet.',
      'A tie gives your bet back, so you lose nothing on a push.',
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
