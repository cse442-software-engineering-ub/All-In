// Every audio file the app plays, in one place. Each one is imported through
// Vite, so it is copied into the build with a hashed name, and a missing or
// misnamed file stops `npm run build` instead of leaving the app silent.
// Sources and licences: src/assets/audio/CREDITS.md.
import casinoLounge from '../assets/audio/casino-lounge.mp3'
import ding from '../assets/audio/ding.mp3'

export const SOUNDS = {
  // looping background music (card 146)
  casinoLounge,
  // played when Sound Effects is turned on in Settings (card 124)
  ding,
}
