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
}
