// The one player every sound, music track and notification must go through.
// It reads the current settings each time, so a change applies right away.
import { DEFAULT_SETTINGS } from '../settings/settingsSchema';

// The app's audio files, from one place (src/audio/sounds.js)
export { SOUNDS } from './sounds';

let settings = { ...DEFAULT_SETTINGS };
let audioCtx = null;
let music = null; // { el } for a real file, or { gain, timer, nodes } for the test tune
const notificationListeners = new Set();

// Called by SettingsProvider whenever the settings change.
export function applySettings(next) {
  settings = next;
  updateMusicVolume();
}

// 0..1 volume for a channel ('sfx' or 'music'). Master Volume sets both;
// Sound Effects turns only the effects off, so music follows Master Volume.
export function channelVolume(channel) {
  if (channel === 'sfx' && !settings.soundEffects) return 0;
  return settings.masterVolume / 100;
}

function getAudioCtx() {
  if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if (audioCtx.state === 'suspended') audioCtx.resume();
  return audioCtx;
}

function tone(ctx, destination, freq, start, length) {
  const osc = ctx.createOscillator();
  const env = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.value = freq;
  env.gain.setValueAtTime(0.0001, start);
  env.gain.exponentialRampToValueAtTime(0.4, start + 0.02);
  env.gain.exponentialRampToValueAtTime(0.0001, start + length);
  osc.connect(env).connect(destination);
  osc.start(start);
  osc.stop(start + length + 0.05);
  return osc;
}

// Plays a sound effect. With no src it plays a short test beep.
// Returns the volume it played at (0 = silent).
export function playSound(src) {
  const volume = channelVolume('sfx');
  if (volume === 0) return 0;

  if (src) {
    const el = new Audio(src);
    el.volume = volume;
    el.play().catch(() => {});
    return volume;
  }

  const ctx = getAudioCtx();
  const gain = ctx.createGain();
  gain.gain.value = volume;
  gain.connect(ctx.destination);
  tone(ctx, gain, 880, ctx.currentTime, 0.25);
  return volume;
}

// Plays a sound effect the caller can cut short or wait for, e.g. the Lucky
// Sevens reels, which stop when the last reel lands, and its win sound, which
// keeps Spin locked until it ends (card 196). Returns
//   stop(fadeMs): fades the sound out over fadeMs and stops it
//   finished:     a promise that resolves when the sound ends, is stopped or
//                 can't play, or after maxMs at the latest, so a sound that
//                 stalls never keeps the game waiting
// With Sound Effects off or Master Volume at 0 nothing plays and finished
// resolves at once.
export function startSound(src, { maxMs = 5000 } = {}) {
  const volume = channelVolume('sfx');
  if (volume === 0 || !src) return { stop() {}, finished: Promise.resolve() };

  const el = new Audio(src);
  el.volume = volume;
  let fadeTimer = null;
  let resolveFinished;
  const finished = new Promise((resolve) => { resolveFinished = resolve; });
  const limit = setTimeout(end, maxMs);

  function end() {
    clearTimeout(limit);
    clearInterval(fadeTimer);
    el.pause();
    resolveFinished();
  }

  el.addEventListener('ended', end);
  el.addEventListener('error', end);
  el.play().catch(end);

  function stop(fadeMs = 80) {
    if (fadeMs <= 0 || fadeTimer !== null || el.paused) {
      end();
      return;
    }
    const steps = Math.max(1, Math.round(fadeMs / 20));
    const start = el.volume;
    let step = 0;
    fadeTimer = setInterval(() => {
      step += 1;
      el.volume = Math.max(0, start * (1 - step / steps));
      if (step >= steps) end();
    }, 20);
  }

  return { stop, finished };
}

// Asks the browser to download sound files ahead of time, so the first play
// starts on time instead of waiting for the file.
export function preloadSounds(srcs) {
  srcs.forEach((src) => {
    const el = new Audio();
    el.preload = 'auto';
    el.src = src;
  });
}

// Starts looping music, replacing any music already playing. With no src it
// plays a looping test tune. It keeps running while muted, so turning sound
// back on brings it back, like real background music.
export function playMusic(src) {
  stopMusic();

  if (src) {
    const el = new Audio(src);
    el.loop = true;
    el.volume = channelVolume('music');
    el.play().catch(() => {});
    music = { el };
    return;
  }

  const ctx = getAudioCtx();
  const gain = ctx.createGain();
  gain.gain.value = channelVolume('music');
  gain.connect(ctx.destination);

  const notes = [523.25, 659.25, 783.99, 659.25]; // C E G E
  const step = 0.3;
  const playBar = () => {
    const t = ctx.currentTime;
    notes.forEach((f, i) => tone(ctx, gain, f, t + i * step, step * 0.9));
  };
  playBar();
  music = { gain, timer: setInterval(playBar, notes.length * step * 1000) };
}

// Background music (card 147): <BackgroundMusic /> hands over its hidden
// <audio id="bg_music"> element, so Master Volume sets its volume like every
// other sound. Replaces any other music.
export function attachMusicElement(el) {
  stopMusic();
  el.volume = channelVolume('music');
  music = { el };
}

// Lets go of that element when <BackgroundMusic /> goes away
export function detachMusicElement(el) {
  if (music && music.el === el) {
    el.pause();
    music = null;
  }
}

export function stopMusic() {
  if (!music) return;
  if (music.el) music.el.pause();
  if (music.timer) clearInterval(music.timer);
  if (music.gain) music.gain.disconnect();
  music = null;
}

export function isMusicPlaying() {
  return music !== null;
}

function updateMusicVolume() {
  if (!music) return;
  const volume = channelVolume('music');
  if (music.el) music.el.volume = volume;
  if (music.gain) music.gain.gain.value = volume;
}

// Shows a notification. kind is 'general', 'dailyBonus' or 'friendRequest'.
// With href (e.g. '#/friends') the notification is a link there. There are
// no notification settings, so it's always shown. Returns true.
export function notify(message, kind = 'general', { href } = {}) {
  const notification = { id: Date.now() + Math.random(), message, kind, href };
  notificationListeners.forEach((listener) => listener(notification));
  return true;
}

// Used by <Notifications /> to display what notify() sends.
export function onNotification(listener) {
  notificationListeners.add(listener);
  return () => notificationListeners.delete(listener);
}
