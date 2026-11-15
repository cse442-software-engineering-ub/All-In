// Blackjack table sounds (card 142), made with the Web Audio API so there
// are no audio files to license. They follow the app's Master Volume and
// Sound Effects settings (channelVolume in sharedPlayer.js) and the table's
// own mute switch, which starts muted.
import { channelVolume } from './sharedPlayer'

let ctx = null

function audio() {
  if (!ctx) {
    const Ctx = window.AudioContext || window.webkitAudioContext
    if (!Ctx) return null
    ctx = new Ctx()
  }
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

// A short burst of filtered noise (swish, clack, thud)
function noise(c, out, { start, length, freq, q = 1, type = 'bandpass', peak = 0.5 }) {
  const buffer = c.createBuffer(1, Math.ceil(c.sampleRate * length), c.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buffer
  const filter = c.createBiquadFilter()
  filter.type = type
  filter.frequency.value = freq
  filter.Q.value = q
  const env = c.createGain()
  env.gain.setValueAtTime(peak, start)
  env.gain.exponentialRampToValueAtTime(0.0001, start + length)
  src.connect(filter).connect(env).connect(out)
  src.start(start)
}

function note(c, out, { start, length, freq, type = 'triangle', peak = 0.3 }) {
  const osc = c.createOscillator()
  osc.type = type
  osc.frequency.value = freq
  const env = c.createGain()
  env.gain.setValueAtTime(0.0001, start)
  env.gain.exponentialRampToValueAtTime(peak, start + 0.015)
  env.gain.exponentialRampToValueAtTime(0.0001, start + length)
  osc.connect(env).connect(out)
  osc.start(start)
  osc.stop(start + length + 0.05)
}

const SOUNDS = {
  deal: (c, out, t) => noise(c, out, { start: t, length: 0.12, freq: 3200, q: 0.8, peak: 0.35 }),
  flip: (c, out, t) => noise(c, out, { start: t, length: 0.06, freq: 5000, q: 2, peak: 0.4 }),
  chip: (c, out, t) => {
    noise(c, out, { start: t, length: 0.05, freq: 2500, q: 6, peak: 0.5 })
    noise(c, out, { start: t + 0.04, length: 0.04, freq: 2800, q: 6, peak: 0.3 })
  },
  win: (c, out, t) => [523, 659, 784].forEach((f, i) => note(c, out, { start: t + i * 0.09, length: 0.25, freq: f })),
  blackjack: (c, out, t) => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => note(c, out, { start: t + i * 0.09, length: 0.3, freq: f, peak: 0.35 })),
  bust: (c, out, t) => {
    note(c, out, { start: t, length: 0.35, freq: 110, type: 'sine', peak: 0.6 })
    noise(c, out, { start: t, length: 0.2, freq: 180, type: 'lowpass', peak: 0.6 })
  },
  shuffle: (c, out, t) => {
    for (let i = 0; i < 8; i++) noise(c, out, { start: t + i * 0.06, length: 0.05, freq: 2600 + i * 120, q: 1.2, peak: 0.25 })
  },
}

// Plays one sound by name when the table isn't muted.
export function playTableSound(name, muted) {
  if (muted) return
  const volume = channelVolume('sfx')
  if (volume <= 0 || !SOUNDS[name]) return
  try {
    const c = audio()
    if (!c) return
    const out = c.createGain()
    out.gain.value = volume
    out.connect(c.destination)
    SOUNDS[name](c, out, c.currentTime + 0.01)
  } catch {
    // no audio in this browser: stay silent
  }
}
