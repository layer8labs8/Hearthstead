// Unified Item, Foreground Tile, Background Wall, Tool, Recipe, and
// Procedural 16x16 Pixel-Art Sprite Atlas (mirrors r/hearthstead/items.gno 1:1).

export const T = {
  AIR: 0, GRASS: 1, DIRT: 2, SAND: 3, STONE: 4, SLATE: 5,
  LOG: 6, LEAVES: 7, PLANKS: 8, COBBLE: 9, BRICK: 10,
  COAL_ORE: 11, IRON_ORE: 12, GOLD_ORE: 13, CRYSTAL_ORE: 14,
  TORCH: 15, CAMPFIRE: 16, DOOR_CLOSED: 17, DOOR_OPEN: 18,
  GLASS: 19, LADDER: 20, WORKBENCH: 21, FURNACE: 22, SIGN: 23,
  WATER: 24, BUSH: 25, BEDROCK: 26,
};

export const W = {
  NONE: 0, DIRT: 1, STONE: 2, TIMBER: 3, STONE_BRICK: 4,
};

export const IT = {
  ...T,
  WALL_TIMBER: 30, WALL_STONE: 31, STICK: 32, COAL: 33,
  IRON_ORE_ITEM: 34, IRON_INGOT: 35, GOLD_ORE_ITEM: 36, GOLD_INGOT: 37,
  CRYSTAL: 38, BERRIES: 39, STEW: 40,
  WOOD_PICK: 41, STONE_PICK: 42, IRON_PICK: 43, GOLD_PICK: 44,
  WOOD_AXE: 45, STONE_AXE: 46, IRON_AXE: 47, GOLD_AXE: 48,
  WOOD_SWORD: 49, STONE_SWORD: 50, IRON_SWORD: 51, GOLD_SWORD: 52,
  IRON_ARMOR: 53, GOLD_ARMOR: 54,
};

export const TILE_SPEC = {
  [T.AIR]:         { name: "Air", solid: false, hard: 0, minTier: 0, drop: 0, qty: 0, light: 0, chip: "#fff" },
  [T.GRASS]:       { name: "Grass", solid: true, hard: 0.35, minTier: 0, drop: T.DIRT, qty: 1, light: 0, chip: "#57a639" },
  [T.DIRT]:        { name: "Dirt", solid: true, hard: 0.30, minTier: 0, drop: T.DIRT, qty: 1, light: 0, place: true, chip: "#7b4e2b" },
  [T.SAND]:        { name: "Sand", solid: true, hard: 0.26, minTier: 0, drop: T.SAND, qty: 1, light: 0, place: true, chip: "#e2cb8b" },
  [T.STONE]:       { name: "Stone", solid: true, hard: 0.80, minTier: 1, drop: T.COBBLE, qty: 1, light: 0, chip: "#78808a", pick: true },
  [T.SLATE]:       { name: "Deep Slate", solid: true, hard: 1.15, minTier: 2, drop: T.COBBLE, qty: 1, light: 0, chip: "#4e5561", pick: true },
  [T.LOG]:         { name: "Timber", solid: true, hard: 0.55, minTier: 0, drop: T.LOG, qty: 1, light: 0, place: true, chip: "#6b4322", axe: true },
  [T.LEAVES]:      { name: "Leaves", solid: false, hard: 0.14, minTier: 0, drop: 0, qty: 0, light: 0, chip: "#2d7d32" },
  [T.PLANKS]:      { name: "Planks", solid: true, hard: 0.40, minTier: 0, drop: T.PLANKS, qty: 1, light: 0, place: true, chip: "#b88248", axe: true },
  [T.COBBLE]:      { name: "Cobblestone", solid: true, hard: 0.68, minTier: 1, drop: T.COBBLE, qty: 1, light: 0, place: true, chip: "#8c939e", pick: true },
  [T.BRICK]:       { name: "Brick", solid: true, hard: 0.78, minTier: 1, drop: T.BRICK, qty: 1, light: 0, place: true, chip: "#b24c3d", pick: true },
  [T.COAL_ORE]:    { name: "Coal Ore", solid: true, hard: 0.90, minTier: 1, drop: IT.COAL, qty: 2, light: 0, chip: "#2b2f36", pick: true },
  [T.IRON_ORE]:    { name: "Iron Ore", solid: true, hard: 1.25, minTier: 2, drop: IT.IRON_ORE_ITEM, qty: 1, light: 0, chip: "#d8b48a", pick: true },
  [T.GOLD_ORE]:    { name: "Gold Ore", solid: true, hard: 1.50, minTier: 3, drop: IT.GOLD_ORE_ITEM, qty: 1, light: 0, chip: "#f2c14e", pick: true },
  [T.CRYSTAL_ORE]: { name: "Hearthstone", solid: true, hard: 1.85, minTier: 3, drop: IT.CRYSTAL, qty: 1, light: 13, chip: "#26c6da", pick: true },
  [T.TORCH]:       { name: "Torch", solid: false, hard: 0.10, minTier: 0, drop: T.TORCH, qty: 1, light: 14, place: true, chip: "#ff9800" },
  [T.CAMPFIRE]:    { name: "Campfire", solid: false, hard: 0.35, minTier: 0, drop: T.CAMPFIRE, qty: 1, light: 15, place: true, chip: "#ff7043" },
  [T.DOOR_CLOSED]: { name: "Door", solid: true, hard: 0.40, minTier: 0, drop: T.DOOR_CLOSED, qty: 1, light: 0, place: true, chip: "#9c6835", axe: true },
  [T.DOOR_OPEN]:   { name: "Door", solid: false, hard: 0.40, minTier: 0, drop: T.DOOR_CLOSED, qty: 1, light: 0, chip: "#9c6835", axe: true },
  [T.GLASS]:       { name: "Glass", solid: true, hard: 0.22, minTier: 0, drop: T.GLASS, qty: 1, light: 0, place: true, chip: "#b3e5fc" },
  [T.LADDER]:      { name: "Ladder", solid: false, hard: 0.20, minTier: 0, drop: T.LADDER, qty: 1, light: 0, place: true, chip: "#a4703c", climb: true },
  [T.WORKBENCH]:   { name: "Workbench", solid: false, hard: 0.42, minTier: 0, drop: T.WORKBENCH, qty: 1, light: 0, place: true, chip: "#c08a50", axe: true },
  [T.FURNACE]:     { name: "Furnace", solid: false, hard: 0.65, minTier: 0, drop: T.FURNACE, qty: 1, light: 10, place: true, chip: "#78808a", pick: true },
  [T.SIGN]:        { name: "Sign", solid: false, hard: 0.28, minTier: 0, drop: T.SIGN, qty: 1, light: 0, place: false, chip: "#c08a50" },
  [T.WATER]:       { name: "Water", solid: false, hard: 9999, minTier: 99, drop: 0, qty: 0, light: 0, chip: "#4fc3f7" },
  [T.BUSH]:        { name: "Berry Bush", solid: false, hard: 0.14, minTier: 0, drop: IT.BERRIES, qty: 2, light: 0, chip: "#e53935" },
  [T.BEDROCK]:     { name: "Bedrock", solid: true, hard: 9999, minTier: 99, drop: 0, qty: 0, light: 0, chip: "#1c1f26" },
};

export const ITEM_SPEC = {
  [T.DIRT]:            { name: "Dirt", kind: "block", tile: T.DIRT },
  [T.SAND]:            { name: "Sand", kind: "block", tile: T.SAND },
  [T.LOG]:             { name: "Timber Log", kind: "block", tile: T.LOG },
  [T.PLANKS]:          { name: "Planks", kind: "block", tile: T.PLANKS },
  [T.COBBLE]:          { name: "Cobblestone", kind: "block", tile: T.COBBLE },
  [T.BRICK]:           { name: "Brick", kind: "block", tile: T.BRICK },
  [T.TORCH]:           { name: "Torch", kind: "block", tile: T.TORCH },
  [T.CAMPFIRE]:        { name: "Campfire", kind: "block", tile: T.CAMPFIRE },
  [T.DOOR_CLOSED]:     { name: "Door", kind: "block", tile: T.DOOR_CLOSED },
  [T.GLASS]:           { name: "Glass", kind: "block", tile: T.GLASS },
  [T.LADDER]:          { name: "Ladder", kind: "block", tile: T.LADDER },
  [T.WORKBENCH]:       { name: "Workbench", kind: "block", tile: T.WORKBENCH },
  [T.FURNACE]:         { name: "Furnace", kind: "block", tile: T.FURNACE },
  [T.SIGN]:            { name: "Sign", kind: "sign", tile: T.SIGN },
  [IT.WALL_TIMBER]:    { name: "Timber Wall", kind: "wall", wall: W.TIMBER },
  [IT.WALL_STONE]:     { name: "Stone Wall", kind: "wall", wall: W.STONE_BRICK },
  [IT.STICK]:          { name: "Stick", kind: "mat" },
  [IT.COAL]:           { name: "Coal", kind: "mat" },
  [IT.IRON_ORE_ITEM]:  { name: "Iron Ore", kind: "mat" },
  [IT.IRON_INGOT]:     { name: "Iron Ingot", kind: "mat" },
  [IT.GOLD_ORE_ITEM]:  { name: "Gold Ore", kind: "mat" },
  [IT.GOLD_INGOT]:     { name: "Gold Ingot", kind: "mat" },
  [IT.CRYSTAL]:        { name: "Hearthstone", kind: "mat" },
  [IT.BERRIES]:        { name: "Berries", kind: "food", hunger: 4, heal: 2 },
  [IT.STEW]:           { name: "Hearth Stew", kind: "food", hunger: 10, heal: 8 },
  [IT.WOOD_PICK]:      { name: "Wood Pickaxe", kind: "tool", tool: "pick", tier: 1, speed: 1.5, dmg: 3 },
  [IT.STONE_PICK]:     { name: "Stone Pickaxe", kind: "tool", tool: "pick", tier: 2, speed: 2.2, dmg: 4 },
  [IT.IRON_PICK]:      { name: "Iron Pickaxe", kind: "tool", tool: "pick", tier: 3, speed: 3.1, dmg: 5 },
  [IT.GOLD_PICK]:      { name: "Gold Pickaxe", kind: "tool", tool: "pick", tier: 4, speed: 4.4, dmg: 6 },
  [IT.WOOD_AXE]:       { name: "Wood Axe", kind: "tool", tool: "axe", tier: 1, speed: 1.8, dmg: 5 },
  [IT.STONE_AXE]:      { name: "Stone Axe", kind: "tool", tool: "axe", tier: 2, speed: 2.6, dmg: 6 },
  [IT.IRON_AXE]:       { name: "Iron Axe", kind: "tool", tool: "axe", tier: 3, speed: 3.6, dmg: 8 },
  [IT.GOLD_AXE]:       { name: "Gold Axe", kind: "tool", tool: "axe", tier: 4, speed: 5.0, dmg: 10 },
  [IT.WOOD_SWORD]:     { name: "Wood Sword", kind: "weapon", tier: 1, dmg: 7 },
  [IT.STONE_SWORD]:    { name: "Stone Sword", kind: "weapon", tier: 2, dmg: 10 },
  [IT.IRON_SWORD]:     { name: "Iron Sword", kind: "weapon", tier: 3, dmg: 14 },
  [IT.GOLD_SWORD]:     { name: "Gold Sword", kind: "weapon", tier: 4, dmg: 20 },
  [IT.IRON_ARMOR]:     { name: "Iron Armor", kind: "armor", tier: 1, reduce: 0.40 },
  [IT.GOLD_ARMOR]:     { name: "Gold Armor", kind: "armor", tier: 2, reduce: 0.60 },
};

// Exact 1:1 mirror of r/hearthstead/items.gno recipes (index = recipeID on chain!)
export const RECIPES = [
  // Station 0: Hand
  { out: T.PLANKS, qty: 4, st: 0, in1: T.LOG, q1: 1, in2: 0, q2: 0 },
  { out: IT.STICK, qty: 4, st: 0, in1: T.PLANKS, q1: 2, in2: 0, q2: 0 },
  { out: T.TORCH, qty: 4, st: 0, in1: IT.STICK, q1: 1, in2: IT.COAL, q2: 1 },
  { out: T.WORKBENCH, qty: 1, st: 0, in1: T.PLANKS, q1: 4, in2: 0, q2: 0 },
  { out: IT.WALL_TIMBER, qty: 4, st: 0, in1: T.PLANKS, q1: 1, in2: 0, q2: 0 },
  { out: IT.WALL_STONE, qty: 4, st: 0, in1: T.COBBLE, q1: 1, in2: 0, q2: 0 },
  { out: T.LADDER, qty: 3, st: 0, in1: IT.STICK, q1: 3, in2: 0, q2: 0 },
  // Station 1: Workbench
  { out: IT.WOOD_PICK, qty: 1, st: 1, in1: T.PLANKS, q1: 3, in2: IT.STICK, q2: 2 },
  { out: IT.WOOD_AXE, qty: 1, st: 1, in1: T.PLANKS, q1: 3, in2: IT.STICK, q2: 2 },
  { out: IT.WOOD_SWORD, qty: 1, st: 1, in1: T.PLANKS, q1: 2, in2: IT.STICK, q2: 1 },
  { out: IT.STONE_PICK, qty: 1, st: 1, in1: T.COBBLE, q1: 3, in2: IT.STICK, q2: 2 },
  { out: IT.STONE_AXE, qty: 1, st: 1, in1: T.COBBLE, q1: 3, in2: IT.STICK, q2: 2 },
  { out: IT.STONE_SWORD, qty: 1, st: 1, in1: T.COBBLE, q1: 2, in2: IT.STICK, q2: 1 },
  { out: IT.IRON_PICK, qty: 1, st: 1, in1: IT.IRON_INGOT, q1: 3, in2: IT.STICK, q2: 2 },
  { out: IT.IRON_AXE, qty: 1, st: 1, in1: IT.IRON_INGOT, q1: 3, in2: IT.STICK, q2: 2 },
  { out: IT.IRON_SWORD, qty: 1, st: 1, in1: IT.IRON_INGOT, q1: 2, in2: IT.STICK, q2: 1 },
  { out: IT.GOLD_PICK, qty: 1, st: 1, in1: IT.GOLD_INGOT, q1: 3, in2: IT.STICK, q2: 2 },
  { out: IT.GOLD_AXE, qty: 1, st: 1, in1: IT.GOLD_INGOT, q1: 3, in2: IT.STICK, q2: 2 },
  { out: IT.GOLD_SWORD, qty: 1, st: 1, in1: IT.GOLD_INGOT, q1: 2, in2: IT.STICK, q2: 1 },
  { out: IT.IRON_ARMOR, qty: 1, st: 1, in1: IT.IRON_INGOT, q1: 5, in2: 0, q2: 0 },
  { out: IT.GOLD_ARMOR, qty: 1, st: 1, in1: IT.GOLD_INGOT, q1: 5, in2: IT.CRYSTAL, q2: 1 },
  { out: T.FURNACE, qty: 1, st: 1, in1: T.COBBLE, q1: 8, in2: 0, q2: 0 },
  { out: T.DOOR_CLOSED, qty: 1, st: 1, in1: T.PLANKS, q1: 4, in2: 0, q2: 0 },
  { out: T.BRICK, qty: 2, st: 1, in1: T.COBBLE, q1: 2, in2: 0, q2: 0 },
  { out: T.CAMPFIRE, qty: 1, st: 1, in1: T.LOG, q1: 3, in2: T.COBBLE, q2: 3 },
  { out: T.SIGN, qty: 1, st: 1, in1: T.PLANKS, q1: 2, in2: IT.STICK, q2: 1 },
  // Station 2: Furnace
  { out: IT.IRON_INGOT, qty: 1, st: 2, in1: IT.IRON_ORE_ITEM, q1: 1, in2: IT.COAL, q2: 1 },
  { out: IT.GOLD_INGOT, qty: 1, st: 2, in1: IT.GOLD_ORE_ITEM, q1: 1, in2: IT.COAL, q2: 1 },
  { out: T.GLASS, qty: 2, st: 2, in1: T.SAND, q1: 2, in2: IT.COAL, q2: 1 },
  { out: IT.STEW, qty: 1, st: 2, in1: IT.BERRIES, q1: 3, in2: IT.COAL, q2: 1 },
];

export const TRADE_PRICES = {
  [IT.COAL]: 2, [IT.IRON_INGOT]: 8, [IT.GOLD_INGOT]: 18, [IT.CRYSTAL]: 35, [IT.STEW]: 5,
};

export function bestPickTier(bag) {
  if (bag[IT.GOLD_PICK] > 0) return 4;
  if (bag[IT.IRON_PICK] > 0) return 3;
  if (bag[IT.STONE_PICK] > 0) return 2;
  if (bag[IT.WOOD_PICK] > 0) return 1;
  return 0;
}
export function bestArmor(bag) {
  if (bag[IT.GOLD_ARMOR] > 0) return { tier: 2, reduce: 0.60 };
  if (bag[IT.IRON_ARMOR] > 0) return { tier: 1, reduce: 0.40 };
  return { tier: 0, reduce: 0 };
}

// ------------------------------------------------------------ 16x16 Crisp Pixel Sprite Atlas
const tileCanvas = new Map();
const wallCanvas = new Map();
const itemCanvas = new Map();
const itemURL = new Map();

function mk(fn) {
  const c = document.createElement("canvas");
  c.width = c.height = 16;
  const g = c.getContext("2d");
  const r = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(x, y, w, h); };
  fn(r, g);
  return c;
}

const TIER_COL = [null, ["#b88248", "#8d5b2d"], ["#9aa3ad", "#676f78"], ["#dce6ee", "#94a3b8"], ["#ffd54f", "#d49b1a"]];

function drawPick(r, tier) {
  const [hi, lo] = TIER_COL[tier];
  for (let i = 0; i < 9; i++) r(3 + i, 12 - i, 2, 2, "#6d4c33");
  r(5, 2, 7, 2, hi); r(10, 4, 3, 2, hi); r(12, 6, 2, 4, lo); r(4, 3, 2, 2, lo);
  r(7, 2, 3, 1, "#ffffff55");
}
function drawAxe(r, tier) {
  const [hi, lo] = TIER_COL[tier];
  for (let i = 0; i < 9; i++) r(3 + i, 12 - i, 2, 2, "#6d4c33");
  r(8, 2, 5, 6, hi); r(11, 4, 3, 5, lo); r(9, 2, 3, 2, "#ffffff55");
}
function drawSword(r, tier) {
  const [hi, lo] = TIER_COL[tier];
  r(2, 12, 3, 3, "#5d3a1a"); r(4, 9, 4, 4, "#f2c14e");
  for (let i = 0; i < 7; i++) {
    r(6 + i, 9 - i, 3, 3, hi);
    r(7 + i, 9 - i, 1, 2, lo);
  }
  r(12, 2, 2, 2, "#ffffffaa");
}
function drawArmor(r, tier) {
  const [hi, lo] = tier === 2 ? ["#ffd54f", "#c98f16"] : ["#dce6ee", "#7e8b99"];
  r(3, 2, 3, 3, hi); r(10, 2, 3, 3, hi);
  r(2, 5, 12, 9, hi); r(4, 5, 8, 9, lo);
  r(5, 6, 6, 5, hi); r(7, 6, 2, 8, lo);
  r(6, 7, 4, 2, tier === 2 ? "#4dd0e1" : "#ffffffaa");
}

let built = false;
export function buildAtlas() {
  if (built) return;
  built = true;

  // ---- Foreground tiles
  tileCanvas.set(T.GRASS, mk((r) => {
    r(0, 0, 16, 16, "#7b4e2b");
    r(2, 7, 3, 2, "#633d20"); r(10, 10, 3, 2, "#633d20"); r(5, 13, 3, 2, "#92613b");
    r(0, 0, 16, 4, "#54a336"); r(0, 0, 16, 2, "#73c94b");
    for (const [x, h] of [[1, 2], [4, 3], [7, 2], [10, 3], [13, 2]]) r(x, 4, 2, h, "#3f8227");
  }));
  tileCanvas.set(T.DIRT, mk((r) => {
    r(0, 0, 16, 16, "#7b4e2b");
    r(2, 2, 3, 2, "#633d20"); r(11, 3, 2, 2, "#92613b"); r(5, 8, 4, 2, "#633d20");
    r(1, 12, 3, 2, "#92613b"); r(10, 11, 3, 3, "#5c361c");
  }));
  tileCanvas.set(T.SAND, mk((r) => {
    r(0, 0, 16, 16, "#e5cf8e");
    r(0, 0, 16, 2, "#f2e1ad"); r(3, 5, 3, 1, "#cbb372"); r(10, 8, 4, 1, "#cbb372"); r(5, 12, 3, 2, "#d4bd7c");
  }));
  tileCanvas.set(T.STONE, mk((r) => {
    r(0, 0, 16, 16, "#7a828c");
    r(0, 0, 16, 1, "#98a0ab"); r(0, 15, 16, 1, "#575e68");
    r(2, 3, 6, 3, "#8c949e"); r(10, 2, 4, 4, "#68707a");
    r(1, 9, 5, 4, "#68707a"); r(8, 10, 6, 3, "#8c949e");
  }));
  tileCanvas.set(T.SLATE, mk((r) => {
    r(0, 0, 16, 16, "#4d5460");
    r(0, 0, 16, 1, "#677080"); r(0, 15, 16, 1, "#323740");
    r(2, 2, 5, 3, "#5c6473"); r(9, 4, 5, 3, "#3e444f");
    r(1, 9, 6, 4, "#3e444f"); r(9, 10, 5, 3, "#5c6473");
  }));
  tileCanvas.set(T.LOG, mk((r) => {
    r(0, 0, 16, 16, "#6b4322");
    r(1, 0, 2, 16, "#82542c"); r(6, 0, 2, 16, "#543217"); r(10, 0, 3, 16, "#7d502a"); r(14, 0, 2, 16, "#503016");
    r(3, 4, 2, 3, "#472911"); r(11, 10, 2, 3, "#472911");
  }));
  tileCanvas.set(T.LEAVES, mk((r) => {
    r(1, 1, 14, 14, "#2d7d32"); r(0, 3, 16, 10, "#2d7d32"); r(3, 0, 10, 16, "#2d7d32");
    r(2, 2, 4, 3, "#43a047"); r(9, 4, 4, 3, "#43a047"); r(4, 9, 4, 3, "#43a047");
    r(10, 10, 3, 3, "#1b5e20"); r(2, 7, 3, 2, "#1b5e20"); r(7, 1, 2, 2, "#66bb6a");
  }));
  tileCanvas.set(T.PLANKS, mk((r) => {
    r(0, 0, 16, 16, "#b88248"); r(0, 0, 16, 1, "#d4a66a");
    r(0, 4, 16, 1, "#7d5228"); r(0, 8, 16, 1, "#7d5228"); r(0, 12, 16, 1, "#7d5228"); r(0, 15, 16, 1, "#69411d");
    r(6, 0, 1, 4, "#7d5228"); r(12, 4, 1, 4, "#7d5228"); r(4, 8, 1, 4, "#7d5228"); r(10, 12, 1, 4, "#7d5228");
  }));
  tileCanvas.set(T.COBBLE, mk((r) => {
    r(0, 0, 16, 16, "#555a61");
    for (const [x, y, w, h, c] of [
      [1, 1, 6, 4, "#9298a1"], [8, 1, 7, 5, "#7d848d"],
      [1, 6, 4, 4, "#7a808a"], [6, 7, 5, 4, "#9ca2ab"], [12, 7, 3, 4, "#858b94"],
      [1, 11, 7, 4, "#8b919a"], [9, 12, 6, 3, "#787f88"],
    ]) { r(x, y, w, h, c); r(x, y, w, 1, "#b4bac2"); }
  }));
  tileCanvas.set(T.BRICK, mk((r) => {
    r(0, 0, 16, 16, "#d9cfc1");
    for (let row = 0; row < 4; row++) {
      const off = (row & 1) * 4;
      for (let bx = -4; bx < 16; bx += 8) {
        r(bx + off + 1, row * 4 + 1, 7, 3, "#b24c3d");
        r(bx + off + 1, row * 4 + 1, 7, 1, "#cf6454");
      }
    }
  }));
  tileCanvas.set(T.COAL_ORE, mk((r, g) => {
    g.drawImage(tileCanvas.get(T.STONE), 0, 0);
    for (const [x, y, w, h] of [[2, 3, 3, 3], [9, 2, 4, 3], [5, 9, 4, 3], [11, 10, 3, 3]]) {
      r(x, y, w, h, "#202328"); r(x, y, 1, 1, "#4c515c");
    }
  }));
  tileCanvas.set(T.IRON_ORE, mk((r, g) => {
    g.drawImage(tileCanvas.get(T.STONE), 0, 0);
    for (const [x, y, w, h] of [[2, 2, 4, 3], [10, 4, 3, 3], [4, 10, 4, 3], [11, 11, 3, 2]]) {
      r(x, y, w, h, "#d8b48a"); r(x, y, 2, 1, "#f5e3cc");
    }
  }));
  tileCanvas.set(T.GOLD_ORE, mk((r, g) => {
    g.drawImage(tileCanvas.get(T.SLATE), 0, 0);
    for (const [x, y, w, h] of [[3, 2, 3, 3], [10, 3, 4, 3], [2, 10, 4, 3], [9, 10, 4, 3]]) {
      r(x, y, w, h, "#e5a920"); r(x, y, 2, 1, "#fff176");
    }
  }));
  tileCanvas.set(T.CRYSTAL_ORE, mk((r, g) => {
    g.drawImage(tileCanvas.get(T.SLATE), 0, 0);
    r(3, 2, 3, 4, "#00bcd4"); r(4, 3, 1, 2, "#e0f7fa");
    r(9, 4, 4, 4, "#26c6da"); r(10, 5, 2, 2, "#fff59d");
    r(4, 10, 4, 4, "#00acc1"); r(5, 11, 2, 2, "#e0f7fa");
    r(11, 11, 2, 3, "#ffd54f");
  }));
  tileCanvas.set(T.TORCH, mk((r) => {
    r(7, 6, 2, 10, "#704620"); r(7, 6, 1, 10, "#9e6938"); r(6, 5, 4, 2, "#3e2723");
    r(6, 2, 4, 3, "#ff6d00"); r(7, 1, 2, 3, "#ffca28"); r(7, 3, 2, 1, "#fffde7");
  }));
  tileCanvas.set(T.CAMPFIRE, mk((r) => {
    r(2, 12, 12, 4, "#78808a"); r(3, 12, 10, 2, "#9ca3ad");
    r(4, 10, 8, 3, "#6d4c33"); r(6, 10, 4, 2, "#d84315");
    r(5, 6, 6, 5, "#ff5722"); r(6, 4, 4, 6, "#ff9800"); r(7, 6, 2, 4, "#ffeb3b");
  }));
  tileCanvas.set(T.DOOR_CLOSED, mk((r) => {
    r(2, 0, 12, 16, "#5d3a1a"); r(3, 1, 10, 15, "#9c6835");
    r(5, 3, 6, 4, "#6d4520"); r(6, 4, 4, 2, "#b3e5fc");
    r(4, 9, 8, 5, "#825326"); r(11, 9, 2, 2, "#f2c14e");
  }));
  tileCanvas.set(T.DOOR_OPEN, mk((r) => {
    r(1, 0, 3, 16, "#5d3a1a"); r(2, 1, 2, 15, "#825326"); r(12, 0, 3, 16, "#5d3a1a");
  }));
  tileCanvas.set(T.GLASS, mk((r) => {
    r(0, 0, 16, 16, "rgba(179,229,252,.25)");
    r(0, 0, 16, 2, "#8d5b2d"); r(0, 14, 16, 2, "#8d5b2d");
    r(0, 0, 2, 16, "#8d5b2d"); r(14, 0, 2, 16, "#8d5b2d");
    r(7, 2, 2, 12, "rgba(141,91,45,.55)"); r(2, 7, 12, 2, "rgba(141,91,45,.55)");
    r(3, 3, 3, 1, "rgba(255,255,255,.75)"); r(10, 10, 3, 1, "rgba(255,255,255,.55)");
  }));
  tileCanvas.set(T.LADDER, mk((r) => {
    r(3, 0, 2, 16, "#8d5b2d"); r(11, 0, 2, 16, "#8d5b2d");
    r(3, 2, 10, 2, "#c08a50"); r(3, 7, 10, 2, "#c08a50"); r(3, 12, 10, 2, "#c08a50");
  }));
  tileCanvas.set(T.WORKBENCH, mk((r) => {
    r(1, 4, 14, 3, "#c08a50"); r(1, 4, 14, 1, "#deb078");
    r(2, 7, 12, 2, "#7a4d24"); r(2, 9, 2, 7, "#633b18"); r(12, 9, 2, 7, "#633b18");
    r(4, 12, 8, 2, "#7a4d24"); r(3, 2, 4, 2, "#cfd8dc"); r(9, 2, 4, 2, "#9aa5b1");
  }));
  tileCanvas.set(T.FURNACE, mk((r) => {
    r(1, 1, 14, 15, "#6e7680"); r(1, 1, 14, 2, "#949ca6"); r(2, 3, 12, 12, "#575e66");
    r(4, 8, 8, 7, "#24272c"); r(5, 10, 6, 4, "#ff5722"); r(6, 11, 4, 3, "#ffca28");
    r(3, 4, 10, 2, "#3a3f47");
  }));
  tileCanvas.set(T.SIGN, mk((r) => {
    r(7, 9, 2, 7, "#6d4c33"); r(2, 3, 12, 7, "#8d5b2d"); r(3, 4, 10, 5, "#c08a50");
    r(4, 5, 8, 1, "#5d3a1a"); r(4, 7, 6, 1, "#5d3a1a");
  }));
  tileCanvas.set(T.BUSH, mk((r) => {
    r(2, 8, 12, 8, "#2e7d32"); r(4, 6, 8, 10, "#388e3c"); r(1, 10, 14, 5, "#256628");
    r(4, 9, 2, 2, "#ef5350"); r(10, 8, 2, 2, "#e53935"); r(7, 12, 2, 2, "#ff5252"); r(11, 12, 2, 2, "#ef5350");
  }));
  tileCanvas.set(T.BEDROCK, mk((r) => {
    r(0, 0, 16, 16, "#1f2229");
    r(1, 2, 5, 4, "#323742"); r(9, 1, 6, 4, "#14161b");
    r(2, 9, 6, 4, "#14161b"); r(10, 8, 5, 5, "#323742");
  }));

  // ---- Background Walls (slightly recessed/darker so foreground pops!)
  wallCanvas.set(W.DIRT, mk((r) => {
    r(0, 0, 16, 16, "#4a2f1a"); r(2, 3, 4, 3, "#3d2614"); r(10, 9, 4, 3, "#573820");
  }));
  wallCanvas.set(W.STONE, mk((r) => {
    r(0, 0, 16, 16, "#323740"); r(1, 2, 6, 4, "#292e36"); r(9, 8, 6, 4, "#3b414c");
  }));
  wallCanvas.set(W.TIMBER, mk((r) => {
    r(0, 0, 16, 16, "#5c3b1e");
    r(0, 4, 16, 1, "#422914"); r(0, 8, 16, 1, "#422914"); r(0, 12, 16, 1, "#422914");
    r(6, 0, 1, 4, "#422914"); r(11, 4, 1, 4, "#422914"); r(4, 8, 1, 4, "#422914");
  }));
  wallCanvas.set(W.STONE_BRICK, mk((r) => {
    r(0, 0, 16, 16, "#464c56");
    r(0, 0, 16, 1, "#323740"); r(0, 8, 16, 1, "#323740");
    r(8, 0, 1, 8, "#323740"); r(4, 8, 1, 8, "#323740");
  }));

  // ---- Item Icons (blocks reuse tile sprites; non-block items get crisp custom pixel art!)
  for (const [id, c] of tileCanvas) itemCanvas.set(id, c);
  itemCanvas.set(IT.WALL_TIMBER, mk((r, g) => {
    g.drawImage(wallCanvas.get(W.TIMBER), 2, 2, 12, 12);
    r(2, 2, 12, 1, "#8d5b2d"); r(2, 13, 12, 1, "#2b1a0c");
  }));
  itemCanvas.set(IT.WALL_STONE, mk((r, g) => {
    g.drawImage(wallCanvas.get(W.STONE_BRICK), 2, 2, 12, 12);
    r(2, 2, 12, 1, "#7a828c"); r(2, 13, 12, 1, "#22252b");
  }));
  itemCanvas.set(IT.STICK, mk((r) => {
    for (let i = 0; i < 10; i++) r(3 + i, 12 - i, 2, 2, i & 1 ? "#8d5b2d" : "#a46f38");
  }));
  itemCanvas.set(IT.COAL, mk((r) => {
    r(4, 4, 8, 8, "#25282e"); r(3, 6, 10, 5, "#1b1e23"); r(5, 5, 3, 2, "#4f5561");
  }));
  itemCanvas.set(IT.IRON_ORE_ITEM, mk((r) => {
    r(3, 4, 10, 8, "#78808a"); r(4, 5, 4, 3, "#d8b48a"); r(9, 7, 3, 3, "#f5e3cc");
  }));
  itemCanvas.set(IT.IRON_INGOT, mk((r) => {
    r(2, 6, 12, 6, "#94a3b8"); r(3, 5, 10, 4, "#dce6ee"); r(4, 5, 6, 2, "#ffffff");
  }));
  itemCanvas.set(IT.GOLD_ORE_ITEM, mk((r) => {
    r(3, 4, 10, 8, "#4d5460"); r(4, 5, 4, 3, "#e5a920"); r(9, 7, 3, 3, "#fff176");
  }));
  itemCanvas.set(IT.GOLD_INGOT, mk((r) => {
    r(2, 6, 12, 6, "#c98f16"); r(3, 5, 10, 4, "#ffd54f"); r(4, 5, 6, 2, "#fff9c4");
  }));
  itemCanvas.set(IT.CRYSTAL, mk((r) => {
    r(6, 2, 4, 12, "#00bcd4"); r(4, 5, 8, 6, "#26c6da"); r(6, 4, 2, 5, "#e0f7fa"); r(9, 8, 2, 3, "#ffd54f");
  }));
  itemCanvas.set(IT.BERRIES, mk((r) => {
    r(6, 3, 4, 2, "#388e3c"); r(3, 6, 5, 5, "#e53935"); r(8, 7, 5, 5, "#d32f2f");
    r(4, 7, 2, 1, "#ff8a80"); r(9, 8, 2, 1, "#ff8a80");
  }));
  itemCanvas.set(IT.STEW, mk((r) => {
    r(2, 8, 12, 5, "#8d5b2d"); r(4, 12, 8, 2, "#5d3a1a");
    r(3, 7, 10, 3, "#e67e22"); r(5, 7, 3, 2, "#ffd54f"); r(9, 8, 2, 1, "#66bb6a");
    r(5, 3, 1, 3, "#ffffffaa"); r(9, 2, 1, 3, "#ffffffaa");
  }));
  itemCanvas.set(IT.WOOD_PICK, mk((r) => drawPick(r, 1)));
  itemCanvas.set(IT.STONE_PICK, mk((r) => drawPick(r, 2)));
  itemCanvas.set(IT.IRON_PICK, mk((r) => drawPick(r, 3)));
  itemCanvas.set(IT.GOLD_PICK, mk((r) => drawPick(r, 4)));
  itemCanvas.set(IT.WOOD_AXE, mk((r) => drawAxe(r, 1)));
  itemCanvas.set(IT.STONE_AXE, mk((r) => drawAxe(r, 2)));
  itemCanvas.set(IT.IRON_AXE, mk((r) => drawAxe(r, 3)));
  itemCanvas.set(IT.GOLD_AXE, mk((r) => drawAxe(r, 4)));
  itemCanvas.set(IT.WOOD_SWORD, mk((r) => drawSword(r, 1)));
  itemCanvas.set(IT.STONE_SWORD, mk((r) => drawSword(r, 2)));
  itemCanvas.set(IT.IRON_SWORD, mk((r) => drawSword(r, 3)));
  itemCanvas.set(IT.GOLD_SWORD, mk((r) => drawSword(r, 4)));
  itemCanvas.set(IT.IRON_ARMOR, mk((r) => drawArmor(r, 1)));
  itemCanvas.set(IT.GOLD_ARMOR, mk((r) => drawArmor(r, 2)));
}

export function getTileSprite(id) { buildAtlas(); return tileCanvas.get(id); }
export function getWallSprite(id) { buildAtlas(); return wallCanvas.get(id); }
export function getItemSprite(id) { buildAtlas(); return itemCanvas.get(id); }
export function getItemURL(id) {
  buildAtlas();
  if (!itemURL.has(id)) {
    const c = itemCanvas.get(id);
    itemURL.set(id, c ? c.toDataURL() : "");
  }
  return itemURL.get(id);
}
export function getCoinURL() {
  if (!itemURL.has("coin")) {
    const c = mk((r) => {
      r(4, 2, 8, 12, "#c98f16"); r(2, 4, 12, 8, "#c98f16");
      r(4, 3, 8, 10, "#ffd54f"); r(3, 4, 10, 8, "#ffd54f");
      r(6, 5, 4, 6, "#fff9c4"); r(7, 6, 2, 4, "#e0a822");
    });
    itemURL.set("coin", c.toDataURL());
  }
  return itemURL.get("coin");
}
