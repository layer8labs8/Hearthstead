// The creatures of Hearthstead, drawn as small pixel sprites. They come from the
// valley's own story: lanterns lost in the Long Frost that learned to wander,
// roots that woke when the Heartseed stirred, and the wardens the Frost left behind.
(function () {
  const NAMES = ["Lantern Wisp", "Rootling", "Rime Warden", "Ember Wyrm"];

  const ART = [
    { // 0: Lantern Wisp, a lost lantern with a flame for a heart
      colors: { k: "#3a2a1a", b: "#b8893a", B: "#7a5a22", g: "#f3d38a", e: "#2a1a10", y: "#ffd54f", O: "#ff9800", W: "#fff8e1", s: "#c9cbe0" },
      frames: [[
        "....kkk....",
        "...k...k...",
        "..bbbbbbb..",
        "..BgggggB..",
        "..BgegegB..",
        "..BggyggB..",
        "..BgyOygB..",
        "..BgOWOgB..",
        "..BggOggB..",
        "..bbbbbbb..",
        "...s...s...",
        "....s.s....",
        ".....s.....",
      ], [
        "....kkk....",
        "...k...k...",
        "..bbbbbbb..",
        "..BgggggB..",
        "..BgegegB..",
        "..BgyyygB..",
        "..BgOWOgB..",
        "..BgyOygB..",
        "..BggyggB..",
        "..bbbbbbb..",
        "....s.s....",
        "...s...s...",
        "....s......",
      ]],
    },
    { // 1: Rootling, a knot of roots with a pale seed for a face
      colors: { r: "#4a2e1a", R: "#6b4426", l: "#8bc34a", L: "#558b2f", p: "#eadfc4", E: "#c6ff00", m: "#3a2414" },
      frames: [[
        "....l.L.l....",
        "...lLlLlLl...",
        "..rRRRRRRRr..",
        ".rRRpppppRRr.",
        ".rRpEpppEpRr.",
        ".rRRppmppRRr.",
        "..rRRRRRRRr..",
        ".r.r.r.r.r.r.",
        "r..r..r..r..r",
      ], [
        "...l.L.l.....",
        "...lLlLlLl...",
        "..rRRRRRRRr..",
        ".rRRpppppRRr.",
        ".rRpEpppEpRr.",
        ".rRRppmppRRr.",
        "..rRRRRRRRr..",
        "..r.r.r.r.r..",
        ".r..r..r..r..",
      ]],
    },
    { // 2: Rime Warden, a hooded shape of ice the Long Frost left behind
      colors: { w: "#f1f8ff", W: "#b3e5fc", E: "#ffffff", c: "#4f6d8c", C: "#37506b", i: "#90caf9", I: "#5fa8e8" },
      frames: [[
        "......w......",
        ".....wWw.....",
        "....cWWWc....",
        "...cCEWECc...",
        "...cCWWWCc...",
        "..ccCiWiCcc..",
        ".cciiiWiiicc.",
        "cciiIiiiIiicc",
        "c.ciiiiiiic.c",
        "W.ciIiiiIic.W",
        "W.ciiiiiiic.W",
        "..ciiiiiiic..",
        "..cciiiiicc..",
        "...ciIiIic...",
        "...cii.iic...",
        "..CCc...cCC..",
      ], [
        "......w......",
        ".....wWw.....",
        "....cWWWc....",
        "...cCEWECc...",
        "...cCWWWCc...",
        "..ccCiWiCcc..",
        ".cciiiWiiicc.",
        "cciiIiiiIiicc",
        "c.ciiiiiiic.c",
        "c.ciIiiiIic.c",
        "W.ciiiiiiic.W",
        "W.ciiiiiiic.W",
        "..cciiiiicc..",
        "...ciIiIic...",
        "...cii.iic...",
        "...CCc.cCC...",
      ]],
    },
    { // 3: Ember Wyrm, the old fire under the mountains, woken by the Heartseed
      colors: { d: "#3a0d0a", r: "#b3261e", R: "#7f1d16", o: "#ffb74d", y: "#ffee58", h: "#efe3c8", w: "#e57373", W: "#5d1a14", f: "#ff9800" },
      frames: [[
        "..........W.........W.....",
        ".........WwW.......WwW....",
        "........WwwwW.....WwwwW...",
        ".......WwwwwwW...WwwwwwW..",
        "......WwwwwwwwWdWwwwwwwW..",
        ".......WWwwwwwrrrwwwwWW...",
        "..........WWwrrrrrwWW.hh..",
        "....dd......drrRRrrd.hrrh.",
        "...drrd....drrRRRRrrdrryrd",
        "..drRRd...drrRooooRrrrrrrd",
        "..drRd...drrRooooooRrrrfff",
        "..drd...drrRoooooooRrd.ff.",
        "...drddrrrRoooooooRrd.....",
        "....drrrrRRooooooRrd......",
        ".....ddddrrRRRRRRrd.......",
        ".........drd..drd.........",
        ".........dd...dd..........",
      ], [
        "..........................",
        "..........................",
        "....WWWW.........WWWW.....",
        "...WwwwwWW.....WWwwwwW....",
        "..WwwwwwwwWdWdWwwwwwwwW...",
        "...WWwwwwwwrrrwwwwwwWW....",
        "......WWWwrrrrrwWWW.hh....",
        "....dd......drrRRrrd.hrrh.",
        "...drrd....drrRRRRrrdrryrd",
        "..drRRd...drrRooooRrrrrrrd",
        "..drRd...drrRooooooRrrrfff",
        "..drd...drrRoooooooRrd.ff.",
        "...drddrrrRoooooooRrd.....",
        "....drrrrRRooooooRrd......",
        ".....ddddrrRRRRRRrd.......",
        ".........drd..drd.........",
        ".........dd...dd..........",
      ]],
    },
  ];

  const cache = new Map();
  function img(kind, frame, white) {
    const k = kind * 4 + frame * 2 + (white ? 1 : 0);
    if (!cache.has(k)) {
      const a = ART[kind], cols = white ? Object.fromEntries(Object.keys(a.colors).map((c) => [c, "#ffffff"])) : a.colors;
      cache.set(k, bitmap(a.frames[frame], cols));
    }
    return cache.get(k);
  }

  // Draw creature `m` standing at screen point (X, Y), the middle of its feet.
  function draw(m, X, Y, tMs) {
    const kind = m.kind, t = tMs / 1000;
    // grow with the zoom, so a creature stands about as tall as a villager
    const k = Math.max(1, Math.round((typeof scale === "number" ? scale : 3) / 3)) * (kind === 3 ? 4 : 1);
    let lift = 0, frame = Math.floor(tMs / 260 + m.x * 3) % 2;
    if (kind === 0) lift = (5 + Math.sin(t * 3 + m.x) * 2) * k; // wisps float
    if (kind === 1) frame = Math.floor(tMs / 120 + m.x * 3) % 2; // rootlings scuttle
    if (kind === 2) frame = Math.floor(tMs / 420 + m.x) % 2; // wardens trudge
    if (kind === 3) { frame = Math.floor(tMs / 300) % 2; lift = (3 + Math.sin(t * 3.3) * 1.5) * k; } // the wyrm beats its wings
    // a shadow that shrinks as a wisp rises
    ctx.fillStyle = "rgba(0,0,0,.3)";
    ctx.beginPath(); ctx.ellipse(X, Y, Math.max(1, (kind === 3 ? 10 : kind === 2 ? 6 : 5 - lift / k * 0.3) * k), Math.max(1, (kind === 3 ? 4 : kind === 2 ? 3 : 2.5 - lift / k * 0.15) * k), 0, 0, 7); ctx.fill();
    const im = img(kind, frame, m.flash > 0);
    const w = im.width * k, h = im.height * k;
    const left = Math.round(X - w / 2), top = Math.round(Y - h - lift + k);
    if (kind === 0 && !(m.flash > 0)) { // the flame lights up the ground around it
      const g = ctx.createRadialGradient(X, top + 7 * k, k, X, top + 7 * k, 14 * k);
      g.addColorStop(0, "rgba(255,190,90,.45)"); g.addColorStop(1, "rgba(255,190,90,0)");
      ctx.fillStyle = g; ctx.fillRect(X - 14 * k, top - 7 * k, 28 * k, 28 * k);
    }
    if (kind === 2 && !(m.flash > 0)) { // frost breath
      ctx.fillStyle = "rgba(225,245,255,.35)";
      for (let i = 0; i < 3; i++) { const p = (t * 0.6 + i / 3) % 1; ctx.fillRect(Math.round(X + (-4 + p * 8) * k), Math.round(top + (4 - p * 6) * k), k, k); }
    }
    if (kind === 3 && !(m.flash > 0)) { // embers in its mouth light the night
      const g = ctx.createRadialGradient(left + 23 * k, top + 10 * k, k, left + 23 * k, top + 10 * k, 16 * k);
      g.addColorStop(0, "rgba(255,140,40,.5)"); g.addColorStop(1, "rgba(255,140,40,0)");
      ctx.fillStyle = g; ctx.fillRect(left + 7 * k, top - 6 * k, 32 * k, 32 * k);
    }
    if (kind === 3 && m.facing < 0) { ctx.save(); ctx.translate(2 * X, 0); ctx.scale(-1, 1); }
    const smooth = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = false; // keep the pixel art crisp when scaled
    ctx.drawImage(im, left, top, w, h);
    ctx.imageSmoothingEnabled = smooth;
    if (kind === 3 && m.facing < 0) ctx.restore();
    return top;
  }

  window.HSCreatures = { NAMES, draw };
})();
