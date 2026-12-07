// Entities: player inventory/hotbar helpers, survival hunger/healing,
// live multiplayer / AI villagers, animated creatures, and ambient wildlife.
import { T, W, IT, ITEM_SPEC, bestArmor } from "./items.js";
import { WORLD_W, SPAWN_X, SPAWN_Y } from "./world.js";
import { moveBody } from "./physics.js";
import { playSfx } from "./sfx.js";

export const SKIN_PAL = ["#f6d0b1", "#e4b28a", "#c68b59", "#8d5830", "#59341d"];
export const HAIR_PAL = ["#3b2416", "#1d1d24", "#d4a64a", "#a8442a", "#d9dde2", "#5d4037"];
export const CLOTH_PAL = ["#3a7bd5", "#c0392b", "#2e7d32", "#7e57c2", "#d9822b", "#2d3b4e", "#607d8b", "#e8c97a"];

export function defaultLook() {
  return { skin: 0, hair: 0, hairColor: 0, shirt: 0, pants: 5, hat: 0 };
}

export function createPlayer(name = "Explorer", look = defaultLook()) {
  return {
    name,
    look: { ...look },
    x: SPAWN_X + 0.5,
    y: SPAWN_Y + 0.99,
    vx: 0, vy: 0,
    w: 0.64, h: 1.56,
    onGround: false, inWater: false, onLadder: false,
    coyote: 0, jumpBuf: 0,
    face: 1,
    hp: 20, maxHp: 20,
    hunger: 20, maxHunger: 20,
    hungerTick: 0, healTick: 0,
    invuln: 0, swing: 0, walkPhase: 0,
    hearth: 10, rep: 0, blocks: 0, slain: 0,
    bag: {
      [IT.WOOD_PICK]: 1,
      [IT.WOOD_SWORD]: 1,
      [T.TORCH]: 6,
      [IT.BERRIES]: 5,
      [T.PLANKS]: 8,
    },
    hotbar: [IT.WOOD_SWORD, IT.WOOD_PICK, T.PLANKS, T.TORCH, IT.BERRIES, 0, 0, 0, 0],
    slot: 1, // default Pickaxe
    say: null,
  };
}

export function addBagItem(player, id, qty = 1) {
  if (!id || qty <= 0) return;
  player.bag[id] = (player.bag[id] || 0) + qty;
  // Auto-assign newly acquired items to first empty hotbar slot
  if (!player.hotbar.includes(id)) {
    const empty = player.hotbar.indexOf(0);
    if (empty >= 0) player.hotbar[empty] = id;
  }
}

export function subBagItem(player, id, qty = 1) {
  if (!id || qty <= 0) return false;
  if ((player.bag[id] || 0) < qty) return false;
  player.bag[id] -= qty;
  if (player.bag[id] <= 0) {
    delete player.bag[id];
    const idx = player.hotbar.indexOf(id);
    if (idx >= 0) player.hotbar[idx] = 0;
  }
  return true;
}

export function activeItemId(player) {
  const id = player.hotbar[player.slot] || 0;
  return (player.bag[id] || 0) > 0 ? id : 0;
}

export function syncHotbar(player) {
  for (let i = 0; i < 9; i++) {
    const id = player.hotbar[i];
    if (id && !(player.bag[id] > 0)) player.hotbar[i] = 0;
  }
  for (const k of Object.keys(player.bag)) {
    const id = Number(k);
    if (player.bag[id] > 0 && !player.hotbar.includes(id)) {
      const empty = player.hotbar.indexOf(0);
      if (empty >= 0) player.hotbar[empty] = id;
    }
  }
}

export function updateSurvival(player, dt, moving) {
  player.hungerTick += dt * (moving ? 1.0 : 0.3);
  if (player.hungerTick >= 22) {
    player.hungerTick = 0;
    if (player.hunger > 0) player.hunger--;
  }
  if (player.hunger >= 14 && player.hp < player.maxHp) {
    player.healTick += dt;
    if (player.healTick >= 4.5) {
      player.healTick = 0;
      player.hp = Math.min(player.maxHp, player.hp + 1);
    }
  } else {
    player.healTick = 0;
  }
}

// ------------------------------------------------------------ Creatures & Combat
export const MOB_SPECS = [
  { kind: 0, name: "Meadow Slime", hp: 12, atk: 2, spd: 2.3, w: 0.78, h: 0.64, col: "#4caf50", drops: [[IT.BERRIES, 1]], hearth: 2 },
  { kind: 1, name: "Cave Shadow", hp: 20, atk: 4, spd: 3.4, w: 0.70, h: 1.38, col: "#7e57c2", drops: [[IT.COAL, 2], [IT.IRON_ORE_ITEM, 1]], hearth: 3 },
  { kind: 2, name: "Crag Golem", hp: 34, atk: 6, spd: 1.9, w: 0.96, h: 1.68, col: "#78909c", drops: [[T.COBBLE, 4], [IT.IRON_ORE_ITEM, 2], [IT.GOLD_ORE_ITEM, 1]], hearth: 6 },
];

export function trySpawnMob(world, mobs, player, night) {
  if (mobs.length >= 7) return;
  for (let tries = 0; tries < 10; tries++) {
    const dx = (Math.random() < 0.5 ? -1 : 1) * (10 + Math.floor(Math.random() * 14));
    const sx = Math.max(4, Math.min(WORLD_W - 5, Math.floor(player.x) + dx));
    if (sx >= 120 && sx <= 136) continue; // keep starter lodge peaceful

    const surf = world.surfaceY(sx);
    let sy = -1;
    let kind = 0;
    const caveTry = !night || Math.random() < 0.55;

    if (caveTry) {
      for (let y = surf + 8; y < 88; y++) {
        if (!world.isSolid(sx, y) && !world.isSolid(sx, y - 1) && world.isSolid(sx, y + 1) && world.light[y * WORLD_W + sx] <= 6 && world.bgAt(sx, y) !== W.TIMBER && world.bgAt(sx, y) !== W.STONE_BRICK) {
          sy = y;
          kind = y >= 56 ? 2 : 1;
          break;
        }
      }
    } else if (night) {
      const y = surf - 1;
      if (!world.isSolid(sx, y) && world.fgAt(sx, y) !== T.WATER && world.isSolid(sx, y + 1) && world.bgAt(sx, y) === W.NONE) {
        sy = y;
        kind = Math.random() < 0.72 ? 0 : 1;
      }
    }
    if (sy < 0) continue;
    const sp = MOB_SPECS[kind];
    mobs.push({ ...sp, maxHp: sp.hp, x: sx + 0.5, y: sy + 0.99, vx: 0, vy: 0, onGround: false, hop: 0.4, flash: 0, phase: Math.random() * 6 });
    return;
  }
}

export function updateMobs(world, mobs, player, dt, onPlayerHurt) {
  for (let i = mobs.length - 1; i >= 0; i--) {
    const m = mobs[i];
    if (Math.hypot(m.x - player.x, m.y - player.y) > 46) { mobs.splice(i, 1); continue; }
    if (m.flash > 0) m.flash = Math.max(0, m.flash - dt);
    m.phase += dt * 4;

    const dx = player.x - m.x;
    const dist = Math.hypot(dx, player.y - m.y);
    const dir = Math.sign(dx) || 1;
    const aheadX = Math.floor(m.x + dir * (m.w / 2 + 0.25));
    const aheadY = Math.floor(m.y - 0.5);
    const blockedDoor = world.fgAt(aheadX, aheadY) === T.DOOR_CLOSED;

    if (dist < 15 && !blockedDoor) {
      if (m.kind === 0) {
        m.hop -= dt;
        if (m.onGround && m.hop <= 0) {
          m.vy = -8.0; m.vx = dir * m.spd * 1.45; m.hop = 0.75 + Math.random() * 0.55;
        } else if (m.onGround) m.vx *= 0.82;
      } else {
        m.vx += (dir * m.spd - m.vx) * Math.min(1, 7 * dt);
        if (m.onGround && world.isSolid(aheadX, aheadY) && !world.isSolid(aheadX, aheadY - 1)) m.vy = -8.8;
      }
    } else {
      m.vx *= 0.85;
    }
    moveBody(world, m, dt, false);

    // Contact attack
    if (player.invuln <= 0 && Math.abs(m.x - player.x) < (m.w + player.w) * 0.50 && Math.abs((m.y - m.h / 2) - (player.y - player.h / 2)) < (m.h + player.h) * 0.46) {
      const arm = bestArmor(player.bag);
      const dmg = Math.max(1, Math.round(m.atk * (1 - arm.reduce)));
      player.hp = Math.max(0, player.hp - dmg);
      player.invuln = 0.85;
      player.vx = (player.x >= m.x ? 1 : -1) * 7.2;
      player.vy = -5.6;
      playSfx("hurt");
      onPlayerHurt(dmg);
    }
  }
}

// ------------------------------------------------------------ Ambient Wildlife (Fireflies & Birds)
export function updateAmbient(world, ambient, player, night, dt) {
  if (ambient.length < 14 && Math.random() < dt * 2.5) {
    const x = player.x + (Math.random() - 0.5) * 32;
    const surf = world.surfaceY(Math.floor(x));
    if (night) {
      ambient.push({ kind: "firefly", x, y: surf - 1 - Math.random() * 5, vx: (Math.random() - 0.5) * 0.9, vy: (Math.random() - 0.5) * 0.5, ph: Math.random() * 6, life: 8 + Math.random() * 8 });
    } else {
      ambient.push({ kind: "bird", x: player.x - 20, y: surf - 7 - Math.random() * 8, vx: 3.5 + Math.random() * 2, vy: 0, ph: Math.random() * 6, life: 12 });
    }
  }
  for (let i = ambient.length - 1; i >= 0; i--) {
    const a = ambient[i];
    a.life -= dt;
    a.ph += dt * 7;
    if (a.life <= 0) { ambient.splice(i, 1); continue; }
    a.x += a.vx * dt;
    a.y += (a.vy + Math.sin(a.ph) * 0.4) * dt;
  }
}

// ------------------------------------------------------------ Demo AI companions (walk around lodge)
export function createDemoPeers() {
  return [
    { name: "Pippin", ai: true, x: 123.5, y: 31.99, vx: 0, vy: 0, w: 0.64, h: 1.56, face: 1, walkPhase: 0, look: { skin: 0, hair: 1, hairColor: 2, shirt: 3, pants: 5, hat: 1 }, pick: 2, armor: 1, say: null, next: 0, goalX: 124 },
    { name: "Bramble", ai: true, x: 135.5, y: 31.99, vx: 0, vy: 0, w: 0.64, h: 1.56, face: -1, walkPhase: 0, look: { skin: 1, hair: 3, hairColor: 0, shirt: 2, pants: 5, hat: 2 }, pick: 1, armor: 0, say: null, next: 0, goalX: 136 },
  ];
}

export function updatePeers(world, peers, liveMode, dt) {
  const now = Date.now();
  for (const n of peers) {
    if (!liveMode && now > (n.next || 0)) {
      n.next = now + 3500 + Math.random() * 5000;
      n.goalX = 119 + Math.floor(Math.random() * 20);
      if (Math.random() < 0.2) {
        const lines = ["Warm fire tonight!", "Found iron east!", "Need more torches.", "Nice cabin!"];
        n.say = { text: lines[Math.floor(Math.random() * lines.length)], until: now + 3800 };
      }
    }
    const dx = (n.goalX + 0.5) - n.x;
    if (Math.abs(dx) > 0.35) {
      const dir = Math.sign(dx);
      n.vx = dir * 2.6;
      n.face = dir;
      n.walkPhase += dt * 7;
      const aheadX = Math.floor(n.x + dir * 0.6);
      const aheadY = Math.floor(n.y - 0.4);
      if (n.onGround && world.isSolid(aheadX, aheadY) && !world.isSolid(aheadX, aheadY - 1)) n.vy = -8.4;
    } else {
      n.vx = 0;
    }
    moveBody(world, n, dt, false);
  }
}
