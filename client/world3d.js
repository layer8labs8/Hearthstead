// 3D houses and trees. The pieces come from Quaternius' Medieval Village and
// Stylized Nature MegaKits (CC0). Each house is assembled from 2 m wall, corner
// and roof modules; each tree is one model. They are rendered once per camera
// turn, zoom and time of day into small sprites (with their own soft shadow)
// and the 2D renderer draws those sprites in its painter's order.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const PITCH = Math.asin(0.5), YAW = Math.PI / 4; // the game's exact 2:1 projection
const M = 0.2; // tiles per metre: a 4 m cottage fills most of its tile
const TREE_M = 0.14; // trees are drawn a little smaller so forests stay readable

const gl = document.createElement("canvas");
const renderer = new THREE.WebGLRenderer({ canvas: gl, alpha: true, antialias: true, premultipliedAlpha: false, preserveDrawingBuffer: true });
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const hemi = new THREE.HemisphereLight("#e8f0ff", "#6f7d4c", 2.2);
const sun = new THREE.DirectionalLight("#fff1d6", 3.4);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.bias = -0.0015;
sun.shadow.radius = 3;
scene.add(hemi, sun, sun.target);
const ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShadowMaterial({ opacity: 0.28 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);

const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -50, 50);
camera.position.set(Math.sin(YAW) * Math.cos(PITCH), Math.sin(PITCH), Math.cos(YAW) * Math.cos(PITCH)).multiplyScalar(20);
camera.lookAt(0, 0, 0);
camera.updateMatrixWorld();

let pieces = null;
const LIGHT = {
  day: { exp: 1.25, hemi: ["#e8f0ff", "#6f7d4c", 2.2], sun: ["#fff1d6", 3.4], glow: 0 },
  night: { exp: 1.1, hemi: ["#a9bce8", "#46505e", 1.5], sun: ["#c3d0ff", 1.5], glow: 1 },
};

async function boot() {
  const g = await new GLTFLoader().loadAsync("./models/world/world.glb");
  pieces = {};
  for (const n of g.scene.children) pieces[n.name] = n;
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = true;
    const m = o.material;
    if (/Leaf|Leaves|Grass|Flower/i.test(m.name) || m.alphaTest > 0 || m.transparent) {
      m.alphaTest = 0.45; m.transparent = false; m.side = THREE.DoubleSide;
    }
    if (/WindowGlass/i.test(m.name)) { m.emissive = new THREE.Color("#ffb54a"); m.emissiveIntensity = 0; m.userData.glass = true; }
  });
}

const put = (name, x, y, z, ry, parent) => {
  const o = pieces[name] ? pieces[name].clone() : new THREE.Object3D();
  o.position.set(x, y, z);
  o.rotation.y = ry || 0;
  parent.add(o);
  return o;
};

// A 4 x 4 m building, `floors` storeys of wall modules and a roof.
// style: walls ("Plaster", "UnevenBrick" or "WoodGrid"), base (walls of the ground floor),
// roof ("gable" or "tower"), chimney, seed (picks windows).
function building(style) {
  const g = new THREE.Group(), H = 3.12;
  let seed = style.seed || 1;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (let f = 0; f < style.floors; f++) {
    const kind = f === 0 && style.base ? style.base : style.walls;
    const y = f * H;
    for (let s = 0; s < 4; s++) {
      const th = (s * Math.PI) / 2, nx = Math.sin(th), nz = Math.cos(th), tx = Math.cos(th), tz = -Math.sin(th);
      for (const i of [-1, 1]) {
        const x = nx * 2 + tx * i, z = nz * 2 + tz * i;
        let w = kind === "WoodGrid" ? "Wall_Plaster_WoodGrid" : "Wall_" + kind + "_Straight";
        const door = f === 0 && s === 0 && i === -1;
        const win = !door && kind !== "WoodGrid" && (s === 0 || rnd() < 0.6);
        if (door) w = kind === "UnevenBrick" ? "Wall_UnevenBrick_Door_Round" : "Wall_Plaster_Door_Round";
        else if (win) w = kind === "UnevenBrick" ? "Wall_UnevenBrick_Window_Wide_Round" : "Wall_Plaster_Window_Wide_Round";
        put(w, x, y, z, th, g);
        if (win) put("Window_Wide_Round1", x, y, z, th, g);
        if (door) put("Door_1_Round", x - tx * 0.53, y, z - tz * 0.53 - nz * 0.1, th, g);
      }
    }
    const corner = kind === "UnevenBrick" ? "Corner_Exterior_Brick" : "Corner_Exterior_Wood";
    for (const [cx, cz, r] of [[2, 2, 0], [2, -2, Math.PI / 2], [-2, -2, Math.PI], [-2, 2, -Math.PI / 2]]) put(corner, cx, y, cz, r, g);
  }
  const top = style.floors * H;
  if (style.roof === "tower") put("Roof_Tower_RoundTiles", 0, top, 0, 0, g);
  else {
    put("Roof_RoundTiles_4x4", 0, top, 0, 0, g);
    put("Roof_Front_Brick4", 0, top, 2, 0, g);
    put("Roof_Front_Brick4", 0, top, -2, Math.PI, g);
  }
  if (style.chimney) put("Prop_Chimney", 1.1, top - 1.2, -0.9, 0, g);
  for (const [name, x, z, r] of style.props || []) put(name, x, 0, z, r, g);
  return g;
}

// A ruin (old broken brick walls, rubble) or a building site (posts, walls going up).
// stage 0..4 is how far the rebuilding or building has come.
function unfinished(ruin, stage, seed) {
  const g = new THREE.Group();
  let s = seed || 7;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  let n = 0;
  for (let side = 0; side < 4; side++) {
    const th = (side * Math.PI) / 2, nx = Math.sin(th), nz = Math.cos(th), tx = Math.cos(th), tz = -Math.sin(th);
    for (const i of [-1, 1]) {
      const x = nx * 2 + tx * i, z = nz * 2 + tz * i, r = rnd();
      if (ruin) {
        if (r > 0.62 + stage * 0.1 && !(side === 1 && i === 1)) continue;
        const w = put(r < 0.25 ? "Wall_UnevenBrick_Window_Wide_Round" : "Wall_UnevenBrick_Straight", x, 0, z, th, g);
        w.scale.y = Math.min(1, 0.5 + rnd() * 0.5 + stage * 0.12);
      } else if (n++ < stage * 2) put("Wall_Plaster_Straight", x, 0, z, th, g);
    }
  }
  for (const [cx, cz, r] of [[2, 2, 0], [2, -2, Math.PI / 2], [-2, -2, Math.PI], [-2, 2, -Math.PI / 2]]) {
    if (ruin && rnd() < 0.25) continue;
    const c = put(ruin ? "Corner_Exterior_Brick" : "Corner_Exterior_Wood", cx, 0, cz, r, g);
    if (ruin) c.scale.y = 0.55 + rnd() * 0.45;
  }
  if (ruin) {
    for (let k = 0; k < 4; k++) put(rnd() < 0.5 ? "Prop_Brick1" : "Prop_Brick3", (rnd() - 0.5) * 5, 0, (rnd() - 0.5) * 5, rnd() * 6, g);
    const beam = put("Wall_BottomCover", 0.3, 0.9, 0.6, 0.7, g); // a fallen beam
    beam.rotation.z = 0.5; beam.scale.set(1.3, 1.6, 1.6);
  } else {
    put("Prop_Crate", 2.9, 0, 1.3, 0.4, g);
    put("Prop_Brick1", 2.7, 0, -1.2, 0.2, g);
  }
  return g;
}

// What each building kind is made of (K comes from game.js).
function kindStyle(kind, tier) {
  /* global K */
  switch (kind) {
    case K.HOUSE: return tier >= 1
      ? { walls: "Plaster", base: "UnevenBrick", floors: 2, roof: "gable", chimney: true, seed: 11 }
      : { walls: "Plaster", floors: 1, roof: "gable", chimney: true, seed: 3 };
    case K.SAWMILL: return { walls: "WoodGrid", floors: 1, roof: "gable", seed: 5, props: [["Prop_Crate", 2.9, 1.2, 0.3], ["Prop_Crate", 2.8, -0.4, 0]] };
    case K.TAVERN: return { walls: "Plaster", base: "UnevenBrick", floors: 2, roof: "gable", chimney: true, seed: 7, props: [["Prop_Crate", -2.9, 1.4, 0.4]] };
    case K.CHAPEL: return { walls: "Plaster", floors: 2, roof: "tower", seed: 9 };
    case K.TOWNHALL: return { walls: "UnevenBrick", floors: 2, roof: "tower", seed: 13 };
  }
  return null;
}

const TREES = ["CommonTree_1", "CommonTree_2", "CommonTree_3", "CommonTree_4", "CommonTree_5", "Pine_1", "Pine_2", "Pine_3", "Pine_4", "Pine_5"];
const models = new Map(); // key -> Object3D, built once
function model(key) {
  let o = models.get(key);
  if (o) return o;
  const [what, a, b] = key.split(":");
  if (what === "b") {
    const st = kindStyle(Number(a), Number(b));
    if (!st) return null;
    o = building(st);
    o.scale.setScalar(M);
    // where the chimney top ends up, for the smoke
    if (st.chimney) o.userData.smoke = new THREE.Vector3(1.1, st.floors * 3.12 + 1.9, -0.9).multiplyScalar(M);
  } else if (what === "u" || what === "c") {
    o = unfinished(what === "u", Number(a), Number(b));
    o.scale.setScalar(M);
  } else if (what === "t") {
    o = new THREE.Group();
    const t = pieces[TREES[Number(a)]].clone();
    t.rotation.y = (Number(b) * Math.PI) / 2;
    o.add(t);
    o.scale.setScalar(TREE_M);
  } else if (what === "s") { // a young tree
    o = new THREE.Group();
    o.add(pieces[Number(a) % 2 ? "Bush_Common" : "Bush_Common_Flowers"].clone());
    o.scale.setScalar(TREE_M * 0.9);
  } else if (what === "f") {
    o = new THREE.Group();
    const p = pieces[["Flower_3_Group", "Plant_1_Big", "Bush_Common_Flowers"][Number(a) % 3]].clone();
    p.rotation.y = Number(a) * 1.7;
    o.add(p);
    o.scale.setScalar(TREE_M * 0.75);
  } else if (what === "r") {
    o = new THREE.Group();
    const p = pieces["Rock_Medium_" + (1 + (Number(a) % 3))].clone();
    p.rotation.y = Number(a) * 1.3;
    o.add(p);
    o.scale.setScalar(TREE_M * (0.8 + (Number(a) % 4) * 0.12));
  }
  if (o) { o.updateMatrixWorld(true); models.set(key, o); }
  return o;
}

const sprites = new Map();
// the newest sprite of each model and turn, at any zoom or light: shown scaled
// while the right one waits its turn, so old pixel art never flashes up
const latest = new Map();
let spent = 0, missed = false, lastMissed = true, loading = true;
const BUDGET = 14; // ms of new sprites per frame; the rest wait for the next frames
function stand(key, rot, night) {
  return latest.get(key + "|" + rot + "|" + (night ? 1 : 0)) || latest.get(key + "|" + rot + "|" + (night ? 0 : 1)) || latest.get(key);
}
// Render the model under `key` turned for camera turn `rot`, at A px per half tile.
function sprite(key, rot, A, night) {
  const id = key + "|" + rot + "|" + A + "|" + (night ? 1 : 0);
  let s = sprites.get(id);
  if (s !== undefined) return s;
  const t0 = performance.now();
  if (spent > (loading ? 400 : BUDGET)) { missed = true; return stand(key, rot, night); }
  const o = model(key);
  if (!o) { sprites.set(id, null); return null; }
  o.rotation.y = -rot * Math.PI / 2;
  o.updateMatrixWorld(true);
  const L = night ? LIGHT.night : LIGHT.day;
  renderer.toneMappingExposure = L.exp;
  hemi.color.set(L.hemi[0]); hemi.groundColor.set(L.hemi[1]); hemi.intensity = L.hemi[2];
  sun.color.set(L.sun[0]); sun.intensity = L.sun[1];
  o.traverse((m) => { if (m.isMesh && m.material.userData.glass) m.material.emissiveIntensity = L.glow * 4; });

  // fit the camera to the model (and a little ground for its shadow)
  const box = new THREE.Box3().setFromObject(o);
  box.expandByVector(new THREE.Vector3(0.25, 0, 0.25));
  const inv = camera.matrixWorldInverse, v = new THREE.Vector3();
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < 8; i++) {
    v.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).applyMatrix4(inv);
    x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y);
  }
  const ppu = Math.SQRT2 * A; // pixels per tile
  const w = Math.max(2, Math.ceil((x1 - x0) * ppu)), h = Math.max(2, Math.ceil((y1 - y0) * ppu));
  camera.left = x0; camera.right = x0 + w / ppu; camera.top = y1; camera.bottom = y1 - h / ppu;
  camera.updateProjectionMatrix();
  const size = Math.max(box.max.x - box.min.x, box.max.z - box.min.z) * 2.2;
  ground.scale.set(size, size, 1);
  sun.position.set(-1.2, 3, 1.8).multiplyScalar(size).add(new THREE.Vector3(0, 0, 0));
  const sc = sun.shadow.camera;
  sc.left = -size; sc.right = size; sc.top = size; sc.bottom = -size; sc.near = 0.1; sc.far = size * 10;
  sc.updateProjectionMatrix();

  renderer.setSize(w, h, false);
  scene.add(o);
  renderer.render(scene, camera);
  scene.remove(o);
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  c.getContext("2d").drawImage(gl, 0, 0);
  // where the ground point under the model lands in the sprite
  const org = new THREE.Vector3(0, 0, 0).applyMatrix4(inv);
  s = { c, A, ax: (org.x - x0) * ppu, ay: (y1 - org.y) * ppu };
  if (o.userData.smoke) {
    const p = o.userData.smoke.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), o.rotation.y).applyMatrix4(inv);
    s.smoke = [(p.x - x0) * ppu - s.ax, (y1 - p.y) * ppu - s.ay];
  }
  sprites.set(id, s);
  latest.set(key + "|" + rot + "|" + (night ? 1 : 0), s);
  latest.set(key, s);
  if (window.createImageBitmap) createImageBitmap(c).then((b) => { s.c = b; }, () => {}); // faster to draw than a canvas
  spent += performance.now() - t0;
  if (sprites.size > 4000) sprites.clear(); // zooming around a lot
  return s;
}

function hash(x, y, k) { let h = (x * 374761393 + y * 668265263 + k * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; }

// Draw helpers for game.js: (cx, cy) is the screen point of the tile centre.
function drawSprite(g, s, cx, cy, A) {
  const k = A / s.A;
  if (k === 1) g.drawImage(s.c, Math.round(cx - s.ax), Math.round(cy - s.ay));
  else g.drawImage(s.c, Math.round(cx - s.ax * k), Math.round(cy - s.ay * k), Math.round(s.c.width * k), Math.round(s.c.height * k));
  return k;
}
function tree(g, x, y, stage, cx, cy, rot, A, night) {
  if (!pieces) return false;
  const h = hash(x, y, 3);
  const key = stage >= 2 ? "t:" + (h % TREES.length) + ":" + ((h >>> 8) % 4) : stage === 1 ? "s:" + (h % 2) : null;
  if (!key) return false;
  const s = sprite(key, rot, A, night);
  if (s === undefined) return true; // not drawn yet: skip a frame, never show old pixel art
  if (!s) return false;
  drawSprite(g, s, cx, cy, A);
  return true;
}
// Returns the chimney top on screen ([x, y]), true, or false if not drawn.
function house(g, kind, tier, cx, cy, rot, A, night) {
  if (!pieces) return false;
  const s = sprite("b:" + kind + ":" + (tier || 0), rot, A, night);
  if (s === undefined) return true; // not drawn yet: skip a frame, never show old pixel art
  if (!s) return false;
  const k = drawSprite(g, s, cx, cy, A);
  return s.smoke ? [cx + s.smoke[0] * k, cy + s.smoke[1] * k] : true;
}

// A ruin or a building site; returns the sprite's top on screen, or false.
function site(g, ruin, prog, x, y, cx, cy, rot, A, night) {
  if (!pieces) return false;
  const stage = Math.min(4, Math.floor(prog * 4.999));
  const s = sprite((ruin ? "u:" : "c:") + stage + ":" + (1 + hash(x, y, 9) % 997), rot, A, night);
  if (s === undefined) return [cx, cy - A]; // not drawn yet: skip a frame, never show old pixel art
  if (!s) return false;
  const k = drawSprite(g, s, cx, cy, A);
  return [cx, cy - Math.min(s.ay * k, A * (ruin ? 1.05 : 1.3))];
}

// A small 3D thing on a tile: "r" a rock, "f" flowers. n picks the variant.
function deco(g, what, n, cx, cy, rot, A, night) {
  if (!pieces) return false;
  const s = sprite(what + ":" + n, rot, A, night);
  if (s === undefined) return true; // not drawn yet: skip a frame, never show old pixel art
  if (!s) return false;
  drawSprite(g, s, cx, cy, A);
  return true;
}

window.HSWorld3D = {
  frame: () => { lastMissed = missed; missed = false; spent = 0; },
  settled: () => !!pieces && !lastMissed, // every sprite on screen is the right one
  loaded: () => { loading = false; }, site, deco, ready: () => !!pieces, tree, house, has: (kind) => !!kindStyle(kind, 0), sprite };
boot().catch((e) => console.error("3D world failed to load", e));
