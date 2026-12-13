// WebAudio synth sounds. No audio files, no network. M toggles mute.
let ctx = null;
let muted = false;

export function isMuted() { return muted; }
export function toggleMute() { muted = !muted; return muted; }

function audio() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', vol = 0.12, when = 0, slideTo = null) {
  if (muted) return;
  const ac = audio(); if (!ac) return;
  const t0 = ac.currentTime + when;
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(ac.destination);
  o.start(t0); o.stop(t0 + dur + 0.05);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08); },
  move() { tone(300, 0.09, 'sine', 0.10, 0, 420); },
  hit() { tone(140, 0.16, 'sawtooth', 0.14, 0, 70); tone(90, 0.12, 'square', 0.08); },
  miss() { tone(220, 0.12, 'sine', 0.08, 0, 160); },
  heal() { tone(520, 0.12, 'sine', 0.09); tone(780, 0.16, 'sine', 0.09, 0.09); },
  fire() { tone(900, 0.25, 'sawtooth', 0.10, 0, 120); tone(180, 0.2, 'square', 0.07); },
  die() { tone(320, 0.3, 'triangle', 0.11, 0, 60); },
  turn() { tone(440, 0.08, 'triangle', 0.07); tone(587, 0.08, 'triangle', 0.07, 0.08); },
  win() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.10, i * 0.11)); },
  lose() { [392, 330, 262, 196].forEach((f, i) => tone(f, 0.25, 'sine', 0.09, i * 0.13)); },
};
