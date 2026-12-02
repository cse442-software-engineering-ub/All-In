// Strategy tips for each game (card 238's updated list), shown on the
// Statistics page, in each game's tip bar and in How to play, by game id
// (the same ids as howToPlay.js and gameArt.js). The numbers match the PHP
// game code: slotsGame.php picks 3 of 5 symbols at random, coinFlipGame.php
// is random_int(0, 1), rouletteRules.php spins 0 to 36, and blackjackHands.php deals from a 6-deck shoe and the dealer stands on all
// 17s (you choose Hit, Stand, Double, Split, Surrender). Nothing here
// comes from the server.
export const STRATEGIES = [
  {
    gameId: 'coin-flip',
    name: 'Coin Flip',
    tips: [
      'Heads and tails each win 50% of the time, and a win pays 1 to 1, so over many flips you neither gain nor lose on average.',
      'Two losses in a row happen 25% of the time, three in a row 12.5%, and five in a row about 3%. After any streak, the next flip is still exactly 50/50.',
      "If you've been doubling your bet after every loss, be careful. Five losses in a row starting at 1,000 means you'd need a 32,000 bet just to win back 1,000.",
      "If you're up after a run of flips, that's normal swing, not skill. It's a good moment to stop or lower your bet.",
      "If you're down, the next flips won't \"owe\" you anything. Keep your bet the same instead of raising it to win it back.",
      'If each flip is a quarter of your balance, three losses in a row (1 in 8) would leave you with less than half. Smaller bets let you ride out bad runs.',
    ],
  },
  {
    gameId: 'slots',
    name: 'Lucky Sevens',
    tips: [
      'Lucky Sevens has 3 reels with 5 symbols each (7, BAR, BELL, CHERRY, STAR), so there are 125 possible spins. You only win when all 3 reels match.',
      'Three matching symbols (not 7s) pays 3x your bet. That happens 4 times in 125 spins, about 1 in 31.',
      'Three 7s pays 10x your bet. That happens 1 time in 125 spins.',
      'Overall, you win about 1 spin in 25 (4%). Going 25 spins without a win is normal, and even 50 spins without a win happens about 1 time in 8.',
      'Over time, the machine pays back about 18% of what you bet. A 1,000-coin spin loses about 824 on average, which makes this our riskiest game.',
      "If you've been raising your bet after a losing spin, stop. With 24 losses in every 25 spins, chasing losses empties a balance fastest here.",
      "A long run without a win doesn't make the next spin more likely to win. Every spin has the same 1 in 25 chance.",
    ],
  },
  {
    gameId: 'blackjack',
    name: 'Blackjack',
    tips: [
      'Our table uses 6 decks, the dealer stands on all 17s, blackjack pays 3 to 2, and you can double after splitting and surrender your first two cards.',
      'Stand on hard 17 or more. Hit Ace + 6 (soft 17), because the Ace can still count as 1. Always hit on 11 or less, since no card can bust you.',
      'When the dealer shows 2 to 6, stand on 13 or more and let the dealer risk busting. Stand on 12 against 4 to 6.',
      'When the dealer shows 7 or higher, keep hitting 12 to 16, because the dealer will likely reach 17.',
      'Double on 11 against a dealer 2 to 10, and on 10 against 2 to 9. Double on 9 only against 3 to 6.',
      'Ace + 7 (soft 18): stand against 2, 7 or 8, double against 3 to 6, and hit against 9, 10 or Ace.',
      'Always split Aces and 8s. Splitting 8s turns a weak 16 into two fresh hands, and each Ace can start a strong new hand.',
      'Never split 10s or 5s. Two 10s already make 20, and two 5s make 10, which is a great hand to double.',
      'Surrender hard 16 against a dealer 9, 10 or Ace, and hard 15 against a 10. You get half your bet back instead of likely losing all of it.',
      'Skip insurance. It costs half your bet and only pays when the dealer has blackjack behind the Ace, which happens less than 1 time in 3.',
      "If you keep standing on 12 to 16 against a dealer 7 or higher, or hitting 17 or more, that's where most of your coins are going. Fix those two first.",
    ],
  },
  {
    gameId: 'roulette',
    name: 'Roulette',
    tips: [
      'Our wheel has 37 numbers: 0 to 36. 0 is green, and every bet except a single number loses when the ball lands on 0.',
      'Red, black, odd, even, 1-18 and 19-36 each cover 18 numbers and pay 1 to 1. Your chance is 18 in 37 (48.6%), not 50%, because of the 0.',
      "A single number pays 35 to 1, but you only hit it 1 time in 37 (2.7%). Even after 37 spins, there's about a 1 in 3 chance you haven't hit your number yet.",
      'Every bet on the table loses about 27 for every 1,000 bet over time (a 2.7% house edge), so no bet is "smarter" than another in the long run. They only differ in how often they win.',
      "If most of your spins are losing, you're probably betting on single numbers a lot. Outside bets (red, black, odd, even, 1-18, 19-36) win almost half the time.",
      "The wheel has no memory. A color or number that hasn't come up in 20 spins has the same chance on the next spin as any other.",
    ],
  },
  {
    gameId: 'poker',
    name: 'Poker',
    // Poker games aren't saved per player, so these basics are the same for
    // everyone (Statistics shows them under "Basic tips")
    tips: [
      "Play AA, KK, QQ and A-K strongly: raise instead of just calling when you're the first one in.",
      'When you act early, play tighter. Hands like A-10 or K-J with different suits are hard to play when several players can still raise after you.',
      "When you act last, you can play more hands, like 7-8 of the same suit, because you see everyone else's move first.",
      'Top pair with a strong kicker (A-K on an A-7-3 board) is worth betting. Slow down if the board shows three cards of one suit or a possible straight and someone raises big.',
      'With a flush draw after the flop, 9 cards finish it: about 35% with two cards to come and about 19% with one.',
      'Check the pot odds before calling. If the pot is 100 and someone bets 50, you call 50 to win 200, so you need to win at least 25% of the time.',
      "Don't call just because you have a pair. A big raise on a scary board often means your pair is beaten.",
      "Watch the blinds. When you're low on chips, wait for a good hand and go all in.",
    ],
  },
]
