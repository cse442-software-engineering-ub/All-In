// Cover art for each game, by game id: the same original illustrations the
// Game Selection cards use. Components that show a game picture import this
// map instead of the emoji icon.
import slotsArt from '../assets/games/art/slots.svg'
import pokerArt from '../assets/games/art/poker.svg'
import blackjackArt from '../assets/games/art/blackjack.svg'
import rouletteArt from '../assets/games/art/roulette.svg'
import coinFlipArt from '../assets/games/art/coin-flip.svg'

export const GAME_ART = {
  slots: slotsArt,
  poker: pokerArt,
  blackjack: blackjackArt,
  roulette: rouletteArt,
  'coin-flip': coinFlipArt,
}