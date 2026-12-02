// Synthesized sound: every effect is an oscillator or a noise burst,
// so the game ships no audio files. Silent until the first user gesture
// (browsers block audio before that) and fully guarded for headless runs.

let ctx = null;
let muted = false;

export function setMuted(m) {
  muted = m;
}
export function isMuted() {
  return muted;
}

/** Create the context on first use; null when audio is unavailable. */
function audio() {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq, dur, type = 'square', vol = 0.08, slideTo = 0) {
  const ac = audio();
  if (!ac) return;
  try {
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ac.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), ac.currentTime + dur);
    g.gain.setValueAtTime(vol, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
    o.connect(g).connect(ac.destination);
    o.start();
    o.stop(ac.currentTime + dur);
  } catch {
    // Sound never breaks the game.
  }
}

function noiseBurst(dur = 0.05, vol = 0.06) {
  const ac = audio();
  if (!ac) return;
  try {
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buf = ac.createBuffer(1, len, ac.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ac.createBufferSource();
    src.buffer = buf;
    const g = ac.createGain();
    g.gain.setValueAtTime(vol, ac.currentTime);
    src.connect(g).connect(ac.destination);
    src.start();
  } catch {
    // Sound never breaks the game.
  }
}

export const sfx = {
  bumper() { tone(190, 0.09, 'square', 0.09, 90); },
  sling() { tone(330, 0.05, 'square', 0.06, 220); },
  flipper() { noiseBurst(0.03, 0.05); },
  rollover() { tone(660, 0.08, 'sine', 0.09, 880); },
  target() { tone(440, 0.1, 'square', 0.08, 880); },
  inlane() { tone(520, 0.06, 'sine', 0.07); },
  spinner() { tone(980, 0.04, 'triangle', 0.05); },
  launch() { tone(200, 0.3, 'sawtooth', 0.07, 900); },
  drain() { tone(420, 0.5, 'sawtooth', 0.08, 70); },
  save() { tone(523, 0.12, 'sine', 0.09); tone(784, 0.18, 'sine', 0.09); },
  multiball() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'square', 0.08), i * 90)); },
  extraBall() { [784, 988, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'sine', 0.08), i * 100)); },
  gameOver() { [392, 311, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.09), i * 170)); },
  start() { [262, 392, 523].forEach((f, i) => setTimeout(() => tone(f, 0.12, 'square', 0.08), i * 100)); },
};
