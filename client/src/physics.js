// Clean AABB 2D platformer physics, water buoyancy, ladder climbing,
// and physical bouncing world item drops with magnetic pickup.
import { T } from "./items.js";
import { WORLD_W } from "./world.js";

export function overlapsSolid(world, x, y, w, h) {
  const x0 = Math.floor(x - w / 2);
  const x1 = Math.floor(x + w / 2 - 0.001);
  const y0 = Math.floor(y - h);
  const y1 = Math.floor(y - 0.001);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (world.isSolid(tx, ty)) return true;
    }
  }
  return false;
}

export function inTileKind(world, x, y, w, h, kind) {
  const x0 = Math.floor(x - w / 2);
  const x1 = Math.floor(x + w / 2 - 0.001);
  const y0 = Math.floor(y - h);
  const y1 = Math.floor(y - 0.001);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (world.fgAt(tx, ty) === kind) return true;
    }
  }
  return false;
}

export function moveBody(world, b, dt, climbing = false) {
  const inWater = inTileKind(world, b.x, b.y, b.w, b.h, T.WATER);
  b.inWater = inWater;
  b.onLadder = inTileKind(world, b.x, b.y, b.w, b.h, T.LADDER);

  if (b.onLadder && climbing) {
    // Gravity suspended while actively holding up/down on a ladder
  } else if (inWater) {
    b.vy = Math.min(4.5, b.vy + 10 * dt);
    b.vx *= Math.pow(0.22, dt);
  } else {
    b.vy = Math.min(22, b.vy + 32 * dt);
  }

  // Horizontal step + smooth 1-pixel anti-snag
  const nx = b.x + b.vx * dt;
  if (!overlapsSolid(world, nx, b.y, b.w, b.h)) {
    b.x = Math.max(1, Math.min(WORLD_W - 1, nx));
  } else {
    b.vx = 0;
  }

  // Vertical step
  const ny = b.y + b.vy * dt;
  if (!overlapsSolid(world, b.x, ny, b.w, b.h)) {
    b.y = ny;
    b.onGround = false;
  } else {
    if (b.vy > 0) {
      b.y = Math.floor(ny);
      b.onGround = true;
    } else {
      b.y = Math.ceil(ny - b.h) + b.h;
    }
    b.vy = 0;
  }
}

// Physical bouncing item drops that magnetically fly into the player's bag!
export function updateDrops(world, drops, player, dt, onPickup) {
  for (let i = drops.length - 1; i >= 0; i--) {
    const d = drops[i];
    d.age += dt;
    if (d.age > 90) { drops.splice(i, 1); continue; }
    const dx = player.x - d.x;
    const dy = (player.y - 0.75) - d.y;
    const dist = Math.hypot(dx, dy);

    if (d.age > 0.25 && dist < 2.6) {
      // Magnetic pull toward player
      const pull = 12 * dt;
      d.x += (dx / Math.max(0.05, dist)) * pull;
      d.y += (dy / Math.max(0.05, dist)) * pull;
      if (dist < 0.55) {
        onPickup(d);
        drops.splice(i, 1);
        continue;
      }
    } else {
      d.vy = Math.min(14, d.vy + 24 * dt);
      const nx = d.x + d.vx * dt;
      if (!world.isSolid(Math.floor(nx), Math.floor(d.y))) d.x = nx; else d.vx *= -0.3;
      const ny = d.y + d.vy * dt;
      if (!world.isSolid(Math.floor(d.x), Math.floor(ny + 0.15))) {
        d.y = ny;
      } else {
        d.y = Math.floor(ny + 0.15) - 0.15;
        d.vy = 0;
        d.vx *= 0.7;
      }
    }
  }
}
