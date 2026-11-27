// All sound is synthesized with the Web Audio API: short oscillator and
// noise envelopes, no audio files, no network. The context is created on
// the first user gesture (browsers block audio before one), and the M key
// toggles mute. Nothing here runs before the player interacts.

let context = null;
let muted = false;
let sizzleNode = null;

function ensureContext() {
  if (context) return context;
  const AudioContextClass = window.AudioContext ?? window.webkitAudioContext;
  if (!AudioContextClass) return null;
  try {
    context = new AudioContextClass();
  } catch {
    return null;
  }
  return context;
}

/** Call from a click or key press so the browser lets audio start. */
export function unlockAudio() {
  const ctx = ensureContext();
  if (ctx && ctx.state === 'suspended') void ctx.resume();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function tone({ frequency, endFrequency, duration, type, volume, delay = 0 }) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  if (endFrequency !== undefined) {
    oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), start + duration);
  }
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.05);
}

function noiseBurst({ duration, volume, lowpass, delay = 0 }) {
  if (muted) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const start = ctx.currentTime + delay;
  const length = Math.max(1, Math.floor(ctx.sampleRate * duration));
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) {
    data[index] = (Math.random() * 2 - 1) * (1 - index / length);
  }
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = lowpass;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start(start);
}

/** One named game sound. Unknown names are ignored silently. */
export function playSound(name) {
  switch (name) {
    case 'gobble':
      tone({ frequency: 320, endFrequency: 140, duration: 0.12, type: 'square', volume: 0.16 });
      tone({ frequency: 260, endFrequency: 110, duration: 0.12, type: 'square', volume: 0.14, delay: 0.11 });
      tone({ frequency: 300, endFrequency: 120, duration: 0.14, type: 'square', volume: 0.15, delay: 0.22 });
      break;
    case 'pickup':
      tone({ frequency: 660, duration: 0.09, type: 'sine', volume: 0.2 });
      tone({ frequency: 990, duration: 0.12, type: 'sine', volume: 0.18, delay: 0.08 });
      break;
    case 'gravy':
      tone({ frequency: 520, duration: 0.1, type: 'triangle', volume: 0.2 });
      tone({ frequency: 780, duration: 0.1, type: 'triangle', volume: 0.2, delay: 0.09 });
      tone({ frequency: 1040, duration: 0.16, type: 'triangle', volume: 0.2, delay: 0.18 });
      break;
    case 'hit':
      noiseBurst({ duration: 0.18, volume: 0.3, lowpass: 900 });
      tone({ frequency: 180, endFrequency: 60, duration: 0.22, type: 'sawtooth', volume: 0.2 });
      break;
    case 'alarm':
      tone({ frequency: 880, duration: 0.12, type: 'square', volume: 0.1 });
      tone({ frequency: 880, duration: 0.12, type: 'square', volume: 0.1, delay: 0.18 });
      break;
    case 'blast':
      noiseBurst({ duration: 0.5, volume: 0.22, lowpass: 2400 });
      break;
    case 'spotted':
      tone({ frequency: 220, endFrequency: 440, duration: 0.18, type: 'square', volume: 0.16 });
      break;
    case 'escape':
      [523, 659, 784, 1047].forEach((frequency, index) => {
        tone({ frequency, duration: 0.16, type: 'triangle', volume: 0.2, delay: index * 0.12 });
      });
      break;
    case 'caught':
      [392, 330, 262, 196].forEach((frequency, index) => {
        tone({ frequency, duration: 0.2, type: 'sawtooth', volume: 0.14, delay: index * 0.15 });
      });
      break;
    case 'click':
      tone({ frequency: 700, duration: 0.05, type: 'sine', volume: 0.14 });
      break;
    default:
      break;
  }
}

/** A soft looping stove hiss while the game is running; safe to call often. */
export function setStoveHiss(on) {
  if (muted || !on) {
    if (sizzleNode) {
      try { sizzleNode.stop(); } catch { /* already stopped */ }
      sizzleNode = null;
    }
    return;
  }
  if (sizzleNode) return;
  const ctx = ensureContext();
  if (!ctx) return;
  const length = ctx.sampleRate;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let index = 0; index < length; index += 1) data[index] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 5200;
  filter.Q.value = 0.6;
  const gain = ctx.createGain();
  gain.gain.value = 0.015;
  source.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  source.start();
  sizzleNode = source;
}
