// Zero-dependency procedural 8-bit Web Audio sound effects for Hearthstead.
// AudioContext wakes lazily on the first user gesture; mute persists locally.
(() => {
  const MUTE_KEY = "hs-sfx-muted";
  let ac = null;
  let muted = false;
  try { muted = localStorage.getItem(MUTE_KEY) === "1"; } catch { muted = false; }

  function ctx() {
    if (muted) return null;
    if (!ac) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return null;
      ac = new Ctx();
    }
    if (ac.state === "suspended") ac.resume().catch(() => {});
    return ac;
  }

  function tone(c, type, f0, f1, dur, gain, delay = 0) {
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  function noise(c, dur, gain, freq, delay = 0) {
    const t = c.currentTime + delay;
    const len = Math.max(1, Math.floor(c.sampleRate * dur));
    const buf = c.createBuffer(1, len, c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = c.createBufferSource();
    src.buffer = buf;
    const flt = c.createBiquadFilter();
    flt.type = "bandpass";
    flt.frequency.setValueAtTime(freq, t);
    flt.Q.value = 1.4;
    const g = c.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(flt);
    flt.connect(g);
    g.connect(c.destination);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  function play(kind) {
    const c = ctx();
    if (!c) return;
    try {
      switch (kind) {
        case "chop":
          tone(c, "triangle", 190, 82, 0.09, 0.18);
          noise(c, 0.07, 0.14, 900);
          break;
        case "mine":
          tone(c, "square", 980, 620, 0.07, 0.09);
          tone(c, "triangle", 320, 140, 0.08, 0.12, 0.02);
          noise(c, 0.06, 0.10, 2200);
          break;
        case "place":
          tone(c, "triangle", 180, 115, 0.07, 0.16);
          tone(c, "square", 420, 320, 0.035, 0.05, 0.01);
          break;
        case "break":
          tone(c, "sawtooth", 240, 88, 0.10, 0.09);
          noise(c, 0.09, 0.15, 1300);
          break;
        case "water":
          noise(c, 0.14, 0.12, 1100);
          tone(c, "sine", 520, 780, 0.10, 0.06);
          break;
        case "craft":
          tone(c, "triangle", 660, 660, 0.08, 0.12);
          tone(c, "triangle", 990, 990, 0.14, 0.12, 0.06);
          break;
        case "coin":
          tone(c, "square", 988, 988, 0.06, 0.07);
          tone(c, "square", 1319, 1319, 0.14, 0.08, 0.055);
          break;
        case "chest":
        case "celebrate":
          [523, 659, 784, 1047].forEach((f, i) => tone(c, "triangle", f, f, 0.14, 0.11, i * 0.07));
          break;
        case "say":
          tone(c, "sine", 460, 620, 0.07, 0.06);
          break;
        case "err":
          tone(c, "sawtooth", 170, 125, 0.10, 0.06);
          break;
        default:
          tone(c, "triangle", 340, 280, 0.05, 0.08);
      }
    } catch { /* audio blocked */ }
  }

  function toggle() {
    muted = !muted;
    try { localStorage.setItem(MUTE_KEY, muted ? "1" : "0"); } catch { /* ignore */ }
    if (!muted) play("place");
    return muted;
  }

  const btn = document.querySelector('#bar [data-act="sfx"]');
  if (btn && muted) btn.textContent = "🔇";

  window.HSSfx = { play, toggle, muted: () => muted };
})();
