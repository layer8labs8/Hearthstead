// Procedural 8-bit Web Audio SFX synthesizer (zero external files).
const MUTE_KEY = "hs-v4-muted";
let ac = null;
let muted = false;
try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch {}

function ctx() {
  if (muted) return null;
  if (!ac) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ac = new C();
  }
  if (ac.state === "suspended") ac.resume().catch(() => {});
  return ac;
}

function tone(c, type, f0, f1, dur, gain, delay = 0) {
  const t = c.currentTime + delay;
  const o = c.createOscillator(), g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(25, f1), t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(gain, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(c.destination);
  o.start(t); o.stop(t + dur + 0.02);
}

function noise(c, dur, gain, freq, delay = 0) {
  const t = c.currentTime + delay;
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource(); s.buffer = buf;
  const f = c.createBiquadFilter(); f.type = "bandpass"; f.frequency.setValueAtTime(freq, t); f.Q.value = 1.4;
  const g = c.createGain(); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(c.destination);
  s.start(t); s.stop(t + dur + 0.02);
}

export function playSfx(kind) {
  const c = ctx();
  if (!c) return;
  try {
    switch (kind) {
      case "chop": tone(c, "triangle", 190, 82, 0.08, 0.16); noise(c, 0.06, 0.12, 950); break;
      case "mine": tone(c, "square", 920, 560, 0.06, 0.07); tone(c, "triangle", 300, 140, 0.07, 0.10, 0.015); break;
      case "place": tone(c, "triangle", 175, 115, 0.065, 0.15); tone(c, "square", 410, 310, 0.03, 0.04, 0.01); break;
      case "break": tone(c, "sawtooth", 230, 85, 0.09, 0.08); noise(c, 0.08, 0.14, 1300); break;
      case "pickup": tone(c, "sine", 540, 880, 0.07, 0.09); break;
      case "jump": tone(c, "sine", 220, 420, 0.09, 0.07); break;
      case "slash": noise(c, 0.07, 0.10, 2400); tone(c, "triangle", 460, 180, 0.07, 0.08); break;
      case "hit": tone(c, "sawtooth", 240, 110, 0.08, 0.12); break;
      case "hurt": tone(c, "sawtooth", 190, 75, 0.14, 0.13); break;
      case "eat": tone(c, "triangle", 360, 480, 0.06, 0.09); tone(c, "triangle", 420, 560, 0.06, 0.09, 0.07); break;
      case "door": tone(c, "triangle", 260, 190, 0.07, 0.11); break;
      case "craft": tone(c, "triangle", 640, 640, 0.07, 0.10); tone(c, "triangle", 960, 960, 0.12, 0.10, 0.055); break;
      case "coin": tone(c, "square", 988, 988, 0.055, 0.06); tone(c, "square", 1319, 1319, 0.12, 0.07, 0.05); break;
      case "err": tone(c, "sawtooth", 160, 115, 0.09, 0.06); break;
    }
  } catch {}
}

export function isMuted() { return muted; }
export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch {}
  if (!muted) playSfx("pickup");
  return muted;
}
