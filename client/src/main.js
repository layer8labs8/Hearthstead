// Hearthstead Main Orchestrator: unified 2D side-view sandbox & survival loop.
import { T, W, IT, TILE_SPEC, ITEM_SPEC, RECIPES, TRADE_PRICES, buildAtlas, bestPickTier } from "./items.js";
import { World, WORLD_W, WORLD_H, SPAWN_X, SPAWN_Y } from "./world.js";
import { moveBody, updateDrops } from "./physics.js";
import { createPlayer, addBagItem, subBagItem, activeItemId, syncHotbar, updateSurvival, trySpawnMob, updateMobs, updateAmbient, createDemoPeers, updatePeers } from "./entities.js";
import { renderGame, TS } from "./render.js";
import { ChainBridge, LIVE } from "./chain.js";
import { UI } from "./ui.js";
import { playSfx } from "./sfx.js";

const SAVE_KEY = "hearthstead-v4-demo";
const canvas = document.querySelector("#game");
const ctx = canvas.getContext("2d");

buildAtlas();

const world = new World();
let player = null;
let ready = false;
let peers = LIVE ? [] : createDemoPeers();
let mobs = [];
let drops = [];
let ambient = [];
let particles = [];
let floats = [];
let slashes = [];
let chat = LIVE ? [] : [["Pippin", "Press E to craft tools & walls, right-click to place!"], ["Bramble", "Explore west to the lake or east to Iron Peaks!"]];
let leaders = [];
let teams = { humans: [1, 0], ai: [2, 85] };
let nightOverride = null;
let mobTimer = 3;
let saveTimer = 0;

const keys = new Set();
const mouse = { x: 0, y: 0, down: false, right: false, tx: -1, ty: -1, inside: false };
const mining = { active: false, tx: -1, ty: -1, prog: 0, need: 1, hitTimer: 0, bg: false };
const cam = { x: SPAWN_X * TS, y: SPAWN_Y * TS };

const isNightNow = () => { const h = new Date().getUTCHours(); return h >= 18 || h < 6; };
const isNight = () => (nightOverride === null ? isNightNow() : nightOverride);

function addFloat(x, y, text, col = "#fff59d") { floats.push({ x, y, text, col, t0: performance.now(), life: 1050 }); }
function addParticles(x, y, col, n = 8) {
  for (let i = 0; i < n; i++) particles.push({ x, y, vx: (Math.random() - 0.5) * 6, vy: -Math.random() * 5 - 1.5, col, t: 0, life: 0.4 + Math.random() * 0.35 });
}
function spawnDrop(x, y, item, qty = 1) {
  if (!item || qty <= 0) return;
  for (let i = 0; i < qty; i++) {
    drops.push({ x: x + 0.5, y: y + 0.5, vx: (Math.random() - 0.5) * 3.5, vy: -3.2 - Math.random() * 1.8, item, qty: 1, age: 0 });
  }
}

function saveDemo() {
  if (LIVE || !player) return;
  const fg = [], bg = [], sg = [];
  for (let y = 0; y < WORLD_H; y++) {
    for (let x = 0; x < WORLD_W; x++) {
      const id = y * WORLD_W + x;
      if (world.fg[id] !== world.genFg(x, y)) fg.push([x, y, world.fg[id]]);
      if (world.bg[id] !== world.genBg(x, y)) bg.push([x, y, world.bg[id]]);
    }
  }
  for (const [id, txt] of world.signs) sg.push([id % WORLD_W, Math.floor(id / WORLD_W), txt]);
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      player: { name: player.name, look: player.look, x: player.x, y: player.y, hp: player.hp, hunger: player.hunger, hearth: player.hearth, rep: player.rep, blocks: player.blocks, slain: player.slain, bag: player.bag, hotbar: player.hotbar, slot: player.slot },
      fg, bg, sg, chat: chat.slice(-15),
    }));
  } catch {}
}

function loadDemo() {
  try {
    const d = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (!d || !d.player) return false;
    player = createPlayer(d.player.name, d.player.look);
    Object.assign(player, d.player);
    syncHotbar(player);
    world.applyDeltas(d.fg || [], d.bg || [], d.sg || []);
    if (d.chat) chat = d.chat;
    return true;
  } catch { return false; }
}

// ------------------------------------------------------------ UI & Chain Bridge
const ui = new UI({
  getState: () => ({
    ready, player, world, chat,
    leaders: LIVE ? leaders : [
      { name: player?.name || "You", rep: player?.rep || 0, blocks: player?.blocks || 0, slain: player?.slain || 0, ai: false },
      { name: "Pippin", rep: 54, blocks: 38, slain: 4, ai: true },
      { name: "Bramble", rep: 31, blocks: 24, slain: 2, ai: true },
    ].sort((a, b) => b.rep - a.rep),
    teams: LIVE ? teams : { humans: [1, player?.rep || 0], ai: [2, 85] },
    night: isNight(),
    chainStatus: chain.status(),
  }),
  onSelectSlot: (i) => {
    if (!player) return;
    player.slot = i;
    ui.flashSlotLabel();
    ui.updateHUD(true);
  },
  onAssignSlot: (itemId) => {
    if (!player) return;
    const prev = player.hotbar.indexOf(itemId);
    if (prev >= 0) player.hotbar[prev] = player.hotbar[player.slot];
    player.hotbar[player.slot] = itemId;
    ui.flashSlotLabel();
    ui.updateHUD(true);
  },
  onCraft: (recipeID) => {
    const r = RECIPES[recipeID];
    if (!r || !player) return false;
    if ((player.bag[r.in1] || 0) < r.q1 || (r.in2 && (player.bag[r.in2] || 0) < r.q2)) return false;
    subBagItem(player, r.in1, r.q1);
    if (r.in2) subBagItem(player, r.in2, r.q2);
    addBagItem(player, r.out, r.qty);
    player.rep += 2;
    playSfx("craft");
    chain.craft(recipeID, 1);
    saveDemo();
    ui.updateHUD(true);
    return true;
  },
  onTrade: (itemId) => {
    const price = TRADE_PRICES[itemId];
    if (!price || !player || !subBagItem(player, itemId, 1)) return false;
    player.hearth += price;
    player.rep += 1;
    playSfx("coin");
    chain.trade(itemId, 1);
    saveDemo();
    ui.updateHUD(true);
    return true;
  },
  onSay: (text) => {
    if (!player) return;
    player.say = { text, until: Date.now() + 7000 };
    chat.push([player.name, text]);
    if (chat.length > 20) chat.shift();
    chain.say(text);
    saveDemo();
  },
  onJoin: async (name, look) => {
    if (LIVE) {
      await chain.join(name, look);
    } else {
      player = createPlayer(name, look);
      ready = true;
      document.querySelector("#hud").classList.remove("hidden");
      ui.flashSlotLabel();
      ui.updateHUD(true);
      saveDemo();
    }
  },
  onSetLook: (look) => {
    if (!player) return;
    player.look = { ...look };
    chain.setLook(look);
    saveDemo();
  },
  onToggleNight: () => {
    nightOverride = nightOverride === null ? !isNightNow() : (nightOverride ? false : null);
    world.lightDirty = true;
    ui.updateHUD(true);
  },
  onPlaceSign: (x, y, text) => {
    if (!player || !subBagItem(player, T.SIGN, 1)) return;
    world.setFg(x, y, T.SIGN);
    world.signs.set(y * WORLD_W + x, text);
    player.blocks++;
    playSfx("place");
    chain.placeSign(x, y, text);
    saveDemo();
    ui.updateHUD(true);
  },
});

const chain = new ChainBridge({
  onLive: (data, force) => {
    world.applyDeltas(data.fg, data.bg, data.signs);
    chat = data.chat || [];
    leaders = data.leaders || [];
    teams = data.teams || teams;
    const oldMap = new Map(peers.map((p) => [p.name, p]));
    peers = (data.players || []).filter((p) => !data.me || p.name !== data.me.name).map((v) => {
      const prev = oldMap.get(v.name) || { name: v.name, x: v.x + 0.5, y: v.y + 0.99, vx: 0, vy: 0, w: 0.64, h: 1.56, face: 1, walkPhase: 0 };
      prev.goalX = v.x;
      prev.look = { skin: v.look[0], hair: v.look[1], hairColor: v.look[2], shirt: v.look[3], pants: v.look[4], hat: v.look[5] };
      prev.pick = v.pick; prev.armor = v.armor; prev.ai = v.ai;
      if (v.say && (!prev.say || prev.say.text !== v.say)) prev.say = { text: v.say, until: Date.now() + 7000 };
      return prev;
    });
    if (data.me) {
      const me = data.me;
      const myPeer = (data.players || []).find((p) => p.name === me.name);
      if (!player) {
        const l = myPeer ? { skin: myPeer.look[0], hair: myPeer.look[1], hairColor: myPeer.look[2], shirt: myPeer.look[3], pants: myPeer.look[4], hat: myPeer.look[5] } : undefined;
        player = createPlayer(me.name, l);
        player.x = me.x + 0.5; player.y = me.y + 0.99;
        ready = true;
        document.querySelector("#hud").classList.remove("hidden");
      }
      if (force) {
        player.bag = {};
        for (const [k, v] of Object.entries(me.bag || {})) player.bag[Number(k)] = v;
        syncHotbar(player);
      }
      player.hearth = me.hearth; player.rep = me.rep; player.blocks = me.blocks; player.slain = me.slain;
      ui.updateHUD(true);
    }
  },
  onStatus: () => ui.updateHUD(true),
  openModal: (h) => ui.openModal(h),
  closeModal: () => ui.closeModal(),
  toast: (m, b) => ui.toast(m, b),
});

// ------------------------------------------------------------ Gameplay Interactions
function toolSpeedFor(tileId) {
  const sp = TILE_SPEC[tileId];
  const held = ITEM_SPEC[activeItemId(player)];
  if (!held || held.kind !== "tool") return 1.0;
  if (sp.pick && held.tool === "pick") return held.speed;
  if (sp.axe && held.tool === "axe") return held.speed;
  return 1.15;
}

function tryAttack(wx, wy) {
  const held = ITEM_SPEC[activeItemId(player)];
  const dmg = (held && held.dmg) || 3;
  let hit = false;
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i];
    if (Math.hypot(m.x - wx, (m.y - m.h / 2) - wy) <= 1.35 && Math.hypot(m.x - player.x, m.y - player.y) <= 3.8) {
      m.hp -= dmg;
      m.flash = 0.18;
      m.vx = (m.x >= player.x ? 1 : -1) * 6.8;
      m.vy = -5.4;
      hit = true;
      addFloat(m.x, m.y - m.h, "-" + dmg, "#ff8a80");
      addParticles(m.x, m.y - m.h / 2, m.col, 10);
      playSfx("hit");
      if (m.hp <= 0) {
        player.hearth += m.hearth;
        player.slain++;
        player.rep += 4;
        for (const [it, q] of m.drops) spawnDrop(m.x - 0.5, m.y - 0.8, it, q);
        addFloat(m.x, m.y - 1.2, `+${m.hearth}`, "#ffd54f");
        addParticles(m.x, m.y - 0.6, "#ffd54f", 16);
        playSfx("coin");
        chain.slay(m.kind);
        mobs.splice(i, 1);
      }
    }
  }
  if (hit || (held && held.kind === "weapon")) {
    player.swing = 0.22;
    slashes.push({ x: player.x + player.face * 0.85, y: player.y - 0.85, face: player.face, t0: performance.now(), life: 155 });
    if (!hit) playSfx("slash");
  }
  return hit;
}

function handleRightClick(tx, ty) {
  if (!player || !world.inBounds(tx, ty)) return;
  const inReach = Math.hypot(tx + 0.5 - player.x, ty + 0.5 - (player.y - 0.8)) <= 5.2;
  const fg = world.fgAt(tx, ty);

  // 1. Interact with world stations / doors / signs!
  if (inReach) {
    if (fg === T.DOOR_CLOSED || fg === T.DOOR_OPEN) {
      const next = fg === T.DOOR_CLOSED ? T.DOOR_OPEN : T.DOOR_CLOSED;
      world.setFg(tx, ty, next);
      chain.queueEdit(0, tx, ty, next);
      // Also toggle stacked partner door tile if present!
      if (world.fgAt(tx, ty - 1) === fg) { world.setFg(tx, ty - 1, next); chain.queueEdit(0, tx, ty - 1, next); }
      if (world.fgAt(tx, ty + 1) === fg) { world.setFg(tx, ty + 1, next); chain.queueEdit(0, tx, ty + 1, next); }
      playSfx("door");
      saveDemo();
      return;
    }
    if (fg === T.WORKBENCH) { ui.openBag(0); return; }
    if (fg === T.FURNACE) { ui.openBag(1); return; }
    if (fg === T.SIGN) { ui.openSignRead(tx, ty, world.signAt(tx, ty)); return; }
  }

  const heldId = activeItemId(player);
  const spec = ITEM_SPEC[heldId];
  if (!spec) return;

  // 2. Eat food (works anywhere!)
  if (spec.kind === "food") {
    if (player.hunger >= player.maxHunger && player.hp >= player.maxHp) return;
    subBagItem(player, heldId, 1);
    player.hunger = Math.min(player.maxHunger, player.hunger + spec.hunger);
    player.hp = Math.min(player.maxHp, player.hp + spec.heal);
    addFloat(player.x, player.y - 1.7, `+${spec.heal} ♥`, "#ff5252");
    playSfx("eat");
    chain.eat(heldId);
    saveDemo();
    ui.updateHUD(true);
    return;
  }

  if (!inReach) return;

  // 3. Place Sign
  if (spec.kind === "sign") {
    if (fg === T.AIR) ui.openSignWrite(tx, ty);
    return;
  }

  // 4. Place Background Wall (for real enclosed cabins & castles anywhere!)
  if (spec.kind === "wall") {
    const oldBg = world.bgAt(tx, ty);
    if (oldBg === spec.wall) return;
    if (!subBagItem(player, heldId, 1)) return;
    if (oldBg === W.TIMBER) addBagItem(player, IT.WALL_TIMBER, 1);
    if (oldBg === W.STONE_BRICK) addBagItem(player, IT.WALL_STONE, 1);
    world.setBg(tx, ty, spec.wall);
    chain.queueEdit(1, tx, ty, spec.wall);
    player.blocks++;
    player.swing = 0.16;
    addParticles(tx + 0.5, ty + 0.5, "#8d5b2d", 6);
    playSfx("place");
    saveDemo();
    ui.updateHUD(true);
    return;
  }

  // 5. Place Foreground Block
  if (spec.kind === "block") {
    if (fg !== T.AIR && fg !== T.WATER && fg !== T.LEAVES && fg !== T.BUSH) return;
    if (TILE_SPEC[spec.tile].solid) {
      const px0 = player.x - player.w / 2, px1 = player.x + player.w / 2, py0 = player.y - player.h, py1 = player.y;
      if (tx + 1 > px0 && tx < px1 && ty + 1 > py0 && ty < py1) return;
    }
    if (!subBagItem(player, heldId, 1)) return;
    world.setFg(tx, ty, spec.tile);
    chain.queueEdit(0, tx, ty, spec.tile);
    player.blocks++;
    player.swing = 0.16;
    addParticles(tx + 0.5, ty + 0.5, TILE_SPEC[spec.tile].chip, 7);
    playSfx("place");
    saveDemo();
    ui.updateHUD(true);
  }
}

// ------------------------------------------------------------ Input Listeners
addEventListener("keydown", (e) => {
  const k = e.key.toLowerCase();
  if (ui.modalOpen) { if (e.key === "Escape") ui.closeModal(); return; }
  if (!ready || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
  if ([" ", "arrowup", "arrowdown", "arrowleft", "arrowright"].includes(k)) e.preventDefault();
  keys.add(k);
  if (k === "w" || k === " " || k === "arrowup") player.jumpBuf = 0.12;
  if (k >= "1" && k <= "9") { player.slot = Number(k) - 1; ui.flashSlotLabel(); ui.updateHUD(true); }
  if (k === "e" || k === "i") ui.openBag();
  if (k === "t") { e.preventDefault(); ui.openChat(); }
  if (k === "k") ui.openLeaders();
  if (k === "c") ui.openLook(false);
  if (k === "n") { nightOverride = nightOverride === null ? !isNightNow() : (nightOverride ? false : null); world.lightDirty = true; ui.updateHUD(true); }
});
addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));

canvas.addEventListener("mousemove", (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true; });
canvas.addEventListener("mouseleave", () => { mouse.inside = false; mouse.down = false; });
canvas.addEventListener("wheel", (e) => {
  if (!ready || ui.modalOpen) return;
  player.slot = (player.slot + (e.deltaY > 0 ? 1 : -1) + 9) % 9;
  ui.flashSlotLabel();
  ui.updateHUD(true);
  e.preventDefault();
}, { passive: false });

canvas.addEventListener("mousedown", (e) => {
  if (!ready || ui.modalOpen) return;
  mouse.x = e.clientX; mouse.y = e.clientY; mouse.inside = true;
  const wx = (e.clientX + cam.x) / TS, wy = (e.clientY + cam.y) / TS;
  const tx = Math.floor(wx), ty = Math.floor(wy);
  mouse.tx = tx; mouse.ty = ty;
  player.face = wx >= player.x ? 1 : -1;

  if (e.button === 2) {
    mouse.right = true;
    handleRightClick(tx, ty);
    return;
  }
  mouse.down = true;
  // Left-click: attack monster first; if holding food/block & clicking air, place/eat conveniently too!
  if (tryAttack(wx, wy)) return;
  const fg = world.fgAt(tx, ty);
  const held = ITEM_SPEC[activeItemId(player)];
  if (fg === T.AIR && held && (held.kind === "block" || held.kind === "wall" || held.kind === "sign")) {
    handleRightClick(tx, ty);
    mouse.down = false;
  }
});
addEventListener("mouseup", () => { mouse.down = false; mouse.right = false; mining.active = false; });
canvas.addEventListener("contextmenu", (e) => e.preventDefault());

// ------------------------------------------------------------ Main Simulation & Loop
function update(dt) {
  if (!ready || !player) return;
  const night = isNight();

  // Horizontal walk + ladder climb + swim
  let mx = 0;
  if (keys.has("a") || keys.has("arrowleft")) mx -= 1;
  if (keys.has("d") || keys.has("arrowright")) mx += 1;
  const accel = player.onGround ? 44 : 26;
  const maxSpd = player.inWater ? 3.8 : 6.6;
  player.vx += (mx * maxSpd - player.vx) * Math.min(1, accel * dt);
  if (Math.abs(player.vx) < 0.04 && mx === 0) player.vx = 0;
  if (mx) { player.face = mx; player.walkPhase += dt * 10; }

  const climbUp = keys.has("w") || keys.has(" ") || keys.has("arrowup");
  const climbDown = keys.has("s") || keys.has("arrowdown");
  const climbing = player.onLadder && (climbUp || climbDown);
  if (climbing) {
    player.vy = climbUp ? -4.5 : 4.5;
  } else if (player.inWater && climbUp) {
    player.vy = -4.2;
  }

  if (player.onGround) player.coyote = 0.09; else player.coyote = Math.max(0, player.coyote - dt);
  if (player.jumpBuf > 0) player.jumpBuf = Math.max(0, player.jumpBuf - dt);
  if (!climbing && !player.inWater && player.jumpBuf > 0 && player.coyote > 0) {
    player.vy = -11.0;
    player.onGround = false; player.coyote = 0; player.jumpBuf = 0;
    playSfx("jump");
  }
  moveBody(world, player, dt, climbing);
  if (player.invuln > 0) player.invuln = Math.max(0, player.invuln - dt);
  if (player.swing > 0) player.swing = Math.max(0, player.swing - dt);

  updateSurvival(player, dt, mx !== 0);

  // Smooth camera tracking
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  const targetX = Math.max(0, Math.min(WORLD_W * TS - cw, player.x * TS - cw / 2));
  const targetY = Math.max(0, Math.min(WORLD_H * TS - ch, (player.y - 1.0) * TS - ch / 2));
  cam.x += (targetX - cam.x) * Math.min(1, 10 * dt);
  cam.y += (targetY - cam.y) * Math.min(1, 10 * dt);

  if (mouse.inside) {
    mouse.tx = Math.floor((mouse.x + cam.x) / TS);
    mouse.ty = Math.floor((mouse.y + cam.y) / TS);
  }

  // Hold Left-Click to Mine FG Blocks (or BG placed Walls when FG is air!)
  if (mouse.down && !ui.modalOpen) {
    const tx = mouse.tx, ty = mouse.ty;
    const inReach = Math.hypot(tx + 0.5 - player.x, ty + 0.5 - (player.y - 0.8)) <= 5.2;
    const fg = world.fgAt(tx, ty);
    const bg = world.bgAt(tx, ty);
    const canDigFg = fg !== T.AIR && fg !== T.WATER && fg !== T.BEDROCK;
    const canDigBg = !canDigFg && (bg === W.TIMBER || bg === W.STONE_BRICK);

    if (inReach && (canDigFg || canDigBg)) {
      const sp = canDigFg ? TILE_SPEC[fg] : { hard: 0.35, minTier: 0, chip: "#6d4c33" };
      const pickTier = bestPickTier(player.bag);
      if (canDigFg && pickTier < sp.minTier) {
        if (!mining.active || mining.tx !== tx || mining.ty !== ty) {
          const tierNames = ["", "Wood", "Stone", "Iron", "Gold"];
          ui.toast(`Need ${tierNames[sp.minTier]} Pickaxe`, true);
          playSfx("err");
        }
        mining.active = true; mining.tx = tx; mining.ty = ty; mining.prog = 0;
      } else {
        if (!mining.active || mining.tx !== tx || mining.ty !== ty || mining.bg !== canDigBg) {
          mining.active = true; mining.tx = tx; mining.ty = ty; mining.bg = canDigBg;
          mining.prog = 0; mining.need = sp.hard / (canDigFg ? toolSpeedFor(fg) : 1.4); mining.hitTimer = 0;
        }
        player.face = (tx + 0.5) >= player.x ? 1 : -1;
        player.swing = 0.14;
        mining.prog += dt;
        mining.hitTimer -= dt;
        if (mining.hitTimer <= 0) {
          mining.hitTimer = 0.17;
          addParticles(tx + 0.5, ty + 0.5, sp.chip, 3);
          playSfx(sp.pick ? "mine" : "chop");
        }
        if (mining.prog >= mining.need) {
          if (canDigFg) {
            if (sp.drop > 0 && sp.qty > 0) spawnDrop(tx, ty, sp.drop, sp.qty);
            world.setFg(tx, ty, T.AIR);
            chain.queueEdit(0, tx, ty, T.AIR);
            if (fg === T.CRYSTAL_ORE) player.rep += 5; else if (fg === T.GOLD_ORE) player.rep += 2;
          } else {
            const dropWall = bg === W.TIMBER ? IT.WALL_TIMBER : IT.WALL_STONE;
            spawnDrop(tx, ty, dropWall, 1);
            world.setBg(tx, ty, W.NONE);
            chain.queueEdit(1, tx, ty, W.NONE);
          }
          player.blocks++;
          addParticles(tx + 0.5, ty + 0.5, sp.chip, 13);
          playSfx("break");
          mining.active = false; mining.prog = 0;
          saveDemo();
        }
      }
    } else {
      mining.active = false; mining.prog = 0;
    }
  } else {
    mining.active = false; mining.prog = 0;
  }

  // World Drops magnetic pickup -> real inventory stack increment!
  updateDrops(world, drops, player, dt, (d) => {
    addBagItem(player, d.item, d.qty);
    playSfx("pickup");
    ui.updateHUD(true);
    saveDemo();
  });

  // Creatures & Ambient Wildlife & Peers
  mobTimer -= dt;
  if (mobTimer <= 0) { mobTimer = night ? 4.5 : 7.5; trySpawnMob(world, mobs, player, night); }
  updateMobs(world, mobs, player, dt, (dmg) => {
    addFloat(player.x, player.y - 1.7, `-${dmg} ♥`, "#ff5252");
    if (player.hp <= 0) {
      player.hp = player.maxHp; player.hunger = Math.max(12, player.hunger);
      player.x = SPAWN_X + 0.5; player.y = SPAWN_Y + 0.99; player.vx = 0; player.vy = 0;
      ui.toast("Respawned at Hearthstead Lodge");
    }
    ui.updateHUD(true);
  });
  updateAmbient(world, ambient, player, night, dt);
  updatePeers(world, peers, LIVE, dt);

  // Particles & floats
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i]; pt.t += dt;
    if (pt.t >= pt.life) { particles.splice(i, 1); continue; }
    pt.vy += 18 * dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt;
  }
  const now = performance.now();
  for (let i = floats.length - 1; i >= 0; i--) if (now - floats[i].t0 > floats[i].life) floats.splice(i, 1);
  for (let i = slashes.length - 1; i >= 0; i--) if (now - slashes[i].t0 > slashes[i].life) slashes.splice(i, 1);

  saveTimer += dt;
  if (saveTimer >= 4) {
    saveTimer = 0;
    saveDemo();
    chain.reportPos(Math.round(player.x), Math.round(player.y));
  }
}

let last = performance.now();
function loop(tMs) {
  let dt = Math.min(0.25, (tMs - last) / 1000);
  last = tMs;
  while (dt > 0) { const s = Math.min(0.05, dt); update(s); dt -= s; }
  if (player) {
    renderGame(ctx, canvas, { world, player, peers, mobs, drops, ambient, particles, floats, slashes, mining, mouse, cam, night: isNight(), modalOpen: ui.modalOpen }, tMs);
    ui.updateHUD(false);
  } else {
    // Background live world preview behind Join modal!
    const preview = createPlayer("Preview");
    cam.x = Math.max(0, SPAWN_X * TS - canvas.clientWidth / 2);
    cam.y = Math.max(0, (SPAWN_Y - 1) * TS - canvas.clientHeight / 2);
    renderGame(ctx, canvas, { world, player: preview, peers, mobs: [], drops: [], ambient, particles: [], floats: [], slashes: [], mining: { active: false }, mouse: { inside: false }, cam, night: isNight(), modalOpen: true }, tMs);
  }
  requestAnimationFrame(loop);
}

// Start!
if (LIVE) {
  chain.start(() => ui.openLook(true));
} else if (loadDemo()) {
  ready = true;
  document.querySelector("#hud").classList.remove("hidden");
  ui.flashSlotLabel();
  ui.updateHUD(true);
} else {
  ui.openLook(true);
}
requestAnimationFrame(loop);
