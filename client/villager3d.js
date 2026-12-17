// 3D villagers. Bodies, outfits, hair and animations are Quaternius kits
// (CC0); hand tools and hats are lightweight procedural low-poly meshes.
// Each villager is posed and rendered into a small WebGL canvas, which is then
// drawn into the game's 2D canvas at the villager's place in the painter's
// order, so trees and houses still cover them the usual way.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone as cloneRig } from "three/addons/utils/SkeletonUtils.js";

const M = "./models/quat/";
const OUTFITS = ["Male_Peasant", "Female_Peasant", "Male_Ranger", "Female_Ranger"];
const HEADS = ["Head_Male", "Head_Female"];
// The look a player picks (the same fields the chain stores) decides the body:
// hair: short, long, bald, spiky, bun. Long hair and buns go with the female body.
const HAIR_STYLE = [["m", "Hair_SimpleParted"], ["f", "Hair_Long"], ["m", null], ["m", "Hair_Buzzed"], ["f", "Hair_Buns"]];
// hair colour: brown, black, blond, red, grey, violet (multiplies the grey hair texture)
const HAIR_COLORS = ["#6a4630", "#2b2622", "#e8c680", "#b0482a", "#a8a8a8", "#7a58b8"];
// skin: light, tan, brown, dark, pale (multiplies the skin texture)
const SKINS = ["#ffffff", "#ecc8a6", "#c8946c", "#8e5c3e", "#fff2ea"];
// shirt colour tints the outfit a little
const SHIRTS = ["#3f7fbf", "#c0392b", "#27ae60", "#8e44ad", "#e67e22", "#2c3e50", "#f1c40f", "#ecf0f1"];
const HOOD = 3; // the green hood is the ranger's outfit
const HAT_W = { 5: 0.1, 6: 0.095 }; // crowns sit a little lower and tighter
// gloves: none, leather, golden
const GLOVES = [null, "#6b4528", "#e8b84a"];

// Simple low-poly gear built in code
// (grip at the origin, handle up +Y, head toward -X).
const mat = (c, metal) => new THREE.MeshStandardMaterial({ color: c, roughness: metal ? 0.4 : 0.85, metalness: metal ? 0.3 : 0, emissive: metal ? c : "#000000", emissiveIntensity: metal ? 0.12 : 0 });
const WOOD = mat("#7a5232"), IRON = mat("#9aa3ab", true), BRASS = mat("#c89b3c", true);
function mesh(geo, m, x, y, z, rx, ry, rz) { const o = new THREE.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); o.rotation.set(rx || 0, ry || 0, rz || 0); return o; }
function handle(len) { return mesh(new THREE.CylinderGeometry(0.045, 0.05, len, 8), WOOD, 0, len / 2 - 0.25); }
function makeTool(kind) {
  const g = new THREE.Group();
  if (kind === "axe") {
    g.add(handle(1.15));
    g.add(mesh(new THREE.BoxGeometry(0.14, 0.22, 0.12), IRON, -0.04, 0.78));
    g.add(mesh(new THREE.BoxGeometry(0.28, 0.36, 0.055), IRON, -0.21, 0.78, 0, 0, 0, 0.14));
  } else if (kind === "sword") {
    g.add(mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.34, 8), WOOD, 0, -0.05));
    g.add(mesh(new THREE.SphereGeometry(0.06, 8, 6), BRASS, 0, -0.23));
    g.add(mesh(new THREE.BoxGeometry(0.32, 0.065, 0.09), BRASS, 0, 0.12));
    g.add(mesh(new THREE.BoxGeometry(0.095, 1.02, 0.04), IRON, 0, 0.66));
    g.add(mesh(new THREE.ConeGeometry(0.068, 0.22, 4), IRON, 0, 1.28, 0, 0, Math.PI / 4));
  } else if (kind === "pickaxe") {
    g.add(handle(1.2));
    // a curved iron head: two tapering points out from a collar
    g.add(mesh(new THREE.BoxGeometry(0.16, 0.16, 0.14), IRON, 0, 0.88));
    g.add(mesh(new THREE.ConeGeometry(0.07, 0.55, 6), IRON, -0.32, 0.83, 0, 0, 0, Math.PI / 2 - 0.25));
    g.add(mesh(new THREE.ConeGeometry(0.07, 0.55, 6), IRON, 0.32, 0.83, 0, 0, 0, -Math.PI / 2 + 0.25));
  } else if (kind === "hoe") {
    g.add(handle(1.3));
    g.add(mesh(new THREE.BoxGeometry(0.3, 0.05, 0.22), IRON, -0.14, 0.98, 0, 0, 0, -0.35));
  } else if (kind === "rod") {
    g.add(mesh(new THREE.CylinderGeometry(0.018, 0.04, 1.9, 6), WOOD, 0, 0.7));
    g.add(mesh(new THREE.TorusGeometry(0.06, 0.02, 6, 12), IRON, 0, 0.05, 0.05, 0, Math.PI / 2));
  }
  return g;
}

// Hats are built to fit the head they sit on (w = head width).
function makeHat(kind, w) {
  const g = new THREE.Group(), r = w * 0.55;
  if (kind === 1) { // straw hat
    const straw = mat("#d9b45a");
    g.add(mesh(new THREE.CylinderGeometry(r * 2, r * 2.05, r * 0.08, 20), straw, 0, r * 0.05));
    g.add(mesh(new THREE.CylinderGeometry(r * 0.85, r * 1.05, r * 0.7, 16), straw, 0, r * 0.4));
    g.add(mesh(new THREE.CylinderGeometry(r * 1.06, r * 1.06, r * 0.16, 16), mat("#8e3a24"), 0, r * 0.15));
  } else if (kind === 2) { // red cap
    const red = mat("#b8352a");
    g.add(mesh(new THREE.SphereGeometry(r * 1.08, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), red, 0, -r * 0.15));
    g.add(mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, r * 0.06, 16, 1, false, -Math.PI / 2, Math.PI), red, 0, -r * 0.12, r * 0.5));
  } else if (kind === 4) { // wizard hat
    const blue = mat("#3e3486");
    g.add(mesh(new THREE.CylinderGeometry(r * 1.9, r * 1.9, r * 0.07, 20), blue, 0, 0));
    g.add(mesh(new THREE.ConeGeometry(r * 1.05, r * 3.2, 16), blue, 0, r * 1.55, -r * 0.1, -0.12));
    g.add(mesh(new THREE.CylinderGeometry(r * 1.07, r * 1.07, r * 0.2, 16), mat("#e2b93b"), 0, r * 0.15));
  } else if (kind === 5) { // flower crown
    g.add(mesh(new THREE.TorusGeometry(r * 1.0, r * 0.14, 6, 24), mat("#4f8a35"), 0, r * 0.05, 0, Math.PI / 2));
    const cols = ["#f06292", "#fff176", "#ffffff", "#ba68c8"];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      g.add(mesh(new THREE.SphereGeometry(r * 0.3, 8, 6), mat(cols[i % 4]), Math.cos(a) * r, r * 0.12, Math.sin(a) * r));
    }
  } else if (kind === 6) { // golden crown
    const gold = mat("#e8b84a", true);
    g.add(mesh(new THREE.CylinderGeometry(r * 0.95, r * 0.95, r * 0.4, 16, 1, true), gold, 0, r * 0.2));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      g.add(mesh(new THREE.ConeGeometry(r * 0.18, r * 0.45, 4), gold, Math.cos(a) * r * 0.9, r * 0.6, Math.sin(a) * r * 0.9));
    }
    g.add(mesh(new THREE.SphereGeometry(r * 0.14, 8, 6), mat("#c62828", true), 0, r * 0.22, r * 0.96));
  }
  return g;
}
const PITCH = Math.atan(0.5), YAW = Math.PI / 4; // the game's 2:1 isometric view
const HEIGHT = 0.47; // a villager (1 unit tall) stands HEIGHT * cos(PITCH) = 0.42 tiles: two thirds of a house wall

const gl = document.createElement("canvas");
const renderer = new THREE.WebGLRenderer({ canvas: gl, alpha: true, antialias: true, premultipliedAlpha: true });
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.4;
const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight("#e6efff", "#7a8a58", 2.6));
const sun = new THREE.DirectionalLight("#fff0d8", 3.2);
sun.position.set(2, 6, 5); // from the camera side, so faces and clothes catch the light
scene.add(sun);

// The camera frames a box FRAME units wide around the villager's feet.
const FRAME = 2.4;
const camera = new THREE.OrthographicCamera(-FRAME / 2, FRAME / 2, FRAME / 2, -FRAME / 2, 0.1, 50);
const look = new THREE.Vector3(0, 0.55, 0);
camera.position.set(Math.sin(YAW) * Math.cos(PITCH) * 20, Math.sin(PITCH) * 20, Math.cos(YAW) * Math.cos(PITCH) * 20).add(look);
camera.lookAt(look);
camera.updateMatrixWorld();
camera.updateProjectionMatrix();
const feet = new THREE.Vector3(0, 0, 0).project(camera);
const FEET = [(feet.x + 1) / 2, (1 - feet.y) / 2]; // where the feet land in the frame, 0..1

let parts = null, K = 1;
const clips = new Map(), props = {}, insts = new WeakMap();
const PROP_LEN = { axe: 0.42, sword: 0.5, pickaxe: 0.44, hoe: 0.5, rod: 0.75 }; // in villager heights
const PROP_ROT = [0, 0, 0];

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

async function boot() {
  const loader = new GLTFLoader();
  const load = (f) => loader.loadAsync(f);
  const names = [...OUTFITS, ...HEADS, ...HAIR_STYLE.map((h) => h[1]).filter(Boolean), "Hair_Beard"];
  const [got, a1, a2] = await Promise.all([
    Promise.all([...new Set(names)].map(async (n) => [n, (await load(M + n + ".glb")).scene])),
    load(M + "anim1.glb"), load(M + "anim2.glb"),
  ]);
  for (const c of [...a1.animations, ...a2.animations]) clips.set(c.name, c);
  for (const k of ["axe", "sword", "pickaxe", "hoe", "rod"]) {
    const s = makeTool(k);
    const size = new THREE.Box3().setFromObject(s).getSize(new THREE.Vector3());
    props[k] = { scene: s, len: Math.max(size.x, size.y, size.z) };
  }
  const box = new THREE.Box3().setFromObject(got[0][1]);
  K = 1 / (box.max.y - box.min.y); // every villager stands 1 unit tall
  parts = Object.fromEntries(got);
}

// Dress an outfit with a head or hair: their skinned meshes follow its bones.
function wear(root, part, tint) {
  const host = root.getObjectByProperty("type", "SkinnedMesh").parent;
  part.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const c = m.clone();
    c.material = m.material.clone();
    if (tint) tint(c.material);
    host.add(c);
    c.bind(new THREE.Skeleton(m.skeleton.bones.map((b) => root.getObjectByName(b.name) || b), m.skeleton.boneInverses), m.bindMatrix);
  });
}

function instFor(who) {
  const key = (who.look ? JSON.stringify(who.look) : "") + (who.name || "");
  let it = insts.get(who);
  if (it && it.key === key) return it; // a new look gets a new body
  const h = hash(key), lk = who.look || {};
  const [sex, style] = HAIR_STYLE[(lk.hair ?? h >>> 1) % HAIR_STYLE.length];
  const female = sex === "f", ranger = lk.hat === HOOD;
  const root = cloneRig(parts[(female ? "Female_" : "Male_") + (ranger ? "Ranger" : "Peasant")]);
  const hair = new THREE.Color(HAIR_COLORS[(lk.hairColor ?? h >>> 3) % HAIR_COLORS.length]);
  const skin = new THREE.Color(SKINS[(lk.skin ?? h >>> 5) % SKINS.length]);
  const tint = (list, i) => new THREE.Color("#ffffff").lerp(new THREE.Color(list[i % list.length]), 0.4);
  const shirt = tint(SHIRTS, lk.shirt ?? h >>> 7), pants = tint(SHIRTS, lk.pants ?? h >>> 13);
  const isSkin = (m) => /Superhero|Regular|Skin|Body/i.test(m.name) && !/Hair|Eye/i.test(m.name);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.material = o.material.clone();
    // shirt colour on the body and sleeves, trouser colour on the legs, boots left as they are
    o.material.color.copy(isSkin(o.material) ? skin : /_Legs/.test(o.name) ? pants : /_Feet/.test(o.name) ? new THREE.Color("#ffffff") : shirt);
  });
  wear(root, parts[female ? "Head_Female" : "Head_Male"], (m) => { if (/Hair/i.test(m.name)) m.color.copy(hair); else if (isSkin(m)) m.color.copy(skin); });
  if (style && !ranger) wear(root, parts[style], (m) => m.color.copy(hair));
  // bald men, and some others, wear a beard
  if (!female && (!style || (h >>> 9) % 3 === 0)) wear(root, parts.Hair_Beard, (m) => m.color.copy(hair));
  root.scale.setScalar(K);
  root.updateMatrixWorld(true);
  // a hat sits on top of the head and hair and follows the head bone
  if (lk.hat && lk.hat !== HOOD) {
    // (skinned bounds are not posed before the first render, so go by the head bone:
    // the skull sits about 0.1 villager heights above it)
    const hb = root.getObjectByName("Head"), p = hb.getWorldPosition(new THREE.Vector3());
    const hat = makeHat(lk.hat, HAT_W[lk.hat] || 0.105);
    hat.position.set(p.x, p.y + 0.105, p.z + 0.008);
    hat.updateMatrixWorld(true); // placed in world units, then handed to the bone
    hb.attach(hat);
  }
  // gloves: mitts over both hands
  const glove = GLOVES[lk.gloves || 0];
  if (glove) {
    for (const side of ["l", "r"]) {
      const hb = root.getObjectByName("hand_" + side), mb = root.getObjectByName("middle_01_" + side);
      if (!hb || !mb) continue;
      const a = hb.getWorldPosition(new THREE.Vector3()), b = mb.getWorldPosition(new THREE.Vector3());
      const m = mesh(new THREE.SphereGeometry(1, 10, 8), mat(glove, lk.gloves === 2));
      const len = a.distanceTo(b);
      m.scale.set(len * 0.5, len * 0.95, len * 0.62);
      m.position.copy(a).lerp(b, 0.55);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      m.updateMatrixWorld(true);
      hb.attach(m);
    }
  }
  // tools ride in the right hand
  const hand = root.getObjectByName("hand_r"), tools = {};
  const ws = hand.getWorldScale(new THREE.Vector3()).x;
  for (const [k, p] of Object.entries(props)) {
    const t = p.scene.clone();
    t.scale.setScalar(PROP_LEN[k] / (p.len * ws));
    t.rotation.set(...PROP_ROT);
    t.visible = false; hand.add(t); tools[k] = t;
  }
  const IDLES = ["Idle_Loop", "Idle_Loop", "Idle_Talking_Loop", "Idle_FoldArms_Loop"];
  it = { key, root, mixer: new THREE.AnimationMixer(root), tools, action: null, name: "", last: 0, px: who.px, py: who.py, dir: [0, 1], phase: (h % 1000) / 1000, idle: IDLES[(h >>> 11) % IDLES.length] };
  insts.set(who, it);
  return it;
}

const ONCE = new Set(["Interact", "Consume", "PickUp_Table", "Chest_Open"]);
function setAnim(it, name, speed) {
  const clip = clips.get(name) || clips.get("Idle_Loop");
  if (it.name !== name) {
    const next = it.mixer.clipAction(clip);
    next.reset();
    next.setLoop(ONCE.has(name) ? THREE.LoopOnce : THREE.LoopRepeat);
    next.clampWhenFinished = true;
    next.play();
    if (it.action) { next.fadeIn(0.2); it.action.fadeOut(0.2); }
    else next.time = it.phase * clip.duration; // first pose at once; villagers don't all move in step
    it.action = next; it.name = name;
  }
  it.action.timeScale = speed || 1;
}

// What a game action looks like, for how long, and what is in the hand.
const ACTS = {
  chop: ["TreeChopping_Loop", 1.8, "axe"], mine: ["TreeChopping_Loop", 1.8, "pickaxe"], breakBlock: ["TreeChopping_Loop", 1, "pickaxe"],
  fish: ["Idle_Lantern_Loop", 2.5, "rod"], till: ["Farm_Harvest", 1.4, "hoe"],
  forage: ["Farm_Harvest", 1.6], harvest: ["Farm_Harvest", 1.6], plant: ["Farm_PlantSeed", 1.6], plantTree: ["Farm_PlantSeed", 1.6],
  water: ["Farm_Watering", 1.6], fertilize: ["Farm_Watering", 1.4], buyPlot: ["Interact", 1.1], placeBlock: ["Interact", 0.9],
  eat: ["Consume", 1.6], drink: ["Consume", 1.6], sleep: ["Sitting_Idle_Loop", 2.5], cook: ["Fixing_Kneeling", 1.6],
  sell: ["Interact", 1.1], contribute: ["Interact", 1.1], propose: ["Interact", 1.1], craft: ["Fixing_Kneeling", 1.6], craftTool: ["Fixing_Kneeling", 1.6],
  spar: ["Sword_Regular_Combo", 2.4, "sword"],
};
// training at the yard: log carry, sledge push, beam hops, sparring
const TRAIN = [["Walk_Carry_Loop"], ["Push_Loop"], ["Jump_Loop"], ["Sword_Regular_Combo", "sword"]];

function act(who, name, args) {
  let a = ACTS[name];
  if (name === "breakBlock" && args && /tree|log|wood/i.test(String(args[0]))) a = ACTS.chop;
  if (name === "forage") { // what the ground around says: fish by water, dig on rock, chop in the woods
    try {
      const x = Math.round(who.px), y = Math.round(who.py), near = new Set();
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) near.add(terrainAt(x + dx, y + dy));
      /* global terrainAt, T */
      if (near.has(T.MOUNTAIN)) a = ACTS.mine; else if (near.has(T.FOREST)) a = ACTS.chop; else if (near.has(T.WATER)) a = ACTS.fish;
    } catch (e) { /* keep the plain gathering pose */ }
  }
  if (!a || !who) return;
  who.act3d = { anim: a[0], tool: a[2], until: performance.now() + a[1] * 1000 };
  const tx = args && args.length >= 2 && typeof args[args.length - 2] === "number" ? args[args.length - 2] : null;
  if (tx !== null) { // turn toward the tile being worked
    const ty = args[args.length - 1], dx = tx - who.px, dy = ty - who.py;
    if (dx || dy) who.face = [Math.sign(Math.round(dx)), Math.sign(Math.round(dy))];
  }
}

// Draw villager `who` standing at screen point (cx, cy) on canvas context g,
// with ts = pixels per tile. Returns the screen y just above the head,
// or null while the models are still loading.
// Other villagers keep their last picture and are re-rendered at a few frames a
// second, at most BUDGET of them per game frame, so a crowded valley costs about
// the same as an empty one. The player (and previews, which pass opt) always
// render fresh.
const BUDGET = 4;
let budget = BUDGET, built = 0;
function draw(g, who, cx, cy, ts, opt) {
  if (!parts) return null;
  const hot = !!opt;
  opt = opt || {};
  // Building a body is the slow part: at most two new ones per frame (the 2D
  // sprite stands in meanwhile), so a crowd arriving does not freeze the game.
  if (!hot && !insts.get(who)) { if (built >= 2) return null; built++; }
  const it = instFor(who), now = performance.now();
  const mx = who.px - it.px, my = who.py - it.py;
  if (Math.abs(mx) + Math.abs(my) > 0.002) it.dir = [mx, my];
  it.px = who.px; it.py = who.py;
  const busy = who.act3d && who.act3d.until > now && !who.moving;
  const f = opt.face || (busy && who.face) || it.dir; // face the work while working
  const v = window.rotDir ? window.rotDir(f[0], f[1]) : f;
  if (v[0] || v[1]) it.root.rotation.y = Math.atan2(v[0], v[1]);

  let anim = it.idle, speed = 1, tool = null;
  const a = who.act3d && who.act3d.until > now ? who.act3d : null;
  if (opt.anim) { anim = opt.anim; tool = opt.tool || null; }
  else if (opt.train != null) [anim, tool] = TRAIN[opt.train] || TRAIN[0];
  else if (a && !who.moving) { anim = a.anim; tool = a.tool || null; }
  else if (who.moving) { anim = opt.run ? "Jog_Fwd_Loop" : "Walk_Loop"; speed = opt.run ? 1.1 : 1.15; }
  const px = Math.round(ts * HEIGHT * FRAME);
  const sig = anim + "|" + tool + "|" + it.root.rotation.y.toFixed(2) + "|" + px;
  const due = !it.c || it.sig !== sig || now - it.lastR > (anim === it.idle ? 140 : 66);
  if (hot || (due && (budget > 0 || !it.c))) {
    if (!hot) budget--;
    setAnim(it, anim, speed);
    for (const [k, t] of Object.entries(it.tools)) t.visible = k === tool;
    it.mixer.update(it.lastR ? Math.min(0.2, (now - it.lastR) / 1000) : 0);
    it.lastR = now;
    if (gl.width !== px) renderer.setSize(px, px, false);
    scene.add(it.root);
    renderer.render(scene, camera);
    scene.remove(it.root);
    if (hot) it.c = null;
    else {
      if (!it.c || it.c.width !== px) { it.c = document.createElement("canvas"); it.c.width = it.c.height = px; }
      const c2 = it.c.getContext("2d");
      c2.clearRect(0, 0, px, px);
      c2.drawImage(gl, 0, 0);
      it.sig = sig;
    }
  }
  g.drawImage(hot ? gl : it.c, Math.round(cx - FEET[0] * px), Math.round(cy - FEET[1] * px));
  return Math.round(cy - Math.cos(PITCH) * ts * HEIGHT) - 3;
}

window.HS3D = { draw, act, ready: () => !!parts, frame: () => { budget = BUDGET; built = 0; } };
boot().catch((e) => console.error("3D villagers failed to load", e));
