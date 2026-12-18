// audio.js — tiny WebAudio kite sounds: string twangs, wind gusts and a
// win flourish, all synthesised, no audio files and no network.
let context = null;
let muted = false;

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, length, type = 'triangle', gain = 0.12) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  amp.gain.setValueAtTime(gain, ctx.currentTime + start);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + length);
}

// Card snaps onto the string: a short pluck that rises with the card's cost.
export function playCardSound(cost) {
  tone(320 + cost * 70, 0, 0.16, 'triangle', 0.14);
  tone(640 + cost * 70, 0.03, 0.1, 'sine', 0.06);
}

export function playSelectSound() {
  tone(520, 0, 0.07, 'sine', 0.05);
}

// A lane is won and a string is cut: descending twang.
export function playCutSound() {
  tone(880, 0, 0.22, 'sawtooth', 0.05);
  tone(440, 0.08, 0.3, 'triangle', 0.1);
}

export function playWinSound() {
  [523, 659, 784, 1047].forEach((freq, i) => tone(freq, i * 0.13, 0.34, 'triangle', 0.13));
}

export function playLossSound() {
  [392, 330, 262, 196].forEach((freq, i) => tone(freq, i * 0.16, 0.36, 'sine', 0.12));
}
