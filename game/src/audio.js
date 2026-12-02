let context;
let master;
let ambientNodes = [];
let isMuted = false;

function ensureAudio() {
  if (context) {
    if (context.state === 'suspended') context.resume();
    return context;
  }
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return null;
  context = new Audio();
  master = context.createGain();
  master.gain.value = isMuted ? 0 : 0.72;
  master.connect(context.destination);
  const filter = context.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 410;
  const padGain = context.createGain();
  padGain.gain.value = 0.018;
  filter.connect(padGain);
  padGain.connect(master);
  [110, 110.8].forEach((frequency, index) => {
    const oscillator = context.createOscillator();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    oscillator.detune.value = index ? 5 : -4;
    oscillator.connect(filter);
    oscillator.start();
    ambientNodes.push(oscillator);
  });
  return context;
}

function note(frequency, duration, type = 'sine', gain = 0.12, delay = 0) {
  const audio = ensureAudio();
  if (!audio || isMuted) return;
  const oscillator = audio.createOscillator();
  const envelope = audio.createGain();
  const start = audio.currentTime + delay;
  oscillator.type = type;
  oscillator.frequency.setValueAtTime(frequency, start);
  envelope.gain.setValueAtTime(0.0001, start);
  envelope.gain.linearRampToValueAtTime(gain, start + 0.015);
  envelope.gain.exponentialRampToValueAtTime(0.0001, start + duration);
  oscillator.connect(envelope);
  envelope.connect(master);
  oscillator.start(start);
  oscillator.stop(start + duration + 0.03);
}

export function playSound(name) {
  ensureAudio();
  if (isMuted) return;
  if (name === 'place') note(640, 0.07, 'sine', 0.07);
  else if (name === 'return') note(310, 0.1, 'sine', 0.08);
  else if (name === 'rhyme-pass') note(990, 0.22, 'sine', 0.12);
  else if (name === 'guess-fail') note(115, 0.24, 'sawtooth', 0.08);
  else if (name === 'lock-open') {
    [392, 494, 587].forEach((frequency, index) => note(frequency, 0.28, 'sine', 0.12, index * 0.11));
    note(1200, 0.035, 'square', 0.05, 0.35);
  } else if (name === 'lock-failed') {
    note(245, 0.22, 'triangle', 0.1);
    note(150, 0.3, 'triangle', 0.09, 0.18);
  } else if (name === 'tick') note(840, 0.045, 'sine', 0.045);
  else if (name === 'fanfare') [523, 659, 784, 1047].forEach((frequency, index) => note(frequency, 0.27, 'sine', 0.11, index * 0.13));
}

export function wakeAudio() { return ensureAudio(); }

export function toggleMute() {
  isMuted = !isMuted;
  if (context && master) master.gain.setTargetAtTime(isMuted ? 0 : 0.72, context.currentTime, 0.04);
  return isMuted;
}

export function audioStatus() {
  return { available: Boolean(context), state: context?.state || 'unavailable', ambient: ambientNodes.length === 2, muted: isMuted };
}

export function buildAudioForTest() {
  ensureAudio();
  playSound('place');
  return audioStatus();
}
