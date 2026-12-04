// Synthesised sound effects with WebAudio — no audio files, nothing fetched.
// Created lazily on the first user gesture so browsers allow it.
let audioCtx = null;
let enabled = true;

function ensureContext() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
  }
  if (audioCtx.state === 'suspended') void audioCtx.resume();
  return audioCtx;
}

function tone(freq, dur, type, gainValue, when = 0) {
  if (!enabled) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + when);
  gain.gain.setValueAtTime(0.0001, ctx.currentTime + when);
  gain.gain.exponentialRampToValueAtTime(gainValue, ctx.currentTime + when + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + when + dur);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(ctx.currentTime + when);
  osc.stop(ctx.currentTime + when + dur + 0.05);
}

export const sound = {
  unlock() {
    ensureContext();
  },
  setEnabled(value) {
    enabled = value;
  },
  isEnabled() {
    return enabled;
  },
  scan() {
    tone(880, 0.12, 'sine', 0.08);
    tone(1320, 0.18, 'sine', 0.06, 0.09);
  },
  discovery() {
    tone(523, 0.14, 'triangle', 0.09);
    tone(659, 0.14, 'triangle', 0.09, 0.1);
    tone(784, 0.22, 'triangle', 0.09, 0.2);
  },
  harvest() {
    tone(392, 0.1, 'square', 0.04);
    tone(523, 0.12, 'square', 0.04, 0.08);
  },
  dock() {
    tone(440, 0.16, 'sine', 0.08);
    tone(660, 0.2, 'sine', 0.08, 0.12);
  },
  bump() {
    tone(140, 0.18, 'sawtooth', 0.08);
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.24, 'triangle', 0.09, i * 0.13));
  },
};
