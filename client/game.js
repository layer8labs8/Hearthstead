// Hearthstead web client: a real-time view of the realm's world.
// The world, sprites, palettes and avatar shapes come from client/data.js,
// exported from the realm itself. In demo mode the realm's rules are mirrored
// here so the game can be played without a chain.
"use strict";

const D = window.HS_DATA;
const W = D.world.w, H = D.world.h;
const TILE = 16;

// ---------------------------------------------------------------- constants (mirroring the realm)
const T = { GRASS: 0, FOREST: 1, MOUNTAIN: 2, WATER: 3, SAND: 4, FLOWERS: 5 };
const L = { NONE: 0, OAK: 1, GOLD: 2, GLADE: 3, SHOAL: 4 };
const R = { WOOD: 0, STONE: 1, FOOD: 2, GOLD: 3 };
const RES_NAMES = ["wood", "stone", "food", "gold"];
const K = { HOUSE: 0, FIELD: 1, WELL: 2, SAWMILL: 3, QUARRY: 4, WINDMILL: 5, TAVERN: 6, MARKET: 7, BRIDGE: 8, CHAPEL: 9, TOWNHALL: 10, STATUE: 11 };
const KIND_LEVEL = [1, 1, 1, 1, 1, 2, 2, 2, 1, 3, 3, 4];
const KIND_RADIUS = [0, 0, 6, 6, 6, 8, 10, 10, 2, 12, 16, 3];
const SEASONS = ["Spring", "Summer", "Autumn", "Winter"];
const LEVEL_NAMES = ["", "Hamlet", "Village", "Town", "City"];
const RULES = D.rules;
const PROPOSE_FEE = 5, BOOST_RADIUS = 6, MAX_OWN_SITES = 2;
let MAX_OWN_PLOTS = 6;
const GRASS = [["#86cf5a", "#6fb848"], ["#6fbf45", "#5aa536"], ["#c4a24a", "#a98a3a"], ["#e8f0f4", "#cfdbe2"]];
const ROAD = [["#c29f6d", "#9e7c4f"], ["#c29f6d", "#9e7c4f"], ["#a4acb4", "#7e8790"], ["#b2bac2", "#87919c"], ["#dfe4e8", "#c9b37e"]];
const MM_COLORS = ["#7ec850", "#2f7d32", "#8a8f96", "#2b6cb0", "#e8d59a", "#9bd46a"];
const SPEED = 5; // tiles per second

const inWorld = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const terrainAt = (x, y) => inWorld(x, y) ? D.world.terrain.charCodeAt(y * W + x) - 48 : T.WATER;
const landmarkAt = (x, y) => inWorld(x, y) ? D.world.landmarks.charCodeAt(y * W + x) - 48 : L.NONE;
const key = (x, y) => y * W + x;
const dist = (x1, y1, x2, y2) => Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2));
const buildable = (t) => t === T.GRASS || t === T.FLOWERS || t === T.SAND;
const dayOf = (ms) => Math.floor(ms / 86400000);
const seasonAt = (ms) => Math.floor(ms / 1000 / RULES.seasonSec) % 4;
const hash = (x, y, s) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2246822519 | 0)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; };

// ---------------------------------------------------------------- colours
function shade(hex) {
  if (!hex || hex.length !== 7) return hex;
  const r = Math.floor(parseInt(hex.slice(1, 3), 16) * 45 / 100);
  const g = Math.floor(parseInt(hex.slice(3, 5), 16) * 50 / 100);
  const b = Math.min(255, Math.floor(parseInt(hex.slice(5, 7), 16) * 60 / 100) + 30);
  return "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
}
function paletteFor(level, season, night) {
  const base = D.palettes[Math.max(1, Math.min(4, level)) + "-" + season];
  if (!night) return base;
  const p = {};
  for (const k in base) p[k] = shade(base[k]);
  p.n = "#ffd76a";
  return p;
}
function avatarColors(look, night) {
  const hx = D.avatar.hex;
  const glove = [hx[0][look.skin], "#7a5230", "#f2c14e"][look.gloves];
  const m = { E: hx[0][look.skin], H: hx[1][look.hairColor], i: hx[2][look.shirt], J: hx[2][look.pants], g: glove, h: hx[3][look.hat], X: hx[4][look.hat], C: hx[4][look.hat], Y: "#cfd8dc", a: "#2b2b2b", b: "#8a5a2b", e: "#ffffff" };
  if (night) for (const k in m) m[k] = shade(m[k]);
  return m;
}

// ---------------------------------------------------------------- sprite cache
const spriteCache = new Map();
function bitmap(rows, colors) {
  const c = document.createElement("canvas");
  c.width = rows[0].length; c.height = rows.length;
  const g = c.getContext("2d");
  for (let y = 0; y < rows.length; y++) {
    for (let x = 0; x < rows[y].length; x++) {
      const col = colors[rows[y][x]];
      if (rows[y][x] === "." || !col) continue;
      g.fillStyle = col;
      g.fillRect(x, y, 1, 1);
    }
  }
  return c;
}
function sprite(name, pal, palKey) {
  const k = name + "|" + palKey;
  let c = spriteCache.get(k);
  if (!c) { c = bitmap(D.sprites[name], pal); spriteCache.set(k, c); }
  return c;
}
function avatarRows(look, frame) {
  const rows = D.avatar.rows[look.hair + "-" + look.hat + "-" + look.tool].slice();
  if (frame === 1) { rows[13] = "......J...J....."; rows[14] = "......a...a....."; }
  if (frame === 2) { rows[13] = ".....J..J......."; rows[14] = ".....a..a......."; }
  return rows;
}
function avatarSprite(look, night, frame) {
  const k = "av|" + JSON.stringify(look) + night + frame;
  let c = spriteCache.get(k);
  if (!c) { c = bitmap(avatarRows(look, frame), avatarColors(look, night)); spriteCache.set(k, c); }
  return c;
}

// Pixel icons for resources (newer emoji such as wood and coin are missing on many systems).
const ICON_ROWS = [
  ["........", "...BBBB.", "..BkkkkB", ".BkjjkkB", "BkkkkkB.", "BkjkkB..", ".BBBB...", "........"],
  ["........", "...rrr..", "..rqqrr.", ".rqqrrRr", "rrrrrRRr", "rRrrRRRr", ".RRRRRR.", "........"],
  ["...u....", "..uUu.u.", "...u.uUu", ".u.u..u.", "uUuu.u..", ".u.uu...", "...U....", "...U...."],
  ["..MMMM..", ".MmmmmM.", "MmemmmmM", "MmmMMmmM", "MmmMMmmM", "MmmmmmmM", ".MmmmmM.", "..MMMM.."],
];
const ICON_COLORS = { B: "#4e342e", k: "#a0703c", j: "#c08a50", q: "#d0d5da", r: "#9e9e9e", R: "#6d6d6d", u: "#e0b94a", U: "#a8833a", m: "#f2c14e", M: "#b8862f", e: "#fff8d0" };
const RES_IMG = ICON_ROWS.map((rows) => bitmap(rows, ICON_COLORS));
const RES_ICON = RES_IMG.map((c, i) => `<img class="ico" alt="${RES_NAMES[i]}" src="${c.toDataURL()}">`);

// ---------------------------------------------------------------- weather (same hash as the realm)
const weatherCache = new Map();
async function weatherFor(ms) {
  const day = dayOf(ms);
  if (weatherCache.has(day)) return weatherCache.get(day);
  let w = 0;
  try {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hearthstead/weather/" + day));
    const roll = new Uint8Array(buf)[0] % 100;
    w = seasonAt(ms) === 3 ? (roll < 45 ? 2 : 0) : (roll < 25 ? 1 : 0);
  } catch { w = 0; }
  weatherCache.set(day, w);
  return w;
}

// ---------------------------------------------------------------- demo world state
// ?chain=<network> plays against a real chain (see chain.js); otherwise demo mode.
const LIVE = new URLSearchParams(location.search).has("chain");
const SAVE_KEY = "hearthstead-demo-v2";
const DEMO_LAYOUT = [
  [K.HOUSE, 64, 63], [K.TAVERN, 62, 63], [K.MARKET, 66, 63], [K.HOUSE, 68, 63], [K.WINDMILL, 58, 69],
  [K.FIELD, 59, 70], [K.FIELD, 60, 70], [K.WELL, 64, 65], [K.HOUSE, 62, 65], [K.HOUSE, 66, 65],
  [K.HOUSE, 62, 67], [K.HOUSE, 66, 67], [K.SAWMILL, 68, 66],
];
const NPC_NAMES = ["Mira", "Tobin", "Wren", "Oskar", "Lena", "Pip", "Hale", "Juno"];

function newWorld() {
  const now = Date.now();
  const s = { buildings: [], sites: [], plots: [], stumps: {}, mined: {}, nextSite: 2, nextPlot: 1, level: 2, treasury: [0, 0, 0, 0], player: null, npcs: [], log: [] };
  for (const [k, x, y] of DEMO_LAYOUT) {
    const ok = k === K.BRIDGE ? terrainAt(x, y) === T.WATER : buildable(terrainAt(x, y));
    if (ok) s.buildings.push({ kind: k, x, y });
  }
  s.sites.push({ id: 1, kind: K.HOUSE, x: 64, y: 67, need: D.kinds.costs[K.HOUSE].slice(), paid: [28, 6, 0, 0], by: "Mira" });
  const crops = [[1, 61, 70, 0.2], [2, 62, 70, 0.6], [0, 61, 71, 1.1], [3, 62, 71, 0.4]];
  for (const [c, x, y, f] of crops) {
    if (terrainAt(x, y) !== T.GRASS && terrainAt(x, y) !== T.FLOWERS) continue;
    const grow = D.crops[c].growSec * 1000;
    s.plots.push({ id: s.nextPlot++, crop: c, x, y, owner: "Mira", planted: now - grow * f, readyAt: now - grow * f + grow, watered: false });
  }
  NPC_NAMES.forEach((name, i) => {
    const spots = [[63, 64], [65, 64], [63, 66], [65, 66], [61, 66], [67, 65], [61, 64], [67, 64]];
    const [x, y] = spots[i];
    s.npcs.push({ name, x, y, px: x, py: y, path: [], look: { skin: i % 5, hair: i % 5, hairColor: (i * 2) % 6, shirt: i % 8, pants: (i + 3) % 8, hat: [0, 1, 2, 3, 0, 1, 5, 0][i], gloves: i % 2, tool: (i + 1) % 5 }, next: now + 1000 + i * 700, say: null });
  });
  return s;
}
function emptyWorld() {
  return { buildings: [], sites: [], plots: [], stumps: {}, mined: {}, nextSite: 1, nextPlot: 1, level: 1, treasury: [0, 0, 0, 0], player: null, npcs: [], log: [] };
}
let S = LIVE ? emptyWorld() : load() || newWorld();
function load() {
  try { const s = JSON.parse(localStorage.getItem(SAVE_KEY)); return s && s.buildings ? s : null; } catch { return null; }
}
function save() { if (LIVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* full */ } }

// ---------------------------------------------------------------- lookups
function buildingAt(x, y) { return S.buildings.find((b) => b.x === x && b.y === y); }
function siteAt(x, y) { return S.sites.find((b) => b.x === x && b.y === y); }
function plotAt(x, y) { return S.plots.find((p) => p.x === x && p.y === y); }
function countNear(k, x, y, r) { return S.buildings.filter((b) => b.kind === k && dist(b.x, b.y, x, y) <= r).length; }
function walkable(x, y) {
  const t = terrainAt(x, y);
  if (t === T.WATER) { const b = buildingAt(x, y); return !!(b && b.kind === K.BRIDGE); }
  return inWorld(x, y) && t !== T.MOUNTAIN;
}
function treeStage(x, y, now) {
  const until = S.stumps[key(x, y)];
  if (!until || now >= until) return 2;
  return (until - now) * 2 <= RULES.regrowSec * 1000 ? 1 : 0;
}
function rockMined(x, y, now) { const u = S.mined[key(x, y)]; return !!u && now < u; }
function population() { return 4 + 4 * S.buildings.filter((b) => b.kind === K.HOUSE).length; }
function seasonPct(job, ms) {
  const s = seasonAt(ms);
  if (job === "farm" && s === 3) return 50;
  if (job === "farm" && s === 1) return 125;
  if (job === "fish" && s === 3) return 75;
  if (job === "wood" && s === 2) return 125;
  if (job === "stone" && s === 0) return 125;
  return 100;
}
function energyLeft(now) {
  const p = S.player;
  return p.energyDay !== dayOf(now) ? RULES.maxEnergy : Math.max(0, RULES.maxEnergy - p.energyUsed);
}
function spendEnergy(now) {
  if (energyLeft(now) <= 0) throw new Error("You are out of energy for today (" + RULES.maxEnergy + "/day). It refills at 00:00 UTC.");
  const p = S.player;
  if (p.energyDay !== dayOf(now)) { p.energyDay = dayOf(now); p.energyUsed = 0; }
  p.energyUsed++;
}
function nearPlayer(x, y, reach) { return dist(Math.round(S.player.px), Math.round(S.player.py), x, y) <= reach; }

// ---------------------------------------------------------------- actions (demo mirror of the realm's rules)
const Actions = {
  chop(x, y) {
    const now = Date.now();
    if (terrainAt(x, y) !== T.FOREST) throw new Error("There is no tree there.");
    if (!nearPlayer(x, y, RULES.gatherReach)) throw new Error("Stand within " + RULES.gatherReach + " tiles to chop.");
    if (treeStage(x, y, now) < 2) throw new Error("This tree is still regrowing.");
    spendEnergy(now);
    let bp = 25 * Math.min(countNear(K.SAWMILL, x, y, BOOST_RADIUS), 2);
    if (landmarkAt(x, y) === L.OAK) bp += 30;
    const wood = Math.max(1, Math.floor(Math.floor(10 * (100 + bp) / 100) * seasonPct("wood", now) / 100));
    S.player.res[R.WOOD] += wood;
    S.stumps[key(x, y)] = now + RULES.regrowSec * 1000;
    return [[R.WOOD, wood]];
  },
  mine(x, y) {
    const now = Date.now();
    if (terrainAt(x, y) !== T.MOUNTAIN) throw new Error("There is no rock there.");
    if (!nearPlayer(x, y, RULES.gatherReach)) throw new Error("Stand within " + RULES.gatherReach + " tiles to mine.");
    if (rockMined(x, y, now)) throw new Error("This vein is regenerating.");
    spendEnergy(now);
    const vein = landmarkAt(x, y) === L.GOLD;
    const bp = 25 * Math.min(countNear(K.QUARRY, x, y, BOOST_RADIUS), 2) + (vein ? 30 : 0);
    const stone = Math.max(1, Math.floor(Math.floor(8 * (100 + bp) / 100) * seasonPct("stone", now) / 100));
    S.player.res[R.STONE] += stone;
    S.player.iron += vein ? 5 : 3;
    const got = [[R.STONE, stone]];
    if (vein) { S.player.res[R.GOLD] += 2; got.push([R.GOLD, 2]); }
    S.mined[key(x, y)] = now + RULES.regrowSec * 1000;
    return got;
  },
  forage() {
    const now = Date.now();
    const x = Math.round(S.player.px), y = Math.round(S.player.py);
    spendEnergy(now);
    let has = new Set(), lm = new Set();
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { has.add(terrainAt(x + dx, y + dy)); lm.add(landmarkAt(x + dx, y + dy)); }
    let res = R.WOOD, base = 5, job = "wood";
    if (lm.has(L.GOLD) || has.has(T.MOUNTAIN)) { res = R.STONE; base = 6; job = "stone"; }
    else if (lm.has(L.OAK) || has.has(T.FOREST)) { res = R.WOOD; base = 8; job = "wood"; }
    else if (lm.has(L.SHOAL) || has.has(T.WATER)) { res = R.FOOD; base = 8; job = "fish"; }
    else if (terrainAt(x, y) === T.GRASS || terrainAt(x, y) === T.FLOWERS) { res = R.FOOD; base = 8; job = "farm"; }
    const bonus = [...lm].some((l) => l !== L.NONE) ? 30 : 0;
    const n = Math.max(1, Math.floor(Math.floor(base * (100 + bonus) / 100) * seasonPct(job, now) / 100));
    S.player.res[res] += n;
    return [[res, n]];
  },
  plant(c, x, y) {
    const now = Date.now();
    const crop = D.crops[c];
    const t = terrainAt(x, y);
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("You can only plant within " + RULES.buildReach + " tiles of where you stand.");
    if (t !== T.GRASS && t !== T.FLOWERS) throw new Error("Crops only grow on grass or meadow.");
    if (buildingAt(x, y) || siteAt(x, y) || plotAt(x, y)) throw new Error("That tile is taken.");
    if (S.plots.filter((p) => p.owner === S.player.name).length >= MAX_OWN_PLOTS) throw new Error("You already tend " + MAX_OWN_PLOTS + " plots. Harvest one first.");
    if (S.player.res[crop.seedRes] < crop.seedCost) throw new Error("Planting " + crop.name + " costs " + crop.seedCost + " " + RES_NAMES[crop.seedRes] + ".");
    S.player.res[crop.seedRes] -= crop.seedCost;
    let grow = crop.growSec * 1000;
    if (seasonAt(now) === 3) grow = grow * 3 / 2;
    if (countNear(K.WELL, x, y, 4) > 0) grow = grow * 0.8;
    const rain = currentWeather === 1;
    if (rain) grow = grow * 0.6;
    S.plots.push({ id: S.nextPlot++, crop: c, x, y, owner: S.player.name, planted: now, readyAt: now + grow, watered: rain });
    return [[crop.seedRes, -crop.seedCost]];
  },
  water(x, y) {
    const now = Date.now();
    const p = plotAt(x, y);
    if (!p) throw new Error("Nothing is planted there.");
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to water.");
    if (p.watered) throw new Error("Already watered.");
    if (now >= p.readyAt) throw new Error("It is ripe: harvest it.");
    p.readyAt = now + (p.readyAt - now) * 0.6;
    p.watered = true;
    if (p.owner !== S.player.name) { S.player.res[R.GOLD] += 2; S.player.rep += 8; return [[R.GOLD, 2]]; }
    return [];
  },
  harvest(x, y) {
    const now = Date.now();
    const p = plotAt(x, y);
    if (!p) throw new Error("Nothing is planted there.");
    if (p.owner !== S.player.name) throw new Error("That is " + p.owner + "'s crop. You can water it instead.");
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to harvest.");
    if (now < p.readyAt) throw new Error("Not ripe yet.");
    const c = D.crops[p.crop];
    let out = Math.floor(c.out * (100 + (p.watered ? 25 : 0)) / 100);
    const s = seasonAt(now);
    if (s === 1) out = Math.floor(out * 125 / 100); else if (s === 3) out = Math.floor(out * 70 / 100);
    S.player.res[c.yieldRes] += out;
    S.player.rep += 2;
    S.plots = S.plots.filter((q) => q !== p);
    return [[c.yieldRes, out]];
  },
  contribute(site, r, amount) {
    const s = S.sites.find((q) => q.id === site);
    if (!s) throw new Error("That site is finished or gone.");
    const left = s.need[r] - s.paid[r];
    if (left <= 0) throw new Error("This site needs no more " + RES_NAMES[r] + ".");
    amount = Math.min(amount, left, S.player.res[r]);
    if (amount <= 0) throw new Error("You have no " + RES_NAMES[r] + ".");
    S.player.res[r] -= amount;
    s.paid[r] += amount;
    S.player.rep += amount * [1, 2, 1, 5][r];
    if (s.paid.every((v, i) => v >= s.need[i])) {
      S.sites = S.sites.filter((q) => q !== s);
      S.buildings.push({ kind: s.kind, x: s.x, y: s.y });
      celebrate(s.x, s.y);
      toast("🎉 " + D.kinds.names[s.kind] + " finished at " + s.x + "," + s.y + "!");
    }
    return [[r, -amount]];
  },
  propose(k, x, y) {
    const t = terrainAt(x, y);
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("You can only build within " + RULES.buildReach + " tiles of where you stand.");
    if (S.level < KIND_LEVEL[k]) throw new Error(D.kinds.names[k] + " needs a " + LEVEL_NAMES[KIND_LEVEL[k]] + ".");
    if (k === K.BRIDGE ? t !== T.WATER : !buildable(t)) throw new Error(k === K.BRIDGE ? "A bridge must be built on water." : "You cannot build on " + D.world.terrainNames[t] + ".");
    if (k === K.SAWMILL && !nearTerrain(x, y, 2, T.FOREST)) throw new Error("A sawmill needs a forest within 2 tiles.");
    if (k === K.QUARRY && !nearTerrain(x, y, 2, T.MOUNTAIN)) throw new Error("A quarry needs a mountain within 2 tiles.");
    if (buildingAt(x, y) || siteAt(x, y) || plotAt(x, y)) throw new Error("That tile is taken.");
    const r = KIND_RADIUS[k];
    if (r > 0 && [...S.buildings, ...S.sites].some((b) => b.kind === k && dist(b.x, b.y, x, y) <= r)) throw new Error("There is already a " + D.kinds.names[k] + " within " + r + " tiles.");
    if (S.sites.filter((s) => s.by === S.player.name).length >= MAX_OWN_SITES) throw new Error("You already have " + MAX_OWN_SITES + " open sites.");
    if (S.player.res[R.GOLD] < PROPOSE_FEE) throw new Error("Proposing costs " + PROPOSE_FEE + " gold.");
    S.player.res[R.GOLD] -= PROPOSE_FEE;
    S.sites.push({ id: S.nextSite++, kind: k, x, y, need: D.kinds.costs[k].slice(), paid: [0, 0, 0, 0], by: S.player.name });
    return [[R.GOLD, -PROPOSE_FEE]];
  },
};
function nearTerrain(x, y, r, t) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (terrainAt(x + dx, y + dy) === t) return true;
  return false;
}
function run(name, ...args) {
  try {
    const got = Actions[name](...args);
    const onTile = ["chop", "mine", "water", "harvest", "plant"].includes(name);
    const [ax, ay] = onTile ? args.slice(-2) : [S.player.px, S.player.py];
    got.filter(([, n]) => n > 0).forEach(([r, n], i) => floatText(ax, ay - i * 0.45, "+" + n, r));
    if (name === "chop" || name === "mine") burst(args[0], args[1], name === "chop" ? "#8a5a2b" : "#9e9e9e");
    if (LIVE) window.HSChain.send(name, args, got);
    save();
    return true;
  } catch (e) {
    toast(e.message, true);
    return false;
  }
}

// ---------------------------------------------------------------- effects
const fx = [];
function floatText(x, y, text, res) { fx.push({ kind: "text", x, y, text, res, t0: performance.now(), life: 1400 }); }
function burst(x, y, color) { for (let i = 0; i < 10; i++) fx.push({ kind: "chip", x: x + 0.5, y: y + 0.5, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 3 - 1, color, t0: performance.now(), life: 700 }); }
function celebrate(x, y) { for (let i = 0; i < 40; i++) fx.push({ kind: "chip", x: x + 0.5, y: y + 0.2, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 6 - 2, color: ["#f2c14e", "#e91e63", "#5aa9ef", "#ffffff"][i % 4], t0: performance.now(), life: 1300 }); }
function toast(msg, bad) {
  const el = document.createElement("div");
  el.textContent = msg;
  if (bad) el.className = "bad";
  $("#toasts").prepend(el);
  setTimeout(() => el.remove(), 4000);
  while ($("#toasts").children.length > 5) $("#toasts").lastChild.remove();
}

// ---------------------------------------------------------------- pathfinding
function findPath(sx, sy, goal, maxNodes = 6000) {
  // goal(x, y) -> true when (x, y) is an acceptable place to stand.
  if (goal(sx, sy)) return [];
  const prev = new Map([[key(sx, sy), -1]]);
  const q = [[sx, sy]];
  for (let i = 0; i < q.length && i < maxNodes; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inWorld(nx, ny) || prev.has(key(nx, ny)) || !walkable(nx, ny)) continue;
      if (dx && dy && (!walkable(x + dx, y) || !walkable(x, y + dy))) continue; // no corner cutting
      prev.set(key(nx, ny), key(x, y));
      if (goal(nx, ny)) {
        const path = [];
        let k = key(nx, ny);
        while (k !== key(sx, sy)) { path.unshift([k % W, Math.floor(k / W)]); k = prev.get(k); }
        return path;
      }
      q.push([nx, ny]);
    }
  }
  return null;
}

// ---------------------------------------------------------------- input
const $ = (s) => document.querySelector(s);
const canvas = $("#game");
const ctx = canvas.getContext("2d");
let scale = 3, nightOverride = null, currentWeather = 0;
const keys = new Set();
let mouse = { x: 0, y: 0, tx: -1, ty: -1, inside: false };
let pending = null; // action to run when the player arrives
let selectedCrop = 1;

addEventListener("keydown", (e) => {
  if (!$("#modal").classList.contains("hidden")) { if (e.key === "Escape") closeModal(); return; }
  const k = e.key.toLowerCase();
  keys.add(k);
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(k)) e.preventDefault();
  if (k === "f") run("forage");
  if (k === "b") openBuild();
  if (k === "p") openSeeds();
  if (k === "c") openCreator(false);
  if (k === "n") toggleNight();
  if (k === "e" || k === " ") actOnFacing();
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
canvas.addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true; });
canvas.addEventListener("mouseleave", () => { mouse.inside = false; });
canvas.addEventListener("wheel", (e) => { scale = Math.max(2, Math.min(5, scale + (e.deltaY < 0 ? 1 : -1))); e.preventDefault(); }, { passive: false });
let cam = { x: 0, y: 0, ts: 48 };
const tileFromEvent = (e) => [Math.floor((e.clientX + cam.x) / cam.ts), Math.floor((e.clientY + cam.y) / cam.ts)];
canvas.addEventListener("click", (e) => { if (S.player) clickTile(...tileFromEvent(e)); });
canvas.addEventListener("contextmenu", (e) => { e.preventDefault(); if (S.player) walkTo(...tileFromEvent(e)); });
document.querySelectorAll("#bar button").forEach((b) => b.addEventListener("click", () => {
  const a = b.dataset.act;
  if (a === "forage") run("forage");
  if (a === "build") openBuild();
  if (a === "plant") openSeeds();
  if (a === "wardrobe") openCreator(false);
  if (a === "night") toggleNight();
}));
function toggleNight() {
  nightOverride = nightOverride === null ? !isNightNow() : nightOverride ? false : null;
  toast(nightOverride === null ? "Back to real time (UTC)" : nightOverride ? "Night preview" : "Day preview");
}
const isNightNow = () => { const h = new Date().getUTCHours(); return h >= 18 || h < 6; };

// What clicking a tile would do, and from how far.
function intentFor(x, y) {
  const now = Date.now();
  const t = terrainAt(x, y);
  const site = siteAt(x, y), plot = plotAt(x, y);
  if (site) return { label: "Help build " + D.kinds.names[site.kind], reach: 99, go: () => openSite(site) };
  if (plot) {
    const c = D.crops[plot.crop];
    if (now >= plot.readyAt && plot.owner === S.player.name) return { label: "Harvest " + c.name, reach: RULES.buildReach, go: () => run("harvest", x, y) };
    if (now < plot.readyAt && !plot.watered) return { label: "Water " + c.name, reach: RULES.buildReach, go: () => run("water", x, y) };
    return { label: c.name + (now >= plot.readyAt ? " (ripe, " + plot.owner + "'s)" : " (growing)"), reach: 0 };
  }
  if (t === T.FOREST) return treeStage(x, y, now) === 2 ? { label: "Chop tree", reach: RULES.gatherReach, go: () => run("chop", x, y) } : { label: "Young tree, regrowing", reach: 0 };
  if (t === T.MOUNTAIN) return rockMined(x, y, now) ? { label: "Vein regenerating", reach: 0 } : { label: "Mine rock", reach: RULES.gatherReach, go: () => run("mine", x, y) };
  const b = buildingAt(x, y);
  if (b) return { label: D.kinds.names[b.kind], reach: 0 };
  if ((t === T.GRASS || t === T.FLOWERS) && selectedCrop >= 0) return { label: "Plant " + D.crops[selectedCrop].name + " (" + D.crops[selectedCrop].seedCost + " " + RES_NAMES[D.crops[selectedCrop].seedRes] + ")", reach: RULES.buildReach, go: () => run("plant", selectedCrop, x, y), walkFirst: true };
  return null;
}
function clickTile(x, y) {
  if (!inWorld(x, y)) return;
  const it = intentFor(x, y);
  if (!it || !it.go) { walkTo(x, y); return; }
  if (it.reach >= 99 || nearPlayer(x, y, it.reach)) { it.go(); return; }
  const path = findPath(Math.round(S.player.px), Math.round(S.player.py), (px, py) => dist(px, py, x, y) <= Math.max(1, it.reach - (it.reach > 1 ? 1 : 0)));
  if (!path) { toast("You cannot find a way there.", true); return; }
  S.player.path = path;
  pending = { x, y, go: it.go };
}
function walkTo(x, y) {
  if (!inWorld(x, y)) return;
  const path = findPath(Math.round(S.player.px), Math.round(S.player.py), (px, py) => px === x && py === y) ||
    findPath(Math.round(S.player.px), Math.round(S.player.py), (px, py) => dist(px, py, x, y) <= 1);
  if (path) { S.player.path = path; pending = null; } else toast("You cannot walk there.", true);
}
function actOnFacing() {
  const p = S.player;
  const fx2 = Math.round(p.px) + p.face[0], fy2 = Math.round(p.py) + p.face[1];
  const it = intentFor(fx2, fy2) || intentFor(Math.round(p.px), Math.round(p.py));
  if (it && it.go) it.go();
}

// ---------------------------------------------------------------- modals
function openModal(html) { $("#modal-body").innerHTML = html; $("#modal").classList.remove("hidden"); }
function closeModal() { $("#modal").classList.add("hidden"); }
$("#modal").addEventListener("click", (e) => { if (e.target.id === "modal") { if (S.player) closeModal(); } });

const SLOTS = [["skin", 0], ["hair", 1], ["hairColor", 2], ["shirt", 3], ["pants", 3], ["hat", 4], ["gloves", 5], ["tool", 6]];
const PREMIUM = { hat: { 4: "50 gold", 5: "Builder rank", 6: "Elder rank" }, gloves: { 2: "30 gold" } };
function openCreator(first) {
  const look = S.player ? { ...S.player.look } : { skin: 0, hair: 0, hairColor: 0, shirt: 0, pants: 5, hat: 0, gloves: 0, tool: 1 };
  const rows = SLOTS.map(([slot, opt]) => `<div class="row"><label>${slot === "hairColor" ? "hair colour" : slot}</label><button data-s="${slot}" data-d="-1">◀</button><span class="val" id="v-${slot}"></span><button data-s="${slot}" data-d="1">▶</button></div>`).join("");
  openModal(`<h2>${first ? "🏡 Welcome to Hearthstead" : "👕 Your look"}</h2>
    <p>${first ? "An open world that every player builds together. Make your villager, then walk out into the valley." : "Fancy items cost gold or need a rank on chain; in demo mode you can try them all."}</p>
    <div class="creator"><canvas id="preview" width="16" height="16"></canvas><div>${first ? '<div class="row"><label>name</label><input id="name" type="text" maxlength="16" placeholder="3-16 letters"></div>' : ""}${rows}</div></div>
    <div class="err" id="err"></div>
    <div class="actions">${first ? "" : '<button id="cancel">Cancel</button>'}<button id="ok">${first ? "Arrive ➜" : "Wear it"}</button></div>`);
  const draw = () => {
    for (const [slot, opt] of SLOTS) {
      const extra = PREMIUM[slot] && PREMIUM[slot][look[slot]] ? " ★" : "";
      $("#v-" + slot).textContent = D.avatar.options[opt][look[slot]] + extra;
    }
    const pc = $("#preview").getContext("2d");
    pc.clearRect(0, 0, 16, 16);
    pc.drawImage(avatarSprite(look, false, 0), 0, 0);
  };
  document.querySelectorAll(".creator button").forEach((b) => b.addEventListener("click", () => {
    const slot = b.dataset.s, opt = SLOTS.find((s) => s[0] === slot)[1];
    const n = D.avatar.options[opt].length;
    look[slot] = (look[slot] + Number(b.dataset.d) + n) % n;
    draw();
  }));
  if ($("#cancel")) $("#cancel").onclick = closeModal;
  $("#ok").onclick = () => {
    if (first) {
      const name = $("#name").value.trim();
      if (!/^[A-Za-z0-9_-]{3,16}$/.test(name)) { $("#err").textContent = "Names are 3-16 letters, digits, _ or -."; return; }
      if (!LIVE && NPC_NAMES.some((n) => n.toLowerCase() === name.toLowerCase())) { $("#err").textContent = "That name is taken."; return; }
      join(name, look);
    } else {
      S.player.look = look;
      if (LIVE) window.HSChain.setLook(look);
      save();
    }
    closeModal();
  };
  draw();
  if (first) setTimeout(() => $("#name").focus(), 50);
}
function join(name, look) {
  if (LIVE) { window.HSChain.join(name, look); return; }
  const spot = findPath(64, 64, (x, y) => (terrainAt(x, y) === T.GRASS) && !buildingAt(x, y) && dist(x, y, 64, 65) >= 3) || [];
  const [x, y] = spot.length ? spot[spot.length - 1] : [64, 64];
  S.player = { name, look, px: x, py: y, path: [], face: [0, 1], res: RULES.startBundle.slice(), iron: 0, rep: 0, energyDay: -1, energyUsed: 0 };
  save();
  $("#hud").classList.remove("hidden");
  toast("Welcome, " + name + "! Click a tree to chop it, or grass to plant.");
}
function openBuild() {
  const px = Math.round(S.player.px), py = Math.round(S.player.py);
  const items = D.kinds.names.map((n, k) => {
    const c = D.kinds.costs[k].map((v, i) => v ? RES_ICON[i] + v : "").filter(Boolean).join(" ");
    const locked = S.level < KIND_LEVEL[k];
    return `<button data-k="${k}" ${locked ? "disabled" : ""}>${n}<small>${locked ? "🔒 needs a " + LEVEL_NAMES[KIND_LEVEL[k]] : c}</small></button>`;
  }).join("");
  openModal(`<h2>🏗️ Propose a building</h2><p>Pick one, then click a tile within ${RULES.buildReach} tiles of you. Proposing costs ${PROPOSE_FEE} ${RES_ICON[R.GOLD]} and opens a site anyone can pay into.</p><div class="grid">${items}</div><div class="actions"><button id="cancel">Close</button></div>`);
  $("#cancel").onclick = closeModal;
  document.querySelectorAll(".grid button").forEach((b) => b.addEventListener("click", () => {
    placing = Number(b.dataset.k);
    closeModal();
    toast("Click where the " + D.kinds.names[placing] + " should stand (Esc to cancel).");
  }));
}
let placing = -1;
function openSeeds() {
  const items = D.crops.map((c, i) => `<button data-c="${i}">${c.name}${i === selectedCrop ? " ✓" : ""}<small>seed ${c.seedCost} ${RES_ICON[c.seedRes]} · ${fmtDur(c.growSec * 1000)} · gives ${c.out} ${RES_ICON[c.yieldRes]}</small></button>`).join("");
  openModal(`<h2>🌱 Seeds</h2><p>Choose what to plant, then click grass near you.</p><div class="grid">${items}</div><div class="actions"><button id="cancel">Close</button></div>`);
  $("#cancel").onclick = closeModal;
  document.querySelectorAll(".grid button").forEach((b) => b.addEventListener("click", () => { selectedCrop = Number(b.dataset.c); closeModal(); }));
}
function openSite(site) {
  const lines = site.need.map((need, r) => need ? `<div class="row"><label>${RES_ICON[r]} ${RES_NAMES[r]}</label><span class="val">${site.paid[r]}/${need}</span>${site.paid[r] < need ? `<button data-r="${r}" data-n="10">give 10</button><button data-r="${r}" data-n="9999">give all</button>` : "✅"}</div>` : "").join("");
  openModal(`<h2>🏗️ ${D.kinds.names[site.kind]} at ${site.x},${site.y}</h2><p>Started by ${site.by}. Anyone can chip in from anywhere; the top builders get their names carved on it.</p>${lines}<div class="actions"><button id="cancel">Close</button></div>`);
  $("#cancel").onclick = closeModal;
  document.querySelectorAll(".card button[data-r]").forEach((b) => b.addEventListener("click", () => {
    if (run("contribute", site.id, Number(b.dataset.r), Number(b.dataset.n))) {
      if (S.sites.includes(site)) openSite(site); else closeModal();
    }
  }));
}
function fmtDur(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  return m < 60 ? m + "m" : Math.floor(m / 60) + "h" + (m % 60 ? " " + (m % 60) + "m" : "");
}

// ---------------------------------------------------------------- simulation
let last = performance.now();
function update(dt) {
  const p = S.player;
  if (!p) return;
  let mx = 0, my = 0;
  if (keys.has("arrowleft") || keys.has("a")) mx -= 1;
  if (keys.has("arrowright") || keys.has("d")) mx += 1;
  if (keys.has("arrowup") || keys.has("w")) my -= 1;
  if (keys.has("arrowdown") || keys.has("s")) my += 1;
  p.moving = false;
  if (mx || my) {
    p.path = []; pending = null;
    const len = Math.hypot(mx, my);
    const step = SPEED * dt / len;
    const nx = p.px + mx * step, ny = p.py + my * step;
    if (walkable(Math.round(nx), Math.round(p.py))) p.px = nx;
    if (walkable(Math.round(p.px), Math.round(ny))) p.py = ny;
    p.face = [Math.sign(mx), Math.sign(my)];
    p.moving = true;
  } else if (p.path && p.path.length) {
    const [tx, ty] = p.path[0];
    const dx = tx - p.px, dy = ty - p.py, d = Math.hypot(dx, dy);
    const step = SPEED * dt;
    if (d <= step) { p.px = tx; p.py = ty; p.path.shift(); } else { p.px += dx / d * step; p.py += dy / d * step; }
    p.face = [Math.sign(Math.round(dx * 10)), Math.sign(Math.round(dy * 10))];
    p.moving = true;
    if (!p.path.length && pending) { const go = pending.go; pending = null; go(); }
  } else {
    // settle onto the tile grid when idle
    const rx = Math.round(p.px), ry = Math.round(p.py);
    p.px += (rx - p.px) * Math.min(1, dt * 12);
    p.py += (ry - p.py) * Math.min(1, dt * 12);
  }
  p.px = Math.max(0, Math.min(W - 1, p.px));
  p.py = Math.max(0, Math.min(H - 1, p.py));

  // villagers wander around the plaza
  const now = Date.now();
  for (const n of S.npcs) {
    if (n.path.length) {
      const [tx, ty] = n.path[0];
      const dx = tx - n.px, dy = ty - n.py, d = Math.hypot(dx, dy), step = 2.2 * dt;
      if (d <= step) { n.px = tx; n.py = ty; n.path.shift(); } else { n.px += dx / d * step; n.py += dy / d * step; }
      n.moving = true;
    } else {
      n.moving = false;
      if (n.goal) {
        // a real player: walk to where the chain last saw them
        const [gx, gy] = n.goal;
        if (Math.round(n.px) !== gx || Math.round(n.py) !== gy) {
          n.path = findPath(Math.round(n.px), Math.round(n.py), (x, y) => x === gx && y === gy, 2000) || [];
          if (!n.path.length) { n.px = gx; n.py = gy; }
        }
        continue;
      }
      if (now > n.next) {
        n.next = now + 3000 + Math.random() * 6000;
        const gx = 63 + Math.floor(Math.random() * 7) - 3, gy = 65 + Math.floor(Math.random() * 7) - 3;
        if (walkable(gx, gy)) n.path = findPath(Math.round(n.px), Math.round(n.py), (x, y) => x === gx && y === gy, 400) || [];
        if (Math.random() < 0.15) n.say = { text: ["Lovely day!", "Need more stone...", "The well is so close", "Anyone fishing?", "Hello!"][Math.floor(Math.random() * 5)], until: now + 3500 };
      }
    }
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    if (performance.now() - f.t0 > f.life) { fx.splice(i, 1); continue; }
    if (f.kind === "chip") { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 9 * dt; }
  }
}

// ---------------------------------------------------------------- drawing
function render(tMs) {
  const now = Date.now();
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  ctx.imageSmoothingEnabled = false;
  const season = seasonAt(now);
  const night = nightOverride === null ? isNightNow() : nightOverride;
  const pal = paletteFor(S.level, season, night);
  const palKey = S.level + "-" + season + "-" + night;
  const ts = TILE * scale;
  const focus = S.player ? [S.player.px, S.player.py] : [64 + Math.sin(tMs / 6000) * 4, 65 + Math.cos(tMs / 7000) * 3];
  const camX = focus[0] * ts + ts / 2 - cw / 2, camY = focus[1] * ts + ts / 2 - ch / 2;
  cam = { x: camX, y: camY, ts };
  const x0 = Math.floor(camX / ts) - 1, y0 = Math.floor(camY / ts) - 1;
  const x1 = Math.ceil((camX + cw) / ts) + 1, y1 = Math.ceil((camY + ch) / ts) + 1;
  const sx = (x) => Math.round(x * ts - camX), sy = (y) => Math.round(y * ts - camY);

  let grass = GRASS[season], road = ROAD[S.level];
  if (night) { grass = grass.map(shade); road = road.map(shade); }
  const water = [pal.W, pal.w], sand = night ? [shade("#e8d59a"), shade("#cdb877")] : ["#e8d59a", "#cdb877"];
  ctx.fillStyle = water[0];
  ctx.fillRect(0, 0, cw, ch);

  const structAt = (x, y) => { const b = buildingAt(x, y); return (b && b.kind !== K.BRIDGE) || !!siteAt(x, y); };
  const px = scale;
  // ground
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = terrainAt(x, y), X = sx(x), Y = sy(y);
      if (t === T.WATER) {
        const ph = Math.floor(tMs / 400 + hash(x, y, 9) % 4) % 4;
        ctx.fillStyle = water[1];
        ctx.fillRect(X + ((2 + ph) % 14) * px, Y + 4 * px, 4 * px, px);
        ctx.fillRect(X + ((9 + ph) % 12) * px, Y + 10 * px, 5 * px, px);
        continue;
      }
      let ground = t === T.SAND ? sand : grass;
      ctx.fillStyle = ground[0];
      ctx.fillRect(X, Y, ts, ts);
      ctx.fillStyle = ground[1];
      const h = hash(x, y, 3);
      for (let i = 0; i < 4; i++) ctx.fillRect(X + ((h >> (i * 4)) % 15) * px, Y + ((h >> (i * 4 + 2)) % 15) * px, px, (i % 2 + 1) * px);
      if (buildable(t)) {
        let isRoad = structAt(x, y);
        if (!isRoad) isRoad = [structAt(x - 1, y), structAt(x + 1, y), structAt(x, y - 1), structAt(x, y + 1)].filter(Boolean).length >= 2;
        if (isRoad) {
          ctx.fillStyle = road[0]; ctx.fillRect(X, Y, ts, ts);
          ctx.fillStyle = road[1];
          ctx.fillRect(X, Y, ts, px); ctx.fillRect(X, Y + 8 * px, ts, px);
          ctx.fillRect(X + 7 * px, Y, px, 8 * px); ctx.fillRect(X + 15 * px, Y, px, 8 * px);
          ctx.fillRect(X + 3 * px, Y + 8 * px, px, 8 * px); ctx.fillRect(X + 11 * px, Y + 8 * px, px, 8 * px);
        }
      }
      const plot = plotAt(x, y);
      if (plot) ctx.drawImage(sprite(plot.watered ? "soil_wet" : "soil", pal, palKey), X, Y, ts, ts);
    }
  }

  // hover / reach highlight
  const p = S.player;
  if (p && mouse.inside) {
    mouse.tx = Math.floor((mouse.x + camX) / ts); mouse.ty = Math.floor((mouse.y + camY) / ts);
  }

  // objects, row by row so things further down overlap things above
  const people = [];
  if (p) people.push({ who: p, isPlayer: true });
  for (const n of S.npcs) people.push({ who: n });
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = terrainAt(x, y), X = sx(x), Y = sy(y);
      if (t === T.FOREST) {
        const st = treeStage(x, y, now);
        const sway = st === 2 && (hash(x, y, 5) + Math.floor(tMs / 700)) % 7 === 0 ? px : 0;
        ctx.drawImage(sprite(st === 2 ? "tree" : st === 1 ? "sapling" : "stump", pal, palKey), X + sway, Y, ts, ts);
        if (landmarkAt(x, y) === L.OAK && st === 2) sparkle(X, Y, tMs, "#f2c14e");
      } else if (t === T.MOUNTAIN) {
        ctx.drawImage(sprite("mountain", pal, palKey), X, Y, ts, ts);
        if (rockMined(x, y, now)) { ctx.fillStyle = "rgba(0,0,0,.25)"; ctx.fillRect(X + 5 * px, Y + 9 * px, 6 * px, 5 * px); }
        if (landmarkAt(x, y) === L.GOLD) sparkle(X, Y + 4 * px, tMs, "#f2c14e");
      } else if (t === T.FLOWERS) {
        ctx.drawImage(sprite("flowers", pal, palKey), X, Y, ts, ts);
      }
      const plot = plotAt(x, y);
      if (plot) {
        const total = plot.readyAt - plot.planted, el = now - plot.planted;
        const name = now >= plot.readyAt ? D.crops[plot.crop].sprite : el * 2 >= total ? "growing" : "sprout";
        ctx.drawImage(sprite(name, pal, palKey), X, Y, ts, ts);
        if (now >= plot.readyAt) sparkle(X, Y, tMs, "#fff59d");
      }
      const b = buildingAt(x, y);
      if (b) {
        ctx.drawImage(sprite(D.kinds.sprites[b.kind], pal, palKey), X, Y, ts, ts);
        if (b.kind === K.WINDMILL) {
          ctx.save();
          ctx.translate(X + 8 * px, Y + 5 * px);
          ctx.rotate(tMs / 1300);
          ctx.drawImage(sprite("sails", pal, palKey), -8 * px, -8 * px, ts, ts);
          ctx.restore();
        }
        if (b.kind === K.HOUSE || b.kind === K.TAVERN || b.kind === K.TOWNHALL) smoke(X + (b.kind === K.HOUSE ? 12 : 4) * px, Y + px, tMs + hash(x, y, 1) % 3000);
      }
      const s = siteAt(x, y);
      if (s) {
        ctx.drawImage(sprite("scaffold", pal, palKey), X, Y, ts, ts);
        const need = s.need.reduce((a, b2) => a + b2, 0), paid = s.paid.reduce((a, b2) => a + b2, 0);
        ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(X + px, Y + 14 * px, 14 * px, 2 * px);
        ctx.fillStyle = "#f2c14e"; ctx.fillRect(X + px, Y + 14 * px, Math.floor(14 * paid / need) * px, 2 * px);
      }
    }
    for (const pp of people) {
      const v = pp.who;
      if (Math.round(v.py) !== y) continue;
      const frame = v.moving ? 1 + Math.floor(tMs / 140) % 2 : 0;
      const bob = v.moving ? 0 : (Math.floor(tMs / 800) % 2) * px;
      const X = sx(v.px), Y = sy(v.py) - 3 * px - bob;
      ctx.fillStyle = "rgba(0,0,0,.22)";
      ctx.beginPath(); ctx.ellipse(X + 8 * px, sy(v.py) + 13 * px, 4 * px, 1.5 * px, 0, 0, 7); ctx.fill();
      const img = avatarSprite(v.look, night, frame);
      if (v.face && v.face[0] < 0) { ctx.save(); ctx.translate(X + ts, Y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, ts, ts); ctx.restore(); } else ctx.drawImage(img, X, Y, ts, ts);
      nameTag(v.name, X + ts / 2, Y - 2, pp.isPlayer);
      if (v.say && now < v.say.until) bubble(v.say.text, X + ts / 2, Y - 14);
    }
  }

  // effects
  for (const f of fx) {
    const a = 1 - (performance.now() - f.t0) / f.life;
    if (f.kind === "chip") { ctx.globalAlpha = a; ctx.fillStyle = f.color; ctx.fillRect(sx(f.x), sy(f.y), px * 1.5, px * 1.5); }
    if (f.kind === "text") {
      ctx.globalAlpha = Math.min(1, a * 2);
      const rise = (1 - a) * 24 * px / 3;
      const tx = sx(f.x) + ts / 2, ty = sy(f.y) - rise;
      outlined(f.text, tx - 6 * px, ty, 14 + scale * 2, "#fff59d");
      if (f.res !== undefined) ctx.drawImage(RES_IMG[f.res], tx + 2 * px, ty - 10 - 2 * px, 8 * px, 8 * px);
    }
    ctx.globalAlpha = 1;
  }

  // weather and light
  if (currentWeather === 1) rain(cw, ch, tMs);
  if (currentWeather === 2) snow(cw, ch, tMs);
  if (night) { ctx.fillStyle = "rgba(10,16,48,.18)"; ctx.fillRect(0, 0, cw, ch); }

  // cursor highlight on top
  if (p && mouse.inside && $("#modal").classList.contains("hidden")) {
    const X = sx(mouse.tx), Y = sy(mouse.ty);
    let label, ok = true;
    if (placing >= 0) {
      label = "Build " + D.kinds.names[placing] + " here";
      ok = nearPlayer(mouse.tx, mouse.ty, RULES.buildReach);
    } else {
      const it = intentFor(mouse.tx, mouse.ty);
      label = it ? it.label : inWorld(mouse.tx, mouse.ty) ? (walkable(mouse.tx, mouse.ty) ? "Walk here" : D.world.terrainNames[terrainAt(mouse.tx, mouse.ty)]) : "";
      ok = !it || !it.go || it.reach >= 99 || nearPlayer(mouse.tx, mouse.ty, it.reach) || !!it.reach;
      const lm = landmarkAt(mouse.tx, mouse.ty);
      if (lm) label += " · ✨ " + D.world.landmarkNames[lm];
    }
    ctx.strokeStyle = ok ? "rgba(255,245,157,.95)" : "rgba(255,138,128,.95)";
    ctx.lineWidth = 2;
    ctx.strokeRect(X + 1, Y + 1, ts - 2, ts - 2);
    const tip = $("#tip");
    if (label) { tip.textContent = label + "  (" + mouse.tx + "," + mouse.ty + ")"; tip.style.left = mouse.x + 16 + "px"; tip.style.top = mouse.y + 12 + "px"; tip.classList.remove("hidden"); } else tip.classList.add("hidden");
  } else $("#tip").classList.add("hidden");
}
function sparkle(X, Y, tMs, color) {
  const ph = Math.floor(tMs / 300 + X) % 6;
  if (ph > 2) return;
  ctx.fillStyle = color;
  const px = scale;
  ctx.fillRect(X + (3 + ph * 4) * px, Y + (2 + ph * 2) * px, px, px);
}
function smoke(X, Y, t) {
  for (let i = 0; i < 3; i++) {
    const f = ((t / 2600) + i / 3) % 1;
    ctx.globalAlpha = 0.7 * (1 - f);
    ctx.fillStyle = "#e6e6e6";
    const r = (1 + f * 2) * scale;
    ctx.fillRect(X + Math.sin(f * 6 + i) * 2 * scale - r / 2, Y - f * 12 * scale - r / 2, r, r);
  }
  ctx.globalAlpha = 1;
}
function outlined(text, x, y, size, color) {
  ctx.font = "bold " + size + "px ui-monospace, Consolas, monospace";
  ctx.textAlign = "center";
  ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,.75)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function nameTag(name, x, y, mine) { outlined(name, x, y, 11 + scale, mine ? "#fff59d" : "#ffffff"); }
function bubble(text, x, y) {
  ctx.font = "bold " + (10 + scale) + "px ui-monospace, Consolas, monospace";
  const w = ctx.measureText(text).width + 12;
  ctx.fillStyle = "#fffdf5"; ctx.strokeStyle = "#2b2b2b"; ctx.lineWidth = 2;
  ctx.fillRect(x - w / 2, y - 24, w, 20); ctx.strokeRect(x - w / 2, y - 24, w, 20);
  ctx.fillStyle = "#2b2b2b"; ctx.textAlign = "center"; ctx.fillText(text, x, y - 9);
}
function rain(cw, ch, t) {
  ctx.fillStyle = "rgba(29,53,80,.15)"; ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = "rgba(207,227,255,.7)";
  for (let i = 0; i < 160; i++) {
    const x = (i * 97) % cw, y = ((i * 53) + t * (0.6 + (i % 3) * 0.2)) % ch;
    ctx.fillRect(x, y, 1.5, 10);
  }
}
function snow(cw, ch, t) {
  ctx.fillStyle = "rgba(29,53,80,.12)"; ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = "#ffffff";
  for (let i = 0; i < 140; i++) {
    const x = ((i * 89) + Math.sin(t / 900 + i) * 20) % cw, y = ((i * 61) + t * (0.05 + (i % 4) * 0.02)) % ch;
    ctx.fillRect(x, y, 3, 3);
  }
}

// ---------------------------------------------------------------- HUD
const mm = $("#minimap"), mmCtx = mm.getContext("2d");
const mmBase = document.createElement("canvas");
mmBase.width = W; mmBase.height = H;
(() => {
  const g = mmBase.getContext("2d");
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { g.fillStyle = MM_COLORS[terrainAt(x, y)]; g.fillRect(x, y, 1, 1); }
})();
mm.addEventListener("click", (e) => {
  const r = mm.getBoundingClientRect();
  walkTo(Math.floor((e.clientX - r.left) / r.width * W), Math.floor((e.clientY - r.top) / r.height * H));
});
let hudTick = 0;
function updateHUD(tMs) {
  if (!S.player || tMs - hudTick < 150) return;
  hudTick = tMs;
  const p = S.player, now = Date.now();
  const e = energyLeft(now);
  $("#res").innerHTML = RES_ICON.map((ic, i) => `<span class="r" title="${RES_NAMES[i]}">${ic} ${p.res[i]}</span>`).join("") + `<span class="r" title="iron">⚙️ ${p.iron}</span><span class="energy" title="energy for chopping, mining and foraging">${"⚡".repeat(e)}${"·".repeat(RULES.maxEnergy - e)}</span>`;
  const season = seasonAt(now), left = RULES.seasonSec * 1000 - (now % (RULES.seasonSec * 1000));
  const d = new Date(now);
  $("#clock").innerHTML = `<b>${LEVEL_NAMES[S.level]}</b> · 👥 ${population()}<br>${SEASONS[season]} (${fmtDur(left)} left) · ${["☀️ clear", "🌧️ rain", "❄️ snow"][currentWeather]}<br>${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;
  const rx = Math.round(p.px), ry = Math.round(p.py);
  $("#hint").innerHTML = `📍 ${rx},${ry} ${D.world.terrainNames[terrainAt(rx, ry)]} · <kbd>WASD</kbd> walk · click to act · right-click to walk · wheel to zoom`;
  mmCtx.imageSmoothingEnabled = false;
  mmCtx.drawImage(mmBase, 0, 0);
  for (const b of S.buildings) { mmCtx.fillStyle = "#c0392b"; mmCtx.fillRect(b.x - 1, b.y - 1, 2, 2); }
  for (const s of S.sites) { mmCtx.fillStyle = "#f2c14e"; mmCtx.fillRect(s.x - 1, s.y - 1, 2, 2); }
  mmCtx.fillStyle = "#ffffff"; mmCtx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
  const vw = canvas.width / (TILE * scale), vh = canvas.height / (TILE * scale);
  mmCtx.strokeStyle = "#ffeb3b"; mmCtx.lineWidth = 1;
  mmCtx.strokeRect(p.px - vw / 2, p.py - vh / 2, vw, vh);
}

// placing a building: click handler wraps clickTile
const baseClick = clickTile;
clickTile = function (x, y) {
  if (placing >= 0) {
    const k = placing;
    if (run("propose", k, x, y)) { placing = -1; toast(D.kinds.names[k] + " site opened. Click it to chip in."); }
    return;
  }
  baseClick(x, y);
};
addEventListener("keydown", (e) => { if (e.key === "Escape" && placing >= 0) { placing = -1; toast("Building cancelled."); } });

// ---------------------------------------------------------------- loop
async function refreshWeather() { currentWeather = await weatherFor(Date.now()); }
refreshWeather();
setInterval(refreshWeather, 60000);
setInterval(save, 5000);
function frame(tMs) {
  // Fixed small steps keep movement correct even when frames arrive slowly.
  let dt = Math.min(1, (tMs - last) / 1000);
  last = tMs;
  while (dt > 0) { const step = Math.min(0.05, dt); update(step); dt -= step; }
  render(tMs);
  updateHUD(tMs);
  requestAnimationFrame(frame);
}
if (LIVE) window.HSChain.start();
else if (S.player) $("#hud").classList.remove("hidden"); else openCreator(true);
requestAnimationFrame(frame);
