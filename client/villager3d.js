// 3D villagers. Bodies, outfits, hair and animations are Quaternius kits
// (CC0); the axe and sword are from KayKit (CC0, Kay Lousberg).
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
const PROP_LEN = { axe: 0.42, sword: 0.5 }; // in villager heights
const PROP_ROT = [0, 0, 0];

function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; }

async function boot() {
  const loader = new GLTFLoader();
  const load = (f) => loader.loadAsync(f);
  const names = [...OUTFITS, ...HEADS, ...HAIR_STYLE.map((h) => h[1]).filter(Boolean), "Hair_Beard"];
  const [got, a1, a2, axe, sword] = await Promise.all([
    Promise.all([...new Set(names)].map(async (n) => [n, (await load(M + n + ".glb")).scene])),
    load(M + "anim1.glb"), load(M + "anim2.glb"),
    load("./models/kaykit/props/axe_1handed.gltf"), load("./models/kaykit/props/sword_1handed.gltf"),
  ]);
  for (const c of [...a1.animations, ...a2.animations]) clips.set(c.name, c);
  for (const [k, s] of Object.entries({ axe: axe.scene, sword: sword.scene })) {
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
  let it = insts.get(who);
  if (it) return it;
  const key = (who.look ? JSON.stringify(who.look) : "") + (who.name || "");
  const h = hash(key), lk = who.look || {};
  const [sex, style] = HAIR_STYLE[(lk.hair ?? h >>> 1) % HAIR_STYLE.length];
  const female = sex === "f", ranger = lk.hat === HOOD;
  const root = cloneRig(parts[(female ? "Female_" : "Male_") + (ranger ? "Ranger" : "Peasant")]);
  const hair = new THREE.Color(HAIR_COLORS[(lk.hairColor ?? h >>> 3) % HAIR_COLORS.length]);
  const skin = new THREE.Color(SKINS[(lk.skin ?? h >>> 5) % SKINS.length]);
  const cloth = new THREE.Color("#ffffff").lerp(new THREE.Color(SHIRTS[(lk.shirt ?? h >>> 7) % SHIRTS.length]), 0.35);
  const isSkin = (m) => /Superhero|Regular|Skin|Body/i.test(m.name) && !/Hair|Eye/i.test(m.name);
  root.traverse((o) => {
    if (!o.isMesh) return;
    o.frustumCulled = false; o.material = o.material.clone();
    o.material.color.copy(isSkin(o.material) ? skin : cloth);
  });
  wear(root, parts[female ? "Head_Female" : "Head_Male"], (m) => { if (/Hair/i.test(m.name)) m.color.copy(hair); else if (isSkin(m)) m.color.copy(skin); });
  if (style && !ranger) wear(root, parts[style], (m) => m.color.copy(hair));
  // bald men, and some others, wear a beard
  if (!female && (!style || (h >>> 9) % 3 === 0)) wear(root, parts.Hair_Beard, (m) => m.color.copy(hair));
  root.scale.setScalar(K);
  root.updateMatrixWorld(true);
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
  it = { root, mixer: new THREE.AnimationMixer(root), tools, action: null, name: "", last: 0, px: who.px, py: who.py, dir: [0, 1], phase: (h % 1000) / 1000, idle: IDLES[(h >>> 11) % IDLES.length] };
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
  chop: ["TreeChopping_Loop", 1.8, "axe"], mine: ["TreeChopping_Loop", 1.8, "axe"], breakBlock: ["TreeChopping_Loop", 1, "axe"],
  forage: ["Farm_Harvest", 1.6], harvest: ["Farm_Harvest", 1.6], plant: ["Farm_PlantSeed", 1.6], plantTree: ["Farm_PlantSeed", 1.6],
  water: ["Farm_Watering", 1.6], fertilize: ["Farm_Watering", 1.4], buyPlot: ["Interact", 1.1], placeBlock: ["Interact", 0.9],
  eat: ["Consume", 1.6], drink: ["Consume", 1.6], sleep: ["Sitting_Idle_Loop", 2.5], cook: ["Fixing_Kneeling", 1.6],
  sell: ["Interact", 1.1], contribute: ["Interact", 1.1], propose: ["Interact", 1.1], craft: ["Fixing_Kneeling", 1.6], craftTool: ["Fixing_Kneeling", 1.6],
  spar: ["Sword_Regular_Combo", 2.4, "sword"],
};
// training at the yard: log carry, sledge push, beam hops, sparring
const TRAIN = [["Walk_Carry_Loop"], ["Push_Loop"], ["Jump_Loop"], ["Sword_Regular_Combo", "sword"]];

function act(who, name, args) {
  const a = ACTS[name];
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
function draw(g, who, cx, cy, ts, opt) {
  if (!parts) return null;
  opt = opt || {};
  const it = instFor(who), now = performance.now();
  const dt = it.last ? Math.min(0.1, (now - it.last) / 1000) : 0;
  it.last = now;
  const mx = who.px - it.px, my = who.py - it.py;
  if (Math.abs(mx) + Math.abs(my) > 0.002) it.dir = [mx, my];
  it.px = who.px; it.py = who.py;
  const f = opt.face || it.dir;
  const v = window.rotDir ? window.rotDir(f[0], f[1]) : f;
  if (v[0] || v[1]) it.root.rotation.y = Math.atan2(v[0], v[1]);

  let anim = it.idle, speed = 1, tool = null;
  const a = who.act3d && who.act3d.until > now ? who.act3d : null;
  if (opt.anim) { anim = opt.anim; tool = opt.tool || null; }
  else if (opt.train != null) [anim, tool] = TRAIN[opt.train] || TRAIN[0];
  else if (a && !who.moving) { anim = a.anim; tool = a.tool || null; }
  else if (who.moving) { anim = opt.run ? "Jog_Fwd_Loop" : "Walk_Loop"; speed = opt.run ? 1.1 : 1.15; }
  setAnim(it, anim, speed);
  for (const [k, t] of Object.entries(it.tools)) t.visible = k === tool;
  it.mixer.update(dt);

  const px = Math.round(ts * HEIGHT * FRAME);
  if (gl.width !== px) renderer.setSize(px, px, false);
  scene.add(it.root);
  renderer.render(scene, camera);
  scene.remove(it.root);
  g.drawImage(gl, Math.round(cx - FEET[0] * px), Math.round(cy - FEET[1] * px));
  return Math.round(cy - Math.cos(PITCH) * ts * HEIGHT) - 3;
}

window.HS3D = { draw, act, ready: () => !!parts };
boot().catch((e) => console.error("3D villagers failed to load", e));
