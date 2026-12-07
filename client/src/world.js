// Bit-identical 256x96 3-biome side-view world generator (mirrors r/hearthstead/world.gno)
// + Foreground & Background wall layers + Smooth BFS Flood-Fill Lighting.
import { T, W, TILE_SPEC } from "./items.js";

export const WORLD_W = 256;
export const WORLD_H = 96;
export const SPAWN_X = 128;
export const SPAWN_Y = 31;
export const WORLD_SEED = 20261218;

export function hash32(x, y, seed) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(seed, 2246822519 | 0)) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export class World {
  constructor() {
    this.fg = new Uint8Array(WORLD_W * WORLD_H);
    this.bg = new Uint8Array(WORLD_W * WORLD_H);
    this.light = new Uint8Array(WORLD_W * WORLD_H);
    this.signs = new Map();
    this.surf = new Int16Array(WORLD_W);
    this.lightDirty = true;
    this.lastNight = null;
    this.resetBase();
  }

  surfaceY(x) {
    if (x < 0) x = 0;
    if (x >= WORLD_W) x = WORLD_W - 1;
    if (this.surf[x]) return this.surf[x];

    const x1 = x >> 4, f1 = x & 15;
    const h1a = (hash32(x1, 0, WORLD_SEED + 11) % 11) - 5;
    const h1b = (hash32(x1 + 1, 0, WORLD_SEED + 11) % 11) - 5;
    const w1 = Math.trunc((h1a * (16 - f1) + h1b * f1) / 16);

    const x2 = x >> 2, f2 = x & 3;
    const h2a = (hash32(x2, 1, WORLD_SEED + 17) % 5) - 2;
    const h2b = (hash32(x2 + 1, 1, WORLD_SEED + 17) % 5) - 2;
    const w2 = Math.trunc((h2a * (4 - f2) + h2b * f2) / 4);

    let base = 32;
    if (x >= 171) base -= Math.min(8, Math.trunc((x - 171) / 5));
    let y = base + w1 + w2;

    if (x >= 40 && x <= 62) {
      const d = Math.abs(x - 51);
      if (d <= 9) {
        const dip = Math.trunc((10 - d) / 2);
        if (y < 33 + dip) y = 33 + dip;
      }
    }
    if (x >= 118 && x <= 138) y = 32;
    y = Math.max(18, Math.min(42, y));
    return (this.surf[x] = y);
  }

  treeAt(x) {
    if (x < 4 || x > WORLD_W - 5) return 0;
    if (x >= 39 && x <= 63) return 0;
    if (x >= 117 && x <= 139) return 0;
    if (x >= 180) return 0;
    const mod = x < 85 ? 5 : 7;
    const h = hash32(x, 9, WORLD_SEED + 29);
    if (h % mod !== 0) return 0;
    for (let dx = -3; dx < 0; dx++) {
      if (hash32(x + dx, 9, WORLD_SEED + 29) % mod === 0) return 0;
    }
    return x < 85 ? 5 + ((h >>> 4) % 4) : 4 + ((h >>> 4) % 3);
  }

  genBg(x, y) {
    if (x < 0 || x >= WORLD_W || y < 0 || y >= WORLD_H) return W.STONE;
    if (x >= 122 && x <= 134 && y >= 27 && y <= 31) return W.TIMBER;
    const s = this.surfaceY(x);
    if (y <= s) return W.NONE;
    return y - s <= 4 ? W.DIRT : W.STONE;
  }

  genFg(x, y) {
    if (x < 0 || x >= WORLD_W || y < 0 || y >= WORLD_H || y >= WORLD_H - 3) return T.BEDROCK;
    if (x >= 122 && x <= 134 && y >= 26 && y <= 32) {
      if (y === 32 || y === 26) return T.PLANKS;
      if ((x === 122 || x === 134) && y >= 27 && y <= 31) return (y === 30 || y === 31) ? T.DOOR_OPEN : T.LOG;
      if (y === 28 && (x === 125 || x === 128 || x === 131)) return T.GLASS;
      if (y === 29 && (x === 124 || x === 132)) return T.TORCH;
      if (y === 31 && x === 126) return T.WORKBENCH;
      if (y === 31 && x === 130) return T.FURNACE;
      return T.AIR;
    }
    if (x === 136 && y === 31) return T.CAMPFIRE;
    if (x === 120 && y === 31) return T.SIGN;

    const s = this.surfaceY(x);
    if (x >= 41 && x <= 61 && y >= 33 && y < s) return T.WATER;
    if (y < s) {
      const th = this.treeAt(x);
      if (th > 0 && y >= s - th && y < s) return T.LOG;
      for (let tx = x - 2; tx <= x + 2; tx++) {
        const th2 = this.treeAt(tx);
        if (!th2) continue;
        const top = this.surfaceY(tx) - th2;
        const dx = Math.abs(x - tx);
        if (tx < 85) {
          if (y === top - 2 && dx === 0) return T.LEAVES;
          if ((y === top - 1 || y === top) && dx <= 1) return T.LEAVES;
          if ((y === top + 1 || y === top + 2) && dx <= 2) return T.LEAVES;
        } else {
          if (y === top - 2 && dx <= 1) return T.LEAVES;
          if ((y === top - 1 || y === top) && dx <= 2) return T.LEAVES;
        }
      }
      if (y === s - 1 && x < 170 && !(x >= 39 && x <= 63) && !(x >= 118 && x <= 138) && this.treeAt(x) === 0) {
        if (hash32(x, 21, WORLD_SEED + 41) % 19 === 0) return T.BUSH;
      }
      return T.AIR;
    }
    if (y === s) {
      if (x >= 39 && x <= 63 && s >= 32) return T.SAND;
      if (x >= 176) return T.STONE;
      return T.GRASS;
    }
    const depth = y - s;
    if (x < 176 && depth <= 3 + (hash32(x, 3, WORLD_SEED + 43) % 2)) {
      if (x >= 39 && x <= 63 && depth <= 2) return T.SAND;
      return T.DIRT;
    }
    if (depth >= 7 && y < WORLD_H - 5) {
      const cx = x >> 2, cy = y >> 2, fx = x & 3, fy = y & 3;
      const c00 = hash32(cx, cy, WORLD_SEED + 59) % 100;
      const c10 = hash32(cx + 1, cy, WORLD_SEED + 59) % 100;
      const c01 = hash32(cx, cy + 1, WORLD_SEED + 59) % 100;
      const c11 = hash32(cx + 1, cy + 1, WORLD_SEED + 59) % 100;
      const top = Math.trunc((c00 * (4 - fx) + c10 * fx) / 4);
      const bot = Math.trunc((c01 * (4 - fx) + c11 * fx) / 4);
      if (Math.trunc((top * (4 - fy) + bot * fy) / 4) > 68) return T.AIR;
    }
    const rich = x >= 171 ? 18 : 0;
    const h = hash32(x, y, WORLD_SEED + 67) % 1000;
    if (depth >= 34 && h < 16 + Math.trunc(rich / 2)) return T.CRYSTAL_ORE;
    if (depth >= 22 && h < 42 + rich) return T.GOLD_ORE;
    if (depth >= 10 && h < 98 + rich) return T.IRON_ORE;
    if (depth >= 4 && h < 162 + rich) return T.COAL_ORE;
    return depth >= 28 ? T.SLATE : T.STONE;
  }

  resetBase() {
    this.signs.clear();
    this.signs.set(31 * WORLD_W + 120, "Welcome to Hearthstead!");
    for (let y = 0; y < WORLD_H; y++) {
      for (let x = 0; x < WORLD_W; x++) {
        const id = y * WORLD_W + x;
        this.fg[id] = this.genFg(x, y);
        this.bg[id] = this.genBg(x, y);
      }
    }
    this.lightDirty = true;
  }

  applyDeltas(fgList = [], bgList = [], signList = []) {
    this.resetBase();
    for (const [x, y, k] of fgList) if (this.inBounds(x, y)) this.fg[y * WORLD_W + x] = k;
    for (const [x, y, k] of bgList) if (this.inBounds(x, y)) this.bg[y * WORLD_W + x] = k;
    for (const [x, y, txt] of signList) if (this.inBounds(x, y)) this.signs.set(y * WORLD_W + x, txt);
    this.lightDirty = true;
  }

  inBounds(x, y) { return x >= 0 && x < WORLD_W && y >= 0 && y < WORLD_H; }
  fgAt(x, y) { return this.inBounds(x, y) ? this.fg[y * WORLD_W + x] : T.BEDROCK; }
  bgAt(x, y) { return this.inBounds(x, y) ? this.bg[y * WORLD_W + x] : W.STONE; }
  isSolid(x, y) { const sp = TILE_SPEC[this.fgAt(x, y)]; return !!sp && sp.solid; }
  signAt(x, y) { return this.signs.get(y * WORLD_W + x) || ""; }

  setFg(x, y, k) {
    if (!this.inBounds(x, y)) return;
    this.fg[y * WORLD_W + x] = k;
    if (k !== T.SIGN) this.signs.delete(y * WORLD_W + x);
    this.lightDirty = true;
  }
  setBg(x, y, k) {
    if (!this.inBounds(x, y)) return;
    this.bg[y * WORLD_W + x] = k;
    this.lightDirty = true;
  }

  nearStation(px, py, tileId, radius = 4) {
    const x0 = Math.max(0, Math.floor(px - radius)), x1 = Math.min(WORLD_W - 1, Math.floor(px + radius));
    const y0 = Math.max(0, Math.floor(py - radius)), y1 = Math.min(WORLD_H - 1, Math.floor(py + radius));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.fg[y * WORLD_W + x] === tileId) return true;
    return false;
  }

  // Smooth BFS Flood-Fill Lighting (open daytime sky never dims under trees!)
  recomputeLight(night) {
    this.light.fill(0);
    const sky = night ? 4 : 15;
    const q = new Int32Array(WORLD_W * WORLD_H * 2);
    let qh = 0, qt = 0;

    for (let x = 0; x < WORLD_W; x++) {
      for (let y = 0; y < WORLD_H; y++) {
        const id = y * WORLD_W + x;
        const k = this.fg[id];
        const sp = TILE_SPEC[k];
        if (sp && sp.solid && k !== T.GLASS) {
          if (sky > this.light[id]) { this.light[id] = sky; q[qt++] = id; }
          break;
        }
        // Only interior rooms with a background wall stop sky light slightly
        const lv = this.bg[id] !== W.NONE ? Math.max(0, sky - 2) : sky;
        if (lv > this.light[id]) { this.light[id] = lv; q[qt++] = id; }
      }
    }
    for (let id = 0; id < WORLD_W * WORLD_H; id++) {
      const sp = TILE_SPEC[this.fg[id]];
      if (sp && sp.light > this.light[id]) { this.light[id] = sp.light; q[qt++] = id; }
    }

    while (qh < qt) {
      const id = q[qh++];
      const lv = this.light[id];
      if (lv <= 1) continue;
      const x = id % WORLD_W, y = (id - x) / WORLD_W;
      const nbs = [x > 0 ? id - 1 : -1, x < WORLD_W - 1 ? id + 1 : -1, y > 0 ? id - WORLD_W : -1, y < WORLD_H - 1 ? id + WORLD_W : -1];
      for (let i = 0; i < 4; i++) {
        const nid = nbs[i];
        if (nid < 0) continue;
        const nk = this.fg[nid];
        const decay = (TILE_SPEC[nk]?.solid && nk !== T.GLASS) ? 2 : 1;
        const nl = lv - decay;
        if (nl > this.light[nid]) { this.light[nid] = nl; q[qt++] = nid; }
      }
    }
    this.lightDirty = false;
    this.lastNight = night;
  }
}
