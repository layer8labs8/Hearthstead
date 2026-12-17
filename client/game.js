// Hearthstead web client: a real-time view of the realm's world.
// The world, sprites, palettes and avatar shapes come from client/data.js,
// exported from the realm itself. In demo mode the realm's rules are mirrored
// here so the game can be played without a chain.
"use strict";

const D = window.HS_DATA;
const W = 256, H = 256; // the most the world can grow to, as new land rises around the valley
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
const GRASS = [["#86cf5a", "#6fb848"], ["#6fbf45", "#5aa536"], ["#c4a24a", "#a98a3a"], ["#e8f0f4", "#cfdbe2"]];
const ROAD = [["#c29f6d", "#9e7c4f"], ["#c29f6d", "#9e7c4f"], ["#a4acb4", "#7e8790"], ["#b2bac2", "#87919c"], ["#dfe4e8", "#c9b37e"]];
const MM_COLORS = ["#7ec850", "#2f7d32", "#8a8f96", "#2b6cb0", "#e8d59a", "#9bd46a"];
const SPEED = 5; // tiles per second
// Agility speeds you up, but on chain Walk allows 6 tiles a second, so stay under it.
function moveSpeed() {
  const s = SPEED * (window.HSBody ? window.HSBody.speed() : 1);
  return LIVE ? Math.min(s, 5.5) : s;
}

// Two places to be: the shared valley, or an island (ISLE is the island on
// screen, null in the valley). Every map lookup below asks the current one.
const ISL = D.island, IW = 0, IH = 0;
let ISLE = null; // there are no islands any more: everyone lives in the one world
let S = null; // the world state; set once the helpers below exist
const isleChar = () => "~";
const inWorld = (x, y) => window.HSLand.inWorld(x, y);
// a tree somebody planted turns its grass tile into forest
const terrainAt = (x, y) => (typeof S !== "undefined" && S && S.planted && S.planted[y * 256 + x]) ? T.FOREST : window.HSLand.terrain(x, y);
const landmarkAt = (x, y) => window.HSLand.landmark(x, y);
const key = (x, y) => y * W + x;
const dist = (x1, y1, x2, y2) => Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2));
const buildable = (t) => t === T.GRASS || t === T.FLOWERS || t === T.SAND;
const dayOf = (ms) => Math.floor(ms / 86400000);
const seasonAt = (ms) => Math.floor(ms / 1000 / RULES.seasonSec) % 4;
const hash = (x, y, s) => { let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2246822519 | 0)) >>> 0; h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; return (h ^ (h >>> 16)) >>> 0; };

// ---------------------------------------------------------------- colours
function shade(hex) {
  if (!hex || hex.length !== 7) return hex;
  const r = Math.floor(parseInt(hex.slice(1, 3), 16) * 52 / 100);
  const g = Math.floor(parseInt(hex.slice(3, 5), 16) * 56 / 100);
  const b = Math.min(255, Math.floor(parseInt(hex.slice(5, 7), 16) * 64 / 100) + 8);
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
function avatarColors(look, night, toolTier) {
  const hx = D.avatar.hex;
  const glove = [hx[0][look.skin], "#7a5230", "#f2c14e"][look.gloves];
  const blade = (D.craft && D.craft.blades && D.craft.blades[toolTier || 0]) || "#cfd8dc";
  const m = { E: hx[0][look.skin], H: hx[1][look.hairColor], i: hx[2][look.shirt], J: hx[2][look.pants], g: glove, h: hx[3][look.hat], X: hx[4][look.hat], C: hx[4][look.hat], Y: blade, a: "#2b2b2b", b: "#8a5a2b", e: "#ffffff" };
  if (night) for (const k in m) m[k] = shade(m[k]);
  return m;
}
function toolTierOf(v) {
  if (!v || !v.tools || !v.look) return 0;
  const map = [0, 0, 1, 3, 2]; // Look.Tool: 1=axe, 2=pickaxe, 3=rod, 4=hoe
  return v.look.tool >= 1 && v.look.tool <= 4 ? (v.tools[map[v.look.tool]] || 0) : 0;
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
  const R = D.avatar.rows;
  // 3D-only hats and tools have no pixel version; fall back to the plainest one that exists
  const rows = (R[look.hair + "-" + look.hat + "-" + look.tool] || R[look.hair + "-0-" + look.tool] || R[look.hair + "-0-0"] || R["0-0-0"]).slice();
  if (frame === 1) { rows[13] = "......J...J....."; rows[14] = "......a...a....."; }
  if (frame === 2) { rows[13] = ".....J..J......."; rows[14] = ".....a..a......."; }
  return rows;
}
// worn: clothes and armour on head, body and feet (see body.js)
function avatarSprite(look, night, frame, toolTier, worn) {
  const k = "av|" + JSON.stringify(look) + night + frame + "|" + (toolTier || 0) + "|" + (worn ? worn.join(",") : "");
  let c = spriteCache.get(k);
  if (!c) {
    const g = worn && window.HSBody ? window.HSBody.dress(worn) : null;
    const lk = g && g.hat != null ? Object.assign({}, look, { hat: g.hat }) : look;
    const rows = avatarRows(lk, frame), cols = avatarColors(lk, false, toolTier);
    if (g) {
      for (const ch of ["i", "h", "X", "C"]) if (g[ch]) cols[ch] = g[ch];
      if (g.boots) { rows[14] = rows[14].replace(/a/g, "o"); cols.o = g.boots; }
    }
    if (night) for (const ch in cols) cols[ch] = shade(cols[ch]);
    c = bitmap(rows, cols); spriteCache.set(k, c);
  }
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
const SAVE_KEY = "hearthstead-demo-v8";
const DEMO_LAYOUT = [
  [K.HOUSE, 64, 63], [K.HOUSE, 62, 63], [K.MARKET, 66, 63], [K.HOUSE, 68, 63],
  [K.FIELD, 59, 70], [K.FIELD, 60, 70], [K.WELL, 64, 65], [K.HOUSE, 62, 65], [K.HOUSE, 66, 65],
  [K.HOUSE, 62, 67], [K.HOUSE, 66, 67], [K.SAWMILL, 68, 66],
];
const NPC_NAMES = ["Mira", "Tobin", "Wren", "Oskar", "Lena", "Pip", "Hale", "Juno"];

function demoTown() {
  return {
    treasury: [25, 15, 20, 12],
    granary: [16, 36, 12, 72],
    festivalEnd: 0,
    marketOpen: true,
    marketPool: [400, 260, 400, 60],
    merchant: [61, 61, 0, 20, 12],
  };
}
function newWorld() {
  const now = Date.now();
  const s = {
    buildings: [], sites: [], stumps: {}, planted: {}, mined: {}, vblocks: [], deep: [],
    town: demoTown(), chat: [["Mira", "Welcome to Hearthstead! The old village is in ruins. Help us bring it back.", now - 90000], ["Tobin", "Grab an axe and chop some wood. Tab opens the menu.", now - 30000]],
    nextSite: 2, level: 2, treasury: [25, 15, 20, 12], player: null, npcs: [], log: [], at: "", home: newIsland(), visit: null,
  };
  const taken = new Set();
  for (const [k, x, y] of DEMO_LAYOUT) {
    const ok = k === K.BRIDGE ? terrainAt(x, y) === T.WATER : buildable(terrainAt(x, y));
    if (ok) { s.buildings.push({ id: s.buildings.length + 1, kind: k, tier: 0, x, y }); taken.add(key(x, y)); }
  }
  s.sites.push({ id: 1, kind: K.HOUSE, x: 64, y: 67, need: D.kinds.costs[K.HOUSE].slice(), paid: [28, 6, 0, 0], by: "Mira" });
  taken.add(key(64, 67));
  // the five ruins of the old village, each holding a page of the Ledger
  D.story.ruins.forEach((r, i) => {
    s.sites.push({ id: s.nextSite++, kind: r.kind, x: r.x, y: r.y, need: r.need.slice(), paid: [0, 0, 0, 0], by: "", ruin: i + 1 });
    taken.add(key(r.x, r.y));
  });
  // Starter showcase cabin on verified open grass (65..69, 60..62)
  // + glowing campfire + torches + readable welcome sign in the plaza
  const demoCabin = [
    [65, 63, 10], [67, 63, 10], [65, 65, 11], [65, 64, 13, "Welcome to Hearthstead!"],
    [63, 65, 10],
  ];
  for (const entry of demoCabin) {
    const [bx, by, bk, txt] = entry;
    if (inWorld(bx, by) && buildable(terrainAt(bx, by)) && !taken.has(key(bx, by))) {
      s.vblocks.push(txt ? [bx, by, bk, "Mira", txt] : [bx, by, bk, "Mira"]);
      taken.add(key(bx, by));
    }
  }
  NPC_NAMES.forEach((name, i) => {
    const spots = [[63, 64], [65, 64], [62, 66], [65, 66], [61, 66], [67, 65], [61, 64], [67, 64]];
    const [x, y] = spots[i];
    s.npcs.push({ name, x, y, px: x, py: y, path: [], look: { skin: i % 5, hair: i % 5, hairColor: (i * 2) % 6, shirt: i % 8, pants: (i + 3) % 8, hat: [0, 1, 2, 3, 0, 1, 5, 0][i], gloves: i % 2, tool: (i + 1) % 5 }, next: now + 1000 + i * 700, say: null });
  });
  return s;
}
function newIsland() { return { owner: "", plots: [], blocks: [], produce: [0, 0, 0, 0], depotLevel: 1 }; }
function emptyWorld() {
  return { buildings: [], sites: [], stumps: {}, planted: {}, mined: {}, vblocks: [], deep: [], town: null, chat: [], nextSite: 1, level: 1, treasury: [0, 0, 0, 0], player: null, npcs: [], log: [], at: "", home: newIsland(), visit: null };
}
S = LIVE ? emptyWorld() : load() || newWorld();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!s || !s.buildings) return null;
    if (!s.vblocks) s.vblocks = [];
    if (!s.deep) s.deep = [];
    if (!s.planted) s.planted = {};
    if (!s.town) s.town = demoTown();
    if (!s.chat) s.chat = [];
    if (s.player && !s.player.parts) s.player.parts = [0, 0, 0];
    if (s.player && !s.player.tools) s.player.tools = [0, 0, 0, 0];
    return s;
  } catch { return null; }
}
function save() { if (LIVE) return; try { localStorage.setItem(SAVE_KEY, JSON.stringify(S)); } catch { /* full */ } }

// ---------------------------------------------------------------- lookups
const ISLE_HOUSE = { kind: K.HOUSE }, ISLE_DEPOT = { kind: -1, depot: true }, ISLE_CHEST = { kind: -1, chest: true };
function buildingAt(x, y) {
  if (ISLE) { const c = isleChar(x, y); return c === "H" ? ISLE_HOUSE : c === "D" ? ISLE_DEPOT : c === "C" ? ISLE_CHEST : undefined; }
  return S.buildings.find((b) => b.x === x && b.y === y);
}
function siteAt(x, y) { return ISLE ? undefined : S.sites.find((b) => b.x === x && b.y === y); }
function plotAt(x, y) { return (S.home && S.home.plots.find((p) => p.x === x && p.y === y)) || (S.farms || []).find((p) => p.x === x && p.y === y); }
// On mainnet new land closes at two claims (see HSChain.landOpen).
const landClosed = () => LIVE && !!window.HSChain && !!window.HSChain.landOpen && !window.HSChain.landOpen();
const myLand = () => S.player ? window.HSLand.camps().find((c) => c.owner === S.player.name) : undefined;
const campAt = (x, y) => window.HSLand.camps().find((c) => c.x === x && c.y === y);
// atHome: you stand on your own land.
const atHome = () => { if (!myLand()) return false; const q = window.HSLand.parcelAt(Math.round(S.player.px), Math.round(S.player.py)); return !!q && q.owner === S.player.name; };
const maxPlots = () => (S.player && S.player.maxPlots) || ISL.basePlots;
const stored = (is) => is.produce.reduce((a, b) => a + b, 0);
// setScene points ISLE at the island the player stands on (or null) and fits the HUD to it.
function setScene() {
  ISLE = null;
  window.HSLand.setLand(S.land || []);
  if (window.HSBlocks) window.HSBlocks.invalidate();
  const on = (sel, show) => { const el = document.querySelector(sel); if (el) el.classList.toggle("hidden", !show); };
  on("#minimap", !ISLE);
  on("#hotbar", !ISLE || atHome());
  on('#bar [data-act="forage"]', !ISLE); on('#bar [data-act="build"]', !ISLE);
  on('#bar [data-act="plant"]', atHome()); on('#bar [data-act="plot"]', atHome()); on('#bar [data-act="depot"]', atHome());
  on('#bar [data-act="blocks"]', !ISLE || atHome());
  const sail = document.querySelector('#bar [data-act="sail"]');
  if (sail) sail.innerHTML = atHome() ? "🏘️ Village <kbd>H</kbd>" : "🏕️ Home <kbd>H</kbd>";
}
function countNear(k, x, y, r) { return S.buildings.filter((b) => b.kind === k && dist(b.x, b.y, x, y) <= r).length; }
function walkable(x, y) {
  if (window.HSDeep && window.HSDeep.isEntrance(x, y)) return false;
  if (ISLE) return "sgJ".includes(isleChar(x, y)) && !(window.HSBlocks && window.HSBlocks.solid(x, y));
  const t = terrainAt(x, y);
  if (t === T.WATER) {
    const b = buildingAt(x, y);
    return !!(b && b.kind === K.BRIDGE) || !!(window.HSBlocks && window.HSBlocks.bridge(x, y));
  }
  return inWorld(x, y) && t !== T.MOUNTAIN && !(window.HSBlocks && window.HSBlocks.solid(x, y));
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
// Stamina: work spends it, it comes back by itself (1 point every 3 minutes),
// faster when you sleep at your camp, and a little with every bite of food.
const STAMINA_REGEN = 60000, SLEEP_COOLDOWN = 2 * 3600000, FOOD_STAMINA = 5, DRINK_GAIN = 20, DRINK_COOLDOWN = 10 * 60000;
// nearWater: next to open water or a well, where you can drink.
function nearWater(x, y) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const b = buildingAt(x + dx, y + dy);
    if (b && b.kind === K.WELL) return true;
    if (terrainAt(x + dx, y + dy) === T.WATER && !(window.HSBlocks && window.HSBlocks.bridge(x + dx, y + dy)) && !b) return true;
  }
  return false;
}
const thirsty = () => !S.player.drankAt || Date.now() - S.player.drankAt >= DRINK_COOLDOWN;
const STAMINA_COST = { chop: 3, mine: 4, forage: 2 };
function staminaCap() { return RULES.maxEnergy + (!LIVE && window.HSBody && S.player ? window.HSBody.capBonus() : 0); }
function energyLeft(now) {
  const p = S.player;
  if (LIVE) return Math.min(staminaCap(), (p.stamina || 0) + Math.floor((now - (p.staminaAt || now)) / STAMINA_REGEN));
  if (!p.staminaAt) return staminaCap();
  return Math.min(staminaCap(), p.stamina + Math.floor((now - p.staminaAt) / STAMINA_REGEN));
}
function setStamina(s, now) { S.player.stamina = Math.min(staminaCap(), s); S.player.staminaAt = now; }
function spendEnergy(now, kind) {
  const cost = STAMINA_COST[kind] || 5, s = energyLeft(now);
  if (s < cost) throw new Error("You are too tired (" + s + "/" + staminaCap() + "). Eat, sleep at your camp, or rest a while.");
  setStamina(s - cost, now);
}
function nearPlayer(x, y, reach) { return dist(Math.round(S.player.px), Math.round(S.player.py), x, y) <= reach; }

// ---------------------------------------------------------------- actions (demo mirror of the realm's rules)
const Actions = {
  chop(x, y) {
    const now = Date.now();
    valleyOnly();
    if (terrainAt(x, y) !== T.FOREST) throw new Error("There is no tree there.");
    if (!nearPlayer(x, y, RULES.gatherReach)) throw new Error("Stand within " + RULES.gatherReach + " tiles to chop.");
    if (treeStage(x, y, now) < 2) throw new Error("This tree is still regrowing.");
    spendEnergy(now, "chop");
    let bp = 25 * Math.min(countNear(K.SAWMILL, x, y, BOOST_RADIUS), 2);
    if (landmarkAt(x, y) === L.OAK) bp += 30;
    const axeTier = (S.player.tools && S.player.tools[0]) || 0;
    bp += (D.craft && D.craft.boosts && D.craft.boosts[axeTier]) || 0;
    if (S.town && S.town.festivalEnd > now) bp += 25;
    const wood = Math.max(1, Math.floor(Math.floor(Math.floor(10 * (100 + bp) / 100) * seasonPct("wood", now) / 100) * (window.HSBody ? window.HSBody.strPct() : 100) / 100));
    S.player.res[R.WOOD] += wood;
    S.stumps[key(x, y)] = now + RULES.regrowSec * 1000;
    // one tree in three drops a sapling
    if (hash(x, y, Math.floor(now / 60000)) % 3 === 0) { S.player.saplings = (S.player.saplings || 0) + 1; toast("🌱 The tree dropped a sapling. Plant it on your land (Seeds menu)."); }
    return [[R.WOOD, wood]];
  },
  mine(x, y) {
    const now = Date.now();
    valleyOnly();
    if (terrainAt(x, y) !== T.MOUNTAIN) throw new Error("There is no rock there.");
    if (!nearPlayer(x, y, RULES.gatherReach)) throw new Error("Stand within " + RULES.gatherReach + " tiles to mine.");
    if (rockMined(x, y, now)) throw new Error("This vein is regenerating.");
    spendEnergy(now, "mine");
    const vein = landmarkAt(x, y) === L.GOLD;
    const pickTier = (S.player.tools && S.player.tools[1]) || 0;
    const bp = 25 * Math.min(countNear(K.QUARRY, x, y, BOOST_RADIUS), 2) + (vein ? 30 : 0) + ((D.craft && D.craft.boosts && D.craft.boosts[pickTier]) || 0) + (S.town && S.town.festivalEnd > now ? 25 : 0);
    const stone = Math.max(1, Math.floor((Math.floor(Math.floor(8 * (100 + bp) / 100) * seasonPct("stone", now) / 100)) * (window.HSBody ? window.HSBody.strPct() : 100) / 100));
    S.player.res[R.STONE] += stone;
    S.player.iron += vein ? 5 : 3;
    const got = [[R.STONE, stone]];
    if (vein) { S.player.res[R.GOLD] += 2; got.push([R.GOLD, 2]); }
    S.mined[key(x, y)] = now + RULES.regrowSec * 1000;
    return got;
  },
  forage() {
    const now = Date.now();
    valleyOnly();
    const x = Math.round(S.player.px), y = Math.round(S.player.py);
    spendEnergy(now, "forage");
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
  goHome() {
    const p = S.player, l = myLand();
    if (!l) throw new Error("You have no land yet. Claim some first.");
    p.px = l.x; p.py = l.y + 1; p.path = [];
    setTimeout(() => { if (chestState().ready) toast("🎁 Your daily chest is ready at your camp!"); }, 400);
    return [];
  },
  claimLand() {
    if (myLand()) throw new Error("You already have land.");
    S.land = S.land || [];
    const cell = window.HSLand.nextCell(ISL.order);
    if (cell === undefined) throw new Error("The sea is full: no more land can rise.");
    const cx = cell % window.HSLand.SPAN_CELLS, cy = Math.floor(cell / window.HSLand.SPAN_CELLS);
    S.land.push([cx, cy, S.player.name, 0, 0]);
    window.HSLand.setLand(S.land);
    const [x, y] = window.HSLand.campSpot(cx, cy);
    S.land[S.land.length - 1][3] = x; S.land[S.land.length - 1][4] = y;
    window.HSLand.setLand(S.land);
    S.treasury[R.GOLD] += 50;
    const p = S.player;
    p.px = x; p.py = y + 1; p.path = [];
    setScene();
    celebrate(x, y);
    toast("🌊 Your land rose from the sea! Your camp is ready.");
    return [];
  },
  sleep() {
    const l = myLand(), now = Date.now(), p = S.player;
    if (!l) throw new Error("You have no land yet. Claim some first.");
    if (!nearPlayer(l.x, l.y, RULES.buildReach)) throw new Error("Go to your camp first.");
    if (p.sleptAt && now - p.sleptAt < SLEEP_COOLDOWN) throw new Error("You are not sleepy yet: try again in " + fmtDur(p.sleptAt + SLEEP_COOLDOWN - now) + ".");
    p.sleptAt = now;
    setStamina(staminaCap(), now); // sleep fills you up
    floatText(l.x, l.y, "😴 full");
    return [];
  },
  drink() {
    const now = Date.now(), p = S.player;
    if (!nearWater(Math.round(p.px), Math.round(p.py))) throw new Error("Stand next to water or a well to drink.");
    if (!thirsty()) throw new Error("You are not thirsty yet: try again in " + fmtDur(p.drankAt + DRINK_COOLDOWN - now) + ".");
    p.drankAt = now;
    setStamina(energyLeft(now) + DRINK_GAIN, now);
    floatText(Math.round(p.px), Math.round(p.py), "💧 +" + DRINK_GAIN);
    return [];
  },
  eat(food) {
    const now = Date.now(), p = S.player;
    const room = staminaCap() - energyLeft(now);
    if (room <= 0) throw new Error("You are not hungry.");
    food = Math.min(food, Math.ceil(room / FOOD_STAMINA), p.res[R.FOOD]);
    if (food <= 0) throw new Error("You have no food.");
    p.res[R.FOOD] -= food;
    setStamina(energyLeft(now) + food * FOOD_STAMINA, now);
    return [[R.FOOD, -food]];
  },
  plantTree(x, y) {
    if (!(S.player.saplings > 0)) throw new Error("You have no sapling. Chopping trees sometimes drops one.");
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to plant.");
    const land = window.HSLand.parcelAt(x, y);
    if (!land || land.owner !== S.player.name) throw new Error("You can only plant trees on your own land.");
    if (terrainAt(x, y) !== T.GRASS && terrainAt(x, y) !== T.FLOWERS) throw new Error("Trees go on grass.");
    if (land.x === x && land.y === y) throw new Error("Your camp stands there.");
    if ((window.HSBlocks && window.HSBlocks.solid(x, y)) || plotAt(x, y)) throw new Error("That tile is taken.");
    S.player.saplings--;
    S.planted[key(x, y)] = true;
    S.stumps[key(x, y)] = Date.now() + RULES.regrowSec * 1000;
    S.player.rep = (S.player.rep || 0) + 2;
    mmVer = -1;
    return [];
  },
  buyPlot(x, y) {
    const is = mustHome();
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to lay a plot.");
    const land = window.HSLand.parcelAt(x, y);
    if (!land || land.owner !== S.player.name) throw new Error("You can only lay plots on your own land.");
    if (terrainAt(x, y) !== T.GRASS && terrainAt(x, y) !== T.FLOWERS) throw new Error("Plots go on grass.");
    if (land.x === x && land.y === y) throw new Error("Your camp stands there.");
    if (window.HSBlocks && window.HSBlocks.solid(x, y)) throw new Error("There is a block there.");
    if (plotAt(x, y)) throw new Error("There is already a plot there.");
    if (is.plots.length >= maxPlots()) throw new Error("You have " + maxPlots() + " plots, your limit.");
    const cost = ISL.plotCosts[is.plots.length];
    if (S.player.res[R.GOLD] < cost) throw new Error("Your next plot costs " + cost + " gold.");
    S.player.res[R.GOLD] -= cost;
    is.plots.push({ x, y, crop: -1, planted: 0, readyAt: 0, watered: false, fertilized: false });
    return [[R.GOLD, -cost]];
  },
  plant(c, x, y) {
    const now = Date.now();
    const crop = D.crops[c];
    const is = mustHome();
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to plant.");
    const p = plotAt(x, y);
    if (!p) throw new Error("Buy a plot there first.");
    if (p.crop >= 0) throw new Error("Something is already growing there.");
    if (S.player.res[crop.seedRes] < crop.seedCost) throw new Error("Planting " + crop.name + " costs " + crop.seedCost + " " + RES_NAMES[crop.seedRes] + ".");
    S.player.res[crop.seedRes] -= crop.seedCost;
    let grow = crop.growSec * 1000;
    if (seasonAt(now) === 3) grow = grow * 3 / 2;
    const rain = currentWeather === 1;
    if (rain) grow = grow * 0.6;
    Object.assign(p, { crop: c, planted: now, readyAt: now + grow, watered: rain, fertilized: false });
    void is;
    return [[crop.seedRes, -crop.seedCost]];
  },
  water(x, y) {
    const now = Date.now();
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to water.");
    const p = plotAt(x, y);
    if (!p || p.crop < 0) throw new Error("Nothing is growing there.");
    if (p.watered) throw new Error("Already watered.");
    if (now >= p.readyAt) throw new Error("It is ripe: harvest it.");
    p.readyAt = now + (p.readyAt - now) * 0.6;
    p.watered = true;
    if (!S.home.plots.includes(p)) { S.player.res[R.GOLD] += 2; S.player.rep += 8; return [[R.GOLD, 2]]; }
    return [];
  },
  harvest(x, y) {
    const now = Date.now();
    const is = mustHome();
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to harvest.");
    const p = plotAt(x, y);
    if (!p || p.crop < 0) throw new Error("Nothing is growing there.");
    if (now < p.readyAt) throw new Error("Not ripe yet.");
    const c = D.crops[p.crop];
    let n = c.units + (p.watered ? 1 : 0) + (p.fertilized ? 1 : 0);
    const s = seasonAt(now);
    if (s === 1) n++; else if (s === 3) n--;
    n = Math.max(1, n);
    const cap = ISL.depotCap[is.depotLevel];
    if (stored(is) + n > cap) throw new Error("Your depot is full (" + cap + "). Sell, cook or upgrade it.");
    is.produce[p.crop] += n;
    S.player.rep += c.rep || 0;
    floatText(x, y, "+" + n + " " + c.name);
    Object.assign(p, { crop: -1, watered: false, fertilized: false });
    return [];
  },
  sell(c, qty) {
    const is = mustHome();
    qty = Math.min(qty, is.produce[c]);
    if (qty <= 0) throw new Error("Your depot has no " + D.crops[c].name + ".");
    is.produce[c] -= qty;
    const gold = qty * D.crops[c].gold;
    S.player.res[R.GOLD] += gold;
    return [[R.GOLD, gold]];
  },
  cook(c, qty) {
    const is = mustHome();
    qty = Math.min(qty, is.produce[c]);
    if (qty <= 0) throw new Error("Your depot has no " + D.crops[c].name + ".");
    is.produce[c] -= qty;
    const food = qty * D.crops[c].food;
    S.player.res[R.FOOD] += food;
    return [[R.FOOD, food]];
  },
  upgradeDepot() {
    const is = mustHome();
    if (is.depotLevel >= ISL.depotCap.length - 1) throw new Error("Your depot is as big as it gets.");
    const cost = ISL.depotUpgrade[is.depotLevel + 1];
    if (cost.some((v, r) => S.player.res[r] < v)) throw new Error("A bigger depot costs " + costText(cost) + ".");
    cost.forEach((v, r) => { S.player.res[r] -= v; });
    is.depotLevel++;
    return cost.map((v, r) => [r, -v]).filter(([, v]) => v);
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
      S.buildings.push({ kind: s.kind, x: s.x, y: s.y, ruin: s.ruin || 0 });
      celebrate(s.x, s.y);
      if (s.ruin && window.HSStory) { toast("🎉 " + window.HSStory.ruinPlace(s.ruin - 1) + " is restored!"); window.HSStory.unlock(s.ruin - 1, S.player.name); }
      else toast("🎉 " + D.kinds.names[s.kind] + " finished at " + s.x + "," + s.y + "!");
    }
    return [[r, -amount]];
  },
  chooseFate(choice) { return window.HSStory.chooseFate(choice); },
  propose(k, x, y) {
    valleyOnly();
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
function mustHome() {
  if (!atHome()) throw new Error(myLand() ? "Go to your own land first." : "You have no land yet. Claim some first.");
  return S.home;
}
function valleyOnly() {
  if (S.at) throw new Error("You are on an island. Sail back to the valley first.");
}
const costText = (cost) => cost.map((v, r) => v ? v + " " + RES_NAMES[r] : "").filter(Boolean).join(", ");
function nearTerrain(x, y, r, t) {
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (terrainAt(x + dx, y + dy) === t) return true;
  return false;
}
function run(name, ...args) {
  if (LIVE && window.HSChain.paused()) { toast("The village is paused by its admin. Try again soon.", true); return false; }
  if (LIVE && window.HSChain.agentPlaying()) { toast("An AI agent is playing for you. Press \"take back\" at the top to play yourself.", true); return false; }
  try {
    const got = Actions[name](...args);
    if (window.HS3D) window.HS3D.act(S.player, name, args);
    const onTile = ["chop", "mine", "water", "harvest", "plant", "buyPlot", "fertilize", "placeBlock", "placeSign", "breakBlock"].includes(name);
    const [ax, ay] = onTile ? args.slice(-2) : [S.player.px, S.player.py];
    got.filter(([, n]) => n > 0).forEach(([r, n], i) => floatText(ax, ay - i * 0.45, "+" + n, r));
    if (name === "chop" || name === "mine") burst(args[0], args[1], name === "chop" ? "#8a5a2b" : "#9e9e9e");
    if (window.HSSfx) {
      const sfxMap = { drink: "water", sleep: "celebrate", eat: "craft", chop: "chop", mine: "mine", forage: "chop", water: "water", harvest: "coin", sell: "coin", cook: "craft", buyPlot: "place", plant: "place", propose: "place", contribute: "place", upgradeDepot: "celebrate", craft: "craft", craftTool: "celebrate", deliverPart: "place", upgradeHouse: "celebrate", feed: "coin", swap: "coin", startFestival: "celebrate", fillOrder: "coin", visitMerchant: "coin", expandFarm: "celebrate", upgradeEnergy: "celebrate", fertilize: "water" };
      if (sfxMap[name]) window.HSSfx.play(sfxMap[name]);
    }
    if (LIVE) window.HSChain.send(name, args, got);
    save();
    return true;
  } catch (e) {
    if (window.HSSfx) window.HSSfx.play("err");
    toast(e.message, true);
    return false;
  }
}

// ---------------------------------------------------------------- effects
const fx = [];
function floatText(x, y, text, res) { fx.push({ kind: "text", x, y, text, res, t0: performance.now(), life: 1400 }); }
function burst(x, y, color) { for (let i = 0; i < 10; i++) fx.push({ kind: "chip", x: x + 0.5, y: y + 0.5, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 3 - 1, color, t0: performance.now(), life: 700 }); }
function celebrate(x, y) {
  if (window.HSSfx) window.HSSfx.play("celebrate");
  for (let i = 0; i < 40; i++) fx.push({ kind: "chip", x: x + 0.5, y: y + 0.2, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 6 - 2, color: ["#f2c14e", "#e91e63", "#5aa9ef", "#ffffff"][i % 4], t0: performance.now(), life: 1300 });
}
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
// The world is drawn small on a hidden canvas and blown up with hard edges, so houses, ground,
// trees and people all share one pixel grid. Text is held back and drawn sharp on top.
const screenCtx = canvas.getContext("2d");
const view = document.createElement("canvas"), viewCtx = view.getContext("2d");
let ctx = screenCtx, ZOOM = 3, VIEW = { w: 0, h: 0 };
let deferredText = [];
for (const m of ["fillText", "strokeText"]) {
  viewCtx[m] = function (text, x, y) {
    deferredText.push({ m, text, x, y, t: this.getTransform(), font: this.font, fill: this.fillStyle, stroke: this.strokeStyle, lw: this.lineWidth, align: this.textAlign, base: this.textBaseline, alpha: this.globalAlpha });
  };
}
const tpx = (n) => n / ZOOM;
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
  if (k === "p" && atHome()) openSeeds();
  if (k === "h") sail();
  if (k === "n") toggleNight();
  if (k === "i" && atHome()) openDepot();
  if (k === "l" && atHome()) startPlot();
  if (k === "c") openCreator(false);
  if (k === "u" && window.HSBody) window.HSBody.open();
  if (k === "t") { e.preventDefault(); openChat(); }
  if (k === "tab") { e.preventDefault(); openMenu(); }
  if (k === "e" || k === " ") actOnFacing();
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
addEventListener("blur", () => keys.clear()); // alt-tab must not leave a key held down
canvas.addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true; });
canvas.addEventListener("mouseleave", () => { mouse.inside = false; });
canvas.addEventListener("wheel", (e) => { zoomBy(e.deltaY < 0 ? 1 : -1); e.preventDefault(); }, { passive: false });
// Camera: turn the world a quarter at a time, and zoom in or out.
function zoomBy(d) { scale = Math.max(2, Math.min(9, scale + d)); }
function turnCam(d) {
  if (window.HSDeep && window.HSDeep.isActive()) return;
  ROT = (ROT + d + 4) % 4;
  toast(["Looking north-west", "Looking north-east", "Looking south-east", "Looking south-west"][ROT]);
}
addEventListener("keydown", (e) => {
  if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
  if (e.key === "[") turnCam(-1);
  else if (e.key === "]") turnCam(1);
  else if (e.key === "=" || e.key === "+") zoomBy(1);
  else if (e.key === "-" || e.key === "_") zoomBy(-1);
});
document.querySelectorAll("#camctl button").forEach((b) => {
  b.onclick = () => { const a = b.dataset.cam; if (a === "l") turnCam(-1); if (a === "r") turnCam(1); if (a === "in") zoomBy(1); if (a === "out") zoomBy(-1); };
});
let cam = { x: 0, y: 0, ts: 48 };
const tileFromEvent = (e) => pickTile(e.clientX, e.clientY);
canvas.addEventListener("click", (e) => { if (S.player) clickTile(...tileFromEvent(e)); });
canvas.addEventListener("contextmenu", (e) => { e.preventDefault(); if (S.player) walkTo(...tileFromEvent(e)); });
document.querySelectorAll("#bar button").forEach((b) => b.addEventListener("click", () => {
  const a = b.dataset.act;
  if (a === "deep" && window.HSDeep) window.HSDeep.toggle();
  if (a === "forage") run("forage");
  if (a === "build") openBuild();
  if (a === "plant") openSeeds();
  if (a === "sail") sail();
  if (a === "village") goVillage();
  if (a === "depot") openDepot();
  if (a === "plot") startPlot();
  if (a === "wardrobe") openCreator(false);
  if (a === "body" && window.HSBody) window.HSBody.open();
  if (a === "chat") openChat();
  if (a === "night") toggleNight();
  if (a === "sfx" && window.HSSfx) {
    const m = window.HSSfx.toggle();
    b.textContent = m ? "🔇" : "🔊";
    toast(m ? "Sound muted" : "8-bit sound on");
  }
}));
// One menu instead of a row of buttons: everything lives here, the screen stays clear.
const MENU = [
  ["craft", "⚒️", "Craft", "R"], ["build", "🏗️", "Build", "B"], ["town", "🏛️", "Village", "M"], ["ledger", "📜", "Ledger", "J"],
  ["depot", "🎒", "Bag", "I"], ["plant", "🌱", "Seeds", "P"], ["plot", "🟫", "Plot", "L"], ["sail", "⛵", "Home", "H"], ["village", "🏘️", "Village", ""],
  ["deep", "⛏️", "Mine", "X"], ["tasks", "📋", "Tasks", "Q"], ["leaders", "🏆", "Leaders", "K"], ["chat", "💬", "Say", "T"],
  ["wardrobe", "👕", "Look", "C"], ["body", "💪", "Body", "U"], ["forage", "🧺", "Forage", "F"], ["sfx", "🔊", "Sound", ""],
];
function openMenu() {
  if (!$("#modal").classList.contains("hidden")) { closeModal(); return; }
  openModal(`<h2>☰ Menu</h2><div class="menu-grid">${MENU.map(([a, i, l, k]) => `<button data-go="${a}"><span>${i}</span>${l}${k ? ` <kbd>${k}</kbd>` : ""}</button>`).join("")}</div><div class="actions"><button id="menu-close">Close</button></div>`);
  $("#menu-close").onclick = closeModal;
  document.querySelectorAll("[data-go]").forEach((b) => b.onclick = () => { closeModal(); const t = document.querySelector(`#bar [data-act="${b.dataset.go}"]`); if (t) t.click(); });
}
$("#menuBtn").onclick = openMenu;
function toggleNight() {
  nightOverride = nightOverride === null ? !isNightNow() : nightOverride ? false : null;
  toast(nightOverride === null ? "Back to real time (UTC)" : nightOverride ? "Night preview" : "Day preview");
}
const isNightNow = () => { const h = new Date().getUTCHours(); return h >= 18 || h < 6; };

// What clicking a tile would do, and from how far.
function intentFor(x, y) {
  const now = Date.now();
  const fight = window.HSNight && window.HSNight.intent(x, y);
  if (fight) return fight;
  const yard = window.HSBody && window.HSBody.intent(x, y);
  if (yard) return yard;
  const farm = farmIntent(x, y, now);
  if (farm) return farm;
  if (window.HSDeep && window.HSDeep.isEntrance(x, y)) return { label: "Climb down into the old mine", reach: 1, go: () => window.HSDeep.enter() };
  const told = window.HSStory && window.HSStory.intent(x, y);
  if (told) return told;
  const t = terrainAt(x, y);
  const site = siteAt(x, y), plot = plotAt(x, y);
  if (site) return { label: "Help build " + D.kinds.names[site.kind], reach: 99, go: () => openSite(site) };
  if (t === T.FOREST) return treeStage(x, y, now) === 2 ? { label: "Chop tree", reach: RULES.gatherReach, go: () => run("chop", x, y) } : { label: "Young tree, regrowing", reach: 0 };
  if (t === T.MOUNTAIN) return rockMined(x, y, now) ? { label: "Vein regenerating", reach: 0 } : { label: "Mine rock", reach: RULES.gatherReach, go: () => run("mine", x, y) };
  const b = buildingAt(x, y);
  if (b && b.kind === K.WELL) return thirsty() ? { label: "Drink from the well (+" + DRINK_GAIN + " stamina)", reach: 1, go: () => run("drink") } : { label: "Well · not thirsty yet", reach: 0 };
  if (b) return { label: b.kind === K.HOUSE && b.tier >= 1 ? "Stone Manor" : D.kinds.names[b.kind], reach: 0 };
  if (t === T.WATER && S.player && thirsty()) return { label: "Drink water (+" + DRINK_GAIN + " stamina)", reach: 1, go: () => run("drink") };
  return null;
}
// Plots and camps: yours to tend, a friend's to water.
function farmIntent(x, y, now) {
  const reach = RULES.buildReach, plot = plotAt(x, y);
  if (plot) {
    const mine = S.home.plots.includes(plot);
    if (plot.crop < 0) {
      const c = D.crops[selectedCrop];
      return mine ? { label: "Plant " + c.name + " (" + c.seedCost + " " + RES_NAMES[c.seedRes] + ")", reach, go: () => run("plant", selectedCrop, x, y) } : { label: "Empty plot", reach: 0 };
    }
    const c = D.crops[plot.crop];
    if (now >= plot.readyAt) return mine ? { label: "Harvest " + c.name, reach, go: () => run("harvest", x, y) } : { label: c.name + " (ripe)", reach: 0 };
    if (!plot.watered) return { label: "Water " + c.name + (mine ? "" : " (+2 gold)"), reach, go: () => run("water", x, y) };
    return { label: c.name + " · " + fmtDur(plot.readyAt - now) + " left 💧", reach: 0 };
  }
  const camp = campAt(x, y);
  if (camp) return camp.owner === (S.player && S.player.name) ? { label: "Your camp", reach, go: openCamp } : { label: camp.owner + "'s camp", reach: 0 };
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
  if (window.HSNight && window.HSNight.attack()) return;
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
function openCreator(first, keepName, keepLook) {
  const look = keepLook ? { ...keepLook } : S.player ? { ...S.player.look } : { skin: 0, hair: 0, hairColor: 0, shirt: 0, pants: 5, hat: 0, gloves: 0, tool: 1 };
  const rows = SLOTS.map(([slot, opt]) => `<div class="row"><label>${slot === "hairColor" ? "hair colour" : slot}</label><button data-s="${slot}" data-d="-1">◀</button><span class="val" id="v-${slot}"></span><button data-s="${slot}" data-d="1">▶</button></div>`).join("");
  openModal(`<h2>${first ? "🏡 Welcome to Hearthstead" : "👕 Your look"}</h2>
    <p>${first ? "An open world that every player builds together. Make your villager, then walk out into the valley." : "Fancy items cost gold or need a rank on chain; in demo mode you can try them all."}</p>
    ${first && LIVE ? `<p class="lhint">Arriving is one wallet approval: you join, and ${window.HSChain.fundGnot()} GNOT goes to a game key in this browser that pays the fees (about 0.02 GNOT per action). Press <b>end &amp; refund</b> any time to get the rest back.</p>` : ""}
    <div class="creator"><canvas id="preview" width="200" height="260"></canvas><div>${first ? '<div class="row"><label>name</label><input id="name" type="text" maxlength="16" placeholder="3-16 letters"></div>' : ""}${rows}</div></div>
    <div class="err" id="err"></div>
    <div class="actions">${first ? "" : '<button id="cancel">Cancel</button>'}<button id="ok">${first ? "Arrive ➜" : "Wear it"}</button></div>`);
  const draw = () => {
    for (const [slot, opt] of SLOTS) {
      const extra = PREMIUM[slot] && PREMIUM[slot][look[slot]] ? " ★" : "";
      $("#v-" + slot).textContent = D.avatar.options[opt][look[slot]] + extra;
    }
    who = { look: { ...look }, name: "preview", px: 0, py: 0 }; // a fresh body for the new look
  };
  // the villager turns slowly on the spot in 3D, or shows the old sprite until the models load
  let who = null;
  const spin = () => {
    const c = $("#preview");
    if (!c || !who) return;
    const pc = c.getContext("2d");
    pc.clearRect(0, 0, c.width, c.height);
    const a = performance.now() / 1600;
    const top = window.HS3D && window.HS3D.ready() ? window.HS3D.draw(pc, who, 100, 248, 430, { face: [Math.cos(a), Math.sin(a)] }) : null;
    if (top === null) { pc.imageSmoothingEnabled = false; pc.drawImage(avatarSprite(who.look, false, 0), 20, 50, 160, 160); }
    requestAnimationFrame(spin);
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
      closeModal(); // first, so the wallet-wait window that join opens stays up
      join(name, look);
      return;
    } else {
      S.player.look = look;
      if (LIVE) window.HSChain.setLook(look);
      save();
    }
    closeModal();
  };
  draw();
  spin();
  if (first && keepName) $("#name").value = keepName;
  if (first) setTimeout(() => $("#name").focus(), 50);
}
function join(name, look) {
  if (LIVE) { window.HSChain.join(name, look); return; }
  const spot = findPath(64, 64, (x, y) => (terrainAt(x, y) === T.GRASS) && !buildingAt(x, y) && dist(x, y, 64, 65) >= 3) || [];
  const [x, y] = spot.length ? spot[spot.length - 1] : [64, 64];
  S.player = { name, look, px: x, py: y, vx: x, vy: y, path: [], face: [0, 1], res: RULES.startBundle.slice(), iron: 4, parts: [0, 0, 0], tools: [0, 0, 0, 0], rep: 0, energyDay: -1, energyUsed: 0 };
  S.at = ""; S.home = newIsland(); S.home.owner = name; S.land = S.land || [];
  setScene();
  save();
  $("#hud").classList.remove("hidden");
  toast("Welcome, " + name + "! Tab opens the menu.");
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
  const items = D.crops.map((c, i) => `<button data-c="${i}">${c.name}${i === selectedCrop ? " ✓" : ""}<small>seed ${c.seedCost} ${RES_ICON[c.seedRes]} · ${fmtDur(c.growSec * 1000)} · gives ${c.units}+ (cook ${c.food} ${RES_ICON[R.FOOD]} or sell ${c.gold} ${RES_ICON[R.GOLD]} each)</small></button>`).join("");
  openModal(`<h2>🌱 Seeds</h2><p>Choose what to plant, then click one of your empty plots.</p><div class="grid">${items}</div><p>🌳 Saplings: <b>${S.player.saplings || 0}</b>. Chopping a tree sometimes drops one; a planted tree is fully grown in ${fmtDur(RULES.regrowSec * 1000)}.</p><div class="actions"><button id="cancel">Close</button><button id="tree"${S.player.saplings > 0 ? "" : " disabled"}>🌳 Plant a tree</button></div>`);
  $("#cancel").onclick = closeModal;
  $("#tree").onclick = () => { closeModal(); startTree(); };
  document.querySelectorAll(".grid button").forEach((b) => b.addEventListener("click", () => { selectedCrop = Number(b.dataset.c); closeModal(); }));
}
function openChat() {
  if (!S.player) return;
  openModal(`<h2>💬 Town Square</h2><p>Say something to everyone nearby. Your message pops a pixel speech bubble above your villager.</p>
    <div class="row"><label>message</label><input id="say-msg" type="text" maxlength="120" placeholder="Hello everyone!"></div>
    <div class="err" id="err"></div>
    <div class="actions"><button id="cancel">Cancel</button><button id="send-say">Say</button></div>`);
  $("#cancel").onclick = closeModal;
  const send = () => {
    // Same rule as the realm: plain ASCII, without < > " \ ` [ ] |
    const msg = $("#say-msg").value.replace(/[^ -~]|[<>"\\`\[\]|]/g, "").trim();
    if (!msg) { $("#err").textContent = "Write a short message in plain letters (no < > \" \\ ` [ ] |)."; return; }
    S.player.say = { text: msg, until: Date.now() + 8000 };
    if (!S.chat) S.chat = [];
    S.chat.push([S.player.name, msg, Date.now()]);
    if (S.chat.length > 20) S.chat.shift();
    if (window.HSSfx) window.HSSfx.play("say");
    if (window.HSPanels) window.HSPanels.renderChat();
    if (LIVE) window.HSChain.say(msg);
    closeModal();
  };
  $("#send-say").onclick = send;
  $("#say-msg").onkeydown = (e) => { if (e.key === "Enter") send(); };
  setTimeout(() => $("#say-msg").focus(), 50);
}
function sail() {
  if (!S.player) return;
  if (!myLand()) { openClaim(); return; }
  if (atHome()) { goVillage(); return; } // H at home takes you back to the village
  run("goHome");
}
// Back to the village square on foot (H takes you home; the minimap also walks you anywhere).
function goVillage() {
  if (!S.player) return;
  const [x, y] = (window.HSStory && window.HSStory.LEDGER_TILE) || [64, 66];
  if (dist(Math.round(S.player.px), Math.round(S.player.py), x, y) <= 3) { toast("You are in the village square."); return; }
  // Like H takes you home, this takes you straight to the square. On chain it
  // is a normal Walk, sent as soon as the realm's walking pace allows it
  // (at most 128 tiles in one go; farther away you walk part of the way).
  const far = dist(Math.round(S.player.px), Math.round(S.player.py), x, y);
  if (!LIVE || far <= 120) {
    S.player.px = x; S.player.py = y + 1; S.player.path = []; pending = null;
    toast("🏘️ Back in the village square.");
    if (window.HSSfx) window.HSSfx.play("door");
    if (LIVE && window.HSChain.reportSoon) window.HSChain.reportSoon();
    return;
  }
  const path = findPath(Math.round(S.player.px), Math.round(S.player.py), (px, py) => dist(px, py, x, y) <= 2, 20000);
  if (path) { S.player.path = path; pending = null; toast("Walking back to the village…"); return; }
  // Land that rose from the sea can sit across a channel: the ferry goes
  // straight over the water at walking pace. The realm's Walk only checks
  // where you arrive and how fast, so this is a normal move on chain.
  S.player.path = [[x, y]]; pending = null;
  toast("⛵ No road from here: the ferry takes you back to the village…");
}
function openClaim() {
  if (landClosed()) {
    openModal(`<h2>🌊 New land is closed for now</h2><p>The first pieces of land have already risen from the sea, and no more can be claimed on this realm for now. You can still farm and build in the shared valley, help the ruins, go down to Deephollow, and visit your neighbours' land.</p><div class="actions"><button id="cancel" class="accent">OK</button></div>`);
    $("#cancel").onclick = closeModal;
    return;
  }
  const price = ISL.price / 1e6;
  openModal(`<h2>🌊 Claim your land</h2><p>The island grows with its people. Claim land and a new ${ISL.cell}×${ISL.cell} piece of it rises from the sea, with grass, trees and hills of its own. It is yours to farm and build on, and your camp stands in the middle: a tent to sleep in and a chest for your harvest.</p>
    <p>Land costs <b>${price} GNOT</b>${LIVE ? ", paid from your wallet to the village. It also adds 50 gold to the town treasury." : ". In this demo it is free."}</p>
    <div class="actions"><button id="cancel">Not now</button><button id="claim" class="accent">Claim land</button></div>`);
  $("#cancel").onclick = closeModal;
  $("#claim").onclick = () => { closeModal(); if (LIVE) window.HSChain.claimLand(); else run("claimLand"); };
}
// Your camp: the tent, the chest and the harvest store.
function openCamp() {
  const c = chestState(), now = Date.now(), p = S.player;
  const sleepy = !p.sleptAt || now - p.sleptAt >= SLEEP_COOLDOWN;
  openModal(`<h2>🏕️ Your camp</h2><p>Stamina ${energyLeft(now)}/${staminaCap()}. It comes back by itself, faster when you sleep, and a little with every bite of food.</p>
    <div class="menu-grid">
      <button id="c-sleep" ${sleepy ? "" : "disabled"}><span>😴</span>Sleep${sleepy ? " · full" : "<br><small>in " + fmtDur(p.sleptAt + SLEEP_COOLDOWN - now) + "</small>"}</button>
      <button id="c-eat"><span>🍞</span>Eat</button>
      <button id="c-chest" ${c.ready ? "" : "disabled"}><span>🎁</span>${c.ready ? "Daily chest" : "Opened today"}</button>
      <button id="c-store"><span>📦</span>Harvest store</button>
    </div><div class="actions"><button id="cancel">Close</button></div>`);
  $("#cancel").onclick = closeModal;
  $("#c-sleep").onclick = () => { closeModal(); run("sleep"); };
  $("#c-eat").onclick = () => { closeModal(); run("eat", 10); };
  $("#c-chest").onclick = () => { closeModal(); openChest(); };
  $("#c-store").onclick = () => { closeModal(); openDepot(); };
}
// ---------------------------------------------------------------- daily chest
// The same roll as the realm's chestRoll (sha256 of who and the UTC day), so
// demo mode shows the kind of gifts the chain gives.
async function chestRoll(who, day, streak) {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hearthstead/chest/" + who + "/" + day)));
  const res = [0, 0, 0, 0];
  res[R.GOLD] = 2 + streak;
  let crop = -1, units = 0;
  switch (h[0] % 4) {
    case 0: res[R.WOOD] = 10 + 5 * streak; break;
    case 1: res[R.STONE] = 6 + 3 * streak; break;
    case 2: res[R.FOOD] = 10 + 5 * streak; break;
    default: crop = h[1] % D.crops.length; units = 2 + Math.floor(streak / 2);
  }
  if (streak === 7) { res[R.GOLD] += 15; res[R.WOOD] += 20; res[R.STONE] += 10; }
  const lucky = h[2] % 20 === 0;
  if (lucky) res[R.GOLD] += 20;
  return { res, crop, units, lucky };
}
// chestState: is today's chest ready, which streak day it is, and what the last one gave.
function chestState() {
  if (LIVE) return S.chest || { ready: false, streak: 1, last: "" };
  const p = S.player, today = dayOf(Date.now());
  const ready = p.chestDay !== today;
  const streak = ready ? (p.chestDay === today - 1 ? (p.chestStreak % 7) + 1 : 1) : p.chestStreak;
  return { ready, streak, last: p.lastChest || "" };
}
function showChest(streak, text) {
  const days = Array.from({ length: 7 }, (_, i) => `<span class="day${i < streak ? " got" : ""}">${i === 6 ? "★" : i + 1}</span>`).join("");
  openModal(`<h2>🎁 Day ${streak} chest</h2><div class="streak">${days}</div><p class="gift">${text}</p><p>Come back tomorrow to keep your streak. Day 7 is the big one.</p><div class="actions"><button id="cancel">Lovely!</button></div>`);
  $("#cancel").onclick = closeModal;
  celebrate(4, 2);
}
async function openChest() {
  const c = chestState(), p = S.player;
  const l = myLand();
  if (!l) { toast("You have no land yet. Claim some first.", true); return; }
  if (!c.ready) { toast("You already opened today's chest. It refills at 00:00 UTC.", true); return; }
  if (!nearPlayer(l.x, l.y, RULES.buildReach)) { toast("Walk up to your camp.", true); return; }
  if (LIVE) { window.HSChain.openChest(); return; }
  const today = dayOf(Date.now());
  const g = await chestRoll(p.name, today, c.streak);
  g.res.forEach((v, r) => { p.res[r] += v; });
  let text = costText(g.res);
  if (g.crop >= 0) {
    const is = S.home;
    if (stored(is) + g.units <= ISL.depotCap[is.depotLevel]) is.produce[g.crop] += g.units;
    else p.res[R.FOOD] += g.units * D.crops[g.crop].food;
    text += ", " + g.units + " " + D.crops[g.crop].name;
  }
  if (g.lucky) text += " (lucky!)";
  Object.assign(p, { chestDay: today, chestStreak: c.streak, lastChest: text });
  save();
  showChest(c.streak, text);
}
let placingPlot = false, placingTree = false;
function startTree() {
  if (!myLand()) { openClaim(); return; }
  if (!(S.player.saplings > 0)) { toast("You have no sapling. Chop trees: one in three drops one.", true); return; }
  placingTree = true; placingPlot = false;
  toast("Click grass on your land to plant a tree (" + S.player.saplings + " saplings). Esc to cancel.");
}
function startPlot() {
  if (!myLand()) { openClaim(); return; }
  if (!atHome()) { toast("Go to your own land to lay plots.", true); return; }
  const n = S.home.plots.length;
  if (n >= maxPlots()) { toast("You have " + maxPlots() + " plots, your limit.", true); return; }
  placingPlot = true;
  toast("Click grass on your land to lay a plot (" + ISL.plotCosts[n] + " gold). Esc to cancel.");
}
function openDepot() {
  if (!myLand()) { openClaim(); return; }
  const is = S.home, cap = ISL.depotCap[is.depotLevel];
  const rows = D.crops.map((c, i) => `<div class="row"><label>${c.name}</label><span class="val">${is.produce[i]}</span>${is.produce[i] ? `<button data-a="sell" data-c="${i}">sell all +${is.produce[i] * c.gold} ${RES_ICON[R.GOLD]}</button><button data-a="cook" data-c="${i}">cook all +${is.produce[i] * c.food} ${RES_ICON[R.FOOD]}</button>` : ""}</div>`).join("");
  const next = ISL.depotUpgrade[is.depotLevel + 1];
  const up = next ? `<p>Level ${is.depotLevel + 1} holds ${ISL.depotCap[is.depotLevel + 1]}: costs ${costText(next)}. <button id="upgrade">Upgrade</button></p>` : "<p>Your depot is as big as it gets.</p>";
  openModal(`<h2>📦 Depot ${stored(is)}/${cap}</h2><p>Harvests land here. Sell produce for gold or cook it into food.</p>${rows}${up}<div class="actions"><button id="cancel">Close</button></div>`);
  $("#cancel").onclick = closeModal;
  document.querySelectorAll(".card button[data-a]").forEach((b) => b.addEventListener("click", () => {
    if (run(b.dataset.a, Number(b.dataset.c), 9999)) openDepot();
  }));
  if ($("#upgrade")) $("#upgrade").onclick = () => { if (run("upgradeDepot")) openDepot(); };
}
function openSite(site) {
  const lines = site.need.map((need, r) => need ? `<div class="row"><label>${RES_ICON[r]} ${RES_NAMES[r]}</label><span class="val">${site.paid[r]}/${need}</span>${site.paid[r] < need ? `<button data-r="${r}" data-n="10">give 10</button><button data-r="${r}" data-n="9999">give all</button>` : "✅"}</div>` : "").join("");
  const head = site.ruin ? `<h2>🏚️ The ruin of ${window.HSStory.ruinPlace(site.ruin - 1)}</h2><p>A page of the Ledger is buried in this ruin. Restore it together and the page comes home, with the names of the top restorers written beside it forever. Anyone can chip in from anywhere.</p>` : `<h2>🏗️ ${D.kinds.names[site.kind]} at ${site.x},${site.y}</h2><p>Started by ${site.by}. Anyone can chip in from anywhere; the top builders get their names carved on it.</p>`;
  openModal(`${head}${lines}<div class="actions"><button id="cancel">Close</button></div>`);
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
  if (!p) { updateVillagers(dt); return; } // watching without a villager: the village still moves
  let kx = 0, ky = 0;
  if (keys.has("arrowleft") || keys.has("a")) kx -= 1;
  if (keys.has("arrowright") || keys.has("d")) kx += 1;
  if (keys.has("arrowup") || keys.has("w")) ky -= 1;
  if (keys.has("arrowdown") || keys.has("s")) ky += 1;
  // keys follow the screen: on the diamond grid "up" is one step back in both x and y
  const [mx, my] = unrotDir(kx + ky, ky - kx);
  p.moving = false;
  // While an AI agent holds the villager, the chain moves it: ask to take back
  // control instead of letting the player walk and snap back.
  if ((mx || my || p.path.length) && LIVE && window.HSChain.agentPlaying()) {
    keys.clear(); p.path = []; pending = null;
    window.HSChain.takeBack();
    return;
  }
  if (mx || my) {
    p.path = []; pending = null;
    const len = Math.hypot(mx, my);
    const step = moveSpeed() * dt / len;
    const nx = p.px + mx * step, ny = p.py + my * step;
    if (walkable(Math.round(nx), Math.round(p.py))) p.px = nx;
    if (walkable(Math.round(p.px), Math.round(ny))) p.py = ny;
    p.face = [Math.sign(mx), Math.sign(my)];
    p.moving = true;
  } else if (p.path && p.path.length) {
    const [tx, ty] = p.path[0];
    const dx = tx - p.px, dy = ty - p.py, d = Math.hypot(dx, dy);
    const step = moveSpeed() * dt;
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
  updateVillagers(dt);
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i];
    if (performance.now() - f.t0 > f.life) { fx.splice(i, 1); continue; }
    if (f.kind === "chip") { f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 9 * dt; }
  }
}

// villagers wander around the plaza
function updateVillagers(dt) {
  const now = Date.now();
  for (const n of S.npcs) {
    if ((n.at || "") !== (S.at || "")) continue;
    if (n.path.length) {
      const [tx, ty] = n.path[0];
      const dx = tx - n.px, dy = ty - n.py, d = Math.hypot(dx, dy), step = (n.path.length > 6 ? 4.5 : 2.2) * dt; // far behind: catch up
      if (d <= step) { n.px = tx; n.py = ty; n.path.shift(); } else { n.px += dx / d * step; n.py += dy / d * step; }
      n.moving = true;
    } else {
      n.moving = false;
      if (n.goal) {
        // a real player: walk to where the chain last saw them
        const [gx, gy] = n.goal;
        if (Math.round(n.px) !== gx || Math.round(n.py) !== gy) {
          // A few path searches per frame, so a crowded poll does not freeze the game.
          if (pathBudget <= 0) continue;
          pathBudget--;
          n.path = findPath(Math.round(n.px), Math.round(n.py), (x, y) => x === gx && y === gy, 800) || [];
          if (!n.path.length) {
            if (Math.hypot(gx - n.px, gy - n.py) < 20) n.path = [[gx, gy]]; // glide there
            else { n.px = gx; n.py = gy; }
          }
        }
        continue;
      }
      if (now > n.next) {
        if (window.npcWork && window.npcWork(n, now)) continue; // the founders have work to do (bots.js)
        n.next = now + 3000 + Math.random() * 6000;
        const gx = 63 + Math.floor(Math.random() * 7) - 3, gy = 65 + Math.floor(Math.random() * 7) - 3;
        if (walkable(gx, gy)) n.path = findPath(Math.round(n.px), Math.round(n.py), (x, y) => x === gx && y === gy, 400) || [];
        if (Math.random() < 0.15) n.say = n.keeper && window.HSBots ? { text: window.HSBots.keeperLine(), until: now + 5500 } : { text: ["Lovely day!", "Need more stone...", "The well is so close", "Anyone fishing?", "Hello!"][Math.floor(Math.random() * 5)], until: now + 3500 };
      }
    }
  }
}

// ---------------------------------------------------------------- drawing
// The valley is drawn as a 2.5D isometric diamond grid. The world itself stays
// a flat tile map; only the projection changes.
const ISO = { A: 30, ox: 0, oy: 0, ts: 48 };
// The camera can look at the world from four sides (Q / E turn it). World
// coordinates turn into "view" coordinates first; the view is then projected.
let ROT = 0;
const ROT_SPAN = 256;
function rotP(x, y) { return ROT === 1 ? [ROT_SPAN - y, x] : ROT === 2 ? [ROT_SPAN - x, ROT_SPAN - y] : ROT === 3 ? [y, ROT_SPAN - x] : [x, y]; }
function unrotP(vx, vy) { return ROT === 1 ? [vy, ROT_SPAN - vx] : ROT === 2 ? [ROT_SPAN - vx, ROT_SPAN - vy] : ROT === 3 ? [ROT_SPAN - vy, vx] : [vx, vy]; }
function rotDir(dx, dy) { return ROT === 1 ? [-dy, dx] : ROT === 2 ? [-dx, -dy] : ROT === 3 ? [dy, -dx] : [dx, dy]; }
function unrotDir(vx, vy) { return ROT === 1 ? [vy, -vx] : ROT === 2 ? [-vx, -vy] : ROT === 3 ? [-vy, vx] : [vx, vy]; }
// the world directions of a tile's two visible sides (left face, right face)
const frontL = () => unrotDir(0, 1), frontR = () => unrotDir(1, 0);
function isoV(vx, vy) { return [ISO.ox + (vx - vy) * ISO.A, ISO.oy + (vx + vy) * ISO.A / 2]; }
function isoPt(x, y) { const v = rotP(x, y); return isoV(v[0], v[1]); }
function isoTileV(mx, my) {
  const vx = (mx - ISO.ox) / ISO.A, vy = (my - ISO.oy) / (ISO.A / 2);
  return [Math.floor((vx + vy) / 2), Math.floor((vy - vx) / 2)];
}
function tileOfView(vx, vy) { const w = unrotP(vx + 0.5, vy + 0.5); return [Math.floor(w[0]), Math.floor(w[1])]; }
function isoTile(mx, my) { const v = isoTileV(mx, my); return tileOfView(v[0], v[1]); }
// the view-space corner (smallest x and y) of world tile (x, y)
function viewCorner(x, y) { const a = rotP(x, y), b = rotP(x + 1, y + 1); return [Math.min(a[0], b[0]), Math.min(a[1], b[1])]; }
// Things standing on a tile (houses, tents, benches) are drawn in the tile's own
// frame, so they always show their front to the camera.
let FRAME = null;
function setFrame(x, y) { const v = viewCorner(x, y); FRAME = [x, y, v[0], v[1]]; }
function objPt(wx, wy) { return FRAME ? isoV(FRAME[2] + wx - FRAME[0], FRAME[3] + wy - FRAME[1]) : isoPt(wx, wy); }
// A villager in 3D (villager3d.js) once the models have loaded; null until then.
function villager3d(v, cx, cy, ts, isPlayer, po) {
  if (!window.HS3D || !window.HS3D.ready()) return null;
  return window.HS3D.draw(ctx, v, cx, cy, ts, isPlayer ? { face: v.face, run: true, train: po ? po.kind : null } : null);
}
const faceFlip = (f) => { if (!f) return false; const v = rotDir(f[0], f[1]); return v[0] - v[1] < 0; };
// Top-left corner of a 16x16 sprite standing on a tile.
function isoTop(x, y) { const c = isoPt(x + 0.5, y + 0.5); return [Math.round(c[0] - ISO.ts / 2), Math.round(c[1] + ISO.A * 0.3 - ISO.ts)]; }
window.HSIso = { pt: isoPt, obj: (x, y) => objPt(x, y), tile: isoTile, top: isoTop, A: () => ISO.A, ground: (dy) => groundXf(dy), screen: () => screenXf(), faces: (...a) => isoFaces(...a), front: () => ({ L: frontL(), R: frontR() }) };
function groundXf(dy) {
  const s = 1 / ISO.ts, o = isoPt(0, 0), u = isoPt(1, 0), v = isoPt(0, 1);
  ctx.setTransform((u[0] - o[0]) * s, (u[1] - o[1]) * s, (v[0] - o[0]) * s, (v[1] - o[1]) * s, o[0], o[1] + (dy || 0));
}
function screenXf() { ctx.setTransform(1, 0, 0, 1, 0, 0); }
function poly(pts, color) {
  ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath(); ctx.fill();
}
// The two front faces of a tile whose top sits `top` px above the ground, `h` px tall.
function isoFaces(x, y, top, h, left, right, doLeft, doRight) {
  const [vx, vy] = viewCorner(x, y), L = isoV(vx, vy + 1), B = isoV(vx + 1, vy + 1), R = isoV(vx + 1, vy);
  if (doLeft) poly([[L[0], L[1] - top], [B[0], B[1] - top], [B[0], B[1] - top + h], [L[0], L[1] - top + h]], left);
  if (doRight) poly([[B[0], B[1] - top], [R[0], R[1] - top], [R[0], R[1] - top + h], [B[0], B[1] - top + h]], right);
}
// Mountains rise in rocky terraces: the further a tile is from the foot, the higher it stands.
const rockDepthCache = new Map();
function rockDepth(x, y) {
  const k = x * 4096 + y;
  if (rockDepthCache.has(k)) return rockDepthCache.get(k);
  let d = 6;
  for (let r = 1; r <= 5 && d === 6; r++)
    for (let dy = -r; dy <= r && d === 6; dy++) for (let dx = -r; dx <= r; dx++)
      if (terrainAt(x + dx, y + dy) !== T.MOUNTAIN) { d = r; break; }
  rockDepthCache.set(k, d);
  return d;
}
function rockHeight(x, y) { return Math.round(ISO.A * (0.6 + 0.42 * (rockDepth(x, y) - 1))); }
function rockFace(x, y, top, h, left, ROCK, night) {
  const [vx, vy] = viewCorner(x, y);
  const P = left ? [isoV(vx, vy + 1), isoV(vx + 1, vy + 1)] : [isoV(vx + 1, vy + 1), isoV(vx + 1, vy)];
  const [a, b] = P;
  poly([[a[0], a[1] - top], [b[0], b[1] - top], [b[0], b[1] - top + h], [a[0], a[1] - top + h]], left ? ROCK[1] : ROCK[2]);
  ctx.fillStyle = left ? ROCK[2] : (night ? "#33373c" : "#4f545b");
  const cracks = new Path2D(); // one fill for all the cracks on this face
  for (let z = 3; z < h - 1; z += 4) {
    const f = ((hash(x, y, z) % 5) + 2) / 10, w = 3 + hash(x, y, z + 7) % 4;
    const px0 = a[0] + (b[0] - a[0]) * f, py0 = a[1] + (b[1] - a[1]) * f - top + z;
    for (let i = 0; i < w; i++) cracks.rect(Math.round(px0 + i), Math.round(py0 + i * (b[1] - a[1]) / (b[0] - a[0])), 1, 1);
  }
  ctx.fill(cracks);
}
function diamond(x, y, stroke) {
  const a = isoPt(x, y), b = isoPt(x + 1, y), c = isoPt(x + 1, y + 1), d = isoPt(x, y + 1);
  ctx.strokeStyle = stroke; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.stroke();
}

// Buildings drawn as real isometric boxes with gable roofs instead of flat sprites.
// [wall, roof, body height, roof height] in units of the tile half-width.
const ISO_HOUSES = {
  [K.HOUSE]: ["#ead8b4", "#b5452f", 1.0, 0.75],
  [K.SAWMILL]: ["#a8743f", "#5d4a36", 0.9, 0.55],
  [K.TAVERN]: ["#9c6b3f", "#3f6e8c", 1.35, 0.8],
  [K.CHAPEL]: ["#f0ece0", "#7a3b3b", 1.5, 1.2],
  [K.TOWNHALL]: ["#cfc9bb", "#2f5d8a", 1.8, 1.0],
};
function mulHex(hex, k) {
  const n = parseInt(hex.slice(1), 16), c = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
  return "rgb(" + c(n >> 16) + "," + c((n >> 8) & 255) + "," + c(n & 255) + ")";
}
function drawIsoHouse(x, y, b, night, tMs) {
  const spec = ISO_HOUSES[b.kind], A = ISO.A, lit = night ? 0.55 : 1;
  const manor = b.kind === K.HOUSE && b.tier >= 1;
  const wall = spec[0], roof = manor ? "#6a4c8c" : spec[1];
  const zb = (manor ? spec[2] * 1.4 : spec[2]) * A, zr = spec[3] * A;
  const i = 0.06, x0 = x + i, x1 = x + 1 - i, y0 = y + i, y1 = y + 1 - i, ym = y + 0.5;
  const P = (wx, wy, z) => { const q = objPt(wx, wy); return [q[0], q[1] - z]; };
  const W = (k) => mulHex(wall, k * lit), R = (k) => mulHex(roof, k * lit);
  // body
  poly([P(x0, y1, 0), P(x1, y1, 0), P(x1, y1, zb), P(x0, y1, zb)], W(0.9));
  poly([P(x1, y1, 0), P(x1, y0, 0), P(x1, y0, zb), P(x1, y1, zb)], W(0.7));
  // door on the front face, windows on the side face
  const door = night ? "#3a2412" : "#5a3a1e", win = night ? "#ffd36b" : "#8fb8d8";
  poly([P(x0 + 0.3, y1, 0), P(x0 + 0.45, y1, 0), P(x0 + 0.45, y1, zb * 0.6), P(x0 + 0.3, y1, zb * 0.6)], door);
  for (const wy of [y0 + 0.15, y0 + 0.45]) poly([P(x1, wy + 0.18, zb * 0.35), P(x1, wy, zb * 0.35), P(x1, wy, zb * 0.7), P(x1, wy + 0.18, zb * 0.7)], win);
  poly([P(x0 + 0.55, y1, zb * 0.35), P(x0 + 0.65, y1, zb * 0.35), P(x0 + 0.65, y1, zb * 0.7), P(x0 + 0.55, y1, zb * 0.7)], win);
  // gable roof, ridge along x, with a small overhang
  const o = 0.06;
  poly([P(x0 - o, y0 - o, zb), P(x1 + o, y0 - o, zb), P(x1 + o, ym, zb + zr), P(x0 - o, ym, zb + zr)], R(0.75));
  poly([P(x1, y0, zb), P(x1, y1, zb), P(x1, ym, zb + zr)], W(0.62));
  poly([P(x0 - o, ym, zb + zr), P(x1 + o, ym, zb + zr), P(x1 + o, y1 + o, zb), P(x0 - o, y1 + o, zb)], R(1));
  ctx.strokeStyle = R(0.5); ctx.lineWidth = 1;
  const a = P(x0 - o, ym, zb + zr), c = P(x1 + o, ym, zb + zr);
  ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke();
  if (b.kind === K.CHAPEL) {
    // a small bell tower on the ridge
    const t = P(x0 + 0.2, ym, zb + zr);
    ctx.fillStyle = W(0.85); ctx.fillRect(t[0] - A * 0.08, t[1] - A * 0.45, A * 0.16, A * 0.45);
    poly([[t[0] - A * 0.12, t[1] - A * 0.45], [t[0] + A * 0.12, t[1] - A * 0.45], [t[0], t[1] - A * 0.8]], R(0.9));
  }
  if (b.kind === K.TOWNHALL) {
    const t = P(x1 - 0.1, ym, zb + zr);
    ctx.fillStyle = "#4e342e"; ctx.fillRect(t[0], t[1] - A * 0.7, 2, A * 0.7);
    ctx.fillStyle = "#f2c14e"; ctx.fillRect(t[0] + 2, t[1] - A * 0.7 + Math.round(Math.sin(tMs / 300) * 2), A * 0.3, A * 0.18);
  }
  // chimney
  if (b.kind === K.HOUSE || b.kind === K.TAVERN) {
    const c0 = P(x1 - 0.25, y0 + 0.25, zb + zr * 0.5);
    ctx.fillStyle = mulHex("#8a5a44", lit); ctx.fillRect(c0[0] - A * 0.06, c0[1] - A * 0.35, A * 0.12, A * 0.35);
    return [c0[0], c0[1] - A * 0.35];
  }
  return null;
}

// A box from (x0,y0) to (x1,y1) on the ground, z0..z1 px high: front, side and top faces.
function isoBox(x0, y0, x1, y1, z0, z1, color, lit, top) {
  const P = (wx, wy, z) => { const q = objPt(wx, wy); return [q[0], q[1] - z]; };
  poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], mulHex(color, 0.9 * lit));
  poly([P(x1, y1, z0), P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1)], mulHex(color, 0.7 * lit));
  poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], top || mulHex(color, 1.08 * lit));
}
// Windmill, well and statue as small 3D models. Returns true when it drew the building.
function drawIsoProp(x, y, b, night, tMs, pal, palKey) {
  const A = ISO.A, lit = night ? 0.55 : 1, ts = ISO.ts;
  const P = (wx, wy, z) => { const q = objPt(wx, wy); return [q[0], q[1] - z]; };
  if (b.kind === K.WINDMILL) {
    const zb = 1.7 * A;
    isoBox(x + 0.2, y + 0.2, x + 0.8, y + 0.8, 0, zb, "#e3d5b3", lit);
    const apex = P(x + 0.5, y + 0.5, zb + 0.8 * A);
    poly([P(x + 0.14, y + 0.86, zb), P(x + 0.86, y + 0.86, zb), apex], mulHex("#9a4430", lit));
    poly([P(x + 0.86, y + 0.86, zb), P(x + 0.86, y + 0.14, zb), apex], mulHex("#9a4430", 0.75 * lit));
    const door = P(x + 0.42, y + 0.8, 0);
    ctx.fillStyle = night ? "#3a2412" : "#5a3a1e"; ctx.fillRect(door[0] - A * 0.08, door[1] - A * 0.45, A * 0.16, A * 0.45);
    const hub = P(x + 0.5, y + 0.8, zb * 0.82);
    ctx.save(); ctx.translate(hub[0], hub[1]); ctx.rotate(tMs / 1300);
    ctx.drawImage(sprite("sails", pal, palKey), -ts * 0.7, -ts * 0.7, ts * 1.4, ts * 1.4);
    ctx.restore();
    return true;
  }
  if (b.kind === K.WELL) {
    isoBox(x + 0.25, y + 0.25, x + 0.75, y + 0.75, 0, 0.4 * A, "#9aa0a6", lit, night ? "#173a63" : "#2b6cb0");
    ctx.strokeStyle = mulHex("#6b4426", lit); ctx.lineWidth = Math.max(2, A * 0.06);
    for (const wx of [x + 0.3, x + 0.7]) { const a = P(wx, y + 0.5, 0.4 * A), c = P(wx, y + 0.5, 1.1 * A); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
    const r = mulHex("#8a3b2b", lit), r2 = mulHex("#8a3b2b", 0.75 * lit);
    poly([P(x + 0.2, y + 0.25, 1.05 * A), P(x + 0.8, y + 0.25, 1.05 * A), P(x + 0.8, y + 0.5, 1.35 * A), P(x + 0.2, y + 0.5, 1.35 * A)], r2);
    poly([P(x + 0.2, y + 0.5, 1.35 * A), P(x + 0.8, y + 0.5, 1.35 * A), P(x + 0.8, y + 0.75, 1.05 * A), P(x + 0.2, y + 0.75, 1.05 * A)], r);
    return true;
  }
  if (b.kind === K.STATUE) {
    const zp = 0.45 * A;
    isoBox(x + 0.2, y + 0.2, x + 0.8, y + 0.8, 0, zp, "#b8b2a6", lit);
    const [X, Y] = isoTop(x, y);
    ctx.drawImage(sprite("statue", pal, palKey), X, Y - zp - A * 0.2, ts, ts);
    return true;
  }
  return false;
}
// A ruin of the old village: roofless broken walls, rubble and moss, rising back as people restore it.
function drawIsoRuin(x, y, s, night, tMs) {
  const A = ISO.A, lit = night ? 0.55 : 1;
  const need = s.need.reduce((a, b) => a + b, 0), paid = s.paid.reduce((a, b) => a + b, 0);
  const prog = need ? Math.min(1, paid / need) : 0;
  const spec = ISO_HOUSES[s.kind] || (s.kind === K.WINDMILL ? ["#e3d5b3", "#9a4430", 1.7, 0.8] : ["#d8c8a8", "#8a5a32", 1.0, 0.6]);
  const zb = spec[2] * A, i = 0.06, x0 = x + i, x1 = x + 1 - i, y0 = y + i, y1 = y + 1 - i;
  const old = "#9a9480", h = zb * (0.7 + 0.3 * prog), base = h * (0.35 + 0.65 * prog);
  isoBox(x + 0.02, y + 0.72, x + 0.24, y + 0.94, 0, A * 0.14, "#7d8288", lit);
  isoBox(x + 0.8, y + 0.02, x + 0.97, y + 0.2, 0, A * 0.1, "#7d8288", lit);
  isoBox(x0, y0, x1, y1, 0, base, old, lit, mulHex("#3b2f25", lit));
  for (let k = 0; k < 4; k++) {
    const f = (hash(x * 7 + k, y, 31) % 100) / 100;
    const a0 = x0 + k * (x1 - x0) / 4, a1 = a0 + (x1 - x0) / 4;
    if (f > 0.2 || k === 0) isoBox(a0, y1 - 0.12, a1, y1, base, base + (h - base) * Math.max(f, 0.6), old, lit * 0.95);
    const g = (hash(x, y * 7 + k, 37) % 100) / 100, b0 = y0 + k * (y1 - y0) / 4;
    if (g > 0.2 || k === 3) isoBox(x1 - 0.12, b0, x1, b0 + (y1 - y0) / 4, base, base + (h - base) * Math.max(g, 0.6), old, lit * 0.9);
  }
  // a fallen roof beam and a broken window
  if (prog < 1) {
    ctx.strokeStyle = mulHex("#4a3322", lit); ctx.lineWidth = Math.max(3, A * 0.09);
    const b0 = isoPt(x0 + 0.1, y0 + 0.5), b1 = isoPt(x1 - 0.05, y0 + 0.3);
    ctx.beginPath(); ctx.moveTo(b0[0], b0[1] - base * 0.6); ctx.lineTo(b1[0], b1[1] - h * 1.05); ctx.stroke();
  }
  const P = (wx, wy, z) => { const q = objPt(wx, wy); return [q[0], q[1] - z]; };
  for (const [vx, vz] of [[0.2, 0.5], [0.55, 0.2], [0.75, 0.6]]) poly([P(x0 + vx, y1, base * vz), P(x0 + vx + 0.09, y1, base * vz), P(x0 + vx + 0.09, y1, base * vz + A * 0.3), P(x0 + vx, y1, base * vz + A * 0.3)], mulHex("#4f7a3a", lit));
  if (prog > 0) {
    ctx.strokeStyle = mulHex("#8a5a32", lit); ctx.lineWidth = Math.max(2, A * 0.05);
    for (const [wx, wy] of [[x0, y1], [x1, y1], [x1, y0]]) { const a = P(wx, wy, 0), c = P(wx, wy, zb * 1.05); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); }
  }
  const top = P(x + 0.5, y + 0.5, Math.max(h, zb * 0.5) + A * 0.45);
  if (prog > 0) {
    ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(top[0] - A * 0.45, top[1] + A * 0.2, A * 0.9, Math.max(4, A * 0.1));
    ctx.fillStyle = "#f2c14e"; ctx.fillRect(top[0] - A * 0.45, top[1] + A * 0.2, Math.floor(A * 0.9 * prog), Math.max(4, A * 0.1));
  }
  const bob = Math.sin(tMs / 500 + x) * 3;
  ctx.font = Math.round(A * 0.5) + "px serif"; ctx.textAlign = "center";
  ctx.fillText("📜", top[0], top[1] + bob);
  ctx.textAlign = "start";
}
// The progress bar (and a scroll over a ruin) above a 3D ruin or building site.
function siteMarks(top, prog, ruin, x, tMs) {
  const A = ISO.A, ty = top[1] - A * 0.35;
  if (prog > 0 || !ruin) {
    ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(top[0] - A * 0.45, ty, A * 0.9, Math.max(4, A * 0.1));
    ctx.fillStyle = "#f2c14e"; ctx.fillRect(top[0] - A * 0.45, ty, Math.floor(A * 0.9 * prog), Math.max(4, A * 0.1));
  }
  if (ruin) {
    ctx.font = Math.round(A * 0.5) + "px serif"; ctx.textAlign = "center";
    ctx.fillText("📜", top[0], ty - A * 0.15 + Math.sin(tMs / 500 + x) * 3);
    ctx.textAlign = "start";
  }
}
// A 4x4-tile overlay of light and dark grass blades (or sand grains), tinted by the palette below it.
const GROUND_PAT = {};
function groundPattern(sandy) {
  const k = sandy ? "s" : "g";
  if (GROUND_PAT[k]) return GROUND_PAT[k];
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d");
  let s = sandy ? 99 : 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < (sandy ? 2600 : 3400); i++) {
    const x = rnd() * 256, y = rnd() * 256, light = rnd() < 0.5;
    g.fillStyle = light ? "rgba(255,255,220," + (0.05 + rnd() * 0.1) + ")" : "rgba(0,20,0," + (0.05 + rnd() * 0.11) + ")";
    if (sandy) { g.fillRect(x, y, 1.3, 1.3); continue; }
    const len = 2 + rnd() * 4, lean = (rnd() - 0.5) * 2;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + lean, y - len); g.lineTo(x + 0.9, y); g.fill();
    // wrap the edges so the pattern tiles without seams
    if (x > 250 || y < 6) { g.beginPath(); g.moveTo(x - (x > 250 ? 256 : 0), y + (y < 6 ? 256 : 0)); g.lineTo(x - (x > 250 ? 256 : 0) + lean, y + (y < 6 ? 256 : 0) - len); g.lineTo(x - (x > 250 ? 256 : 0) + 0.9, y + (y < 6 ? 256 : 0)); g.fill(); }
  }
  return (GROUND_PAT[k] = ctx.createPattern(c, "repeat"));
}
// A camp: a canvas tent with its flap open, a small fire and the chest.
function drawCamp(x, y, camp, night, tMs) {
  const A = ISO.A, lit = night ? 0.6 : 1;
  const P = (wx, wy, z) => { const q = objPt(wx, wy); return [q[0], q[1] - z]; };
  const mine = S.player && camp.owner === S.player.name;
  const cloth = mine ? "#d9c7a0" : "#b9a98a", side = mulHex(cloth, 0.78 * lit), front = mulHex(cloth, lit);
  const x0 = x - 0.15, x1 = x + 0.75, y0 = y - 0.1, y1 = y + 0.8, h = A * 1.5, my = (y0 + y1) / 2;
  shadowTile(x, y);
  // back slope, front slope, then the triangle face with a dark doorway
  poly([P(x0, y0, 0), P(x1, y0, 0), P(x1, my, h), P(x0, my, h)], mulHex(cloth, 0.62 * lit));
  poly([P(x0, y1, 0), P(x1, y1, 0), P(x1, my, h), P(x0, my, h)], side);
  poly([P(x1, y0, 0), P(x1, y1, 0), P(x1, my, h)], front);
  poly([P(x1, my - 0.2, 0), P(x1, my + 0.2, 0), P(x1, my, h * 0.62)], mulHex("#2a1c12", lit));
  ctx.strokeStyle = mulHex("#8a6a3a", lit); ctx.lineWidth = 1;
  for (const e of [[x0, y0], [x0, y1], [x1, y0], [x1, y1]]) { const q = P(e[0], e[1], 0); ctx.fillStyle = mulHex("#5a3820", lit); ctx.fillRect(Math.round(q[0]) - 1, Math.round(q[1]) - 1, 2, 2); }
  ctx.strokeStyle = mulHex("#6b4426", lit); ctx.lineWidth = 1;
  const t0 = P(x0 - 0.04, my, h + 2), t1 = P(x1 + 0.04, my, h + 2);
  ctx.beginPath(); ctx.moveTo(t0[0], t0[1]); ctx.lineTo(t1[0], t1[1]); ctx.stroke();
  // fire in front of the tent
  const f = P(x + 1.15, y + 0.55, 0), k = Math.floor(tMs / 120) % 3;
  ctx.fillStyle = mulHex("#5a3820", lit); ctx.fillRect(Math.round(f[0] - 3), Math.round(f[1] - 1), 6, 2);
  ctx.fillStyle = "#e8812e"; ctx.fillRect(Math.round(f[0] - 2), Math.round(f[1] - 4 - (k === 1 ? 1 : 0)), 4, 3);
  ctx.fillStyle = "#ffd66b"; ctx.fillRect(Math.round(f[0] - 1), Math.round(f[1] - 5 - k), 2, 2);
  // the chest beside it
  const c = P(x - 0.1, y + 1.05, 0);
  const ready = mine && chestState().ready;
  ctx.drawImage(ready ? CHEST_IMG : CHEST_OPEN_IMG, Math.round(c[0] - 5), Math.round(c[1] - 8), 10, 10);
  if (ready) sparkle(Math.round(c[0] - 8), Math.round(c[1] - 16), tMs, "#fff59d");
}
function shadowTile(x, y) {
  const c = isoPt(x + 0.45, y + 0.5);
  ctx.fillStyle = "rgba(0,0,0,.2)";
  ctx.beginPath(); ctx.ellipse(c[0], c[1], ISO.A * 0.75, ISO.A * 0.37, 0, 0, 7); ctx.fill();
}
// The Ledger Stone in the square: a standing slab with glowing lines.
function drawLedgerStone(x, y, night, tMs) {
  const A = ISO.A, lit = night ? 0.6 : 1, h = A * 1.4;
  isoBox(x + 0.18, y + 0.28, x + 0.82, y + 0.72, 0, A * 0.2, "#7d8288", lit);
  isoBox(x + 0.3, y + 0.42, x + 0.7, y + 0.58, A * 0.2, h, "#9aa0a8", lit);
  const k = 0.55 + 0.35 * Math.sin(tMs / 500);
  const P = (wx, wy, z) => { const q = objPt(wx, wy); return [q[0], q[1] - z]; };
  for (let r = 0; r < 4; r++) {
    const z = A * 0.45 + r * A * 0.22;
    poly([P(x + 0.36, y + 0.58, z), P(x + 0.64, y + 0.58, z), P(x + 0.64, y + 0.58, z + A * 0.06), P(x + 0.36, y + 0.58, z + A * 0.06)], "rgba(255,214,107," + k + ")");
  }
}
// A building site: scaffolding posts with the walls rising as people chip in.
function drawIsoSite(x, y, s, night) {
  const A = ISO.A, lit = night ? 0.55 : 1;
  const need = s.need.reduce((a, b) => a + b, 0), paid = s.paid.reduce((a, b) => a + b, 0);
  const prog = need ? Math.min(1, paid / need) : 0;
  const spec = ISO_HOUSES[s.kind] || ["#d8c8a8", "#8a5a32", 1.0, 0.6];
  const zb = spec[2] * A, i = 0.06, x0 = x + i, x1 = x + 1 - i, y0 = y + i, y1 = y + 1 - i;
  const P = (wx, wy, z) => { const q = objPt(wx, wy); return [q[0], q[1] - z]; };
  ctx.strokeStyle = mulHex("#8a5a32", lit); ctx.lineWidth = Math.max(2, A * 0.05);
  const post = (wx, wy) => { const a = P(wx, wy, 0), c = P(wx, wy, zb * 1.1); ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(c[0], c[1]); ctx.stroke(); };
  post(x0, y0); post(x1, y0);
  if (prog > 0.02) isoBox(x0 + 0.04, y0 + 0.04, x1 - 0.04, y1 - 0.04, 0, zb * prog, spec[0], lit * 0.92);
  post(x0, y1); post(x1, y1);
  const beam = (a, b2) => { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b2[0], b2[1]); ctx.stroke(); };
  beam(P(x0, y1, zb * 1.1), P(x1, y1, zb * 1.1)); beam(P(x1, y1, zb * 1.1), P(x1, y0, zb * 1.1));
  beam(P(x0, y1, zb * 0.55), P(x1, y1, zb * 0.55)); beam(P(x1, y1, zb * 0.55), P(x1, y0, zb * 0.55));
  const top = P(x + 0.5, y + 0.5, zb * 1.1 + A * 0.25);
  ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(top[0] - A * 0.45, top[1], A * 0.9, Math.max(4, A * 0.1));
  ctx.fillStyle = "#f2c14e"; ctx.fillRect(top[0] - A * 0.45, top[1], Math.floor(A * 0.9 * prog), Math.max(4, A * 0.1));
}

// How tall the thing standing on a tile is, in px (0 = flat), for mouse picking.
function standHeight(x, y) {
  const A = ISO.A, ts = ISO.ts, t = terrainAt(x, y);
  const b = buildingAt(x, y), site = siteAt(x, y);
  if (b && b.kind !== K.BRIDGE && b.kind !== K.FIELD) {
    const h = ISO_HOUSES[b.kind];
    return h ? (h[2] + h[3]) * A : b.kind === K.WINDMILL ? 2.5 * A : ts * 0.9;
  }
  if (site) return ((ISO_HOUSES[site.kind] || [0, 0, 1])[2] * 1.1 + 0.3) * A;
  if (window.HSStory && !ISLE && x === window.HSStory.LEDGER_TILE[0] && y === window.HSStory.LEDGER_TILE[1]) return A * 1.4;
  if (t === T.MOUNTAIN) return rockHeight(x, y) + A * 0.3;
  if (t === T.FOREST) return treeStage(x, y, Date.now()) === 2 ? ts * 0.9 : ts * 0.5;
  if (window.HSBlocks && window.HSBlocks.solid && window.HSBlocks.solid(x, y)) return A;
  return 0;
}
// The tile under the mouse, letting tall things in front (trees, houses) catch the click.
function pickTile(mx, my) {
  mx /= ZOOM; my /= ZOOM;
  const bv = isoTileV(mx, my);
  let best = tileOfView(bv[0], bv[1]), bestD = -1e9;
  for (let k = 0; k <= 3; k++) for (const [dx, dy] of [[k, k], [k + 1, k], [k, k + 1]]) {
    const vx = bv[0] + dx, vy = bv[1] + dy, [x, y] = tileOfView(vx, vy), h = standHeight(x, y);
    if (!h) continue;
    const [cx, cy] = isoPt(x + 0.5, y + 0.5);
    if (Math.abs(mx - cx) <= ISO.A * 0.6 && my <= cy + ISO.A * 0.3 && my >= cy - h && vx + vy > bestD) { best = [x, y]; bestD = vx + vy; }
  }
  return best;
}

function render(tMs) {
  const W = canvas.clientWidth, H = canvas.clientHeight;
  if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
  // The world is drawn at full screen resolution (scale = the zoom level), so
  // the 3D villagers stay sharp; ZOOM = 1 means nothing is upscaled after.
  const zoomLevel = scale;
  ZOOM = 1;
  VIEW = { w: Math.ceil(W / ZOOM), h: Math.ceil(H / ZOOM) };
  if (view.width !== VIEW.w || view.height !== VIEW.h) { view.width = VIEW.w; view.height = VIEW.h; }
  deferredText = [];
  ctx = viewCtx; scale = zoomLevel;
  try {
    if (window.HSDeep && window.HSDeep.isActive()) window.HSDeep.drawScene(tMs);
    else { renderScene(tMs); if (window.HSGuide) window.HSGuide.draw(tMs); }
  }
  finally { scale = zoomLevel; ctx = screenCtx; }
  const g = screenCtx;
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.imageSmoothingEnabled = false;
  g.drawImage(view, 0, 0, VIEW.w * ZOOM, VIEW.h * ZOOM);
  for (const d of deferredText) {
    const t = d.t;
    g.setTransform(t.a * ZOOM, t.b * ZOOM, t.c * ZOOM, t.d * ZOOM, t.e * ZOOM, t.f * ZOOM);
    g.font = d.font; g.textAlign = d.align; g.textBaseline = d.base; g.globalAlpha = d.alpha;
    if (d.m === "fillText") { g.fillStyle = d.fill; g.fillText(d.text, d.x, d.y); }
    else { g.strokeStyle = d.stroke; g.lineWidth = d.lw; g.lineJoin = "round"; g.strokeText(d.text, d.x, d.y); }
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = 1;
}
function renderScene(tMs) {
  const now = Date.now();
  const cw = VIEW.w, ch = VIEW.h;
  screenXf();
  ctx.imageSmoothingEnabled = false;
  const season = seasonAt(now);
  const night = nightOverride === null ? isNightNow() : nightOverride;
  const pal = paletteFor(S.level, season, night);
  const palKey = S.level + "-" + season + "-" + night;
  const ts = TILE * scale, px = scale, A = Math.round(ts * 0.625);
  ISO.A = A; ISO.ts = ts;
  if (window.HSWorld3D) window.HSWorld3D.frame();
  if (window.HS3D && window.HS3D.frame) window.HS3D.frame();
  // An island fits on screen, so frame the whole island; the valley follows you.
  const focus = ISLE ? [(IW - 1) / 2, (IH - 1) / 2] : S.player ? [S.player.px, S.player.py] : [64 + Math.sin(tMs / 6000) * 4, 65 + Math.cos(tMs / 7000) * 3];
  const [fx0, fy0] = rotP(focus[0] + 0.5, focus[1] + 0.5);
  ISO.ox = Math.round(cw / 2 - (fx0 - fy0) * A);
  ISO.oy = Math.round(ch / 2 + ts * 0.3 - (fx0 + fy0) * A / 2);
  cam = { x: 0, y: 0, ts };
  const cs = [isoTile(0, 0), isoTile(cw, 0), isoTile(0, ch), isoTile(cw, ch)];
  const x0 = Math.min(...cs.map((c) => c[0])) - 2, x1 = Math.max(...cs.map((c) => c[0])) + 3;
  const y0 = Math.min(...cs.map((c) => c[1])) - 2, y1 = Math.max(...cs.map((c) => c[1])) + 3;
  const onScreen = (x, y) => {
    const c = isoPt(x + 0.5, y + 0.5);
    return c[0] > -ts * 1.5 && c[0] < cw + ts * 1.5 && c[1] > -ts * 0.6 && c[1] < ch + ts * 1.6;
  };

  let grass = GRASS[season], road = ROAD[S.level];
  if (night) { grass = grass.map(shade); road = road.map(shade); }
  const water = [pal.W, pal.w], sand = night ? [shade("#e8d59a"), shade("#cdb877")] : ["#e8d59a", "#cdb877"];
  const tone = (c) => night ? c.map(shade) : c;
  const DIRT = tone(["#8a5a32", "#6b4426"]), SANDSIDE = tone(["#c9a86a", "#a98a50"]);
  const ROCK = tone(["#a3a9b0", "#80868e", "#646a72"]);
  ctx.fillStyle = water[0];
  ctx.fillRect(0, 0, cw, ch);

  const structAt = (x, y) => { const b = buildingAt(x, y); return (b && b.kind !== K.BRIDGE) || !!siteAt(x, y); };
  const wet = (x, y) => terrainAt(x, y) === T.WATER && !(window.HSBlocks && window.HSBlocks.bridge(x, y)) && !buildingAt(x, y);
  const Hw = Math.round(A * 0.32), Hm = Math.round(A * 0.6);

  // water sits a step below the land
  groundXf(Hw);
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (terrainAt(x, y) !== T.WATER || !onScreen(x, y)) continue;
      const X = x * ts, Y = y * ts;
      const ph = Math.floor(tMs / 400 + hash(x, y, 9) % 4) % 4;
      ctx.fillStyle = water[1];
      ctx.fillRect(X + ((2 + ph) % 14) * px, Y + 4 * px, 4 * px, px);
      ctx.fillRect(X + ((9 + ph) % 12) * px, Y + 10 * px, 5 * px, px);
    }
  }

  // land tops, drawn flat through the projection so roads, plots and floors keep their art
  groundXf(0);
  // Grass and sand are gathered into a few paths and filled once each: one call
  // per colour instead of three per tile, which matters when zoomed out.
  {
    const base = { g: new Path2D(), s: new Path2D() }, patches = new Map();
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (!onScreen(x, y)) continue;
        const t = terrainAt(x, y);
        if (t === T.WATER || (ISLE && isleChar(x, y) === "J")) continue;
        const X = x * ts - 1, Y = y * ts - 1;
        base[t === T.SAND ? "s" : "g"].rect(X, Y, ts + 2, ts + 2);
        const lv = Math.round((Math.sin(x * 0.37 + y * 0.21) + Math.sin(x * 0.13 - y * 0.41) * 0.8) * 2.5);
        if (lv) { if (!patches.has(lv)) patches.set(lv, new Path2D()); patches.get(lv).rect(X, Y, ts + 2, ts + 2); }
      }
    }
    ctx.imageSmoothingEnabled = true;
    for (const [k, path] of [["g", base.g], ["s", base.s]]) {
      ctx.fillStyle = (k === "s" ? sand : grass)[0]; ctx.fill(path);
      const pat = groundPattern(k === "s");
      pat.setTransform(new DOMMatrix().scale(ts / 64));
      ctx.fillStyle = pat; ctx.fill(path);
    }
    for (const [lv, path] of patches) {
      ctx.fillStyle = lv > 0 ? "rgba(255,250,200," + (lv * 0.02).toFixed(3) + ")" : "rgba(0,30,10," + (-lv * 0.024).toFixed(3) + ")";
      ctx.fill(path);
    }
    ctx.imageSmoothingEnabled = false;
  }
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      if (!onScreen(x, y)) continue;
      const t = terrainAt(x, y), X = x * ts, Y = y * ts;
      if (t === T.WATER) {
        if (window.HSBlocks) window.HSBlocks.drawFloor(x, y, X, Y, ts, px, tMs, night);
        const b = buildingAt(x, y);
        if (b && b.kind === K.BRIDGE) ctx.drawImage(sprite(D.kinds.sprites[b.kind], pal, palKey), X, Y, ts, ts);
        continue;
      }
      if (ISLE && isleChar(x, y) === "J") { drawJetty(X, Y, px, night); continue; }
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
      const fb = buildingAt(x, y);
      if (fb && fb.kind === K.FIELD) ctx.drawImage(window.HSArt.soil(false, night), X, Y, ts, ts);
      const plot = plotAt(x, y);
      if (plot) ctx.drawImage(window.HSArt.soil(plot.watered && plot.crop >= 0, night), X, Y, ts, ts);
      if (window.HSBlocks) window.HSBlocks.drawFloor(x, y, X, Y, ts, px, tMs, night);
      if (window.HSBody) window.HSBody.drawFloor(x, y, X, Y, ts, px, night);
    }
  }
  screenXf();
  const home = myLand();
  if (home) {
    const C = window.HSLand.CELL, ax = home.cx * C, ay = home.cy * C;
    const pts = [isoPt(ax, ay), isoPt(ax + C, ay), isoPt(ax + C, ay + C), isoPt(ax, ay + C)];
    ctx.strokeStyle = "rgba(255,236,160,.55)"; ctx.lineWidth = 1; ctx.setLineDash([3, 3]);
    ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1])); ctx.closePath(); ctx.stroke();
    ctx.setLineDash([]);
  }

  // earth cliffs where land meets water
  const FL = frontL(), FR = frontR();
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const t = terrainAt(x, y);
      if (t === T.WATER || !onScreen(x, y)) continue;
      const dl = wet(x + FL[0], y + FL[1]), dr = wet(x + FR[0], y + FR[1]);
      if (!dl && !dr) continue;
      const c = t === T.SAND ? SANDSIDE : DIRT;
      isoFaces(x, y, 0, Hw, c[0], c[1], dl, dr);
    }
  }

  const p = S.player;
  if (p && mouse.inside) [mouse.tx, mouse.ty] = pickTile(mouse.x, mouse.y);

  // objects, back to front along the diagonals so nearer things overlap farther ones
  const people = [];
  if (p) people.push({ who: p, isPlayer: true });
  for (const n of S.npcs) if ((n.at || "") === (S.at || "")) people.push({ who: n });
  if (window.HSNight) people.push(...window.HSNight.people());
  const byDepth = new Map();
  for (const pp of people) {
    const v = rotP(pp.who.px + 0.5, pp.who.py + 0.5);
    pp.vd = v[0] + v[1] - 1; pp.vs = v[0] - v[1];
    const d = Math.round(pp.vd);
    if (!byDepth.has(d)) byDepth.set(d, []);
    byDepth.get(d).push(pp);
  }
  const shadow = (cx, cy, rx) => {
    ctx.fillStyle = "rgba(0,0,0,.2)";
    ctx.beginPath(); ctx.ellipse(cx, cy, rx, rx / 2, 0, 0, 7); ctx.fill();
  };
  const hidden = new Set();
  const vcs = [isoTileV(0, 0), isoTileV(cw, 0), isoTileV(0, ch), isoTileV(cw, ch)];
  const vx0 = Math.min(...vcs.map((c) => c[0])) - 2, vx1 = Math.max(...vcs.map((c) => c[0])) + 3;
  const vy0 = Math.min(...vcs.map((c) => c[1])) - 2, vy1 = Math.max(...vcs.map((c) => c[1])) + 3;
  for (let d = vx0 + vy0; d <= vx1 + vy1; d++) {
    for (let vx = Math.max(vx0, d - vy1); vx <= Math.min(vx1, d - vy0); vx++) {
      const vy = d - vx, [x, y] = tileOfView(vx, vy);
      if (!onScreen(x, y)) continue;
      setFrame(x, y);
      const t = terrainAt(x, y);
      const [X, Y] = isoTop(x, y), [cx, cy] = isoPt(x + 0.5, y + 0.5);
      if (t === T.FOREST) {
        let st = treeStage(x, y, now);
        if (st === 0 && S.planted[key(x, y)]) st = 1; // a planted tree starts as a sapling, not a stump
        const sway = st === 2 && (hash(x, y, 5) + Math.floor(tMs / 700)) % 7 === 0 ? px : 0;
        const w3 = window.HSWorld3D && window.HSWorld3D.ready() && st > 0; // 3D trees (world3d.js) bring their own shadow
        if (st === 2 && !w3) shadow(cx, cy, A * 0.55);
        const tc = window.HSArt.tree(x, y, st, season, night), jx = (hash(x, y, 11) % 3) - 1, jy = (hash(x, y, 13) % 3) - 1;
        // trees standing in front of a villager turn see-through so nobody gets lost in the forest
        const behind = people.filter((pp) => d > pp.vd && d - pp.vd < 5 && Math.abs((vx - vy) - pp.vs) < 2.6);
        behind.forEach((pp) => hidden.add(pp));
        if (behind.length) ctx.globalAlpha = behind.some((pp) => pp.isPlayer) ? 0.28 : 0.45;
        if (!(w3 && window.HSWorld3D.tree(ctx, x, y, st, cx + jx * 0.3 * px, cy + jy * 0.3 * px, ROT, A, night))) ctx.drawImage(tc, Math.round(cx - tc.width / 2 + sway + jx), Math.round(cy - tc.height + 2 + jy));
        ctx.globalAlpha = 1;
        if (landmarkAt(x, y) === L.OAK && st === 2) sparkle(X, Y, tMs, "#f2c14e");
      } else if (t === T.MOUNTAIN) {
        const H = rockHeight(x, y), d = rockDepth(x, y);
        const snowy = d >= 6 || (season === 3 && d >= 3);
        const mossy = !snowy && d <= 2 && season !== 3 && hash(x, y, 23) % 3 === 0;
        groundXf(-H);
        ctx.fillStyle = snowy ? (night ? "#8f9aa3" : "#e9eef2") : mossy ? (night ? "#3d5233" : "#6f8f4e") : ROCK[1]; ctx.fillRect(x * ts - 1, y * ts - 1, ts + 2, ts + 2);
        const hh = hash(x, y, 21);
        ctx.fillStyle = snowy ? (night ? "#6f7a83" : "#c4d0d8") : ROCK[0];
        const specks = new Path2D();
        for (let i = 0; i < 4; i++) specks.rect(x * ts + ((hh >> (i * 5)) % 12) + 1, y * ts + ((hh >> (i * 5 + 2)) % 12) + 1, 3, 2);
        ctx.fill(specks);
        ctx.fillStyle = night ? "#2a2e33" : "#53585f";
        if (hh % 3 === 0) ctx.fillRect(x * ts + 4 + hh % 6, y * ts + 6 + (hh >> 3) % 5, 4, 1);
        screenXf();
        const lx = x + FL[0], ly = y + FL[1], rx = x + FR[0], ry = y + FR[1];
        const hl = terrainAt(lx, ly) === T.MOUNTAIN ? rockHeight(lx, ly) : 0, hr = terrainAt(rx, ry) === T.MOUNTAIN ? rockHeight(rx, ry) : 0;
        if (hl < H) rockFace(x, y, H, H - hl, true, ROCK, night);
        if (hr < H) rockFace(x, y, H, H - hr, false, ROCK, night);
        const top = isoPt(x + 0.5, y + 0.5);
        if (rockMined(x, y, now)) { ctx.fillStyle = "rgba(0,0,0,.35)"; ctx.fillRect(Math.round(top[0] - 3), Math.round(top[1] - H - 1), 6, 3); }
        const hr3 = hash(x, y, 41);
        if (!snowy && hr3 % 5 === 0 && window.HSWorld3D && window.HSWorld3D.ready()) window.HSWorld3D.deco(ctx, "r", hr3 % 12, top[0] + ((hr3 >> 4) % 5 - 2) * px, top[1] - H + A * 0.1, ROT, A, night);
        if (landmarkAt(x, y) === L.GOLD) sparkle(Math.round(top[0] - 8), Math.round(top[1] - H - 10), tMs, "#f2c14e");
      } else if (t === T.FLOWERS && !(window.HSBody && window.HSBody.onYard(x, y))) {
        const hf = hash(x, y, 43);
        if (!(season !== 3 && window.HSWorld3D && window.HSWorld3D.ready() && window.HSWorld3D.deco(ctx, "f", hf % 9, cx + ((hf >> 5) % 5 - 2) * px, cy, ROT, A, night))) ctx.drawImage(sprite("flowers", pal, palKey), X, Y, ts, ts);
      }
      if (window.HSBody) window.HSBody.drawProp(x, y, night);
      const plot = plotAt(x, y);
      if (plot && plot.crop >= 0) {
        const total = plot.readyAt - plot.planted, el = now - plot.planted;
        const stage = now >= plot.readyAt ? 2 : el * 2 >= total ? 1 : 0;
        const im = window.HSArt.plant(stage, D.crops[plot.crop].sprite, night);
        for (const [fx, fy] of [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) {
          const q = isoPt(x + fx, y + fy);
          ctx.drawImage(im, Math.round(q[0] - im.width / 2), Math.round(q[1] - im.height + 1));
        }
        if (now >= plot.readyAt) sparkle(X, Y, tMs, "#fff59d");
      }
      if (window.HSBlocks) window.HSBlocks.drawTile(x, y, X, Y, ts, px, tMs, night);
      const b = buildingAt(x, y);
      const camp = campAt(x, y);
      if (camp) drawCamp(x, y, camp, night, tMs);
      if (window.HSDeep && window.HSDeep.isEntrance(x, y)) window.HSDeep.drawEntrance(x, y, night, tMs);
      if (b && b.depot) { shadow(cx, cy, A * 0.55); ctx.drawImage(DEPOT_IMG, X, Y, ts, ts); }
      else if (b && b.chest) {
        const ready = atHome() && chestState().ready;
        ctx.drawImage(ready ? CHEST_IMG : CHEST_OPEN_IMG, X, Y + (ready ? Math.floor(tMs / 500) % 2 * px : 0), ts, ts);
        if (ready) { sparkle(X, Y, tMs, "#fff59d"); sparkle(X + 4 * px, Y + 3 * px, tMs + 700, "#f2c14e"); }
      } else if (b && b.kind !== K.BRIDGE) {
        const h3d = window.HSWorld3D && window.HSWorld3D.ready() && window.HSWorld3D.has(b.kind);
        if (b.kind !== K.FIELD && !h3d) shadow(cx, cy, A * 0.7);
        if (b.kind === K.FIELD) {
          const im = window.HSArt.plant(season === 3 ? 0 : season === 2 ? 2 : 1, "wheat", night);
          for (const [fx, fy] of [[0.3, 0.3], [0.7, 0.3], [0.3, 0.7], [0.7, 0.7]]) { const q = isoPt(x + fx, y + fy); ctx.drawImage(im, Math.round(q[0] - im.width / 2), Math.round(q[1] - im.height + 1)); }
        } else if (drawIsoProp(x, y, b, night, tMs, pal, palKey)) { /* drawn */ } else if (ISO_HOUSES[b.kind]) {
          // like trees, a house in front of someone turns see-through
          const behindH = people.filter((pp) => d > pp.vd && d - pp.vd < 4 && Math.abs((vx - vy) - pp.vs) < 2.2);
          behindH.forEach((pp) => hidden.add(pp));
          if (behindH.length) ctx.globalAlpha = behindH.some((pp) => pp.isPlayer) ? 0.35 : 0.55;
          const h3 = h3d ? window.HSWorld3D.house(ctx, b.kind, b.tier, cx, cy, ROT, A, night) : false;
          const chim = h3 ? (Array.isArray(h3) ? h3 : null) : drawIsoHouse(x, y, b, night, tMs);
          ctx.globalAlpha = 1;
          if (chim) smoke(chim[0], chim[1], tMs + hash(x, y, 1) % 3000);
        } else ctx.drawImage(sprite(b.kind === K.HOUSE && b.tier >= 1 ? "manor" : D.kinds.sprites[b.kind], pal, palKey), X, Y, ts, ts);
        if (b.kind === K.WINDMILL) {
          ctx.save();
          ctx.translate(X + 8 * px, Y + 5 * px);
          ctx.rotate(tMs / 1300);
          ctx.drawImage(sprite("sails", pal, palKey), -8 * px, -8 * px, ts, ts);
          ctx.restore();
        }

      }
      const s = siteAt(x, y);
      if (s) {
        const need = s.need.reduce((a, b) => a + b, 0), prog = need ? Math.min(1, s.paid.reduce((a, b) => a + b, 0) / need) : 0;
        const top = window.HSWorld3D && window.HSWorld3D.ready() && window.HSWorld3D.site(ctx, !!s.ruin, prog, x, y, cx, cy, ROT, A, night);
        if (top) siteMarks(top, prog, !!s.ruin, x, tMs);
        else { shadow(cx, cy, A * 0.6); if (s.ruin) drawIsoRuin(x, y, s, night, tMs); else drawIsoSite(x, y, s, night); }
      }
      if (window.HSStory && !b && !s && x === window.HSStory.LEDGER_TILE[0] && y === window.HSStory.LEDGER_TILE[1] && !ISLE) { shadow(cx, cy, A * 0.5); drawLedgerStone(x, y, night, tMs); }
      if (b && b.ruin && window.HSStory && window.HSStory.unread(b.ruin - 1)) {
        ctx.font = Math.round(A * 0.6) + "px serif"; ctx.textAlign = "center";
        ctx.fillText("📜", cx, cy - standHeight(x, y) - A * 0.3 + Math.sin(tMs / 400) * 4);
        ctx.textAlign = "start";
      }
    }
    const here = byDepth.get(d);
    if (!here) continue;
    for (const pp of here) {
      if (pp.draw) { pp.draw(tMs); continue; }
      const v = pp.who;
      const po = pp.isPlayer && window.HSBody ? window.HSBody.pose(tMs) : null;
      const frame = po ? po.frame : v.moving ? 1 + Math.floor(tMs / 140) % 2 : 0;
      const bob = po ? po.dy * px : v.moving ? 0 : (Math.floor(tMs / 800) % 2) * px;
      const [cx, cy] = isoPt(v.px + 0.5, v.py + 0.5);
      if (!pp.isPlayer && offView(cx, cy, ts)) continue; // off screen: skip the work
      let X = Math.round(cx - ts / 2), Y = Math.round(cy + A * 0.3 - ts) - 2 * px - bob;
      shadow(cx, cy + A * 0.12, (window.HS3D && window.HS3D.ready() ? 2.4 : 4) * px);
      const top3d = villager3d(v, cx, cy + A * 0.12, ts, pp.isPlayer, po);
      if (top3d !== null) Y = top3d;
      else {
        const img = avatarSprite(v.look, night, frame, toolTierOf(v), v.worn);
        if (faceFlip(v.face)) { ctx.save(); ctx.translate(X + ts, Y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, ts, ts); ctx.restore(); } else ctx.drawImage(img, X, Y, ts, ts);
        if (po && po.extra) po.extra(cx, Y, px);
      }
      pp.tag = [(v.keeper ? "⚙️ " : v.ai || (!LIVE && !pp.isPlayer && NPC_NAMES.indexOf(v.name) % 3 === 1) ? "🤖 " : "") + v.name, cx, Y - 2, pp.isPlayer];
      nameTag(...pp.tag);
      if (v.say && now < v.say.until) bubble(v.say.text, cx, Y - 14);
    }
  }

  FRAME = null;
  // anyone behind trees shows through them
  for (const pp of hidden) {
    const v = pp.who;
    if (pp.draw) { ctx.globalAlpha = 0.6; pp.draw(tMs); ctx.globalAlpha = 1; continue; }
    const [cx, cy] = isoPt(v.px + 0.5, v.py + 0.5);
    if (!pp.isPlayer && offView(cx, cy, ts)) continue;
    const X = Math.round(cx - ts / 2);
    let Y = Math.round(cy + A * 0.3 - ts) - 2 * px;
    ctx.globalAlpha = pp.isPlayer ? 0.7 : 0.5;
    const top3d = villager3d(v, cx, cy + A * 0.12, ts, pp.isPlayer, null);
    if (top3d !== null) Y = top3d;
    else {
      const img = avatarSprite(v.look, night, v.moving ? 1 + Math.floor(tMs / 140) % 2 : 0, toolTierOf(v), v.worn);
      if (faceFlip(v.face)) { ctx.save(); ctx.translate(X + ts, Y); ctx.scale(-1, 1); ctx.drawImage(img, 0, 0, ts, ts); ctx.restore(); } else ctx.drawImage(img, X, Y, ts, ts);
    }
    ctx.globalAlpha = 1;
    if (pp.tag) nameTag(...pp.tag); // the same label in the same place, so it does not double
  }

  // effects
  if (window.HSNight) window.HSNight.drawFx();
  for (const f of fx) {
    const a = 1 - (performance.now() - f.t0) / f.life;
    if (f.kind === "chip") {
      if (f.bx === undefined) { f.bx = f.x; f.by = f.y; }
      const [bx, by] = isoPt(f.bx, f.by);
      ctx.globalAlpha = a; ctx.fillStyle = f.color;
      ctx.fillRect(bx + (f.x - f.bx) * A, by - A * 0.6 + (f.y - f.by) * A, px * 1.5, px * 1.5);
    }
    if (f.kind === "text") {
      ctx.globalAlpha = Math.min(1, a * 2);
      const rise = (1 - a) * 24 * px / 3;
      const [tx, ty0] = isoPt(f.x + 0.5, f.y + 0.5), ty = ty0 - ts * 0.8 - rise;
      outlined(f.text, tx - 6 * px, ty, 14 + scale * 2, "#fff59d");
      if (f.res !== undefined) ctx.drawImage(RES_IMG[f.res], tx + 2 * px, ty - 10 - 2 * px, 8 * px, 8 * px);
    }
    ctx.globalAlpha = 1;
  }

  // weather, festival fireworks and dynamic night light pools
  if (currentWeather === 1) rain(cw, ch, tMs);
  if (currentWeather === 2) snow(cw, ch, tMs);
  if (!ISLE && S.town && S.town.festivalEnd > now) drawFireworks(cw, ch, tMs);
  if (night) {
    if (window.HSBlocks && window.HSBlocks.drawNightLight) window.HSBlocks.drawNightLight(ctx, cw, ch, null, null, ts, px, x0, y0, x1, y1, tMs, night);
    else { ctx.fillStyle = "rgba(10,16,48,.18)"; ctx.fillRect(0, 0, cw, ch); }
  }

  // cursor highlight + ghost block preview on top
  if (p && mouse.inside && $("#modal").classList.contains("hidden")) {
    let label, ok = true;
    let drewGhost = false;
    if (placing >= 0) {
      label = "Build " + D.kinds.names[placing] + " here";
      ok = nearPlayer(mouse.tx, mouse.ty, RULES.buildReach);
      // a see-through preview of the building on the chosen tile
      ctx.globalAlpha = ok ? 0.6 : 0.3;
      const ghost = { kind: placing };
      if (ISO_HOUSES[placing]) drawIsoHouse(mouse.tx, mouse.ty, ghost, night, tMs);
      else if (!drawIsoProp(mouse.tx, mouse.ty, ghost, night, tMs, pal, palKey)) { const [gx, gy] = isoTop(mouse.tx, mouse.ty); ctx.drawImage(sprite(D.kinds.sprites[placing], pal, palKey), gx, gy, ts, ts); }
      ctx.globalAlpha = 1;
    } else if (placingTree) {
      label = "Plant a tree here (" + (S.player.saplings || 0) + " saplings)";
      const lp = window.HSLand.parcelAt(mouse.tx, mouse.ty), tt = terrainAt(mouse.tx, mouse.ty);
      ok = nearPlayer(mouse.tx, mouse.ty, RULES.buildReach) && !!lp && lp.owner === S.player.name && (tt === T.GRASS || tt === T.FLOWERS) && !plotAt(mouse.tx, mouse.ty) && !campAt(mouse.tx, mouse.ty);
    } else if (placingPlot) {
      label = "Lay a plot here (" + ISL.plotCosts[S.home.plots.length] + " gold)";
      const lp = window.HSLand.parcelAt(mouse.tx, mouse.ty), tt = terrainAt(mouse.tx, mouse.ty);
      ok = nearPlayer(mouse.tx, mouse.ty, RULES.buildReach) && !!lp && lp.owner === S.player.name && (tt === T.GRASS || tt === T.FLOWERS) && !plotAt(mouse.tx, mouse.ty) && !campAt(mouse.tx, mouse.ty);
    } else {
      if (window.HSBlocks && window.HSBlocks.drawGhost) {
        groundXf(0);
        drewGhost = window.HSBlocks.drawGhost(ctx, mouse.tx, mouse.ty, mouse.tx * ts, mouse.ty * ts, ts, px, tMs, night);
        screenXf();
      }
      const it = intentFor(mouse.tx, mouse.ty);
      label = it ? it.label : inWorld(mouse.tx, mouse.ty) ? (walkable(mouse.tx, mouse.ty) ? "Walk here" : D.world.terrainNames[terrainAt(mouse.tx, mouse.ty)]) : "";
      ok = !it || !it.go || it.reach >= 99 || nearPlayer(mouse.tx, mouse.ty, it.reach) || !!it.reach;
      const lm = landmarkAt(mouse.tx, mouse.ty);
      if (lm) label += " · ✨ " + D.world.landmarkNames[lm];
    }
    if (!drewGhost) diamond(mouse.tx, mouse.ty, ok ? "rgba(255,245,157,.95)" : "rgba(255,138,128,.95)");
    const tip = $("#tip");
    if (label) { tip.textContent = label + "  (" + mouse.tx + "," + mouse.ty + ")"; tip.style.left = mouse.x + 16 + "px"; tip.style.top = mouse.y + 12 + "px"; tip.classList.remove("hidden"); } else tip.classList.add("hidden");
  } else $("#tip").classList.add("hidden");
}
// The depot on your island, and the jetty where boats tie up.
const DEPOT_IMG = bitmap([
  "................",
  "......RRRR......",
  "....RRrrrrRR....",
  "..RRrrrrrrrrRR..",
  ".RrrrrrrrrrrrrR.",
  "RRRRRRRRRRRRRRRR",
  ".BwwwwwwwwwwwwB.",
  ".BwBBBBBBBBBBwB.",
  ".BwBkkkkkkkkBwB.",
  ".BwBkBkkkkBkBwB.",
  ".BwBkkBkkBkkBwB.",
  ".BwBkkkBBkkkBwB.",
  ".BwBkkBkkBkkBwB.",
  ".BwBkBkkkkBkBwB.",
  ".BBBBBBBBBBBBBB.",
  "................",
], { R: "#8e2b20", r: "#c0392b", B: "#4e342e", w: "#a0703c", k: "#c08a50" });
const CHEST_COLORS = { B: "#3e2412", w: "#8a5a2b", k: "#b07a3e", G: "#f2c14e", m: "#ffe082", M: "#c99a2e" };
const CHEST_IMG = bitmap([
  "................", "................", "................", "...BBBBBBBBBB...",
  "..BwwwwwwwwwwB..", "..BwkkkkkkkkwB..", "..BwkkkkkkkkwB..", "..BBBBBBBBBBBB..",
  "..BwwwwGGwwwwB..", "..BwkkkGGkkkwB..", "..BwkkkkkkkkwB..", "..BwkkkkkkkkwB..",
  "..BBBBBBBBBBBB..", "................", "................", "................",
], CHEST_COLORS);
const CHEST_OPEN_IMG = bitmap([
  "................", "...BBBBBBBBBB...", "..BwwwwwwwwwwB..", "..BwkkkkkkkkwB..",
  "..BBBBBBBBBBBB..", "..BMmMMmMMmMMB..", "..BBBBBBBBBBBB..", "..BwwwwwwwwwwB..",
  "..BwkkkkkkkkwB..", "..BwkkkkkkkkwB..", "..BwkkkkkkkkwB..", "..BwkkkkkkkkwB..",
  "..BBBBBBBBBBBB..", "................", "................", "................",
], CHEST_COLORS);
function drawJetty(X, Y, px, night) {
  ctx.fillStyle = night ? shade("#8a5a2b") : "#8a5a2b";
  ctx.fillRect(X + 3 * px, Y, 10 * px, 16 * px);
  ctx.fillStyle = night ? shade("#5d3a1a") : "#5d3a1a";
  for (let i = 0; i < 4; i++) ctx.fillRect(X + 3 * px, Y + (i * 4 + 3) * px, 10 * px, px);
  ctx.fillRect(X + 2 * px, Y + 12 * px, 2 * px, 4 * px); ctx.fillRect(X + 12 * px, Y + 12 * px, 2 * px, 4 * px);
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
  ctx.font = tpx(size) + "px " + PIXEL_FONT;
  ctx.textAlign = "center";
  ctx.lineWidth = tpx(4); ctx.strokeStyle = "rgba(0,0,0,.75)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color; ctx.fillText(text, x, y);
}
function nameTag(name, x, y, mine) { outlined(name, x, y, 15, mine ? "#fff59d" : "#ffffff"); }
const PIXEL_FONT = "\"Pixelify Sans\", ui-monospace, monospace";
function bubble(text, x, y) {
  // wrap long lines (a Keeper remembering something) into a few short rows
  ctx.font = tpx(15) + "px " + PIXEL_FONT;
  const lines = [];
  for (const word of text.split(" ")) {
    const last = lines[lines.length - 1];
    if (last && ctx.measureText(last + " " + word).width < tpx(260)) lines[lines.length - 1] = last + " " + word; else lines.push(word);
  }
  const lh = tpx(17), w = Math.max(...lines.map((l) => ctx.measureText(l).width)) + tpx(14), h = lines.length * lh + tpx(7);
  ctx.fillStyle = "#fffdf5"; ctx.strokeStyle = "#2b2b2b"; ctx.lineWidth = 1;
  ctx.fillRect(x - w / 2, y - 4 - h, w, h); ctx.strokeRect(x - w / 2, y - 4 - h, w, h);
  ctx.fillStyle = "#2b2b2b"; ctx.textAlign = "center";
  lines.forEach((l, i) => ctx.fillText(l, x, y - 4 - h + lh * (i + 1)));
  ctx.textAlign = "start";
}
function rain(cw, ch, t) {
  ctx.fillStyle = "rgba(29,53,80,.15)"; ctx.fillRect(0, 0, cw, ch);
  ctx.fillStyle = "rgba(207,227,255,.7)";
  ctx.fillStyle = "rgba(207,227,255,.45)";
  const n = Math.round(cw * ch / 900), drops = new Path2D();
  for (let i = 0; i < n; i++) {
    const x = (i * 97 + Math.floor(t / 40)) % cw, y = ((i * 53) + t * (0.12 + (i % 3) * 0.04)) % ch;
    drops.rect(Math.floor(x), Math.floor(y), 1, 3);
  }
  ctx.fill(drops);
}
function drawFireworks(cw, ch, t) {
  const colors = ["#ffeb3b", "#ff5252", "#40c4ff", "#69f0ae", "#ea80fc"];
  for (let i = 0; i < 4; i++) {
    const cycle = (t / 1800 + i * 0.27) % 1;
    const bx = ((i * 293 + Math.floor(t / 1800 + i * 0.27) * 137) % Math.max(200, cw - 160)) + 80;
    const by = 70 + ((i * 97 + Math.floor(t / 1800 + i * 0.27) * 53) % Math.max(100, Math.floor(ch * 0.35)));
    const col = colors[(i + Math.floor(t / 1800)) % colors.length];
    ctx.fillStyle = col;
    ctx.globalAlpha = Math.max(0, 1 - cycle * 1.15);
    for (let p = 0; p < 12; p++) {
      const ang = (p / 12) * Math.PI * 2;
      const rad = cycle * 48;
      ctx.fillRect(bx + Math.cos(ang) * rad, by + Math.sin(ang) * rad + cycle * cycle * 18, 3, 3);
    }
  }
  ctx.globalAlpha = 1;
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
// The minimap shows all risen land, shrinking as the world grows.
const mmBase = document.createElement("canvas");
let mmVer = -1, mmK = 1;
function mmRebuild() {
  const v = window.HSLand.version();
  if (v === mmVer) return;
  mmVer = v;
  const b = window.HSLand.bounds(), n = Math.max(b.w, b.h);
  mmBase.width = n; mmBase.height = n; mmK = mm.width / n;
  const g = mmBase.getContext("2d");
  g.fillStyle = MM_COLORS[T.WATER]; g.fillRect(0, 0, n, n);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const t = terrainAt(x, y); if (t !== T.WATER) { g.fillStyle = MM_COLORS[t]; g.fillRect(x, y, 1, 1); } }
  for (const c of window.HSLand.camps()) { g.fillStyle = S.player && c.owner === S.player.name ? "#ffeb3b" : "#ff9e80"; g.fillRect(c.x - 1, c.y - 1, 3, 3); }
}
mm.addEventListener("click", (e) => {
  const r = mm.getBoundingClientRect();
  walkTo(Math.floor((e.clientX - r.left) / r.width * mm.width / mmK), Math.floor((e.clientY - r.top) / r.height * mm.height / mmK));
});
let hudTick = 0;
function updateHUD(tMs) {
  if (!S.player || tMs - hudTick < 150) return;
  hudTick = tMs;
  const p = S.player, now = Date.now();
  const e = energyLeft(now);
  $("#res").innerHTML = RES_ICON.map((ic, i) => `<span class="r" title="${RES_NAMES[i]}">${ic} ${p.res[i]}</span>`).join("") + `<span class="r" title="iron">⚙️ ${p.iron}</span><span class="stamina" title="Stamina for chopping, mining and foraging. Eat or sleep at your camp to restore it."><i style="width:${Math.round(100 * e / staminaCap())}%"></i><b>⚡ ${e}/${staminaCap()}</b></span>` + (window.HSNight ? window.HSNight.hearts() : "");
  const season = seasonAt(now), left = RULES.seasonSec * 1000 - (now % (RULES.seasonSec * 1000));
  const d = new Date(now);
  $("#clock").innerHTML = `<b>${LEVEL_NAMES[S.level]}</b> · 👥 ${population()}<br>${SEASONS[season]} (${fmtDur(left)} left) · ${["☀️ clear", "🌧️ rain", "❄️ snow"][currentWeather]}<br>${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")} UTC`;
  const rx = Math.round(p.px), ry = Math.round(p.py);
  $("#hint").innerHTML = `📍 ${rx},${ry} ${D.world.terrainNames[terrainAt(rx, ry)]} · <kbd>WASD</kbd> walk · <kbd>H</kbd> ${atHome() ? "village" : "home"} · click the map to go there · <kbd>1-9</kbd> build · wheel zoom`;
  if (ISLE) {
    const is = ISLE, cap = ISL.depotCap[is.depotLevel];
    $("#hint").innerHTML = `🏝️ ${atHome() ? "Your island" : S.at + "'s island"} · 📍 ${rx},${ry} · 📦 ${stored(is)}/${cap} · ${is.plots.length}/${maxPlots()} plots · <kbd>H</kbd> sail · click to act`;
    return;
  }
  mmRebuild();
  mmCtx.imageSmoothingEnabled = false;
  mmCtx.setTransform(1, 0, 0, 1, 0, 0);
  mmCtx.clearRect(0, 0, mm.width, mm.height);
  mmCtx.drawImage(mmBase, 0, 0, mm.width, mm.height);
  mmCtx.setTransform(mmK, 0, 0, mmK, 0, 0);
  if (S.vblocks) { mmCtx.fillStyle = "#e8c97a"; for (const b of S.vblocks) mmCtx.fillRect(b[0], b[1], 1, 1); }
  for (const b of S.buildings) { mmCtx.fillStyle = "#c0392b"; mmCtx.fillRect(b.x - 1, b.y - 1, 2, 2); }
  for (const s of S.sites) { mmCtx.fillStyle = "#f2c14e"; mmCtx.fillRect(s.x - 1, s.y - 1, 2, 2); }
  if (S.town && S.town.merchant) { mmCtx.fillStyle = "#ea80fc"; mmCtx.fillRect(S.town.merchant[0] - 1, S.town.merchant[1] - 1, 2, 2); }
  mmCtx.fillStyle = "#ffffff"; mmCtx.fillRect(rx - 1.5, ry - 1.5, 3, 3);
  const vw = canvas.width / (TILE * scale), vh = canvas.height / (TILE * scale);
  mmCtx.strokeStyle = "#ffeb3b"; mmCtx.lineWidth = 1;
  mmCtx.strokeRect(p.px - vw / 2, p.py - vh / 2, vw, vh);
  mmCtx.setTransform(1, 0, 0, 1, 0, 0);
}

// placing a building: click handler wraps clickTile
const baseClick = clickTile;
// Walk within reach of a tile first, then do the action there.
function reachThen(x, y, reach, go) {
  if (nearPlayer(x, y, reach)) { go(); return; }
  const path = findPath(Math.round(S.player.px), Math.round(S.player.py), (px, py) => dist(px, py, x, y) <= reach - 1 && walkable(px, py));
  if (!path) { toast("You cannot find a way there.", true); return; }
  S.player.path = path;
  pending = { x, y, go };
}
clickTile = function (x, y) {
  if (placingTree) {
    reachThen(x, y, RULES.buildReach, () => { if (run("plantTree", x, y) && !(S.player.saplings > 0)) placingTree = false; });
    return;
  }
  if (placingPlot) {
    reachThen(x, y, RULES.buildReach, () => { if (run("buyPlot", x, y)) placingPlot = false; });
    return;
  }
  if (placing >= 0) {
    const k = placing;
    reachThen(x, y, RULES.buildReach, () => { if (run("propose", k, x, y)) { placing = -1; toast(D.kinds.names[k] + " site opened. Click it to chip in."); } });
    return;
  }
  baseClick(x, y);
};
addEventListener("keydown", (e) => {
  if (e.key === "Escape" && placing >= 0) { placing = -1; toast("Building cancelled."); }
  if (e.key === "Escape" && placingPlot) { placingPlot = false; toast("Plot cancelled."); }
  if (e.key === "Escape" && placingTree) { placingTree = false; toast("Planting cancelled."); }
});

// ---------------------------------------------------------------- loop
async function refreshWeather() { currentWeather = await weatherFor(Date.now()); }
refreshWeather();
setInterval(refreshWeather, 60000);
setInterval(save, 5000);
// One bad frame must never stop the game: the next frame is always asked for,
// and the error is logged once per kind instead of every frame.
const frameErrors = new Set();
function frame(tMs) {
  requestAnimationFrame(frame);
  try { stepFrame(tMs); } catch (e) {
    const k = String(e && e.message);
    if (!frameErrors.has(k)) { frameErrors.add(k); console.error(e); }
  }
  hideLoading(); // even if a frame failed, so the loading screen cannot stick
}
let pathBudget = 6;
const offView = (cx, cy, ts) => cx < -2 * ts || cx > VIEW.w + 2 * ts || cy < -ts || cy > VIEW.h + 3 * ts;
function stepFrame(tMs) {
  pathBudget = 6;
  // Fixed small steps keep movement correct even when frames arrive slowly.
  let dt = Math.min(1, (tMs - last) / 1000);
  last = tMs;
  if (window.HSDeep && window.HSDeep.isActive()) {
    while (dt > 0) { const step = Math.min(0.05, dt); window.HSDeep.update(step); dt -= step; }
    render(tMs);
  } else {
    while (dt > 0) { const step = Math.min(0.05, dt); update(step); if (window.HSNight) window.HSNight.update(step); dt -= step; }
    if (window.HSBody) window.HSBody.tick();
    render(tMs);
    updateHUD(tMs);
  }
}
// The loading screen stays until the 3D models are in and every sprite on screen
// has been drawn once (or 20 s pass, in case WebGL is missing).
const loadStart = performance.now();
function hideLoading() {
  const el = $("#loading");
  if (!el || el.classList.contains("done")) return;
  const W = window.HSWorld3D, V = window.HS3D;
  const ok = W && V && W.ready() && V.ready() && W.settled();
  if (!ok && performance.now() - loadStart < 20000) return;
  if (W && W.loaded) W.loaded();
  el.classList.add("done");
  setTimeout(() => el.remove(), 500);
}
setScene();
if (LIVE) window.HSChain.start();
else if (S.player) $("#hud").classList.remove("hidden"); else openCreator(true);
requestAnimationFrame(frame);
