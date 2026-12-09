// Deephollow: the cave under the valley's mountains, reached by the old mine
// shaft. Drawn on the same isometric pixel grid as the valley. The rock is
// generated exactly like r/hearthstead/deep.gno; digs and blocks go to the
// chain in batches through DeepEdit, monster bounties through DeepSlay.
(() => {
  const DEEP = D.deep;
  const DW = DEEP.w, DH = DEEP.h, SX = DEEP.spawnX, SY = DEEP.spawnY, SEED = DEEP.seed;
  const B = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, LOG: 4, LEAVES: 5, PLANKS: 6, COBBLE: 7, BRICK: 8, COAL: 9,
    IRON: 10, GOLD: 11, CRYSTAL: 12, TORCH: 13, DOOR: 14, GLASS: 15, BENCH: 16, BEDROCK: 17, WATER: 18,
  };
  // seconds to dig with bare hands; better tools dig faster
  const HARD = [0, 0.5, 0.45, 0.9, 0.7, 0.2, 0.55, 0.85, 1, 1.1, 1.35, 1.6, 2, 0.15, 0.5, 0.35, 0.55, 1e9, 1e9];
  const WALL = new Set([B.GRASS, B.DIRT, B.STONE, B.LOG, B.PLANKS, B.COBBLE, B.BRICK, B.COAL, B.IRON, B.GOLD, B.CRYSTAL, B.GLASS, B.BEDROCK]);
  const blocked = (k) => WALL.has(k) || k === B.WATER || k === B.BENCH;
  // top, left side, right side, and the fleck colour of ores
  const LOOK = {
    [B.STONE]: ["#7d7871", "#5f5b55", "#4b4844"], [B.DIRT]: ["#8a5a32", "#6b4426", "#553620"], [B.GRASS]: ["#5aa83f", "#6b4426", "#553620"],
    [B.LOG]: ["#9a6a3c", "#6e4726", "#5a391e"], [B.PLANKS]: ["#b9834c", "#8a5a32", "#6e4726"], [B.COBBLE]: ["#959ba3", "#71777f", "#5c6168"],
    [B.BRICK]: ["#b85a45", "#8e4434", "#73362a"], [B.COAL]: ["#6f6a64", "#55514c", "#44413d", "#1d1c1f"], [B.IRON]: ["#7d7871", "#5f5b55", "#4b4844", "#e0a96d"],
    [B.GOLD]: ["#7d7871", "#5f5b55", "#4b4844", "#ffd54f"], [B.CRYSTAL]: ["#5fd6e6", "#2fa3b4", "#23808e", "#e8fdff"], [B.GLASS]: ["#cdeefc", "#9fd3ea", "#86bcd4"],
    [B.BEDROCK]: ["#2b2a30", "#1e1d22", "#17161a"],
  };
  const PLACE_COST = { [B.PLANKS]: [1, 0, 0, 0], [B.COBBLE]: [0, 1, 0, 0], [B.BRICK]: [0, 2, 0, 0], [B.TORCH]: [1, 0, 0, 0], [B.DOOR]: [2, 0, 0, 0], [B.GLASS]: [0, 1, 0, 0], [B.BENCH]: [3, 0, 0, 0] };
  const SLOTS = [
    { type: "sword", label: "Sword", icon: "⚔️" }, { type: "pick", label: "Pickaxe", icon: "⛏️" },
    { type: "block", k: B.TORCH, label: "Torch", icon: "🔥", cost: "1W" }, { type: "block", k: B.PLANKS, label: "Planks", icon: "🪵", cost: "1W" },
    { type: "block", k: B.COBBLE, label: "Cobble", icon: "🪨", cost: "1S" }, { type: "block", k: B.BRICK, label: "Brick", icon: "🧱", cost: "2S" },
    { type: "block", k: B.DOOR, label: "Door", icon: "🚪", cost: "2W" }, { type: "block", k: B.GLASS, label: "Glass", icon: "🔷", cost: "1S" },
    { type: "block", k: B.BENCH, label: "Bench", icon: "🪑", cost: "3W" },
  ];
  const MOBS = [
    { kind: 0, name: "Moss Slime", hp: 12, atk: 2, spd: 1.6, col: "#7bc96f" },
    { kind: 1, name: "Cave Shadow", hp: 18, atk: 3, spd: 2.4, col: "#8e6bd1" },
    { kind: 2, name: "Stone Golem", hp: 30, atk: 5, spd: 1.2, col: "#9aa7b0" },
  ];

  // ------------------------------------------------------------ the rock, as the realm makes it
  const { noiseP2, hash32 } = window.HSLand;
  const depthOf = (x, y) => Math.max(Math.abs(x - SX), Math.abs(y - SY));
  function campTile(x, y) {
    for (const c of D.story.camps) {
      const dx = x - c.x, dy = y - c.y;
      if (Math.abs(dx) > c.half || Math.abs(dy) > c.half) continue;
      if (Math.abs(dx) === c.half || Math.abs(dy) === c.half) return B.PLANKS;
      if (dy === 1 - c.half && Math.abs(dx) === c.half - 1) return B.TORCH;
      if (dx === -1 && dy === 0) return B.BENCH;
      return B.AIR;
    }
    return -1;
  }
  function genTile(x, y) {
    if (x < 2 || y < 2 || x >= DW - 2 || y >= DH - 2) return B.BEDROCK;
    const c = campTile(x, y);
    if (c >= 0) return c;
    const d = depthOf(x, y);
    if (d <= 3 || (Math.abs(x - SX) <= 1 && y >= SY - 10 && y <= SY)) return B.AIR;
    let open = noiseP2(x, y, 3, SEED + 91) > 600;
    const r = noiseP2(x, y, 4, SEED + 93);
    if (r > 490 && r < 534) open = true;
    if (open) return d > 8 && noiseP2(x, y, 4, SEED + 95) > 700 ? B.WATER : B.AIR;
    const h = hash32(x, y, SEED + 97) % 1000;
    if (d >= 50 && h < 18) return B.CRYSTAL;
    if (d >= 34 && h < 48) return B.GOLD;
    if (d >= 18 && h < 105) return B.IRON;
    if (d >= 6 && h < 165) return B.COAL;
    return B.STONE;
  }

  const tiles = new Uint8Array(DW * DH), seen = new Uint8Array(DW * DH), light = new Float32Array(DW * DH);
  const edits = new Map(); // dug or placed, not yet sent to the chain
  let ready = false, lightDirty = true;
  function buildWorld() {
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) tiles[y * DW + x] = genTile(x, y);
    for (const [x, y, k] of S.deep || []) if (x >= 0 && x < DW && y >= 0 && y < DH) tiles[y * DW + x] = k;
    for (const [id, k] of edits) tiles[id] = k;
    ready = true; lightDirty = true;
  }
  const tileAt = (x, y) => x < 0 || y < 0 || x >= DW || y >= DH ? B.BEDROCK : tiles[y * DW + x];
  const walkable = (x, y) => !blocked(tileAt(x, y));
  function setTile(x, y, k) {
    const id = y * DW + x;
    tiles[id] = k; lightDirty = true;
    S.deep = S.deep || [];
    const i = S.deep.findIndex((e) => e[0] === x && e[1] === y);
    if (k === genTile(x, y)) { if (i >= 0) S.deep.splice(i, 1); } else if (i >= 0) S.deep[i][2] = k; else S.deep.push([x, y, k]);
    if (LIVE) edits.set(id, k); else save();
  }
  function flush(force) {
    if (!LIVE || !edits.size || !window.HSChain || !window.HSChain.deepEdit) return;
    if (!force && edits.size < 12) return;
    const batch = [...edits.entries()].slice(0, 40);
    batch.forEach(([id]) => edits.delete(id));
    window.HSChain.deepEdit(batch.map(([id, k]) => (id % DW) + "," + Math.floor(id / DW) + "," + k).join(";"));
  }

  // Light: torches, glowing hearthstone and the daylight down the shaft, spread
  // through open tiles; walls catch the light of the floor in front of them.
  function relight() {
    light.fill(0);
    const spread = (sx, sy, rad, power) => {
      const q = [[sx, sy, 0]], got = new Map([[sy * DW + sx, 0]]);
      for (let i = 0; i < q.length; i++) {
        const [x, y, d] = q[i];
        const v = power * Math.max(0, 1 - d / rad), id = y * DW + x;
        if (v > light[id]) light[id] = v;
        if (d >= rad || (i > 0 && blocked(tileAt(x, y)) && tileAt(x, y) !== B.WATER)) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const nx = x + dx, ny = y + dy, nd = d + (dx && dy ? 1.4 : 1), nid = ny * DW + nx;
          if (nx < 0 || ny < 0 || nx >= DW || ny >= DH || (got.has(nid) && got.get(nid) <= nd)) continue;
          got.set(nid, nd); q.push([nx, ny, nd]);
        }
      }
    };
    spread(SX, SY, 7, 1);
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) {
      const k = tiles[y * DW + x];
      if (k === B.TORCH) spread(x, y, 7, 1);
      else if (k === B.CRYSTAL) spread(x, y, 3.5, 0.75);
    }
    const heart = D.story.camps[D.story.camps.length - 1];
    spread(heart.x, heart.y, 6, 0.9);
    lightDirty = false;
  }
  const lanternAt = (x, y) => Math.max(0, 1 - Math.hypot(x - pl.x, y - pl.y) / 5.5) * 0.95;
  const lightAt = (x, y) => Math.min(1, light[y * DW + x] + lanternAt(x, y));

  // ------------------------------------------------------------ you, the creatures, and what you are doing
  let savedRot = 0, active = false, slot = 1, cave = { ts: 16, A: 10 };
  const pl = { x: SX, y: SY, path: [], face: [0, 1], hp: 20, maxHp: 20, invuln: 0, swing: 0, moving: false };
  const keys = new Set();
  let mouse = { x: 0, y: 0, inside: false }, job = null, mobs = [], spawnT = 3, fx = [], syncT = 0, fade = 0, campShown = -1;
  const toolTier = () => { const t = (S.player && S.player.tools) || [0, 0, 0, 0]; return Math.max(t[0] || 0, t[1] || 0); };
  const digSpeed = () => [1, 1.35, 1.75, 2.3, 3][toolTier()] || 1;
  const swordDmg = () => [5, 7, 9, 12, 16][toolTier()] || 5;
  const float = (x, y, text, color) => fx.push({ kind: "text", x, y, text, color: color || "#fff59d", t0: performance.now(), life: 1200 });
  const chips = (x, y, color, n) => { for (let i = 0; i < n; i++) fx.push({ kind: "chip", x, y, vx: (Math.random() - 0.5) * 3, vy: (Math.random() - 0.5) * 3, z: 4, vz: 6 + Math.random() * 6, color, t0: performance.now(), life: 600 }); };
  const sfx = (n) => window.HSSfx && window.HSSfx.play(n);

  function reward(k, x, y) {
    const p = S.player;
    const give = (r, n) => { if (r === "iron") p.iron += n; else p.res[r] += n; };
    const table = {
      [B.LOG]: [[R.WOOD, 2]], [B.PLANKS]: [[R.WOOD, 1]], [B.DOOR]: [[R.WOOD, 2]], [B.BENCH]: [[R.WOOD, 3]], [B.TORCH]: [[R.WOOD, 1]],
      [B.STONE]: [[R.STONE, 1]], [B.COBBLE]: [[R.STONE, 1]], [B.GLASS]: [[R.STONE, 1]], [B.BRICK]: [[R.STONE, 2]],
      [B.COAL]: [[R.STONE, 2], [R.GOLD, 1]], [B.IRON]: [[R.STONE, 1], ["iron", 2]], [B.GOLD]: [[R.STONE, 1], [R.GOLD, 3]], [B.CRYSTAL]: [[R.GOLD, 6], ["iron", 2]],
    }[k] || [];
    table.forEach(([r, n]) => give(r, n));
    if (k === B.GOLD) p.rep += 2;
    if (k === B.CRYSTAL) { p.rep += 5; sfx("coin"); }
    if (table.length) float(x, y, table.map(([r, n]) => "+" + n + (r === "iron" ? " ⚙️" : RES_ICON[r])).join(" "), k === B.CRYSTAL ? "#9ff2ff" : "#ffe9a8");
  }
  function place(x, y, k) {
    if (Math.hypot(x - pl.x, y - pl.y) > 3.2) { toast("Move closer to place there.", true); return; }
    if (tileAt(x, y) !== B.AIR || (x === SX && y === SY)) return;
    if (Math.round(pl.x) === x && Math.round(pl.y) === y && blocked(k)) return;
    if (mobs.some((m) => Math.round(m.x) === x && Math.round(m.y) === y)) return;
    const cost = PLACE_COST[k];
    for (let r = 0; r < 4; r++) if (S.player.res[r] < cost[r]) { toast("You need " + cost[r] + " " + RES_NAMES[r] + ".", true); return; }
    for (let r = 0; r < 4; r++) S.player.res[r] -= cost[r];
    setTile(x, y, k);
    chips(x + 0.5, y + 0.5, (LOOK[k] || ["#c98a4b"])[0], 6);
    pl.swing = 0.2; sfx("place");
  }
  function attack() {
    let hit = false;
    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i], d = Math.hypot(m.x - pl.x, m.y - pl.y);
      if (d > 1.7) continue;
      const dmg = swordDmg();
      m.hp -= dmg; m.flash = 0.18; hit = true;
      m.kx = (m.x - pl.x) / (d || 1) * 5; m.ky = (m.y - pl.y) / (d || 1) * 5;
      float(m.x + 0.5, m.y + 0.5, "-" + dmg, "#ff8a80");
      chips(m.x + 0.5, m.y + 0.5, m.col, 8);
      sfx("chop");
      if (m.hp <= 0) { defeated(m); mobs.splice(i, 1); }
    }
    pl.swing = 0.25;
    return hit;
  }
  function defeated(m) {
    const p = S.player;
    if (m.kind === 0) { p.res[R.FOOD] += 2; p.res[R.GOLD] += 2; p.rep += 3; }
    else if (m.kind === 1) { p.iron += 2; p.res[R.GOLD] += 3; p.rep += 5; }
    else { p.res[R.STONE] += 4; p.iron += 3; p.res[R.GOLD] += 5; p.rep += 8; }
    float(m.x + 0.5, m.y, ["+2🍞 +2🪙", "+2⚙️ +3🪙", "+3⚙️ +5🪙"][m.kind], "#ffe082");
    chips(m.x + 0.5, m.y + 0.5, "#ffe082", 14);
    sfx("coin");
    if (LIVE && window.HSChain && window.HSChain.deepSlay) window.HSChain.deepSlay(m.kind); else save();
  }
  function eat() {
    if (pl.hp >= pl.maxHp) { toast("Your hearts are full."); return; }
    if (S.player.res[R.FOOD] < 2) { toast("You need 2 food to heal.", true); return; }
    S.player.res[R.FOOD] -= 2;
    pl.hp = Math.min(pl.maxHp, pl.hp + 6);
    float(pl.x + 0.5, pl.y, "+3 ❤️", "#ff7a7a"); sfx("craft"); save();
  }

  // A short walk on the cave grid.
  function pathTo(goal, max = 4000) {
    const sx = Math.round(pl.x), sy = Math.round(pl.y);
    if (goal(sx, sy)) return [];
    const prev = new Map([[sy * DW + sx, -1]]), q = [[sx, sy]];
    for (let i = 0; i < q.length && i < max; i++) {
      const [x, y] = q[i];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const nx = x + dx, ny = y + dy, id = ny * DW + nx;
        if (prev.has(id) || !walkable(nx, ny) || (dx && dy && (!walkable(x + dx, y) || !walkable(x, y + dy)))) continue;
        prev.set(id, y * DW + x);
        if (goal(nx, ny)) { const out = []; let k = id; while (k !== sy * DW + sx) { out.unshift([k % DW, Math.floor(k / DW)]); k = prev.get(k); } return out; }
        q.push([nx, ny]);
      }
    }
    return null;
  }
  const near = (x, y, r) => Math.max(Math.abs(x - pl.x), Math.abs(y - pl.y)) <= r;
  function goThen(x, y, reach, then) {
    if (near(x, y, reach)) { then(); return; }
    const p = pathTo((px, py) => Math.max(Math.abs(px - x), Math.abs(py - y)) <= reach);
    if (!p) { toast("You cannot reach that.", true); return; }
    pl.path = p; pl.then = then;
  }
  function startDig(x, y) {
    const k = tileAt(x, y);
    if (k === B.BEDROCK) { toast("Bedrock: nothing digs through that.", true); return; }
    if (k === B.WATER) { toast("Still water. Cold and deep.", true); return; }
    goThen(x, y, 1, () => { job = { x, y, k, prog: 0, need: HARD[k] / digSpeed(), tick: 0 }; });
  }
  function climb() {
    goThen(SX, SY, 0, () => exit());
  }
  function clickAt(x, y, wx, wy) {
    const m = mobs.find((q) => Math.hypot(q.x - wx, q.y - wy) <= 1.05);
    if (m) { if (Math.hypot(m.x - pl.x, m.y - pl.y) <= 1.7) attack(); else goThen(Math.round(m.x), Math.round(m.y), 1, attack); return; }
    if (x === SX && y === SY) { climb(); return; }
    const k = tileAt(x, y), sl = SLOTS[slot];
    if (k === B.BENCH && near(x, y, 2) && window.HSPanels) { window.HSPanels.openCraft(); return; }
    if (WALL.has(k) || k === B.BENCH || (k === B.TORCH && sl.type === "pick") || (k === B.DOOR && sl.type === "pick")) { startDig(x, y); return; }
    if (k === B.WATER) { toast("Still water. Cold and deep.", true); return; }
    if (sl.type === "block") { goThen(x, y, 2, () => place(x, y, sl.k)); return; }
    const p = pathTo((px, py) => px === x && py === y) || pathTo((px, py) => Math.max(Math.abs(px - x), Math.abs(py - y)) <= 1);
    if (p) { pl.path = p; pl.then = null; job = null; }
  }

  function spawn() {
    if (mobs.length >= 6) return;
    for (let t = 0; t < 14; t++) {
      const a = Math.random() * 6.283, r = 7 + Math.random() * 7;
      const x = Math.round(pl.x + Math.cos(a) * r), y = Math.round(pl.y + Math.sin(a) * r);
      if (!walkable(x, y) || depthOf(x, y) < 7 || light[y * DW + x] > 0.3 || campTile(x, y) >= 0) continue;
      const d = depthOf(x, y), roll = Math.random();
      const kind = d < 18 ? 0 : d < 36 ? (roll < 0.55 ? 0 : 1) : (roll < 0.4 ? 1 : 2);
      mobs.push({ ...MOBS[kind], maxHp: MOBS[kind].hp, x, y, kx: 0, ky: 0, flash: 0, hop: Math.random() * 6 });
      return;
    }
  }

  function update(dt) {
    if (!ready) buildWorld();
    if (lightDirty) relight();
    if (fade > 0) fade = Math.max(0, fade - dt * 2.5);
    // walking: keys follow the screen, like in the valley
    let kx = 0, ky = 0;
    if (keys.has("a") || keys.has("arrowleft")) kx--;
    if (keys.has("d") || keys.has("arrowright")) kx++;
    if (keys.has("w") || keys.has("arrowup")) ky--;
    if (keys.has("s") || keys.has("arrowdown")) ky++;
    const mx = kx + ky, my = ky - kx;
    pl.moving = false;
    const tryMove = (nx, ny) => {
      if (walkable(Math.round(nx), Math.round(pl.y))) pl.x = nx;
      if (walkable(Math.round(pl.x), Math.round(ny))) pl.y = ny;
    };
    if (mx || my) {
      pl.path = []; pl.then = null; job = null;
      const len = Math.hypot(mx, my), step = SPEED * 0.85 * dt / len;
      tryMove(pl.x + mx * step, pl.y + my * step);
      pl.face = [Math.sign(mx), Math.sign(my)];
      pl.moving = true;
    } else if (pl.path.length) {
      const [tx, ty] = pl.path[0], dx = tx - pl.x, dy = ty - pl.y, d = Math.hypot(dx, dy), step = SPEED * dt;
      if (d <= step) { pl.x = tx; pl.y = ty; pl.path.shift(); } else { pl.x += dx / d * step; pl.y += dy / d * step; }
      pl.face = [Math.sign(dx), Math.sign(dy)];
      pl.moving = true;
      if (!pl.path.length && pl.then) { const f = pl.then; pl.then = null; f(); }
    } else {
      pl.x += (Math.round(pl.x) - pl.x) * Math.min(1, dt * 12);
      pl.y += (Math.round(pl.y) - pl.y) * Math.min(1, dt * 12);
    }
    if (pl.invuln > 0) pl.invuln -= dt;
    if (pl.swing > 0) pl.swing -= dt;

    // digging
    if (job) {
      if (!near(job.x, job.y, 1.5) || tileAt(job.x, job.y) !== job.k) job = null;
      else {
        job.prog += dt; job.tick -= dt; pl.swing = 0.15;
        pl.face = [Math.sign(job.x - pl.x), Math.sign(job.y - pl.y)];
        if (job.tick <= 0) { job.tick = 0.22; chips(job.x + 0.5, job.y + 0.5, (LOOK[job.k] || ["#999"])[0], 3); sfx(job.k === B.PLANKS || job.k === B.LOG || job.k === B.BENCH || job.k === B.DOOR ? "chop" : "mine"); }
        if (job.prog >= job.need) {
          reward(job.k, job.x + 0.5, job.y + 0.5);
          setTile(job.x, job.y, B.AIR);
          if (window.HSStory) window.HSStory.dug(job.x, job.y);
          chips(job.x + 0.5, job.y + 0.5, (LOOK[job.k] || ["#999"])[0], 12);
          sfx("break");
          job = null;
        }
      }
    }

    // creatures come out of the dark
    spawnT -= dt;
    if (spawnT <= 0) { spawnT = 4 + Math.random() * 3; spawn(); }
    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i];
      const dx = pl.x - m.x, dy = pl.y - m.y, d = Math.hypot(dx, dy);
      if (d > 22) { mobs.splice(i, 1); continue; }
      if (m.flash > 0) m.flash -= dt;
      m.hop += dt;
      let vx = m.kx, vy = m.ky;
      m.kx *= 0.85; m.ky *= 0.85;
      const lit = light[Math.round(m.y) * DW + Math.round(m.x)] > 0.55;
      if (d < 9 && d > 0.6 && !lit) { vx += dx / d * m.spd; vy += dy / d * m.spd; }
      else if (lit) { vx -= dx / (d || 1) * m.spd * 0.6; vy -= dy / (d || 1) * m.spd * 0.6; } // torchlight drives them back
      if (m.kind === 0 && Math.sin(m.hop * 5) < 0) { vx *= 0.3; vy *= 0.3; } // slimes move in hops
      const nx = m.x + vx * dt, ny = m.y + vy * dt;
      if (walkable(Math.round(nx), Math.round(m.y)) && tileAt(Math.round(nx), Math.round(m.y)) !== B.DOOR) m.x = nx;
      if (walkable(Math.round(m.x), Math.round(ny)) && tileAt(Math.round(m.x), Math.round(ny)) !== B.DOOR) m.y = ny;
      if (d < 0.75 && pl.invuln <= 0) {
        pl.hp = Math.max(0, pl.hp - m.atk); pl.invuln = 0.9;
        float(pl.x + 0.5, pl.y, "-" + m.atk + " ❤️", "#ff5252"); sfx("err");
        const kx2 = -dx / (d || 1), ky2 = -dy / (d || 1);
        if (walkable(Math.round(pl.x - kx2 * 0.6), Math.round(pl.y - ky2 * 0.6))) { pl.x -= kx2 * 0.6; pl.y -= ky2 * 0.6; }
        if (pl.hp <= 0) {
          pl.hp = pl.maxHp; pl.x = SX; pl.y = SY; pl.path = []; job = null; mobs = []; fade = 1;
          toast("You blacked out and woke at the foot of the ladder.", true);
        }
      }
    }
    // story camps: stepping inside one whose page is home shows it
    const ci = D.story.camps.findIndex((c) => Math.abs(Math.round(pl.x) - c.x) < c.half && Math.abs(Math.round(pl.y) - c.y) < c.half);
    if (ci >= 0 && ci !== campShown && window.HSStory) { campShown = ci; window.HSStory.visitCamp(ci); }
    if (ci < 0) campShown = -1;

    const now = performance.now();
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      if (now - f.t0 > f.life) { fx.splice(i, 1); continue; }
      if (f.kind === "chip") { f.x += f.vx * dt; f.y += f.vy * dt; f.vz -= 30 * dt; f.z = Math.max(0, f.z + f.vz * dt); }
    }
    syncT += dt;
    if (syncT > 3.5) { syncT = 0; flush(true); }
    hud();
  }

  // ------------------------------------------------------------ drawing
  const dim = (c, f) => mulHex(c, f);
  function floorColor(x, y) {
    const h = hash32(x, y, SEED + 5);
    return h % 7 === 0 ? "#5b5045" : h % 3 === 0 ? "#52483e" : "#4c4239";
  }
  function drawFloor(x, y, f, ts) {
    groundXf(0);
    ctx.fillStyle = dim(floorColor(x, y), f); ctx.fillRect(x * ts, y * ts, ts, ts);
    const h = hash32(x, y, SEED + 6);
    if (h % 5 === 0) { ctx.fillStyle = dim("#5a5249", f); ctx.fillRect(x * ts + (h % 11) + 2, y * ts + ((h >> 4) % 11) + 2, 2, 2); }
    if (h % 31 === 0) { // a glowing cave mushroom
      ctx.fillStyle = dim("#5ad1a0", Math.max(f, 0.6)); ctx.fillRect(x * ts + 7, y * ts + 9, 2, 2);
    }
    screenXf();
  }
  function drawWall(x, y, k, f, A, ts, tMs) {
    const H = k === B.BENCH ? 0 : Math.round(A * 0.95);
    const look = LOOK[k] || LOOK[B.STONE];
    const glow = k === B.CRYSTAL ? 0.25 + 0.1 * Math.sin(tMs / 500 + x) : 0;
    const ff = Math.min(1, f + glow);
    const natural = !(k === B.PLANKS || k === B.COBBLE || k === B.BRICK || k === B.GLASS);
    const topF = natural ? ff * 0.5 : ff; // the top of solid rock is in shadow; the faces catch the light
    const open = (dx, dy) => !blocked(tileAt(x + dx, y + dy)) || tileAt(x + dx, y + dy) === B.WATER;
    groundXf(-H);
    ctx.fillStyle = dim(look[0], topF); ctx.fillRect(x * ts, y * ts, ts, ts);
    ctx.fillStyle = dim(look[0], Math.min(1, ff * 1.15));
    if (open(0, 1)) ctx.fillRect(x * ts, (y + 1) * ts - 1, ts, 1);
    if (open(1, 0)) ctx.fillRect((x + 1) * ts - 1, y * ts, 1, ts);
    if (open(0, -1)) ctx.fillRect(x * ts, y * ts, ts, 1);
    if (open(-1, 0)) ctx.fillRect(x * ts, y * ts, 1, ts);
    const h = hash32(x, y, SEED + 8);
    if (look[3]) { // ore flecks
      ctx.fillStyle = k === B.COAL ? look[3] : dim(look[3], Math.max(topF * 1.6, 0.4));
      for (let i = 0; i < 4; i++) { const v = h >> (i * 6); ctx.fillRect(x * ts + 2 + (v % 11), y * ts + 2 + ((v >> 3) % 11), 3, 2); }
    } else if (k === B.STONE || k === B.BEDROCK) {
      ctx.fillStyle = dim(look[1], topF); ctx.fillRect(x * ts + (h % 9) + 3, y * ts + ((h >> 4) % 9) + 3, 3, 2);
    } else if (k === B.PLANKS) {
      ctx.fillStyle = dim(look[2], ff); for (let i = 1; i < 4; i++) ctx.fillRect(x * ts, y * ts + i * 4, ts, 1);
    } else if (k === B.BRICK || k === B.COBBLE) {
      ctx.fillStyle = dim(look[2], ff); for (let i = 1; i < 4; i++) ctx.fillRect(x * ts, y * ts + i * 4, ts, 1);
      for (let i = 0; i < 4; i++) ctx.fillRect(x * ts + (i % 2 ? 4 : 10), y * ts + i * 4, 1, 4);
    }
    screenXf();
    const openL = !blocked(tileAt(x, y + 1)) || tileAt(x, y + 1) === B.WATER, openR = !blocked(tileAt(x + 1, y)) || tileAt(x + 1, y) === B.WATER;
    const fl = Math.min(1, lightAt(x, Math.min(DH - 1, y + 1)) * 0.9 + 0.08 + glow), fr = Math.min(1, lightAt(Math.min(DW - 1, x + 1), y) * 0.9 + 0.08 + glow);
    if (H) {
      isoFaces(x, y, H, H, dim(look[1], fl), dim(look[2], fr), openL, openR);
      if (look[3] && k !== B.COAL) { // flecks on the faces too
        const L = isoPt(x + 0.3, y + 1), Rr = isoPt(x + 1, y + 0.6);
        ctx.fillStyle = dim(look[3], Math.max(fl, 0.45));
        if (openL) ctx.fillRect(Math.round(L[0]) + 2, Math.round(L[1] - H / 2), 2, 2);
        ctx.fillStyle = dim(look[3], Math.max(fr, 0.45));
        if (openR) ctx.fillRect(Math.round(Rr[0]) - 3, Math.round(Rr[1] - H / 2) + 1, 2, 2);
      }
    }
    if (job && job.x === x && job.y === y) { // cracks
      const c = isoPt(x + 0.5, y + 0.5), n = Math.floor(job.prog / job.need * 4);
      ctx.strokeStyle = "rgba(0,0,0,.75)"; ctx.lineWidth = 1; ctx.beginPath();
      const cy = c[1] - H;
      if (n >= 1) { ctx.moveTo(c[0] - 4, cy - 1); ctx.lineTo(c[0], cy + 1); ctx.lineTo(c[0] + 2, cy - 2); }
      if (n >= 2) { ctx.moveTo(c[0], cy + 1); ctx.lineTo(c[0] - 1, cy + 4); ctx.moveTo(c[0] + 2, cy - 2); ctx.lineTo(c[0] + 6, cy - 1); }
      if (n >= 3) { ctx.moveTo(c[0] - 4, cy - 1); ctx.lineTo(c[0] - 7, cy + 1); ctx.moveTo(c[0] + 6, cy - 1); ctx.lineTo(c[0] + 4, cy + 3); }
      ctx.stroke();
    }
  }
  function drawWater(x, y, f, ts, tMs) {
    const Hw = Math.round(cave.A * 0.25);
    groundXf(Hw);
    ctx.fillStyle = dim("#1f4a66", Math.max(f, 0.2)); ctx.fillRect(x * ts, y * ts, ts, ts);
    const ph = Math.floor(tMs / 600 + x * 0.7 + y * 0.4) % 4;
    ctx.fillStyle = dim("#4f8fb3", Math.max(f, 0.2)); ctx.fillRect(x * ts + 3 + ph * 2, y * ts + 5 + ph, 4, 1);
    screenXf();
  }
  function drawTorch(x, y, tMs) {
    const c = isoPt(x + 0.5, y + 0.5), k = Math.floor(tMs / 110 + x * 3) % 3;
    ctx.fillStyle = "#5a3820"; ctx.fillRect(Math.round(c[0]) - 1, Math.round(c[1]) - 8, 2, 8);
    ctx.fillStyle = "#e8812e"; ctx.fillRect(Math.round(c[0]) - 2, Math.round(c[1]) - 11 - (k === 1 ? 1 : 0), 4, 3);
    ctx.fillStyle = "#ffe08a"; ctx.fillRect(Math.round(c[0]) - 1, Math.round(c[1]) - 12 - k, 2, 2);
  }
  function drawBench(x, y, f) {
    const A = cave.A, H = Math.round(A * 0.45);
    const P = (wx, wy, z) => { const q = objPt(wx, wy); return [q[0], q[1] - z]; };
    poly([P(x + 0.15, y + 0.2, H), P(x + 0.85, y + 0.2, H), P(x + 0.85, y + 0.8, H), P(x + 0.15, y + 0.8, H)], dim("#b9834c", f));
    poly([P(x + 0.15, y + 0.8, H), P(x + 0.85, y + 0.8, H), P(x + 0.85, y + 0.8, 0), P(x + 0.15, y + 0.8, 0)], dim("#8a5a32", f));
    poly([P(x + 0.85, y + 0.2, H), P(x + 0.85, y + 0.8, H), P(x + 0.85, y + 0.8, 0), P(x + 0.85, y + 0.2, 0)], dim("#6e4726", f));
    const ci = D.story.camps.findIndex((c) => c.x - 1 === x && c.y === y);
    if (ci >= 0) { // the camp's note on the bench
      const q = P(x + 0.5, y + 0.5, H);
      ctx.fillStyle = dim("#f6ecd0", Math.max(f, 0.5)); ctx.fillRect(Math.round(q[0]) - 3, Math.round(q[1]) - 2, 6, 3);
      ctx.fillStyle = "#8a6a55"; ctx.fillRect(Math.round(q[0]) - 2, Math.round(q[1]) - 1, 4, 1);
    }
  }
  function drawDoor(x, y, f) {
    const c = isoPt(x + 0.5, y + 0.5), A = cave.A;
    ctx.fillStyle = dim("#8a5a32", f);
    ctx.fillRect(Math.round(c[0]) - A + 2, Math.round(c[1]) - A - 2, 2, A + 2);
    ctx.fillRect(Math.round(c[0]) + A - 4, Math.round(c[1]) - A - 2, 2, A + 2);
    ctx.fillRect(Math.round(c[0]) - A + 2, Math.round(c[1]) - A - 3, 2 * A - 4, 2);
  }
  function drawLadder(tMs) {
    const c = isoPt(SX + 0.5, SY + 0.5), top = -cave.A * 6;
    const g = ctx.createLinearGradient(0, c[1] + top, 0, c[1]);
    g.addColorStop(0, "rgba(255,240,190,.35)"); g.addColorStop(1, "rgba(255,240,190,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(c[0] - 10, c[1] + top); ctx.lineTo(c[0] + 10, c[1] + top); ctx.lineTo(c[0] + 16, c[1] + 2); ctx.lineTo(c[0] - 16, c[1] + 2); ctx.fill();
    ctx.fillStyle = "#7a5230";
    ctx.fillRect(Math.round(c[0]) - 5, Math.round(c[1] + top), 2, -top);
    ctx.fillRect(Math.round(c[0]) + 3, Math.round(c[1] + top), 2, -top);
    ctx.fillStyle = "#a8743f";
    for (let yy = c[1] + top + 3; yy < c[1]; yy += 4) ctx.fillRect(Math.round(c[0]) - 4, Math.round(yy), 8, 1);
  }
  function drawHeartseed(tMs) {
    const c = D.story.camps[D.story.camps.length - 1], st = window.HSStory ? window.HSStory.state() : {};
    const q = isoPt(c.x + 0.5, c.y + 0.5), r = 5 + Math.sin(tMs / 600);
    const g = ctx.createRadialGradient(q[0], q[1] - 10, 1, q[0], q[1] - 10, r * 5);
    g.addColorStop(0, "rgba(190,255,210,.9)"); g.addColorStop(0.4, "rgba(120,230,170,.35)"); g.addColorStop(1, "rgba(80,200,140,0)");
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(q[0], q[1] - 10, r * 5, 0, 7); ctx.fill();
    ctx.strokeStyle = "#7a5a3a"; ctx.lineWidth = 1;
    for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(q[0], q[1] - 6); ctx.quadraticCurveTo(q[0] + i * 6, q[1] - 2, q[0] + i * 12, q[1] + 6); ctx.stroke(); }
    ctx.fillStyle = "#eafff0"; ctx.beginPath(); ctx.ellipse(q[0], q[1] - 10, 3, 4, 0, 0, 7); ctx.fill();
    if (st.fate !== 1) { // the sleepers lie in the roots
      for (let s = 0; s < 6; s++) {
        const a = s / 6 * 6.283 + 0.4, lx = c.x + 0.5 + Math.cos(a) * 2.6, ly = c.y + 0.5 + Math.sin(a) * 2.6;
        const p = isoPt(lx, ly);
        const look = { skin: s % 5, hair: (s * 2) % 5, hairColor: s % 6, shirt: (s * 3) % 8, pants: s % 8, hat: 0, gloves: 0, tool: 0 };
        ctx.save(); ctx.translate(Math.round(p[0]), Math.round(p[1]) - 3); ctx.rotate(-Math.PI / 2); ctx.globalAlpha = 0.85;
        ctx.drawImage(avatarSprite(look, true, 0, 0), -8, -8, 16, 16); ctx.restore();
        if (Math.floor(tMs / 900 + s) % 3 === 0) { ctx.fillStyle = "rgba(255,255,255,.7)"; ctx.fillRect(Math.round(p[0]) + 5, Math.round(p[1]) - 12 - Math.floor(tMs / 120 % 6), 2, 2); }
      }
    }
  }
  function drawMob(m, tMs) {
    const c = isoPt(m.x + 0.5, m.y + 0.5), X = Math.round(c[0]), Y = Math.round(c[1]);
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(X, Y, 5, 2.5, 0, 0, 7); ctx.fill();
    const col = m.flash > 0 ? "#ffffff" : m.col;
    if (m.kind === 0) {
      const sq = Math.max(0, Math.sin(m.hop * 5)) * 3;
      ctx.fillStyle = mulHex(col, 0.7); ctx.fillRect(X - 5, Y - 6 - sq, 10, 6);
      ctx.fillStyle = col; ctx.fillRect(X - 4, Y - 8 - sq, 8, 7);
      ctx.fillStyle = "#1b2a1b"; ctx.fillRect(X - 2, Y - 6 - sq, 1, 2); ctx.fillRect(X + 1, Y - 6 - sq, 1, 2);
    } else if (m.kind === 1) {
      const fl = Math.sin(tMs / 200 + m.x) * 1.5;
      ctx.globalAlpha = 0.85;
      ctx.fillStyle = col; ctx.fillRect(X - 4, Y - 15 + fl, 8, 11);
      ctx.fillRect(X - 5, Y - 6 + fl, 2, 3); ctx.fillRect(X - 1, Y - 5 + fl, 2, 3); ctx.fillRect(X + 3, Y - 6 + fl, 2, 3);
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#ffeb3b"; ctx.fillRect(X - 2, Y - 12 + fl, 1, 1); ctx.fillRect(X + 1, Y - 12 + fl, 1, 1);
    } else {
      ctx.fillStyle = mulHex(col, 0.7); ctx.fillRect(X - 6, Y - 16, 12, 14);
      ctx.fillStyle = col; ctx.fillRect(X - 5, Y - 17, 10, 8);
      ctx.fillRect(X - 8, Y - 13, 3, 7); ctx.fillRect(X + 5, Y - 13, 3, 7);
      ctx.fillStyle = "#ff7043"; ctx.fillRect(X - 3, Y - 14, 2, 1); ctx.fillRect(X + 1, Y - 14, 2, 1);
    }
    if (m.hp < m.maxHp) {
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(X - 7, Y - 22, 14, 3);
      ctx.fillStyle = "#ef5350"; ctx.fillRect(X - 6, Y - 21, Math.round(12 * m.hp / m.maxHp), 1);
    }
  }
  function drawPlayer(tMs) {
    const p = S.player, ts = cave.ts, A = cave.A;
    const c = isoPt(pl.x + 0.5, pl.y + 0.5);
    const X = Math.round(c[0] - ts / 2), Y = Math.round(c[1] + A * 0.3 - ts) - 2;
    ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.beginPath(); ctx.ellipse(c[0], c[1] + 1, 4, 2, 0, 0, 7); ctx.fill();
    if (pl.invuln > 0 && Math.floor(tMs / 80) % 2) return;
    const frame = pl.moving ? 1 + Math.floor(tMs / 140) % 2 : pl.swing > 0 ? 1 : 0;
    const img = avatarSprite(p.look, false, frame, toolTierOf(p));
    if (pl.face[0] - pl.face[1] < 0) { ctx.save(); ctx.translate(X + ts, Y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, ts, ts); ctx.restore(); } else ctx.drawImage(img, X, Y, ts, ts);
    if (pl.swing > 0 && SLOTS[slot].type === "sword") { // a quick arc
      ctx.strokeStyle = "rgba(255,255,255,.8)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(c[0] + (pl.face[0] - pl.face[1]) * 3, c[1] - 7, 8, -2.2 + pl.swing * 6, -0.6 + pl.swing * 6); ctx.stroke();
    }
    nameTag(p.name, c[0], Y - 2, true);
  }

  function drawScene(tMs) {
    if (!ready) buildWorld();
    if (lightDirty) relight();
    const cw = VIEW.w, ch = VIEW.h, ts = TILE * scale, A = Math.round(ts * 0.625);
    cave = { ts, A };
    ISO.A = A; ISO.ts = ts;
    ISO.ox = Math.round(cw / 2 - (pl.x - pl.y) * A);
    ISO.oy = Math.round(ch / 2 + ts * 0.3 - (pl.x + pl.y + 1) * A / 2);
    screenXf();
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = "#0b0a0d"; ctx.fillRect(0, 0, cw, ch);
    const cs = [isoTile(0, 0), isoTile(cw, 0), isoTile(0, ch), isoTile(cw, ch)];
    const x0 = Math.max(0, Math.min(...cs.map((c) => c[0])) - 2), x1 = Math.min(DW - 1, Math.max(...cs.map((c) => c[0])) + 3);
    const y0 = Math.max(0, Math.min(...cs.map((c) => c[1])) - 2), y1 = Math.min(DH - 1, Math.max(...cs.map((c) => c[1])) + 3);
    const who = new Map();
    const put = (d, f) => { if (!who.has(d)) who.set(d, []); who.get(d).push(f); };
    put(SX + SY - 1, () => drawLadder(tMs)); // the ladder leans on the rock behind you
    put(Math.round(pl.x) + Math.round(pl.y), () => drawPlayer(tMs));
    for (const m of mobs) if (light[Math.round(m.y) * DW + Math.round(m.x)] + lanternAt(m.x, m.y) > 0.08) put(Math.round(m.x) + Math.round(m.y), () => drawMob(m, tMs));
    const heart = D.story.camps[D.story.camps.length - 1];
    put(heart.x + heart.y, () => drawHeartseed(tMs));
    for (let d = x0 + y0; d <= x1 + y1; d++) {
      for (let x = Math.max(x0, d - y1); x <= Math.min(x1, d - y0); x++) {
        const y = d - x, id = y * DW + x, k = tiles[id];
        const L = lightAt(x, y);
        if (L > 0.06) seen[id] = 1;
        if (!seen[id]) continue;
        const f = 0.1 + 0.9 * L;
        if (k === B.WATER) drawWater(x, y, f, ts, tMs);
        else if (WALL.has(k)) drawWall(x, y, k, f, A, ts, tMs);
        else {
          drawFloor(x, y, f, ts);
          if (k === B.TORCH) drawTorch(x, y, tMs);
          else if (k === B.BENCH) drawBench(x, y, f);
          else if (k === B.DOOR) drawDoor(x, y, f);
        }
      }
      const here = who.get(d);
      if (here) here.forEach((fn) => fn());
    }
    // the tile under the mouse
    if (mouse.inside && $("#modal").classList.contains("hidden")) {
      const [tx, ty] = isoTile(mouse.x / ZOOM, mouse.y / ZOOM);
      if (tx >= 0 && ty >= 0 && tx < DW && ty < DH && seen[ty * DW + tx]) {
        const k = tileAt(tx, ty), H = WALL.has(k) ? Math.round(A * 0.95) : 0;
        const pts = [isoPt(tx, ty), isoPt(tx + 1, ty), isoPt(tx + 1, ty + 1), isoPt(tx, ty + 1)];
        ctx.strokeStyle = near(tx, ty, 2) ? "rgba(255,245,157,.9)" : "rgba(255,255,255,.35)"; ctx.lineWidth = 1;
        ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1] - H) : ctx.moveTo(q[0], q[1] - H)); ctx.closePath(); ctx.stroke();
      }
    }
    // effects
    const now = performance.now();
    for (const f of fx) {
      const a = 1 - (now - f.t0) / f.life, c = isoPt(f.x, f.y);
      if (f.kind === "chip") { ctx.globalAlpha = a; ctx.fillStyle = f.color; ctx.fillRect(Math.round(c[0]), Math.round(c[1] - f.z - 4), 2, 2); }
      else { ctx.globalAlpha = Math.min(1, a * 2); outlined(f.text, c[0], c[1] - 18 - (1 - a) * 10, 12, f.color); }
    }
    ctx.globalAlpha = 1;
    // the dark closes in at the edges
    const v = ctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.3, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.55)");
    ctx.fillStyle = v; ctx.fillRect(0, 0, cw, ch);
    if (pl.hp <= 6) { ctx.fillStyle = `rgba(160,0,0,${0.12 + 0.08 * Math.sin(tMs / 200)})`; ctx.fillRect(0, 0, cw, ch); }
    if (fade > 0) { ctx.fillStyle = `rgba(0,0,0,${fade})`; ctx.fillRect(0, 0, cw, ch); }
  }

  // ------------------------------------------------------------ HUD
  let hudT = 0;
  const iconCache = {};
  function blockIcon(k) {
    if (iconCache[k]) return iconCache[k];
    const c = document.createElement("canvas"); c.width = 12; c.height = 12;
    const g = c.getContext("2d"), L = LOOK[k];
    const P = (pts, col) => { g.fillStyle = col; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); };
    P([[6, 0], [12, 3], [6, 6], [0, 3]], L[0]); P([[0, 3], [6, 6], [6, 12], [0, 9]], L[1]); P([[6, 6], [12, 3], [12, 9], [6, 12]], L[2]);
    if (k === B.BRICK || k === B.PLANKS) { g.fillStyle = L[2]; g.fillRect(1, 6, 4, 1); g.fillRect(7, 7, 4, 1); }
    return (iconCache[k] = c.toDataURL());
  }
  function hotbar() {
    const hb = $("#deep-hotbar");
    hb.innerHTML = SLOTS.map((s, i) => `<button class="slot${i === slot ? " on" : ""}" data-dslot="${i}" title="${s.label}${s.cost ? " (" + s.cost + ")" : ""} [${i + 1}]"><span class="num">${i + 1}</span>${s.type === "block" && LOOK[s.k] ? `<img src="${blockIcon(s.k)}" alt="">` : `<span class="em">${s.icon}</span>`}<span class="tag">${s.cost || s.label}</span></button>`).join("");
    hb.querySelectorAll("[data-dslot]").forEach((b) => { b.onclick = () => { slot = Number(b.dataset.dslot); hotbar(); }; });
  }
  function hud() {
    const now = performance.now();
    if (now - hudT < 150 || !S.player) return;
    hudT = now;
    const p = S.player, d = depthOf(Math.round(pl.x), Math.round(pl.y));
    const zone = d < 18 ? "Upper tunnels" : d < 34 ? "Iron halls" : d < 50 ? "Gold deeps" : "Hearthstone dark";
    const sync = LIVE ? (edits.size ? ` · ⏳ ${edits.size}` : " · ✓ on chain") : "";
    $("#deep-res").innerHTML = RES_ICON.map((ic, i) => `<span class="r">${ic} ${p.res[i]}</span>`).join("") + `<span class="r">⚙️ ${p.iron}</span><span class="depth">⛏️ ${zone} · ${d}m${sync}</span>`;
    let hearts = "";
    for (let i = 0; i < 10; i++) { const full = pl.hp >= (i + 1) * 2, half = !full && pl.hp === i * 2 + 1; hearts += `<span class="heart${full ? " full" : half ? " half" : ""}">${full || half ? "♥" : "♡"}</span>`; }
    const s = SLOTS[slot];
    const tip = s.type === "sword" ? `⚔️ ${swordDmg()} damage · click a creature or press E` : s.type === "pick" ? "⛏️ click rock to dig" : `${s.icon} ${s.label} (${s.cost}) · click floor to place`;
    $("#deep-hearts").innerHTML = `<div class="hearts">${hearts}</div><div class="dinfo">${tip}</div>`;
  }

  // ------------------------------------------------------------ in and out
  function enter() {
    if (!S.player || active) return;
    if (!ready) buildWorld();
    savedRot = ROT; ROT = 0; // the cave is always seen from the same side
    active = true; keys.clear(); fade = 1;
    Object.assign(pl, { x: SX, y: SY, path: [], then: null, face: [0, 1] });
    job = null; mobs = []; spawnT = 4;
    $("#hud").classList.add("hidden");
    $("#deep-hud").classList.remove("hidden");
    hotbar(); hud();
    sfx("place");
    toast("⛏️ You climb down into Deephollow. Click rock to dig, carry torches: the dark is not empty.");
  }
  function exit() {
    if (!active) return;
    flush(true);
    ROT = savedRot;
    active = false; keys.clear();
    $("#deep-hud").classList.add("hidden");
    $("#hud").classList.remove("hidden");
    if (S.player && entrance) { S.player.px = entrance[0]; S.player.py = entrance[1] + 1; S.player.path = []; }
    toast("You climb back up into the daylight.");
  }

  // The old mine: a shaft on open ground at the foot of the mountains, close to
  // the village square.
  let entrance = null;
  (() => {
    let best = null, bd = 1e9;
    for (let y = 40; y < 100; y++) for (let x = 30; x < 100; x++) {
      const t = window.HSLand.terrain(x, y);
      if (t !== 0) continue;
      const rock = window.HSLand.terrain(x - 1, y) === 2 || window.HSLand.terrain(x, y - 1) === 2;
      const open = window.HSLand.terrain(x, y + 1) === 0 && window.HSLand.terrain(x + 1, y) === 0;
      if (!rock || !open) continue;
      const d = Math.hypot(x - 64, y - 65);
      if (d < bd && d > 6) { bd = d; best = [x, y]; }
    }
    entrance = best;
  })();
  const isEntrance = (x, y) => !!entrance && x === entrance[0] && y === entrance[1];
  // drawn in the valley: a timber headframe over a dark shaft, with the ladder's top
  function drawEntrance(x, y, night, tMs) {
    const A = ISO.A, lit = night ? 0.6 : 1;
    const P = (wx, wy, z) => { const q = objPt(wx, wy); return [q[0], q[1] - z]; };
    poly([P(x + 0.15, y + 0.15, 0), P(x + 0.85, y + 0.15, 0), P(x + 0.85, y + 0.85, 0), P(x + 0.15, y + 0.85, 0)], "#100c0a");
    poly([P(x + 0.15, y + 0.85, 0), P(x + 0.85, y + 0.85, 0), P(x + 0.85, y + 0.85, -3), P(x + 0.15, y + 0.85, -3)], "#2a1d14");
    const wood = mulHex("#7a5230", lit), dark = mulHex("#5a3a20", lit);
    const legs = [[x + 0.1, y + 0.1], [x + 0.9, y + 0.1], [x + 0.1, y + 0.9], [x + 0.9, y + 0.9]];
    const top = P(x + 0.5, y + 0.5, A * 2.2);
    ctx.strokeStyle = dark; ctx.lineWidth = 2;
    for (const [lx, ly] of legs.slice(0, 2)) { const b = P(lx, ly, 0); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(top[0], top[1]); ctx.stroke(); }
    // ladder top
    const l0 = P(x + 0.45, y + 0.5, 0);
    ctx.fillStyle = wood; ctx.fillRect(Math.round(l0[0]) - 3, Math.round(l0[1]) - 6, 1, 7); ctx.fillRect(Math.round(l0[0]) + 2, Math.round(l0[1]) - 6, 1, 7);
    ctx.fillRect(Math.round(l0[0]) - 3, Math.round(l0[1]) - 4, 6, 1); ctx.fillRect(Math.round(l0[0]) - 3, Math.round(l0[1]) - 1, 6, 1);
    ctx.strokeStyle = wood;
    for (const [lx, ly] of legs.slice(2)) { const b = P(lx, ly, 0); ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(top[0], top[1]); ctx.stroke(); }
    // the pulley wheel and its rope
    ctx.strokeStyle = mulHex("#3a2a1a", lit); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(top[0], top[1] + 2, 3, 0, 7); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(top[0] + 3, top[1] + 2); ctx.lineTo(top[0] + 3, top[1] + A * 1.6); ctx.stroke();
    if (night) { ctx.fillStyle = "rgba(255,200,120,.12)"; ctx.beginPath(); ctx.arc(l0[0], l0[1] - 2, 8, 0, 7); ctx.fill(); }
  }
  function goDown() {
    if (!entrance || !S.player) return;
    const [ex, ey] = entrance;
    if (nearPlayer(ex, ey, 1)) { enter(); return; }
    const p = findPath(Math.round(S.player.px), Math.round(S.player.py), (px, py) => Math.max(Math.abs(px - ex), Math.abs(py - ey)) <= 1);
    if (!p) { toast("You cannot find a way to the old mine.", true); return; }
    S.player.path = p; pending = { x: ex, y: ey, go: enter };
    toast("Walking to the old mine…");
  }

  // ------------------------------------------------------------ input
  const modalOpen = () => !$("#modal").classList.contains("hidden");
  addEventListener("keydown", (e) => {
    if (!S.player) return;
    if (!active) {
      if (e.key.toLowerCase() === "x" && !modalOpen() && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) goDown();
      return;
    }
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (modalOpen() || typing) return;
    const k = e.key.toLowerCase();
    e.stopImmediatePropagation();
    if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) { e.preventDefault(); keys.add(k); return; }
    if (k === "x") { climb(); return; }
    if (k === "f") { eat(); return; }
    if (k === "r" && window.HSPanels) { window.HSPanels.openCraft(); return; }
    if (k === "e" || k === " ") {
      e.preventDefault();
      if (!attack()) { const fx2 = Math.round(pl.x + pl.face[0]), fy2 = Math.round(pl.y + pl.face[1]); if (WALL.has(tileAt(fx2, fy2))) startDig(fx2, fy2); }
      return;
    }
    if (k >= "1" && k <= "9") { slot = Math.min(SLOTS.length - 1, Number(k) - 1); hotbar(); }
  }, true);
  addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  canvas.addEventListener("mousemove", (e) => { mouse = { x: e.clientX, y: e.clientY, inside: true }; });
  canvas.addEventListener("mouseleave", () => { mouse.inside = false; });
  canvas.addEventListener("click", (e) => {
    if (!active) return;
    e.stopImmediatePropagation();
    if (modalOpen()) return;
    const mx = e.clientX / ZOOM, my = e.clientY / ZOOM;
    // walls stand up: prefer the wall whose face is under the mouse
    let [tx, ty] = isoTile(mx, my);
    for (const [dx, dy] of [[1, 1], [1, 0], [0, 1]]) {
      const x = tx + dx, y = ty + dy;
      if (!WALL.has(tileAt(x, y)) || !seen[y * DW + x]) continue;
      const c = isoPt(x + 0.5, y + 0.5), H = cave.A * 0.95;
      if (Math.abs(mx - c[0]) <= cave.A * 0.7 && my >= c[1] - H - cave.A * 0.5 && my <= c[1]) { tx = x; ty = y; break; }
    }
    const w = isoTile(mx, my + cave.A * 0.6); // creatures stand up from the floor
    clickAt(tx, ty, w[0], w[1]);
  }, true);
  canvas.addEventListener("contextmenu", (e) => { if (active) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  document.querySelectorAll("#deep-actions button").forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.dact;
      if (a === "exit") climb();
      if (a === "craft" && window.HSPanels) window.HSPanels.openCraft();
      if (a === "eat") eat();
      if (a === "sfx" && window.HSSfx) b.textContent = window.HSSfx.toggle() ? "🔇" : "🔊";
    };
  });

  window.HSDeep = {
    isActive: () => active, player: () => pl, enter, exit, toggle: () => (active ? climb() : goDown()), goDown,
    update, drawScene, onChainSync: () => { if (ready) buildWorld(); },
    isEntrance, drawEntrance, entrance: () => entrance, tileAt, genTile, mobs: () => mobs,
  };
})();
