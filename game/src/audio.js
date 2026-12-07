// All sound is synthesized with the Web Audio API: no audio files, no network,
// just oscillators and a noise buffer shaped into pings, chimes and alarms.
// The context is created lazily on the first user gesture, so a silent screenshot
// run never touches audio at all.
let context = null;
let master = null;

function audioContext() {
  if (context !== null) return context;
  try {
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.16;
    master.connect(context.destination);
  } catch {
    context = null;
  }
  return context;
}

/** Unlock audio after a key press or a click; safe to call any number of times. */
export function unlockAudio() {
  const ctx = audioContext();
  if (ctx !== null && ctx.state === 'suspended') ctx.resume().catch(() => {});
}

function tone(freqFrom, freqTo, seconds, type, delay) {
  const ctx = audioContext();
  if (ctx === null || master === null) return;
  const start = ctx.currentTime + (delay || 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freqFrom, start);
  osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), start + seconds);
  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(1, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
  osc.connect(gain);
  gain.connect(master);
  osc.start(start);
  osc.stop(start + seconds + 0.05);
}

/** The scan pulse: a short falling ping. */
export function playScan() {
  tone(920, 240, 0.35, 'sine', 0);
}

/** A survey lands: two rising notes. */
export function playSurvey() {
  tone(523, 523, 0.12, 'triangle', 0);
  tone(784, 784, 0.22, 'triangle', 0.09);
}

/** A hidden world is revealed: a bright three-note arpeggio. */
export function playDiscovery() {
  tone(392, 392, 0.14, 'triangle', 0);
  tone(523, 523, 0.14, 'triangle', 0.1);
  tone(659, 659, 0.3, 'triangle', 0.2);
}

/** Fuel is low: a dull two-beat alarm. */
export function playAlarm() {
  tone(220, 180, 0.16, 'square', 0);
  tone(220, 180, 0.16, 'square', 0.22);
}

/** The mission ends in success: a short fanfare. */
export function playComplete() {
  tone(523, 523, 0.16, 'triangle', 0);
  tone(659, 659, 0.16, 'triangle', 0.14);
  tone(784, 784, 0.16, 'triangle', 0.28);
  tone(1047, 1047, 0.4, 'triangle', 0.42);
}
