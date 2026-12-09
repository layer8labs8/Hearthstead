// Hearthstead terrain, computed exactly as the realm computes it (worldgen.gno
// and land.gno): integer value noise over a fixed seed, with a coast that
// follows whichever 32x32 cells have risen from the sea. The old valley is
// the first 128x128 tiles; claimed land adds cells around it.
(() => {
  const RISE = 90, SEED = 20261218, BASE = 128, SPAN = 256, CELL = 32, SHIFT = 5, COAST = 6;
  const BASE_CELLS = BASE / CELL, SPAN_CELLS = SPAN / CELL;
  const T = { GRASS: 0, FOREST: 1, MOUNTAIN: 2, WATER: 3, SAND: 4, FLOWERS: 5 };
  const M = Math.imul;
  const S2 = 2246822519 | 0;

  function mix(h) {
    h = (h ^ (h >>> 13)) >>> 0;
    h = M(h, 1274126177) >>> 0;
    return (h ^ (h >>> 16)) >>> 0;
  }
  function hash32(x, y, seed) { return mix((M(x, 374761393) + M(y, 668265263) + M(seed, S2)) >>> 0); }
  function noiseP2(x, y, shift, seed) {
    const scale = 1 << shift, mask = scale - 1;
    const x0 = x >> shift, y0 = y >> shift, fx = x & mask, fy = y & mask, ix = scale - fx, iy = scale - fy;
    const s = M(seed, S2);
    const ux0 = M(x0, 374761393) + s, ux1 = M(x0 + 1, 374761393) + s;
    const uy0 = M(y0, 668265263), uy1 = M(y0 + 1, 668265263);
    const v00 = mix((ux0 + uy0) >>> 0) >>> 22, v10 = mix((ux1 + uy0) >>> 0) >>> 22;
    const v01 = mix((ux0 + uy1) >>> 0) >>> 22, v11 = mix((ux1 + uy1) >>> 0) >>> 22;
    const a = v00 * ix + v10 * fx, b = v01 * ix + v11 * fx;
    return Math.floor((a * iy + b * fy) / (1 << (shift * 2)));
  }

  // cell index -> owner, from the land list [[cx, cy, owner, campX, campY], ...]
  let owned = new Map(), camps = [], version = 0;
  const cache = new Map();
  function setLand(list) {
    const sig = JSON.stringify(list || []);
    if (sig === setLand.last) return false;
    setLand.last = sig;
    owned = new Map(); camps = [];
    for (const [cx, cy, owner, campX, campY] of list || []) {
      owned.set(cy * SPAN_CELLS + cx, owner);
      camps.push({ cx, cy, owner, x: campX, y: campY });
    }
    cache.clear();
    version++;
    return true;
  }
  function cellLand(cx, cy) {
    if (cx < 0 || cy < 0 || cx >= SPAN_CELLS || cy >= SPAN_CELLS) return false;
    if (cx < BASE_CELLS && cy < BASE_CELLS) return true;
    return owned.has(cy * SPAN_CELLS + cx);
  }
  function inWorld(x, y) { return x >= 0 && y >= 0 && x < SPAN && y < SPAN && cellLand(x >> SHIFT, y >> SHIFT); }
  function coastDistance(x, y) {
    const cx = x >> SHIFT, cy = y >> SHIFT;
    let d = 99;
    if (!cellLand(cx - 1, cy)) d = Math.min(d, x - cx * CELL);
    if (!cellLand(cx + 1, cy)) d = Math.min(d, (cx + 1) * CELL - 1 - x);
    if (!cellLand(cx, cy - 1)) d = Math.min(d, y - cy * CELL);
    if (!cellLand(cx, cy + 1)) d = Math.min(d, (cy + 1) * CELL - 1 - y);
    return d;
  }
  function classifyElev(x, y, elev) {
    const edge = coastDistance(x, y);
    if (edge < COAST) elev -= (COAST - edge) * 60;
    if (x >= BASE || y >= BASE) elev += RISE; // new land stands a little higher, so most of it is dry
    const d = Math.max(Math.abs(x - BASE / 2), Math.abs(y - BASE / 2));
    if (d < 10) { const w = 10 - d; elev = Math.trunc((elev * (10 - w) + 490 * w) / 10); }
    return elev;
  }
  function compute(x, y) {
    if (!inWorld(x, y)) return T.WATER;
    let elev = Math.trunc((2 * noiseP2(x, y, 4, SEED) + noiseP2(x, y, 3, SEED + 1)) / 3);
    elev = classifyElev(x, y, elev);
    if (elev < 330) return T.WATER;
    if (elev > 700) return T.MOUNTAIN;
    const river = noiseP2(x, y, 5, SEED + 2);
    if (river > 496 && river < 528) return T.WATER;
    if (elev < 370) return T.SAND;
    let moist = noiseP2(x, y, 3, SEED + 3);
    if (Math.abs(x - BASE / 2) < 6 && Math.abs(y - BASE / 2) < 6) moist -= 220;
    if (moist > 585) return T.FOREST;
    if (hash32(x, y, SEED + 4) % 23 === 0) return T.FLOWERS;
    return T.GRASS;
  }
  function terrain(x, y) {
    const k = y * 4096 + x;
    let t = cache.get(k);
    if (t === undefined) { t = compute(x, y); cache.set(k, t); }
    return t;
  }
  function landmark(x, y) {
    if (x < 4 || y < 4 || x >= BASE - 4 || y >= BASE - 4) return 0;
    const t = terrain(x, y), h = hash32(x, y, SEED + 7);
    if (t === T.FOREST && h % 53 === 0) return 1;
    if (t === T.MOUNTAIN && h % 43 === 0) return 2;
    if (t === T.FLOWERS && h % 11 === 0) return 3;
    if (t === T.WATER && h % 79 === 0) return 4;
    return 0;
  }
  function parcelAt(x, y) {
    if (x < 0 || y < 0 || x >= SPAN || y >= SPAN) return null;
    const cx = x >> SHIFT, cy = y >> SHIFT, owner = owned.get(cy * SPAN_CELLS + cx);
    return owner === undefined ? null : camps.find((c) => c.cx === cx && c.cy === cy);
  }
  // Where the next claim would rise (demo mode picks the same cell as the realm).
  function nextCell(order) { return order[camps.length]; }
  // The open-grass camp tile near a cell's middle, as the realm picks it.
  function campSpot(cx, cy) {
    const mx = cx * CELL + CELL / 2, my = cy * CELL + CELL / 2;
    for (let r = 0; r < CELL / 2 - COAST; r++)
      for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
        const t = terrain(mx + dx, my + dy);
        if (t === T.GRASS || t === T.FLOWERS) return [mx + dx, my + dy];
      }
    return [mx, my];
  }
  // The rectangle of risen land, for the camera and minimap.
  function bounds() {
    let w = BASE, h = BASE;
    for (const c of camps) { w = Math.max(w, (c.cx + 1) * CELL); h = Math.max(h, (c.cy + 1) * CELL); }
    return { w, h };
  }

  window.HSLand = { noiseP2, hash32, terrain, landmark, inWorld, setLand, parcelAt, camps: () => camps, nextCell, campSpot, bounds, version: () => version, CELL, SPAN, SPAN_CELLS };
})();
