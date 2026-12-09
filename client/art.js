// Hearthstead pixel art painted in code: trees, crops and props drawn pixel by pixel so they
// share one look (top-left light, dark outline, ordered dithering) with the rest of the world.
(() => {
  const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const cache = new Map();
  const hex = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const dim = (c, k) => { const v = hex(c); return "#" + v.map((n) => Math.round(n * k).toString(16).padStart(2, "0")).join(""); };

  // A tiny pixel canvas: set(x, y, colour) and a finished canvas.
  function pix(w, h) {
    const c = document.createElement("canvas"); c.width = w; c.height = h;
    const g = c.getContext("2d"), img = g.createImageData(w, h);
    return {
      w, h, c,
      set(x, y, col) {
        x = Math.round(x); y = Math.round(y);
        if (x < 0 || y < 0 || x >= w || y >= h || !col) return;
        const v = hex(col), i = (y * w + x) * 4;
        img.data[i] = v[0]; img.data[i + 1] = v[1]; img.data[i + 2] = v[2]; img.data[i + 3] = 255;
      },
      on(x, y) { return x >= 0 && y >= 0 && x < w && y < h && img.data[(y * w + x) * 4 + 3] > 0; },
      done() { g.putImageData(img, 0, 0); return c; },
    };
  }
  // Shade a lit shape: light in 0..1 picks one of four tones, dithered at the edges between them.
  function tone(shades, light, x, y) {
    const v = Math.max(0, Math.min(0.999, light)) * 4 + (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * 0.9;
    return shades[Math.max(0, Math.min(3, Math.floor(v)))];
  }
  // Dark outline around everything painted so far.
  function outline(p, col) {
    const edge = [];
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
      if (p.on(x, y)) continue;
      if (p.on(x - 1, y) || p.on(x + 1, y) || p.on(x, y - 1) || p.on(x, y + 1)) edge.push([x, y]);
    }
    for (const [x, y] of edge) p.set(x, y, col);
  }
  function rng(seed) { let s = seed >>> 0 || 1; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  const LEAVES = [
    { s: ["#24502c", "#3a7a35", "#5fa043", "#9ccc5a"], o: "#132a18" }, // spring
    { s: ["#1d4527", "#2f6a2f", "#4c8c36", "#7fb848"], o: "#10261a" }, // summer
    { s: ["#6a2a17", "#a8452a", "#d9792f", "#f2b24c"], o: "#3a160c" }, // autumn
    { s: ["#4f6670", "#8aa3ad", "#d7e6ec", "#ffffff"], o: "#26343a" }, // winter
  ];
  const PINE = [
    { s: ["#173d2c", "#235a3a", "#347a46", "#5c9d56"], o: "#0d2219" },
    { s: ["#143826", "#1f5233", "#2f6f40", "#52914d"], o: "#0b1f16" },
    { s: ["#173d2c", "#235a3a", "#347a46", "#5c9d56"], o: "#0d2219" },
    { s: ["#28473c", "#3b6352", "#d7e6ec", "#ffffff"], o: "#14261f" },
  ];
  const BARK = ["#3b2414", "#5a3820", "#7a4e2c"];

  function trunk(p, cx, top, bottom, w, night) {
    for (let y = top; y <= bottom; y++) for (let x = cx - w; x <= cx + w; x++) {
      const k = x < cx ? 2 : x === cx ? 1 : 0;
      p.set(x, y, night ? dim(BARK[k], 0.55) : BARK[k]);
    }
    p.set(cx - w - 1, bottom, night ? dim(BARK[0], 0.55) : BARK[0]); p.set(cx + w + 1, bottom, night ? dim(BARK[0], 0.55) : BARK[0]);
  }
  // A round leafy tree built from a few overlapping blobs.
  function oak(seed, season, night) {
    const r = rng(seed), p = pix(26, 32), L = LEAVES[season], shades = night ? L.s.map((c) => dim(c, 0.55)) : L.s;
    trunk(p, 13, 18, 30, 1, night);
    const blobs = [[13, 11, 8.5], [7.5 + r() * 2, 15, 5.5 + r()], [18 - r() * 2, 14.5, 5.5 + r()], [12 + r() * 2, 6.5, 5.5]];
    for (let y = 0; y < 24; y++) for (let x = 0; x < 26; x++) {
      let best = -1;
      for (const [bx, by, br] of blobs) {
        const dx = x - bx, dy = y - by, d = Math.sqrt(dx * dx + dy * dy) / br;
        if (d <= 1) best = Math.max(best, (1 - d) * 0.35 + (-dx - dy * 1.3) / br * 0.33 + 0.4 - (y - 4) / 40);
      }
      if (best >= 0) p.set(x, y, tone(shades, best, x, y));
    }
    if (season === 0 && seed % 3 === 0) for (let i = 0; i < 6; i++) p.set(5 + r() * 16, 3 + r() * 16, night ? "#8a6f80" : "#f5c6dc");
    if (season === 1 && seed % 4 === 0) for (let i = 0; i < 4; i++) p.set(5 + r() * 16, 6 + r() * 12, night ? "#7a2a22" : "#d94a3a");
    outline(p, night ? dim(L.o, 0.6) : L.o);
    return p.done();
  }
  // A tall pine made of stacked tiers.
  function pine(seed, season, night) {
    const p = pix(22, 34), L = PINE[season], shades = night ? L.s.map((c) => dim(c, 0.55)) : L.s;
    trunk(p, 11, 25, 32, 1, night);
    const tiers = [[3, 9, 4], [8, 15, 6.5], [14, 22, 8.5], [19, 27, 9.5]];
    for (const [t, b, half] of tiers) for (let y = t; y <= b; y++) {
      const w = half * (y - t + 2) / (b - t + 2);
      for (let x = Math.ceil(11 - w); x <= Math.floor(11 + w); x++) {
        const light = 0.75 - (x - 11) / (w + 1) * 0.45 - (y - t) / (b - t + 1) * 0.35 + (season === 3 && y - t < 2 ? 0.6 : 0);
        p.set(x, y, tone(shades, light, x, y));
      }
    }
    p.set(11, 1, shades[2]); p.set(11, 2, shades[2]);
    outline(p, night ? dim(L.o, 0.6) : L.o);
    return p.done();
  }
  function sapling(seed, season, night) {
    const p = pix(12, 14), L = LEAVES[season === 3 ? 1 : season], shades = night ? L.s.map((c) => dim(c, 0.55)) : L.s;
    trunk(p, 6, 7, 13, 0, night);
    for (let y = 1; y < 9; y++) for (let x = 1; x < 11; x++) {
      const dx = x - 6, dy = y - 5, d = Math.sqrt(dx * dx + dy * dy * 1.3) / 4.5;
      if (d <= 1) p.set(x, y, tone(shades, 0.9 - d * 0.5 - dx * 0.06 - dy * 0.06, x, y));
    }
    outline(p, night ? dim(L.o, 0.6) : L.o);
    return p.done();
  }
  function stump(night) {
    const p = pix(12, 10);
    for (let y = 2; y < 9; y++) for (let x = 1; x < 11; x++) {
      const dx = (x - 5.5) / 5, top = (y - 3.5) / 2;
      if (dx * dx + top * top <= 1) p.set(x, y, ((Math.round(Math.sqrt(dx * dx + top * top) * 3)) % 2) ? "#b98a55" : "#d8ab6c");
      else if (y > 3 && Math.abs(x - 5.5) < 5) p.set(x, y, x < 5 ? BARK[2] : BARK[1]);
    }
    outline(p, "#2a180c");
    const c = p.done();
    if (!night) return c;
    const d = pix(12, 10).done(), g = d.getContext("2d");
    g.filter = "brightness(0.55)"; g.drawImage(c, 0, 0);
    return d;
  }

  function tree(x, y, stage, season, night) {
    const kind = (x * 73856093 ^ y * 19349663) >>> 0;
    const isPine = kind % 5 < 2, variant = kind % 7;
    const k = [stage, isPine ? "p" : "o", variant, season, night ? 1 : 0].join(":");
    if (!cache.has(k)) {
      cache.set(k, stage === 2 ? (isPine ? pine(variant + 1, season, night) : oak(variant + 1, season, night))
        : stage === 1 ? sapling(variant, season, night) : stump(night));
    }
    return cache.get(k);
  }

  // Tilled soil, drawn flat through the ground projection: furrows run across the plot.
  function soil(wet, night) {
    const k = "soil:" + wet + ":" + night;
    if (cache.has(k)) return cache.get(k);
    const p = pix(16, 16), base = wet ? ["#4a2f1c", "#5c3b23", "#6b4529"] : ["#6e4a2c", "#8a5e38", "#a87445"];
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const row = y % 4, edge = x === 0 || y === 0 || x === 15 || y === 15;
      let c = row === 0 ? base[0] : row === 3 ? base[2] : base[1];
      if (edge) c = "#3e2716";
      if (!edge && ((x * 7 + y * 3) % 11 === 0)) c = base[0];
      p.set(x, y, night ? dim(c, 0.55) : c);
    }
    cache.set(k, p.done());
    return cache.get(k);
  }
  // A small standing plant for one spot of a plot: sprout, growing, or ripe crop.
  const RIPE = {
    turnip: ["#f2f2f2", "#c95c9a"], wheat: ["#e8c25a", "#b8902e"], pumpkin: ["#e8812e", "#b85a1c"], sunberry: ["#e8414e", "#f7d046"],
  };
  function plant(stage, crop, night) {
    const k = "plant:" + stage + ":" + crop + ":" + night;
    if (cache.has(k)) return cache.get(k);
    const p = pix(9, 11), G = ["#2f6a2f", "#4c8c36", "#7fb848"], d = (c) => night ? dim(c, 0.55) : c;
    if (stage === 0) { p.set(4, 10, d(G[0])); p.set(4, 9, d(G[1])); p.set(3, 8, d(G[2])); p.set(5, 8, d(G[2])); p.set(2, 7, d(G[1])); p.set(6, 7, d(G[1])); }
    else if (crop === "wheat") {
      for (const sx of [2, 4, 6]) {
        for (let y = 3; y <= 10; y++) p.set(sx, y, d(stage === 2 ? (y < 6 ? "#e0b850" : "#b89040") : (y < 6 ? G[2] : G[1])));
        if (stage === 2) { p.set(sx, 1, d(RIPE.wheat[0])); p.set(sx, 2, d(RIPE.wheat[0])); p.set(sx - 1, 3, d(RIPE.wheat[1])); p.set(sx + 1, 3, d(RIPE.wheat[1])); }
      }
    } else {
      for (let y = 5; y <= 10; y++) p.set(4, y, d(G[0]));
      for (const [x, y] of [[2, 5], [3, 4], [5, 4], [6, 5], [1, 6], [7, 6], [3, 6], [5, 6]]) p.set(x, y, d(G[y < 5 ? 2 : 1]));
      if (stage === 2) {
        const [a, b] = RIPE[crop] || RIPE.turnip;
        if (crop === "pumpkin") { for (let y = 7; y <= 10; y++) for (let x = 1; x <= 7; x++) if ((x - 4) ** 2 / 10 + (y - 8.5) ** 2 / 3 <= 1) p.set(x, y, d(x < 4 ? a : b)); }
        else if (crop === "sunberry") { for (const [x, y] of [[2, 3], [6, 3], [4, 2], [3, 6], [5, 7]]) { p.set(x, y, d(a)); p.set(x + 1, y, d(b)); } }
        else { for (let y = 8; y <= 10; y++) for (let x = 2; x <= 6; x++) if ((x - 4) ** 2 / 5 + (y - 9) ** 2 / 2 <= 1) p.set(x, y, d(y < 9 ? b : a)); }
      }
    }
    if (crop !== "wheat" || stage === 0) outline(p, d("#1b2a14"));
    cache.set(k, p.done());
    return cache.get(k);
  }

  window.HSArt = { tree, soil, plant, pix, tone, outline, dim, rng };
})();
