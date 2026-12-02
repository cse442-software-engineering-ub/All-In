// Every audio file the app plays, in one place. Each one is imported through
// Vite, so it is copied into the build with a hashed name, and a missing or
// misnamed file stops `npm run build` instead of leaving the app silent.
// Sources and licences: src/assets/audio/CREDITS.md.
import casinoLounge from '../assets/audio/casino-lounge.mp3'
import ding from '../assets/audio/ding.mp3'
import bonusSmall from '../assets/audio/bonus-small.mp3'
import bonusBig from '../assets/audio/bonus-big.mp3'
import slotsLever from '../assets/audio/slots-lever.mp3'
import slotsReels from '../assets/audio/slots-reels.mp3'
import slotsWin from '../assets/audio/slots-win.mp3'
import pokerRoom from '../assets/audio/poker-room.mp3'
import pokerDeal from '../assets/audio/poker-deal.mp3'
import pokerChips from '../assets/audio/poker-chips.mp3'
import pokerFold from '../assets/audio/poker-fold.mp3'
import pokerCheck from '../assets/audio/poker-check.mp3'
import pokerTurn from '../assets/audio/poker-turn.mp3'
import pokerTick from '../assets/audio/poker-tick.mp3'
import blackjackDeal from '../assets/audio/blackjack-deal.wav'
import blackjackFlip from '../assets/audio/blackjack-flip.wav'
import blackjackChip from '../assets/audio/blackjack-chip.wav'
import blackjackClear from '../assets/audio/blackjack-clear.wav'
import blackjackTurn from '../assets/audio/blackjack-turn.wav'
import blackjackInsurance from '../assets/audio/blackjack-insurance.wav'
import blackjackWin from '../assets/audio/blackjack-win.wav'
import blackjackBlackjack from '../assets/audio/blackjack-blackjack.wav'
import blackjackLose from '../assets/audio/blackjack-lose.wav'
import blackjackBust from '../assets/audio/blackjack-bust.wav'
import blackjackPush from '../assets/audio/blackjack-push.wav'
import blackjackShuffle from '../assets/audio/blackjack-shuffle.wav'
import blackjackTick from '../assets/audio/blackjack-tick.wav'
import coinToss from '../assets/audio/coin-toss.mp3'
import rouletteSpin from '../assets/audio/roulette-spin.mp3'
import gameWin from '../assets/audio/game-win.mp3'
import gameLose from '../assets/audio/game-lose.mp3'

export const SOUNDS = {
  // looping background music (card 146)
  casinoLounge,
  // played when Sound Effects is turned on in Settings (card 124)
  ding,
  // Daily Bonus Wheel wins (card 152): a soft chime for a small win and a
  // jackpot sound for a big win. Card 153 plays them when the wheel stops
  // and decides which prizes count as big.
  bonusSmall,
  bonusBig,
  // Lucky Sevens (card 196): the lever when Spin is pressed, the reels while
  // they roll (stopped when the last one lands) and a short win jingle. A
  // losing spin plays nothing.
  slotsLever,
  slotsReels,
  slotsWin,
  // poker (card 195): looping music on the poker pages, and the table's
  // sound effects (played by src/audio/pokerSounds.js)
  pokerRoom,
  pokerDeal,
  pokerChips,
  pokerFold,
  pokerCheck,
  pokerTurn,
  pokerTick,
  // blackjack (card 193): the table's sound effects, played by
  // src/audio/blackjackSounds.js. Made by scripts/make-blackjack-audio.py.
  blackjackDeal,
  blackjackFlip,
  blackjackChip,
  blackjackClear,
  blackjackTurn,
  blackjackInsurance,
  blackjackWin,
  blackjackBlackjack,
  blackjackLose,
  blackjackBust,
  blackjackPush,
  blackjackShuffle,
  blackjackTick,
  // Coin Flip and Roulette (card 197), played by src/audio/gameSounds.js
  coinToss,
  rouletteSpin,
  gameWin,
  gameLose,
}
