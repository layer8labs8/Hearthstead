// Hearthstead Deephollow: full 2D side-view block-building, digging, cave
// lighting, and survival combat world living inside the same Gno.land realm.
// Bit-identical procedural terrain to r/hearthstead/deep.gno; edits batch to
// chain via DeepEdit and monster bounties sync via DeepSlay.
(() => {
  const DEEP = D.deep || { w: 160, h: 72, spawnX: 80, seed: 20261218, maxKills: 15, blocks: [], mobs: ["Moss Slime", "Cave Shadow", "Stone Golem"] };
  const DW = DEEP.w, DH = DEEP.h, SEED = DEEP.seed;
  const TS = 32; // logical pixels per block on screen (2x crisp 16x16 sprites)

  // Block IDs matching r/hearthstead/deep.gno
  const B = {
    AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, LOG: 4, LEAVES: 5,
    PLANKS: 6, COBBLE: 7, BRICK: 8, COAL: 9, IRON: 10, GOLD: 11,
    CRYSTAL: 12, TORCH: 13, DOOR: 14, GLASS: 15, BENCH: 16, BEDROCK: 17,
  };
  const HARDNESS = [
    0, 0.35, 0.30, 0.72, 0.50, 0.16,
    0.42, 0.65, 0.75, 0.85, 1.05, 1.25,
    1.55, 0.12, 0.40, 0.25, 0.45, 9999,
  ];
  const CHIP_COL = [
    "#fff", "#5aa83f", "#8a5a32", "#7e858f", "#6e4726", "#2e7d32",
    "#c08a50", "#8e959e", "#b54b3c", "#2e3136", "#d8b48a", "#f2c14e",
    "#4dd0e1", "#ff9800", "#8d5b2d", "#b3e5fc", "#a8703b", "#1c1e24",
  ];
  const SOLID = new Set([B.GRASS, B.DIRT, B.STONE, B.LOG, B.PLANKS, B.COBBLE, B.BRICK, B.COAL, B.IRON, B.GOLD, B.CRYSTAL, B.GLASS, B.BEDROCK]);
  const LIGHT_EMIT = { [B.TORCH]: 14, [B.CRYSTAL]: 12 };
  const PLACE_COST = {
    [B.DIRT]: [0, 0, 0, 0],
    [B.STONE]: [0, 1, 0, 0],
    [B.LOG]: [2, 0, 0, 0],
    [B.PLANKS]: [1, 0, 0, 0],
    [B.COBBLE]: [0, 1, 0, 0],
    [B.BRICK]: [0, 2, 0, 0],
    [B.TORCH]: [1, 0, 0, 0],
    [B.DOOR]: [2, 0, 0, 0],
    [B.GLASS]: [0, 1, 0, 0],
    [B.BENCH]: [3, 0, 0, 0],
  };

  // Side-view 1-9 hotbar (plus 0 for Workbench)
  const SLOTS = [
    { type: "sword", label: "Sword", key: "1" },
    { type: "pick", label: "Pickaxe", key: "2" },
    { type: "block", k: B.DIRT, label: "Dirt", cost: "free", key: "3" },
    { type: "block", k: B.PLANKS, label: "Planks", cost: "1W", key: "4" },
    { type: "block", k: B.COBBLE, label: "Cobble", cost: "1S", key: "5" },
    { type: "block", k: B.BRICK, label: "Brick", cost: "2S", key: "6" },
    { type: "block", k: B.TORCH, label: "Torch", cost: "1W", key: "7" },
    { type: "block", k: B.DOOR, label: "Door", cost: "2W", key: "8" },
    { type: "block", k: B.GLASS, label: "Glass", cost: "1S", key: "9" },
    { type: "block", k: B.BENCH, label: "Bench", cost: "3W", key: "0" },
  ];

  // ------------------------------------------------------------ bit-identical worldgen (mirrors deep.gno)
  const surfCache = new Int16Array(DW);
  function deepSurfaceY(x) {
    if (x < 0) x = 0;
    if (x >= DW) x = DW - 1;
    if (surfCache[x]) return surfCache[x];
    const x1 = x >> 3, f1 = x & 7;
    const h1a = (hash(x1, 0, SEED + 71) % 9) - 4;
    const h1b = (hash(x1 + 1, 0, SEED + 71) % 9) - 4;
    const w1 = Math.trunc((h1a * (8 - f1) + h1b * f1) / 8);
    const x2 = x >> 2, f2 = x & 3;
    const h2a = (hash(x2, 1, SEED + 73) % 5) - 2;
    const h2b = (hash(x2 + 1, 1, SEED + 73) % 5) - 2;
    const w2 = Math.trunc((h2a * (4 - f2) + h2b * f2) / 4);
    let y = 26 + w1 + w2;
    if (x >= 74 && x <= 86) y = 26;
    if (y < 18) y = 18;
    if (y > 34) y = 34;
    return (surfCache[x] = y);
  }
  function deepTreeAt(x) {
    if (x < 4 || x > DW - 5 || (x >= 73 && x <= 87)) return 0;
    const h = hash(x, 9, SEED + 83);
    if (h % 7 !== 0) return 0;
    for (let dx = -3; dx < 0; dx++) if (hash(x + dx, 9, SEED + 83) % 7 === 0) return 0;
    return 4 + ((h >>> 4) % 3);
  }
  function deepGenTile(x, y) {
    if (x < 0 || x >= DW || y < 0 || y >= DH) return B.BEDROCK;
    if (y >= DH - 2) return B.BEDROCK;
    const camp = window.HSStory ? window.HSStory.campTile(x, y, B) : -1;
    if (camp >= 0) return camp;
    if (x >= 76 && x <= 84 && y >= 21 && y <= 26) {
      if (y === 26 || y === 21) return B.PLANKS;
      if ((x === 76 || x === 84) && y >= 22 && y <= 25) return (y === 25 || y === 24) ? B.DOOR : B.LOG;
      if (y === 23 && (x === 78 || x === 82)) return B.GLASS;
      if (y === 24 && (x === 77 || x === 83)) return B.TORCH;
      if (y === 25 && x === 80) return B.BENCH;
      return B.AIR;
    }
    const surf = deepSurfaceY(x);
    if (y < surf) {
      const th = deepTreeAt(x);
      if (th && y >= surf - th && y < surf) return B.LOG;
      for (let tx = x - 2; tx <= x + 2; tx++) {
        const h2 = deepTreeAt(tx);
        if (!h2) continue;
        const top = deepSurfaceY(tx) - h2;
        const dx = Math.abs(x - tx);
        if (y === top - 2 && dx <= 1) return B.LEAVES;
        if ((y === top - 1 || y === top) && dx <= 2) return B.LEAVES;
      }
      return B.AIR;
    }
    if (y === surf) return B.GRASS;
    const depth = y - surf;
    if (depth <= 3 + (hash(x, 3, SEED + 79) % 2)) return B.DIRT;
    if (depth >= 7 && y < DH - 4) {
      const cx = x >> 2, cy = y >> 2, fx = x & 3, fy = y & 3;
      const c00 = hash(cx, cy, SEED + 91) % 100;
      const c10 = hash(cx + 1, cy, SEED + 91) % 100;
      const c01 = hash(cx, cy + 1, SEED + 91) % 100;
      const c11 = hash(cx + 1, cy + 1, SEED + 91) % 100;
      const top = Math.trunc((c00 * (4 - fx) + c10 * fx) / 4);
      const bot = Math.trunc((c01 * (4 - fx) + c11 * fx) / 4);
      const v = Math.trunc((top * (4 - fy) + bot * fy) / 4);
      if (v > 69) return B.AIR;
    }
    const h = hash(x, y, SEED + 97) % 1000;
    if (depth >= 26 && h < 18) return B.CRYSTAL;
    if (depth >= 18 && h < 48) return B.GOLD;
    if (depth >= 10 && h < 105) return B.IRON;
    if (depth >= 5 && h < 165) return B.COAL;
    return B.STONE;
  }

  // ------------------------------------------------------------ tile grid & flood-fill lighting
  const tiles = new Uint8Array(DW * DH);
  const light = new Uint8Array(DW * DH);
  let lightDirty = true;
  let lastNight = null;
  let worldInit = false;

  // Pending batched chain edits (key -> newKind)
  const pendingEdits = new Map();
  let syncTimer = 0;

  function buildWorld() {
    for (let y = 0; y < DH; y++) for (let x = 0; x < DW; x++) tiles[y * DW + x] = deepGenTile(x, y);
    if (S.deep && Array.isArray(S.deep)) {
      for (const [x, y, k] of S.deep) if (x >= 0 && x < DW && y >= 0 && y < DH) tiles[y * DW + x] = k;
    }
    for (const [id, k] of pendingEdits) tiles[id] = k;
    worldInit = true;
    lightDirty = true;
  }

  function tileAt(x, y) {
    if (x < 0 || x >= DW || y < 0 || y >= DH) return B.BEDROCK;
    return tiles[y * DW + x];
  }
  function isSolid(x, y) { return SOLID.has(tileAt(x, y)); }

  function setTileLocal(x, y, k) {
    if (x < 0 || x >= DW || y < 0 || y >= DH) return;
    const id = y * DW + x;
    tiles[id] = k;
    lightDirty = true;
    if (!S.deep) S.deep = [];
    const idx = S.deep.findIndex((e) => e[0] === x && e[1] === y);
    if (k === deepGenTile(x, y)) {
      if (idx >= 0) S.deep.splice(idx, 1);
    } else if (idx >= 0) {
      S.deep[idx][2] = k;
    } else {
      S.deep.push([x, y, k]);
    }
    if (LIVE) {
      pendingEdits.set(id, k);
    } else {
      save();
    }
  }

  function flushChainEdits(force) {
    if (!LIVE || !pendingEdits.size || !window.HSChain || !window.HSChain.deepEdit) return;
    if (!force && pendingEdits.size < 12) return;
    const entries = [...pendingEdits.entries()].slice(0, 40);
    const str = entries.map(([id, k]) => (id % DW) + "," + Math.floor(id / DW) + "," + k).join(";");
    entries.forEach(([id]) => pendingEdits.delete(id));
    window.HSChain.deepEdit(str);
  }

  // Fast BFS tile lighting: sky sunlight + torches + glowing hearthstone crystals
  function recomputeLight(night) {
    light.fill(0);
    const sky = night ? 5 : 15;
    const q = [];
    let qh = 0;
    for (let x = 0; x < DW; x++) {
      let cur = sky;
      for (let y = 0; y < DH; y++) {
        const id = y * DW + x;
        const k = tiles[id];
        if (SOLID.has(k) && k !== B.GLASS) {
          if (cur > light[id]) { light[id] = cur; q.push(id); }
          break;
        }
        if (k === B.LEAVES) cur = Math.max(0, cur - 1);
        if (cur > light[id]) { light[id] = cur; q.push(id); }
      }
    }
    for (let id = 0; id < DW * DH; id++) {
      const em = LIGHT_EMIT[tiles[id]];
      if (em && em > light[id]) { light[id] = em; q.push(id); }
    }
    while (qh < q.length) {
      const id = q[qh++];
      const lv = light[id];
      if (lv <= 1) continue;
      const x = id % DW, y = Math.floor(id / DW);
      const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
      for (let i = 0; i < 4; i++) {
        const nx = x + dirs[i][0], ny = y + dirs[i][1];
        if (nx < 0 || nx >= DW || ny < 0 || ny >= DH) continue;
        const nid = ny * DW + nx;
        const decay = SOLID.has(tiles[nid]) && tiles[nid] !== B.GLASS ? 2 : 1;
        const nl = lv - decay;
        if (nl > light[nid]) { light[nid] = nl; q.push(nid); }
      }
    }
    lightDirty = false;
    lastNight = night;
  }

  // ------------------------------------------------------------ procedural 16x16 pixel block atlas
  const tileSprites = [];
  function makeTileCanvas(fn) {
    const c = document.createElement("canvas");
    c.width = c.height = 16;
    const g = c.getContext("2d");
    const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
    fn(r, g);
    return c;
  }
  function buildAtlas() {
    if (tileSprites.length) return;
    // 1: Grass
    tileSprites[B.GRASS] = makeTileCanvas((r) => {
      r(0, 0, 16, 16, "#7b4e2b");
      r(2, 6, 3, 2, "#633d20"); r(10, 9, 3, 2, "#633d20"); r(5, 13, 3, 2, "#92613b"); r(12, 13, 2, 2, "#5c371c");
      r(0, 0, 16, 4, "#57a639"); r(0, 0, 16, 2, "#73c94b");
      for (const [gx, gh] of [[1, 2], [4, 3], [7, 2], [10, 3], [13, 2]]) r(gx, 4, 2, gh, "#43872b");
      r(0, 15, 16, 1, "rgba(0,0,0,.22)");
    });
    // 2: Dirt
    tileSprites[B.DIRT] = makeTileCanvas((r) => {
      r(0, 0, 16, 16, "#7b4e2b");
      r(2, 2, 3, 2, "#633d20"); r(11, 3, 2, 2, "#92613b"); r(5, 7, 4, 2, "#633d20");
      r(1, 12, 3, 2, "#92613b"); r(10, 11, 3, 3, "#5e381d"); r(13, 7, 2, 2, "#8f613b");
    });
    // 3: Stone
    tileSprites[B.STONE] = makeTileCanvas((r) => {
      r(0, 0, 16, 16, "#78808a");
      r(0, 0, 16, 1, "#959da8"); r(0, 15, 16, 1, "#555c66");
      r(2, 3, 6, 3, "#89919c"); r(10, 2, 4, 4, "#676f78");
      r(1, 9, 5, 4, "#676f78"); r(8, 10, 6, 3, "#89919c");
      r(7, 5, 1, 4, "#555c66"); r(3, 12, 4, 1, "#555c66");
    });
    // 4: Timber Log
    tileSprites[B.LOG] = makeTileCanvas((r) => {
      r(0, 0, 16, 16, "#6b4322");
      r(1, 0, 2, 16, "#80522b"); r(6, 0, 2, 16, "#553318"); r(10, 0, 3, 16, "#7d502a"); r(14, 0, 2, 16, "#523117");
      r(3, 4, 2, 3, "#492a12"); r(11, 10, 2, 3, "#492a12");
    });
    // 5: Leaves
    tileSprites[B.LEAVES] = makeTileCanvas((r) => {
      r(1, 1, 14, 14, "#2d7d32");
      r(0, 3, 16, 10, "#2d7d32"); r(3, 0, 10, 16, "#2d7d32");
      r(2, 2, 4, 3, "#43a047"); r(9, 4, 4, 3, "#43a047"); r(4, 9, 4, 3, "#43a047");
      r(10, 10, 3, 3, "#1b5e20"); r(2, 7, 3, 2, "#1b5e20"); r(7, 1, 2, 2, "#66bb6a");
    });
    // 6: Wood Planks
    tileSprites[B.PLANKS] = makeTileCanvas((r) => {
      r(0, 0, 16, 16, "#b88248");
      r(0, 0, 16, 1, "#cfa065");
      r(0, 4, 16, 1, "#7d5228"); r(0, 8, 16, 1, "#7d5228"); r(0, 12, 16, 1, "#7d5228"); r(0, 15, 16, 1, "#6b421f");
      r(6, 0, 1, 4, "#7d5228"); r(12, 4, 1, 4, "#7d5228"); r(4, 8, 1, 4, "#7d5228"); r(10, 12, 1, 4, "#7d5228");
      r(2, 2, 1, 1, "#5d3a1a"); r(14, 6, 1, 1, "#5d3a1a"); r(6, 10, 1, 1, "#5d3a1a");
    });
    // 7: Cobblestone
    tileSprites[B.COBBLE] = makeTileCanvas((r) => {
      r(0, 0, 16, 16, "#555a61");
      for (const [x, y, w, h, c] of [
        [1, 1, 6, 4, "#9298a1"], [8, 1, 7, 5, "#7d848d"],
        [1, 6, 4, 4, "#7a808a"], [6, 7, 5, 4, "#9ca2ab"], [12, 7, 3, 4, "#858b94"],
        [1, 11, 7, 4, "#8b919a"], [9, 12, 6, 3, "#787f88"],
      ]) { r(x, y, w, h, c); r(x, y, w, 1, "#b4bac2"); }
    });
    // 8: Brick
    tileSprites[B.BRICK] = makeTileCanvas((r) => {
      r(0, 0, 16, 16, "#d9cfc1");
      for (let row = 0; row < 4; row++) {
        const off = (row & 1) * 4;
        for (let bx = -4; bx < 16; bx += 8) {
          r(bx + off + 1, row * 4 + 1, 7, 3, "#b24c3d");
          r(bx + off + 1, row * 4 + 1, 7, 1, "#cc6252");
        }
      }
    });
    // 9: Coal Ore
    tileSprites[B.COAL] = makeTileCanvas((r, g) => {
      g.drawImage(tileSprites[B.STONE], 0, 0);
      for (const [x, y, w, h] of [[2, 3, 3, 3], [9, 2, 4, 3], [5, 9, 4, 3], [11, 10, 3, 3]]) {
        r(x, y, w, h, "#22252a"); r(x, y, 1, 1, "#4c515c");
      }
    });
    // 10: Iron Ore
    tileSprites[B.IRON] = makeTileCanvas((r, g) => {
      g.drawImage(tileSprites[B.STONE], 0, 0);
      for (const [x, y, w, h] of [[2, 2, 4, 3], [10, 4, 3, 3], [4, 10, 4, 3], [11, 11, 3, 2]]) {
        r(x, y, w, h, "#d8b48a"); r(x, y, 2, 1, "#f5e3cc");
      }
    });
    // 11: Gold Ore
    tileSprites[B.GOLD] = makeTileCanvas((r, g) => {
      g.drawImage(tileSprites[B.STONE], 0, 0);
      for (const [x, y, w, h] of [[3, 2, 3, 3], [10, 3, 4, 3], [2, 10, 4, 3], [9, 10, 4, 3]]) {
        r(x, y, w, h, "#e5a920"); r(x, y, 2, 1, "#fff176");
      }
    });
    // 12: Hearthstone Crystal (glowing cyan-gold!)
    tileSprites[B.CRYSTAL] = makeTileCanvas((r, g) => {
      g.drawImage(tileSprites[B.STONE], 0, 0);
      r(3, 2, 3, 4, "#00bcd4"); r(4, 3, 1, 2, "#e0f7fa");
      r(9, 4, 4, 4, "#26c6da"); r(10, 5, 2, 2, "#fff59d");
      r(4, 10, 4, 4, "#00acc1"); r(5, 11, 2, 2, "#e0f7fa");
      r(11, 11, 2, 3, "#ffd54f");
    });
    // 13: Torch (base stick; flame animates live!)
    tileSprites[B.TORCH] = makeTileCanvas((r) => {
      r(7, 6, 2, 10, "#704620"); r(7, 6, 1, 10, "#9e6938");
      r(6, 5, 4, 2, "#3e2723");
      r(6, 2, 4, 3, "#ff6d00"); r(7, 1, 2, 3, "#ffca28"); r(7, 3, 2, 1, "#fffde7");
    });
    // 14: Door
    tileSprites[B.DOOR] = makeTileCanvas((r) => {
      r(2, 0, 12, 16, "#5d3a1a");
      r(3, 1, 10, 15, "#9c6835");
      r(5, 3, 6, 4, "#6d4520"); r(6, 4, 4, 2, "#b3e5fc");
      r(4, 9, 8, 5, "#825326");
      r(11, 9, 2, 2, "#f2c14e");
    });
    // 15: Glass
    tileSprites[B.GLASS] = makeTileCanvas((r) => {
      r(0, 0, 16, 16, "rgba(179,229,252,.28)");
      r(0, 0, 16, 2, "#8d5b2d"); r(0, 14, 16, 2, "#8d5b2d");
      r(0, 0, 2, 16, "#8d5b2d"); r(14, 0, 2, 16, "#8d5b2d");
      r(7, 2, 2, 12, "rgba(141,91,45,.6)"); r(2, 7, 12, 2, "rgba(141,91,45,.6)");
      r(3, 3, 3, 1, "rgba(255,255,255,.75)"); r(3, 4, 1, 2, "rgba(255,255,255,.75)");
      r(10, 10, 3, 1, "rgba(255,255,255,.55)");
    });
    // 16: Workbench
    tileSprites[B.BENCH] = makeTileCanvas((r) => {
      r(1, 4, 14, 3, "#c08a50"); r(1, 4, 14, 1, "#deb078");
      r(2, 7, 12, 2, "#7a4d24");
      r(2, 9, 2, 7, "#633b18"); r(12, 9, 2, 7, "#633b18");
      r(4, 12, 8, 2, "#7a4d24");
      // miniature tools on top
      r(3, 2, 4, 2, "#cfd8dc"); r(4, 3, 1, 2, "#5d3a1a");
      r(9, 2, 4, 2, "#9aa5b1");
    });
    // 17: Bedrock
    tileSprites[B.BEDROCK] = makeTileCanvas((r) => {
      r(0, 0, 16, 16, "#1f2229");
      r(1, 2, 5, 4, "#323742"); r(9, 1, 6, 4, "#14161b");
      r(2, 9, 6, 4, "#14161b"); r(10, 8, 5, 5, "#323742");
    });
  }

  // ------------------------------------------------------------ player, mobs, combat & mining state
  let active = false;
  let slot = 1; // default Pickaxe so digging works on first click!
  const pl = {
    x: DEEP.spawnX + 0.5, y: 24.1, vx: 0, vy: 0,
    w: 0.68, h: 1.55, onGround: false, coyote: 0, jumpBuf: 0,
    face: 1, hp: 20, maxHp: 20, invuln: 0, swing: 0, swingAngle: 0, walkPhase: 0,
  };
  const dKeys = new Set();
  let dMouse = { x: 0, y: 0, down: false, right: false, tx: -1, ty: -1, inside: false };
  let mining = { tx: -1, ty: -1, prog: 0, need: 1, hitTimer: 0 };
  let mobs = [];
  let mobSpawnTimer = 0;
  let particles = [];
  let floats = [];
  let slashes = [];
  let cam = { x: 0, y: 0 };

  function addFloat(x, y, text, color) { floats.push({ x, y, text, color: color || "#fff59d", t0: performance.now(), life: 1100 }); }
  function addParticles(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      particles.push({ x, y, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 5 - 1.5, color, life: 0.45 + Math.random() * 0.35, t: 0 });
    }
  }

  function toolTier() {
    const tools = (S.player && S.player.tools) || [0, 0, 0, 0];
    return Math.max(tools[0] || 0, tools[1] || 0);
  }
  function mineSpeed() {
    const t = toolTier();
    return [1.0, 1.35, 1.75, 2.3, 3.0][t] || 1;
  }
  function swordDamage() {
    const t = toolTier();
    return [5, 7, 9, 12, 16][t] || 5;
  }

  // ------------------------------------------------------------ collision helpers
  function overlapsSolid(x, y, w, h) {
    const x0 = Math.floor(x - w / 2), x1 = Math.floor(x + w / 2 - 0.001);
    const y0 = Math.floor(y - h), y1 = Math.floor(y - 0.001);
    for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (isSolid(tx, ty)) return true;
    return false;
  }
  function moveBody(b, dt) {
    b.vy = Math.min(20, b.vy + 30 * dt);
    // Horizontal
    const nx = b.x + b.vx * dt;
    if (!overlapsSolid(nx, b.y, b.w, b.h)) {
      b.x = Math.max(1, Math.min(DW - 1, nx));
    } else {
      b.vx = 0;
    }
    // Vertical
    const ny = b.y + b.vy * dt;
    if (!overlapsSolid(b.x, ny, b.w, b.h)) {
      b.y = ny;
      b.onGround = false;
    } else {
      if (b.vy > 0) {
        b.y = Math.floor(ny);
        b.onGround = true;
      } else {
        b.y = Math.ceil(ny - b.h) + b.h;
      }
      b.vy = 0;
    }
  }

  // ------------------------------------------------------------ mining, placing & combat
  function applyMineRewardLocal(old, tx, ty) {
    const p = S.player;
    if (!p) return;
    switch (old) {
      case B.LOG: p.res[R.WOOD] += 2; addFloat(tx + 0.5, ty, "+2 wood", "#deb078"); break;
      case B.PLANKS: p.res[R.WOOD] += 1; addFloat(tx + 0.5, ty, "+1 wood", "#deb078"); break;
      case B.DOOR: p.res[R.WOOD] += 2; addFloat(tx + 0.5, ty, "+2 wood", "#deb078"); break;
      case B.BENCH: p.res[R.WOOD] += 3; addFloat(tx + 0.5, ty, "+3 wood", "#deb078"); break;
      case B.TORCH: p.res[R.WOOD] += 1; addFloat(tx + 0.5, ty, "+1 wood", "#deb078"); break;
      case B.STONE: case B.COBBLE: case B.GLASS: p.res[R.STONE] += 1; addFloat(tx + 0.5, ty, "+1 stone", "#cfd8dc"); break;
      case B.BRICK: p.res[R.STONE] += 2; addFloat(tx + 0.5, ty, "+2 stone", "#ef9a9a"); break;
      case B.COAL: p.res[R.STONE] += 2; p.res[R.GOLD] += 1; addFloat(tx + 0.5, ty, "+2 stone +1 gold", "#ffe082"); break;
      case B.IRON: p.res[R.STONE] += 1; p.iron += 2; addFloat(tx + 0.5, ty, "+2 iron!", "#f5e3cc"); break;
      case B.GOLD: p.res[R.STONE] += 1; p.res[R.GOLD] += 3; p.rep += 2; addFloat(tx + 0.5, ty, "+3 gold!", "#ffd54f"); break;
      case B.CRYSTAL: p.res[R.GOLD] += 6; p.iron += 2; p.rep += 5; addFloat(tx + 0.5, ty, "+6 gold +2 iron!", "#4dd0e1"); if (window.HSSfx) window.HSSfx.play("coin"); break;
    }
  }

  function tryPlace(tx, ty, blockKind) {
    if (!S.player || !PLACE_COST[blockKind]) return false;
    if (Math.hypot(tx + 0.5 - pl.x, ty + 0.5 - (pl.y - 0.8)) > 5.0) { toast("Move closer to place there.", true); return false; }
    const cur = tileAt(tx, ty);
    if (cur !== B.AIR && cur !== B.LEAVES) return false;
    // Prevent sealing player inside a solid block
    if (SOLID.has(blockKind)) {
      const px0 = pl.x - pl.w / 2, px1 = pl.x + pl.w / 2, py0 = pl.y - pl.h, py1 = pl.y;
      if (tx + 1 > px0 && tx < px1 && ty + 1 > py0 && ty < py1) return false;
    }
    const cost = PLACE_COST[blockKind];
    for (let r = 0; r < 4; r++) {
      if (S.player.res[r] < cost[r]) { toast("Need " + cost[r] + " " + RES_NAMES[r] + " to place " + SLOTS.find((s) => s.k === blockKind)?.label + ".", true); return false; }
    }
    for (let r = 0; r < 4; r++) S.player.res[r] -= cost[r];
    setTileLocal(tx, ty, blockKind);
    addParticles(tx + 0.5, ty + 0.5, CHIP_COL[blockKind], 8);
    pl.swing = 0.18;
    if (window.HSSfx) window.HSSfx.play("place");
    return true;
  }

  function tryAttackAt(wx, wy) {
    const dmg = swordDamage();
    let hit = false;
    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i];
      if (Math.hypot(m.x - wx, (m.y - m.h / 2) - wy) <= 1.35 && Math.hypot(m.x - pl.x, m.y - pl.y) <= 3.6) {
        m.hp -= dmg;
        m.flash = 0.18;
        const dir = m.x >= pl.x ? 1 : -1;
        m.vx = dir * 6.5;
        m.vy = -5.5;
        hit = true;
        addFloat(m.x, m.y - m.h, "-" + dmg, "#ff8a80");
        addParticles(m.x, m.y - m.h / 2, m.col, 10);
        if (window.HSSfx) window.HSSfx.play("chop");
        if (m.hp <= 0) {
          onMobDefeated(m);
          mobs.splice(i, 1);
        }
      }
    }
    if (hit || SLOTS[slot].type === "sword") {
      pl.swing = 0.22;
      slashes.push({ x: pl.x + pl.face * 0.8, y: pl.y - 0.85, face: pl.face, t0: performance.now(), life: 160 });
      if (!hit && window.HSSfx) window.HSSfx.play("place");
    }
    return hit;
  }

  function onMobDefeated(m) {
    const p = S.player;
    if (!p) return;
    if (m.kind === 0) { p.res[R.FOOD] += 2; p.res[R.GOLD] += 2; p.rep += 3; addFloat(m.x, m.y - 1.2, "+2 food +2 gold", "#ffe082"); }
    else if (m.kind === 1) { p.iron += 2; p.res[R.GOLD] += 3; p.rep += 5; addFloat(m.x, m.y - 1.2, "+2 iron +3 gold", "#ce93d8"); }
    else { p.res[R.STONE] += 4; p.iron += 3; p.res[R.GOLD] += 5; p.rep += 8; addFloat(m.x, m.y - 1.2, "+3 iron +5 gold!", "#ffd54f"); }
    addParticles(m.x, m.y - 0.6, "#ffe082", 18);
    if (window.HSSfx) window.HSSfx.play("coin");
    if (LIVE && window.HSChain && window.HSChain.deepSlay) window.HSChain.deepSlay(m.kind);
    else save();
  }

  function eatFood() {
    if (!S.player) return;
    if (pl.hp >= pl.maxHp) { toast("Your hearts are already full!"); return; }
    if (S.player.res[R.FOOD] < 2) { toast("Need 2 food to heal.", true); return; }
    S.player.res[R.FOOD] -= 2;
    pl.hp = Math.min(pl.maxHp, pl.hp + 6);
    addFloat(pl.x, pl.y - 1.8, "+3 ❤️", "#ff5252");
    if (window.HSSfx) window.HSSfx.play("craft");
    save();
  }

  // ------------------------------------------------------------ monster spawning & AI
  function spawnMob(night) {
    if (mobs.length >= 7) return;
    for (let tries = 0; tries < 10; tries++) {
      const dx = (Math.random() < 0.5 ? -1 : 1) * (9 + Math.floor(Math.random() * 14));
      const sx = Math.max(3, Math.min(DW - 4, Math.floor(pl.x) + dx));
      // Keep the starter timber shelter peaceful
      if (sx >= 75 && sx <= 85) continue;
      // Pick surface at night OR underground cave anytime
      let sy = deepSurfaceY(sx) - 1;
      let kind = 0;
      const tryCave = !night || Math.random() < 0.55;
      if (tryCave) {
        let found = -1;
        for (let y = deepSurfaceY(sx) + 8; y < DH - 4; y++) {
          if (!isSolid(sx, y) && !isSolid(sx, y - 1) && isSolid(sx, y + 1) && light[y * DW + sx] <= 6) {
            found = y; break;
          }
        }
        if (found < 0) continue;
        sy = found;
        kind = sy >= 46 ? 2 : 1;
      } else {
        if (!night) continue;
        if (isSolid(sx, sy) || !isSolid(sx, sy + 1)) continue;
        kind = Math.random() < 0.7 ? 0 : 1;
      }
      const specs = [
        { kind: 0, name: "Moss Slime", hp: 12, maxHp: 12, atk: 2, spd: 2.4, w: 0.75, h: 0.65, col: "#66bb6a" },
        { kind: 1, name: "Cave Shadow", hp: 18, maxHp: 18, atk: 3, spd: 3.3, w: 0.70, h: 1.35, col: "#7e57c2" },
        { kind: 2, name: "Stone Golem", hp: 30, maxHp: 30, atk: 5, spd: 1.8, w: 0.95, h: 1.65, col: "#90a4ae" },
      ][kind];
      mobs.push({ ...specs, x: sx + 0.5, y: sy + 0.99, vx: 0, vy: 0, onGround: false, hop: 0, flash: 0 });
      return;
    }
  }

  // ------------------------------------------------------------ update loop
  function update(dt) {
    const night = nightOverride === null ? isNightNow() : nightOverride;
    if (!worldInit) buildWorld();
    if (lightDirty || lastNight !== night) recomputeLight(night);

    // Player horizontal movement
    let move = 0;
    if (dKeys.has("a") || dKeys.has("arrowleft")) move -= 1;
    if (dKeys.has("d") || dKeys.has("arrowright")) move += 1;
    const accel = pl.onGround ? 42 : 26;
    const targetVx = move * 6.4;
    pl.vx += (targetVx - pl.vx) * Math.min(1, accel * dt);
    if (Math.abs(pl.vx) < 0.05 && move === 0) pl.vx = 0;
    if (move) { pl.face = move; pl.walkPhase += dt * 10; }

    // Jump with coyote time + input buffer
    if (pl.onGround) pl.coyote = 0.09; else pl.coyote = Math.max(0, pl.coyote - dt);
    if (pl.jumpBuf > 0) pl.jumpBuf = Math.max(0, pl.jumpBuf - dt);
    if (pl.jumpBuf > 0 && pl.coyote > 0) {
      pl.vy = -10.8;
      pl.onGround = false;
      pl.coyote = 0;
      pl.jumpBuf = 0;
    }
    moveBody(pl, dt);

    if (pl.invuln > 0) pl.invuln = Math.max(0, pl.invuln - dt);
    if (pl.swing > 0) pl.swing = Math.max(0, pl.swing - dt);

    // Continuous hold-to-mine when holding left mouse on a block (in Pickaxe or Sword slot)
    const cw = canvas.width, ch = canvas.height;
    cam.x = Math.max(0, Math.min(DW * TS - cw, pl.x * TS - cw / 2));
    cam.y = Math.max(0, Math.min(DH * TS - ch, (pl.y - 0.8) * TS - ch / 2));
    if (dMouse.inside) {
      dMouse.tx = Math.floor((dMouse.x + cam.x) / TS);
      dMouse.ty = Math.floor((dMouse.y + cam.y) / TS);
    }

    const curSlot = SLOTS[slot];
    if (dMouse.down && !dMouse.right && $("#modal").classList.contains("hidden") && curSlot.type !== "block") {
      const tx = dMouse.tx, ty = dMouse.ty;
      const k = tileAt(tx, ty);
      const inReach = Math.hypot(tx + 0.5 - pl.x, ty + 0.5 - (pl.y - 0.8)) <= 5.0;
      if (inReach && k !== B.AIR && k !== B.BEDROCK) {
        if (mining.tx !== tx || mining.ty !== ty) {
          mining = { tx, ty, prog: 0, need: HARDNESS[k] / mineSpeed(), hitTimer: 0 };
        }
        pl.face = (tx + 0.5) >= pl.x ? 1 : -1;
        pl.swing = 0.14;
        mining.prog += dt;
        mining.hitTimer -= dt;
        if (mining.hitTimer <= 0) {
          mining.hitTimer = 0.18;
          addParticles(tx + 0.5, ty + 0.5, CHIP_COL[k], 3);
          if (window.HSSfx) window.HSSfx.play(k === B.LOG || k === B.PLANKS || k === B.DOOR || k === B.BENCH ? "chop" : "mine");
        }
        if (mining.prog >= mining.need) {
          applyMineRewardLocal(k, tx, ty);
          setTileLocal(tx, ty, B.AIR);
          if (window.HSStory) window.HSStory.dug(tx, ty);
          addParticles(tx + 0.5, ty + 0.5, CHIP_COL[k], 14);
          if (window.HSSfx) window.HSSfx.play("break");
          mining.tx = -1; mining.prog = 0;
        }
      } else {
        mining.tx = -1; mining.prog = 0;
      }
    } else {
      mining.tx = -1; mining.prog = 0;
    }

    // Monsters AI & spawning
    mobSpawnTimer -= dt;
    if (mobSpawnTimer <= 0) { mobSpawnTimer = night ? 4.5 : 7.5; spawnMob(night); }
    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i];
      if (Math.hypot(m.x - pl.x, m.y - pl.y) > 42) { mobs.splice(i, 1); continue; }
      if (m.flash > 0) m.flash = Math.max(0, m.flash - dt);
      const dx = pl.x - m.x;
      const distP = Math.hypot(dx, pl.y - m.y);
      const dir = Math.sign(dx) || 1;
      // Don't cross closed doors into shelter
      const aheadX = Math.floor(m.x + dir * (m.w / 2 + 0.25));
      const aheadY = Math.floor(m.y - 0.4);
      const blockedByDoor = tileAt(aheadX, aheadY) === B.DOOR;
      if (distP < 14 && !blockedByDoor) {
        if (m.kind === 0) {
          m.hop -= dt;
          if (m.onGround && m.hop <= 0) { m.vy = -7.8; m.vx = dir * m.spd * 1.4; m.hop = 0.8 + Math.random() * 0.5; }
          else if (m.onGround) m.vx *= 0.8;
        } else {
          m.vx += (dir * m.spd - m.vx) * Math.min(1, 8 * dt);
          if (m.onGround && isSolid(aheadX, aheadY) && !isSolid(aheadX, aheadY - 1)) m.vy = -8.6;
        }
      } else {
        m.vx *= 0.85;
      }
      moveBody(m, dt);

      // Contact damage to player
      if (pl.invuln <= 0 && Math.abs(m.x - pl.x) < (m.w + pl.w) * 0.52 && Math.abs((m.y - m.h / 2) - (pl.y - pl.h / 2)) < (m.h + pl.h) * 0.48) {
        pl.hp = Math.max(0, pl.hp - m.atk);
        pl.invuln = 0.85;
        pl.vx = (pl.x >= m.x ? 1 : -1) * 7;
        pl.vy = -5.5;
        addFloat(pl.x, pl.y - 1.7, "-" + m.atk + " ❤️", "#ff5252");
        if (window.HSSfx) window.HSSfx.play("err");
        if (pl.hp <= 0) {
          pl.hp = pl.maxHp;
          pl.x = DEEP.spawnX + 0.5; pl.y = 24.5; pl.vx = 0; pl.vy = 0;
          toast("You fell in Deephollow and woke up safely in the surface shelter!");
        }
      }
    }

    // Particles & floats
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.t += dt;
      if (pt.t >= pt.life) { particles.splice(i, 1); continue; }
      pt.vy += 18 * dt;
      pt.x += pt.vx * dt; pt.y += pt.vy * dt;
    }
    const now = performance.now();
    for (let i = floats.length - 1; i >= 0; i--) if (now - floats[i].t0 > floats[i].life) floats.splice(i, 1);
    for (let i = slashes.length - 1; i >= 0; i--) if (now - slashes[i].t0 > slashes[i].life) slashes.splice(i, 1);

    // Periodic chain batch flush
    syncTimer += dt;
    if (syncTimer >= 3.5) { syncTimer = 0; flushChainEdits(true); }
  }

  // ------------------------------------------------------------ rendering
  function render(tMs) {
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
    ctx.imageSmoothingEnabled = false;
    buildAtlas();
    const night = nightOverride === null ? isNightNow() : nightOverride;

    // 1. Dynamic sky gradient + sun/moon + twinkling stars + drifting pixel clouds + distant hills
    const grad = ctx.createLinearGradient(0, 0, 0, ch);
    if (night) { grad.addColorStop(0, "#070b1c"); grad.addColorStop(0.65, "#152042"); grad.addColorStop(1, "#1b1d30"); }
    else { grad.addColorStop(0, "#3b82f6"); grad.addColorStop(0.55, "#7dd3fc"); grad.addColorStop(1, "#e0f2fe"); }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cw, ch);

    if (night) {
      // Twinkling stars & glowing moon
      for (let i = 0; i < 65; i++) {
        const sx = (i * 173) % cw, sy = (i * 79) % Math.floor(ch * 0.55);
        const tw = 0.45 + 0.55 * Math.sin(tMs / 400 + i * 2.1);
        ctx.fillStyle = `rgba(255,250,220,${tw.toFixed(2)})`;
        ctx.fillRect(sx, sy, (i % 3 === 0 ? 3 : 2), (i % 3 === 0 ? 3 : 2));
      }
      ctx.fillStyle = "rgba(255,248,200,.14)";
      ctx.beginPath(); ctx.arc(cw * 0.78, 76, 44, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#fff8d0";
      ctx.fillRect(cw * 0.78 - 16, 60, 32, 32);
      ctx.fillStyle = "#e8dca0";
      ctx.fillRect(cw * 0.78 - 10, 66, 8, 8); ctx.fillRect(cw * 0.78 + 4, 78, 6, 6);
    } else {
      // Radiant sun & drifting clouds
      ctx.fillStyle = "rgba(255,241,118,.22)";
      ctx.beginPath(); ctx.arc(cw * 0.78, 78, 52, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "#ffeb3b";
      ctx.fillRect(cw * 0.78 - 18, 60, 36, 36);
      ctx.fillStyle = "#fff9c4";
      ctx.fillRect(cw * 0.78 - 12, 66, 24, 24);
      ctx.fillStyle = "rgba(255,255,255,.82)";
      for (let i = 0; i < 6; i++) {
        const cx = ((i * 260 + tMs * (0.012 + (i % 3) * 0.005) - cam.x * 0.12) % (cw + 180) + (cw + 180)) % (cw + 180) - 90;
        const cy = 44 + (i % 3) * 34;
        ctx.fillRect(cx, cy, 64, 18); ctx.fillRect(cx + 12, cy - 10, 40, 12);
      }
    }

    // Parallax mountain silhouettes behind the surface
    const horizonY = 26 * TS - cam.y;
    if (horizonY > -80) {
      ctx.fillStyle = night ? "#111936" : "#6495c4";
      for (let i = 0; i < Math.ceil(cw / 90) + 2; i++) {
        const mx = i * 90 - ((cam.x * 0.25) % 90);
        const mh = 45 + (hash(i, 4, SEED) % 55);
        ctx.beginPath();
        ctx.moveTo(mx - 60, horizonY + 140);
        ctx.lineTo(mx + 20, horizonY - mh);
        ctx.lineTo(mx + 100, horizonY + 140);
        ctx.fill();
      }
    }

    // 2. Visible blocks, recessed cave backwalls, animated torches, and tile lighting
    const x0 = Math.max(0, Math.floor(cam.x / TS) - 1);
    const x1 = Math.min(DW - 1, Math.ceil((cam.x + cw) / TS) + 1);
    const y0 = Math.max(0, Math.floor(cam.y / TS) - 1);
    const y1 = Math.min(DH - 1, Math.ceil((cam.y + ch) / TS) + 1);
    const torchGlows = [];

    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const sx = Math.round(x * TS - cam.x), sy = Math.round(y * TS - cam.y);
        const k = tiles[y * DW + x];
        const surf = deepSurfaceY(x);
        const inCabin = (x >= 76 && x <= 84 && y >= 22 && y <= 25) || (window.HSStory && window.HSStory.campTile(x, y, B) >= 0 && y > surf);

        // Recessed background wall inside caves or cabin
        if (k === B.AIR || !SOLID.has(k) || k === B.GLASS) {
          if (inCabin) {
            ctx.fillStyle = "#4d3118"; ctx.fillRect(sx, sy, TS, TS);
            ctx.fillStyle = "#3c2511"; ctx.fillRect(sx, sy + TS / 2, TS, 2);
          } else if (y > surf) {
            ctx.fillStyle = y - surf <= 4 ? "#462c18" : "#2f343d";
            ctx.fillRect(sx, sy, TS, TS);
            if ((hash(x, y, 17) & 3) === 0) {
              ctx.fillStyle = y - surf <= 4 ? "#3a2312" : "#262b33";
              ctx.fillRect(sx + 6, sy + 8, 10, 6);
            }
          }
        }

        if (k !== B.AIR && tileSprites[k]) {
          if (k === B.DOOR) {
            // Render seamless 2-tile tall door when stacked vertically
            const above = y > 0 && tiles[(y - 1) * DW + x] === B.DOOR;
            const below = y < DH - 1 && tiles[(y + 1) * DW + x] === B.DOOR;
            ctx.fillStyle = "#5d3a1a"; ctx.fillRect(sx + 4, sy, TS - 8, TS);
            ctx.fillStyle = "#9c6835"; ctx.fillRect(sx + 6, sy + (above ? 0 : 2), TS - 12, TS - (above ? 0 : 2));
            if (below && !above) {
              // Top half: wooden arch + cozy pane window
              ctx.fillStyle = "#6d4520"; ctx.fillRect(sx + 10, sy + 6, 12, 12);
              ctx.fillStyle = "#b3e5fc"; ctx.fillRect(sx + 12, sy + 8, 8, 8);
              ctx.fillStyle = "#6d4520"; ctx.fillRect(sx + 15, sy + 8, 2, 8); ctx.fillRect(sx + 12, sy + 11, 8, 2);
            } else {
              // Bottom half (or single door): recessed wood panel + golden handle
              ctx.fillStyle = "#825326"; ctx.fillRect(sx + 8, sy + 8, 16, 18);
              ctx.fillStyle = "#f2c14e"; ctx.fillRect(sx + 20, sy + 6, 4, 4);
            }
          } else {
            ctx.drawImage(tileSprites[k], sx, sy, TS, TS);
          }
          if (k === B.TORCH) {
            const fl = Math.floor(tMs / 110 + x * 5 + y * 9) % 3;
            ctx.fillStyle = "#ffca28"; ctx.fillRect(sx + 13, sy + 2 + fl * 2, 6, 6);
            ctx.fillStyle = "#fffde7"; ctx.fillRect(sx + 14, sy + 5, 4, 3);
            torchGlows.push({ cx: sx + TS / 2, cy: sy + 8, r: TS * 3.8, col: "rgba(255,190,72,.20)" });
          } else if (k === B.CRYSTAL) {
            torchGlows.push({ cx: sx + TS / 2, cy: sy + TS / 2, r: TS * 3.0, col: "rgba(77,208,225,.18)" });
          }
        }

        // Progressive break cracks when mining this block
        if (mining.tx === x && mining.ty === y && mining.prog > 0) {
          const st = Math.min(4, Math.floor((mining.prog / mining.need) * 5));
          ctx.strokeStyle = "rgba(10,8,6,.85)";
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(sx + 16, sy + 16); ctx.lineTo(sx + 16 - 5 - st * 2, sy + 16 - 4 - st * 2);
          if (st >= 1) { ctx.moveTo(sx + 16, sy + 16); ctx.lineTo(sx + 16 + 5 + st * 2, sy + 16 - 3 - st); }
          if (st >= 2) { ctx.moveTo(sx + 16, sy + 16); ctx.lineTo(sx + 16 - 4 - st * 2, sy + 16 + 6 + st); }
          if (st >= 3) { ctx.moveTo(sx + 16, sy + 16); ctx.lineTo(sx + 16 + 6 + st * 2, sy + 16 + 5 + st * 2); }
          ctx.stroke();
        }

        // Tile-based lighting darkness overlay (never tint open daytime sky air under trees)
        let lv = light[y * DW + x];
        if (SLOTS[slot].k === B.TORCH) {
          const dp = Math.hypot(x + 0.5 - pl.x, y + 0.5 - (pl.y - 0.8));
          if (dp < 6.5) lv = Math.max(lv, Math.round(13 - dp * 2));
        }
        const openDaySky = !night && k === B.AIR && y <= surf && !inCabin;
        if (lv < 15 && !openDaySky) {
          const dark = Math.min(0.90, ((15 - lv) / 15) * 0.92);
          ctx.fillStyle = `rgba(6,9,20,${dark.toFixed(2)})`;
          ctx.fillRect(sx, sy, TS, TS);
        }
      }
    }

    // Warm additive torch & crystal light halos
    for (const g of torchGlows) {
      const rg = ctx.createRadialGradient(g.cx, g.cy, 4, g.cx, g.cy, g.r);
      rg.addColorStop(0, g.col); rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.beginPath(); ctx.arc(g.cx, g.cy, g.r, 0, Math.PI * 2); ctx.fill();
    }

    // 3. Draw survival monsters
    for (const m of mobs) {
      const mx = Math.round(m.x * TS - cam.x), my = Math.round(m.y * TS - cam.y);
      const mw = Math.round(m.w * TS), mh = Math.round(m.h * TS);
      ctx.save();
      if (m.kind === 0) {
        // Bouncy Moss Slime
        const sq = m.onGround ? Math.sin(tMs / 180 + m.x) * 2 : -3;
        ctx.fillStyle = m.flash > 0 ? "#ffffff" : "#43a047";
        ctx.fillRect(mx - mw / 2 - sq, my - mh + sq, mw + sq * 2, mh - sq);
        ctx.fillStyle = m.flash > 0 ? "#ffcdd2" : "#81c784";
        ctx.fillRect(mx - mw / 2 + 3, my - mh + 3 + sq, mw - 6, 5);
        ctx.fillStyle = "#1b1b1b";
        ctx.fillRect(mx - 6, my - mh + 8 + sq, 4, 4); ctx.fillRect(mx + 2, my - mh + 8 + sq, 4, 4);
      } else if (m.kind === 1) {
        // Cave Shadow
        const bob = Math.sin(tMs / 200 + m.x) * 3;
        ctx.fillStyle = m.flash > 0 ? "#ffffff" : "#311b52";
        ctx.fillRect(mx - mw / 2, my - mh + bob, mw, mh - 4);
        ctx.fillStyle = m.flash > 0 ? "#f8bbd0" : "#5e35b1";
        ctx.fillRect(mx - mw / 2 + 3, my - mh + 3 + bob, mw - 6, mh - 14);
        ctx.fillStyle = "#ea80fc"; // glowing eyes
        ctx.fillRect(mx - 6, my - mh + 9 + bob, 4, 4); ctx.fillRect(mx + 2, my - mh + 9 + bob, 4, 4);
      } else {
        // Stone Golem
        ctx.fillStyle = m.flash > 0 ? "#ffffff" : "#607d8b";
        ctx.fillRect(mx - mw / 2, my - mh, mw, mh);
        ctx.fillStyle = "#455a64";
        ctx.fillRect(mx - mw / 2 - 4, my - mh + 12, 6, 20); ctx.fillRect(mx + mw / 2 - 2, my - mh + 12, 6, 20);
        ctx.fillStyle = "#ffd54f"; // glowing rune eyes
        ctx.fillRect(mx - 7, my - mh + 9, 5, 4); ctx.fillRect(mx + 2, my - mh + 9, 5, 4);
      }
      // Mob health bar when hurt
      if (m.hp < m.maxHp) {
        ctx.fillStyle = "rgba(0,0,0,.7)"; ctx.fillRect(mx - 14, my - mh - 10, 28, 4);
        ctx.fillStyle = "#ef5350"; ctx.fillRect(mx - 14, my - mh - 10, Math.round(28 * m.hp / m.maxHp), 4);
      }
      ctx.restore();
    }

    // 3b. The lost camps: notes, and the sleepers and the Heartseed in the root halls
    if (window.HSStory) window.HSStory.drawCamps(ctx, TS, cam, tMs, pl);

    // 4. Draw Player Avatar + Swinging Tool/Sword
    const px = Math.round(pl.x * TS - cam.x), py = Math.round(pl.y * TS - cam.y);
    const frame = Math.abs(pl.vx) > 0.4 ? (1 + (Math.floor(pl.walkPhase) % 2)) : 0;
    const look = (S.player && S.player.look) || { skin: 0, hair: 0, hairColor: 0, shirt: 0, pants: 5, hat: 0, gloves: 0, tool: 1 };
    const img = avatarSprite(look, false, frame, toolTier());
    ctx.save();
    if (pl.invuln > 0 && Math.floor(tMs / 70) % 2 === 0) ctx.globalAlpha = 0.55;
    if (pl.face < 0) {
      ctx.translate(px, py); ctx.scale(-1, 1);
      ctx.drawImage(img, -24, -52, 48, 52);
    } else {
      ctx.drawImage(img, px - 24, py - 52, 48, 52);
    }
    ctx.restore();

    // Swinging Sword / Pickaxe / Held Block in hand
    const curSlot = SLOTS[slot];
    const bladeCol = (D.craft && D.craft.blades && D.craft.blades[toolTier()]) || "#cfd8dc";
    ctx.save();
    ctx.translate(px + pl.face * 10, py - 24);
    const swAng = pl.swing > 0 ? (-1.2 + (1 - pl.swing / 0.22) * 2.1) : -0.35;
    ctx.rotate(pl.face * swAng);
    if (curSlot.type === "sword") {
      ctx.fillStyle = "#6d4c33"; ctx.fillRect(-2, -4, 4, 10);
      ctx.fillStyle = "#f2c14e"; ctx.fillRect(-6, -5, 12, 3);
      ctx.fillStyle = bladeCol; ctx.fillRect(-3, -24, 6, 19);
      ctx.fillStyle = "#ffffff"; ctx.fillRect(-1, -22, 2, 14);
    } else if (curSlot.type === "pick") {
      ctx.fillStyle = "#6d4c33"; ctx.fillRect(-2, -16, 4, 22);
      ctx.fillStyle = bladeCol; ctx.fillRect(-10, -20, 20, 5);
      ctx.fillRect(-12, -17, 4, 4); ctx.fillRect(8, -17, 4, 4);
    } else if (curSlot.type === "block" && tileSprites[curSlot.k]) {
      ctx.drawImage(tileSprites[curSlot.k], -6, -14, 16, 16);
    }
    ctx.restore();

    // Sword slash arc VFX
    const now = performance.now();
    for (const sl of slashes) {
      const a = 1 - (now - sl.t0) / sl.life;
      ctx.save();
      ctx.strokeStyle = `rgba(255,245,180,${a.toFixed(2)})`;
      ctx.lineWidth = 4;
      const sx = sl.x * TS - cam.x, sy = sl.y * TS - cam.y;
      ctx.beginPath();
      if (sl.face > 0) ctx.arc(sx - 10, sy, 28, -0.9, 0.9);
      else ctx.arc(sx + 10, sy, 28, Math.PI - 0.9, Math.PI + 0.9);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Particles & floating combat/loot text
    for (const pt of particles) {
      const a = 1 - pt.t / pt.life;
      ctx.fillStyle = pt.color; ctx.globalAlpha = a;
      ctx.fillRect(pt.x * TS - cam.x - 3, pt.y * TS - cam.y - 3, 6, 6);
    }
    ctx.globalAlpha = 1;
    for (const fl of floats) {
      const a = 1 - (now - fl.t0) / fl.life;
      ctx.globalAlpha = Math.min(1, a * 1.8);
      outlined(fl.text, fl.x * TS - cam.x, fl.y * TS - cam.y - (1 - a) * 26, 14, fl.color);
    }
    ctx.globalAlpha = 1;

    // 6. Block cursor + translucent ghost preview in reach
    if (dMouse.inside && $("#modal").classList.contains("hidden")) {
      const tx = dMouse.tx, ty = dMouse.ty;
      const sx = Math.round(tx * TS - cam.x), sy = Math.round(ty * TS - cam.y);
      const inReach = Math.hypot(tx + 0.5 - pl.x, ty + 0.5 - (pl.y - 0.8)) <= 5.0;
      if (curSlot.type === "block" && inReach && (tileAt(tx, ty) === B.AIR || tileAt(tx, ty) === B.LEAVES) && tileSprites[curSlot.k]) {
        ctx.save(); ctx.globalAlpha = 0.58;
        ctx.drawImage(tileSprites[curSlot.k], sx, sy, TS, TS);
        ctx.restore();
      }
      ctx.strokeStyle = inReach ? "rgba(255,245,157,.9)" : "rgba(255,138,128,.65)";
      ctx.lineWidth = 2;
      ctx.strokeRect(sx + 1, sy + 1, TS - 2, TS - 2);
    }

    updateDeepHUD();
  }

  // ------------------------------------------------------------ Deephollow dedicated HUD
  let hudLast = 0;
  function renderDeepHotbar() {
    const hb = $("#deep-hotbar");
    if (!hb) return;
    buildAtlas();
    hb.innerHTML = SLOTS.map((sl, i) => {
      const on = i === slot ? " on" : "";
      const visual = sl.type === "sword"
        ? '<span class="em">⚔️</span>'
        : sl.type === "pick"
          ? '<span class="em">⛏️</span>'
          : `<img src="${tileSprites[sl.k].toDataURL()}" width="24" height="24" alt="">`;
      const tag = sl.cost || sl.label;
      return `<button class="slot${on}" data-dslot="${i}" title="${sl.label}${sl.cost ? " (" + sl.cost + ")" : ""} [${sl.key}]"><span class="num">${sl.key}</span>${visual}<span class="tag">${tag}</span></button>`;
    }).join("");
    hb.querySelectorAll("[data-dslot]").forEach((b) => { b.onclick = () => selectDeepSlot(Number(b.dataset.dslot)); });
  }
  function selectDeepSlot(i) {
    slot = Math.max(0, Math.min(SLOTS.length - 1, i));
    renderDeepHotbar();
  }

  function updateDeepHUD() {
    const now = performance.now();
    if (now - hudLast < 120 || !S.player) return;
    hudLast = now;
    const p = S.player;
    const depth = Math.round(pl.y - 26);
    const zone = depth <= 2 ? "🌿 Surface" : depth < 22 ? `⛏️ Underground -${depth}m` : `💎 Deep Caves -${depth}m`;
    const syncBadge = LIVE ? (pendingEdits.size ? ` · ⏳ ${pendingEdits.size}` : " · ✓ on chain") : "";
    const topEl = $("#deep-res");
    if (topEl) {
      topEl.innerHTML = RES_ICON.map((ic, i) => `<span class="r">${ic} ${p.res[i]}</span>`).join("") +
        `<span class="r">⚙️ ${p.iron}</span><span class="depth">${zone}${syncBadge}</span>`;
    }
    const heartsEl = $("#deep-hearts");
    if (heartsEl) {
      let hHtml = "";
      for (let i = 0; i < 10; i++) {
        const full = pl.hp >= (i + 1) * 2;
        const half = !full && pl.hp === i * 2 + 1;
        hHtml += `<span class="heart${full ? " full" : half ? " half" : ""}">${full || half ? "♥" : "♡"}</span>`;
      }
      const sl = SLOTS[slot];
      const tip = sl.type === "sword" ? `⚔️ Sword (${swordDamage()} dmg) · Click monsters` : sl.type === "pick" ? `⛏️ Pickaxe (${mineSpeed().toFixed(1)}×) · Hold click to dig` : `🧱 ${sl.label} (${sl.cost}) · Click to place`;
      heartsEl.innerHTML = `<div class="hearts">${hHtml}</div><div class="dinfo">${tip}</div>`;
    }
  }

  // ------------------------------------------------------------ enter / exit & input listeners
  function enter() {
    if (!S.player || active) return;
    buildWorld();
    buildAtlas();
    active = true;
    dKeys.clear();
    $("#hud").classList.add("hidden");
    $("#deep-hud").classList.remove("hidden");
    renderDeepHotbar();
    updateDeepHUD();
    toast("⛏️ Welcome to Deephollow! A/D walk, Space jump, hold Click to dig, 1-9 build & fight!");
  }
  function exit() {
    if (!active) return;
    flushChainEdits(true);
    active = false;
    dKeys.clear();
    dMouse.down = false;
    $("#deep-hud").classList.add("hidden");
    $("#hud").classList.remove("hidden");
    toast("🏡 Returned to Hearthstead Village with your mined resources!");
  }
  function toggle() { if (active) exit(); else enter(); }

  addEventListener("keydown", (e) => {
    if (!S.player) return;
    const modalOpen = !$("#modal").classList.contains("hidden");
    const typing = /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    const k = e.key.toLowerCase();
    if (!active) {
      if (!modalOpen && !typing && k === "x") toggle();
      return;
    }
    if (modalOpen || typing) return;
    if (k === "x") { e.stopImmediatePropagation(); exit(); return; }
    if (k === "f") { e.stopImmediatePropagation(); eatFood(); return; }
    if (k === "r") { e.stopImmediatePropagation(); if (window.HSPanels) window.HSPanels.openCraft(); return; }
    if (k === "n") { e.stopImmediatePropagation(); toggleNight(); return; }
    if (k >= "1" && k <= "9") { e.stopImmediatePropagation(); selectDeepSlot(Number(k) - 1); return; }
    if (k === "0") { e.stopImmediatePropagation(); selectDeepSlot(9); return; }
    if (["w", " ", "arrowup", "a", "d", "arrowleft", "arrowright", "s", "arrowdown"].includes(k)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      dKeys.add(k);
      if (k === "w" || k === " " || k === "arrowup") pl.jumpBuf = 0.12;
    }
  }, true);

  addEventListener("keyup", (e) => { dKeys.delete(e.key.toLowerCase()); });

  canvas.addEventListener("mousemove", (e) => {
    if (!active) return;
    dMouse.x = e.clientX; dMouse.y = e.clientY; dMouse.inside = true;
  });
  canvas.addEventListener("mouseleave", () => { dMouse.inside = false; dMouse.down = false; });
  canvas.addEventListener("mousedown", (e) => {
    if (!active || !$("#modal").classList.contains("hidden")) return;
    e.stopImmediatePropagation();
    dMouse.x = e.clientX; dMouse.y = e.clientY; dMouse.inside = true;
    dMouse.down = true; dMouse.right = e.button === 2;
    const wx = (e.clientX + cam.x) / TS, wy = (e.clientY + cam.y) / TS;
    const tx = Math.floor(wx), ty = Math.floor(wy);
    dMouse.tx = tx; dMouse.ty = ty;

    // Clicking a placed Workbench opens the Crafting Table!
    if (!dMouse.right && tileAt(tx, ty) === B.BENCH && Math.hypot(tx + 0.5 - pl.x, ty + 0.5 - (pl.y - 0.8)) <= 4.5 && SLOTS[slot].type !== "pick") {
      if (window.HSPanels) window.HSPanels.openCraft();
      dMouse.down = false;
      return;
    }
    if (dMouse.right) {
      // Right-click places active block (or Planks if holding tool)
      const bk = SLOTS[slot].type === "block" ? SLOTS[slot].k : B.PLANKS;
      tryPlace(tx, ty, bk);
      return;
    }
    if (SLOTS[slot].type === "block") {
      tryPlace(tx, ty, SLOTS[slot].k);
      return;
    }
    // Check monster attack on left-click
    tryAttackAt(wx, wy);
  }, true);
  addEventListener("mouseup", () => { dMouse.down = false; dMouse.right = false; });
  canvas.addEventListener("click", (e) => { if (active) e.stopImmediatePropagation(); }, true);
  canvas.addEventListener("contextmenu", (e) => { if (active) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);

  // Wire Deephollow HUD buttons
  document.querySelectorAll("#deep-actions button").forEach((b) => {
    b.onclick = () => {
      const a = b.dataset.dact;
      if (a === "exit") exit();
      if (a === "craft" && window.HSPanels) window.HSPanels.openCraft();
      if (a === "eat") eatFood();
      if (a === "night") toggleNight();
      if (a === "sfx" && window.HSSfx) { b.textContent = window.HSSfx.toggle() ? "🔇" : "🔊"; }
    };
  });

  window.HSDeep = {
    isActive: () => active,
    player: () => pl,
    enter,
    exit,
    toggle,
    update,
    render,
    onChainSync: () => { if (worldInit) buildWorld(); },
  };
})();
