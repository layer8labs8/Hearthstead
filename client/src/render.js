// High-craft 2D Side-View Renderer for Hearthstead:
// Sky/Sun/Moon/Stars/Clouds/Parallax Biomes, FG+BG Tile Layers, Seamless 2-Tile Doors,
// Smooth Lighting (zero sky-column seams!), Articulated Side-View Characters, Animated Mobs,
// Bouncing World Item Drops, Mining Cracks, and Translucent Placement Ghost Preview.
import { T, W, IT, TILE_SPEC, ITEM_SPEC, getTileSprite, getWallSprite, getItemSprite, bestArmor } from "./items.js";
import { WORLD_W, WORLD_H, hash32 } from "./world.js";
import { SKIN_PAL, HAIR_PAL, CLOTH_PAL, activeItemId } from "./entities.js";

export const TS = 32; // logical pixels per block (crisp 2x 16x16 pixel art)

export function renderGame(ctx, canvas, state, tMs) {
  const { world, player, peers, mobs, drops, ambient, particles, floats, slashes, mining, mouse, cam, night } = state;
  const cw = canvas.clientWidth, ch = canvas.clientHeight;
  if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
  ctx.imageSmoothingEnabled = false;

  if (world.lightDirty || world.lastNight !== night) world.recomputeLight(night);

  // 1. Sky Gradient + Sun/Moon + Stars + Clouds + 2-Layer Parallax Mountains
  drawSkyAndParallax(ctx, cw, ch, cam, night, tMs);

  // 2. Visible World Grid (Background Walls + Foreground Tiles + Water + Smooth Lighting)
  const x0 = Math.max(0, Math.floor(cam.x / TS) - 1);
  const x1 = Math.min(WORLD_W - 1, Math.ceil((cam.x + cw) / TS) + 1);
  const y0 = Math.max(0, Math.floor(cam.y / TS) - 1);
  const y1 = Math.min(WORLD_H - 1, Math.ceil((cam.y + ch) / TS) + 1);
  const glows = [];

  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const sx = Math.round(x * TS - cam.x);
      const sy = Math.round(y * TS - cam.y);
      const id = y * WORLD_W + x;
      const fg = world.fg[id];
      const bg = world.bg[id];
      const sp = TILE_SPEC[fg];

      // Background wall behind non-solid / glass / air tiles
      if (bg !== W.NONE && (!sp.solid || fg === T.GLASS)) {
        const ws = getWallSprite(bg);
        if (ws) ctx.drawImage(ws, sx, sy, TS, TS);
      }

      // Foreground tile
      if (fg === T.WATER) {
        const wave = Math.sin(tMs / 320 + x * 0.7) * 2;
        const isTop = y > 0 && world.fg[(y - 1) * WORLD_W + x] !== T.WATER;
        ctx.fillStyle = "rgba(41, 134, 204, 0.76)";
        ctx.fillRect(sx, sy + (isTop ? 3 + wave : 0), TS, TS - (isTop ? 3 + wave : 0));
        if (isTop) {
          ctx.fillStyle = "rgba(179, 229, 252, 0.85)";
          ctx.fillRect(sx, sy + 3 + wave, TS, 3);
        }
      } else if (fg === T.DOOR_CLOSED || fg === T.DOOR_OPEN) {
        drawDoor(ctx, world, x, y, sx, sy, fg === T.DOOR_OPEN);
      } else if (fg !== T.AIR) {
        const spr = getTileSprite(fg);
        if (spr) ctx.drawImage(spr, sx, sy, TS, TS);
        // Subtle decorative grass tufts & tiny flowers on top of natural grass!
        if (fg === T.GRASS && y > 0 && world.fg[(y - 1) * WORLD_W + x] === T.AIR) {
          const h = hash32(x, y, 777);
          if ((h % 5) === 0) {
            ctx.fillStyle = "#54a336";
            ctx.fillRect(sx + 6, sy - 4, 2, 4); ctx.fillRect(sx + 10, sy - 6, 2, 6);
            if ((h % 15) === 0) {
              ctx.fillStyle = (h & 1) ? "#ffeb3b" : "#ff8a80";
              ctx.fillRect(sx + 10, sy - 8, 4, 4);
            }
          }
        }
        // Live animated flames & warm light halos
        if (fg === T.TORCH) {
          const fl = Math.floor(tMs / 105 + x * 5 + y * 9) % 3;
          ctx.fillStyle = "#ffca28"; ctx.fillRect(sx + 13, sy + 2 + fl * 2, 6, 6);
          ctx.fillStyle = "#fffde7"; ctx.fillRect(sx + 14, sy + 5, 4, 3);
          glows.push({ cx: sx + 16, cy: sy + 8, r: TS * 4.2, col: "rgba(255,196,82,.22)" });
        } else if (fg === T.CAMPFIRE) {
          const fl = Math.floor(tMs / 95 + x * 3) % 4;
          ctx.fillStyle = "#ff5722"; ctx.fillRect(sx + 8, sy + 12 + (fl & 1) * 2, 16, 10);
          ctx.fillStyle = "#ff9800"; ctx.fillRect(sx + 10, sy + 8 + ((fl + 1) & 1) * 2, 12, 12);
          ctx.fillStyle = "#ffeb3b"; ctx.fillRect(sx + 13, sy + 12, 6, 8);
          glows.push({ cx: sx + 16, cy: sy + 14, r: TS * 5.0, col: "rgba(255,170,64,.26)" });
        } else if (fg === T.FURNACE) {
          const fl = Math.floor(tMs / 140 + x) % 2;
          ctx.fillStyle = fl ? "#ffca28" : "#ff7043";
          ctx.fillRect(sx + 11, sy + 20, 10, 6);
          glows.push({ cx: sx + 16, cy: sy + 22, r: TS * 3.2, col: "rgba(255,138,80,.18)" });
        } else if (fg === T.CRYSTAL_ORE) {
          glows.push({ cx: sx + 16, cy: sy + 16, r: TS * 3.4, col: "rgba(77,208,225,.20)" });
        }
      }

      // Progressive mining crack overlay
      if (mining.active && mining.tx === x && mining.ty === y && mining.prog > 0) {
        drawCracks(ctx, sx, sy, Math.min(4, Math.floor((mining.prog / mining.need) * 5)));
      }

      // Smooth Tile Lighting Overlay (open daytime sky NEVER gets darkened!)
      let lv = world.light[id];
      const held = activeItemId(player);
      if (held === T.TORCH || held === T.CAMPFIRE) {
        const dp = Math.hypot(x + 0.5 - player.x, y + 0.5 - (player.y - 0.8));
        if (dp < 6.5) lv = Math.max(lv, Math.round(14 - dp * 2));
      }
      const openDaySky = !night && fg === T.AIR && bg === W.NONE;
      if (lv < 15 && !openDaySky) {
        const dark = Math.min(0.92, ((15 - lv) / 15) * 0.94);
        ctx.fillStyle = `rgba(6, 10, 22, ${dark.toFixed(2)})`;
        ctx.fillRect(sx, sy, TS, TS);
      }
    }
  }

  // Warm additive glow halos (torches, campfires, furnaces, crystals)
  for (const g of glows) {
    const rg = ctx.createRadialGradient(g.cx, g.cy, 4, g.cx, g.cy, g.r);
    rg.addColorStop(0, g.col); rg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = rg;
    ctx.beginPath(); ctx.arc(g.cx, g.cy, g.r, 0, Math.PI * 2); ctx.fill();
  }

  // 3. Physical Bouncing Dropped Item Pickups
  for (const d of drops) {
    const spr = getItemSprite(d.item);
    if (!spr) continue;
    const dx = Math.round(d.x * TS - cam.x);
    const dy = Math.round(d.y * TS - cam.y + Math.sin(tMs / 180 + d.x * 3) * 3);
    ctx.fillStyle = "rgba(0,0,0,.28)";
    ctx.fillRect(dx - 6, dy + 7, 12, 3);
    ctx.drawImage(spr, dx - 8, dy - 8, 16, 16);
  }

  // 4. Ambient Wildlife (Fireflies at night, Birds by day)
  for (const a of ambient) {
    const ax = Math.round(a.x * TS - cam.x), ay = Math.round(a.y * TS - cam.y);
    if (a.kind === "firefly") {
      const pulse = 0.4 + 0.6 * Math.abs(Math.sin(a.ph));
      ctx.fillStyle = `rgba(255, 241, 118, ${pulse.toFixed(2)})`;
      ctx.fillRect(ax - 2, ay - 2, 4, 4);
    } else {
      ctx.fillStyle = "#263238";
      const flap = Math.sin(a.ph * 2) > 0 ? -2 : 2;
      ctx.fillRect(ax - 4, ay + flap, 3, 2); ctx.fillRect(ax - 1, ay, 3, 2); ctx.fillRect(ax + 2, ay + flap, 3, 2);
    }
  }

  // 5. Survival Creatures
  for (const m of mobs) drawMob(ctx, m, cam, tMs);

  // 6. Other Players / AI Companions
  const now = Date.now();
  for (const p of peers) {
    drawCharacter(ctx, p, cam, tMs, p.pick ? IT.WOOD_PICK + p.pick - 1 : 0, p.armor || 0, false);
    const px = Math.round(p.x * TS - cam.x), py = Math.round(p.y * TS - cam.y) - 56;
    drawTag(ctx, (p.ai ? "🤖 " : "") + p.name, px, py, false);
    if (p.say && now < p.say.until) drawBubble(ctx, p.say.text, px, py - 14);
  }

  // 7. Local Player (articulated side-view body + real equipped tool/block/armor)
  const arm = bestArmor(player.bag);
  drawCharacter(ctx, player, cam, tMs, activeItemId(player), arm.tier, player.invuln > 0 && Math.floor(tMs / 65) % 2 === 0);
  if (player.say && now < player.say.until) {
    drawBubble(ctx, player.say.text, Math.round(player.x * TS - cam.x), Math.round(player.y * TS - cam.y) - 66);
  }

  // 8. Sword Slash VFX
  const pNow = performance.now();
  for (const sl of slashes) {
    const a = 1 - (pNow - sl.t0) / sl.life;
    ctx.save();
    ctx.strokeStyle = `rgba(255, 248, 200, ${a.toFixed(2)})`;
    ctx.lineWidth = 4;
    const sx = sl.x * TS - cam.x, sy = sl.y * TS - cam.y;
    ctx.beginPath();
    if (sl.face > 0) ctx.arc(sx - 8, sy, 30, -0.95, 0.95);
    else ctx.arc(sx + 8, sy, 30, Math.PI - 0.95, Math.PI + 0.95);
    ctx.stroke();
    ctx.restore();
  }

  // 9. Particles & Floating Numbers
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
    ctx.fillStyle = pt.col;
    ctx.fillRect(pt.x * TS - cam.x - 3, pt.y * TS - cam.y - 3, 6, 6);
  }
  ctx.globalAlpha = 1;
  for (const fl of floats) {
    const a = Math.max(0, 1 - (pNow - fl.t0) / fl.life);
    ctx.globalAlpha = Math.min(1, a * 1.8);
    drawTag(ctx, fl.text, fl.x * TS - cam.x, fl.y * TS - cam.y - (1 - a) * 26, false, fl.col, 13);
  }
  ctx.globalAlpha = 1;

  // 10. Clean Cursor Block Highlight + Translucent Placement Ghost Preview
  if (mouse.inside && !state.modalOpen) {
    const tx = mouse.tx, ty = mouse.ty;
    const sx = Math.round(tx * TS - cam.x), sy = Math.round(ty * TS - cam.y);
    const inReach = Math.hypot(tx + 0.5 - player.x, ty + 0.5 - (player.y - 0.8)) <= 5.2;
    const heldId = activeItemId(player);
    const heldSpec = ITEM_SPEC[heldId];
    if (inReach && heldSpec) {
      if ((heldSpec.kind === "block" || heldSpec.kind === "sign") && (world.fgAt(tx, ty) === T.AIR || world.fgAt(tx, ty) === T.WATER || world.fgAt(tx, ty) === T.LEAVES)) {
        const spr = getTileSprite(heldSpec.tile);
        if (spr) { ctx.save(); ctx.globalAlpha = 0.55; ctx.drawImage(spr, sx, sy, TS, TS); ctx.restore(); }
      } else if (heldSpec.kind === "wall") {
        const ws = getWallSprite(heldSpec.wall);
        if (ws) { ctx.save(); ctx.globalAlpha = 0.6; ctx.drawImage(ws, sx, sy, TS, TS); ctx.restore(); }
      }
    }
    ctx.strokeStyle = inReach ? "rgba(255, 248, 170, .88)" : "rgba(255, 138, 128, .45)";
    ctx.lineWidth = 2;
    ctx.strokeRect(sx + 1, sy + 1, TS - 2, TS - 2);
  }
}

function drawSkyAndParallax(ctx, cw, ch, cam, night, tMs) {
  const g = ctx.createLinearGradient(0, 0, 0, ch);
  if (night) {
    g.addColorStop(0, "#060a1a"); g.addColorStop(0.55, "#111b3b"); g.addColorStop(1, "#1a2038");
  } else {
    g.addColorStop(0, "#3884e8"); g.addColorStop(0.55, "#7ed0fa"); g.addColorStop(1, "#dcf3ff");
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, cw, ch);

  if (night) {
    for (let i = 0; i < 70; i++) {
      const sx = (i * 179) % cw, sy = (i * 83) % Math.floor(ch * 0.58);
      const tw = 0.4 + 0.6 * Math.sin(tMs / 420 + i * 2.3);
      ctx.fillStyle = `rgba(255,250,220,${tw.toFixed(2)})`;
      ctx.fillRect(sx, sy, i % 4 === 0 ? 3 : 2, i % 4 === 0 ? 3 : 2);
    }
    ctx.fillStyle = "rgba(255,248,200,.14)";
    ctx.beginPath(); ctx.arc(cw * 0.80, 74, 42, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#fff8d0"; ctx.fillRect(cw * 0.80 - 15, 59, 30, 30);
    ctx.fillStyle = "#e6da9e"; ctx.fillRect(cw * 0.80 - 9, 65, 7, 7); ctx.fillRect(cw * 0.80 + 4, 76, 6, 6);
  } else {
    ctx.fillStyle = "rgba(255,241,118,.22)";
    ctx.beginPath(); ctx.arc(cw * 0.80, 76, 52, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#ffeb3b"; ctx.fillRect(cw * 0.80 - 17, 59, 34, 34);
    ctx.fillStyle = "#fff9c4"; ctx.fillRect(cw * 0.80 - 11, 65, 22, 22);
    ctx.fillStyle = "rgba(255,255,255,.84)";
    for (let i = 0; i < 6; i++) {
      const cx = ((i * 270 + tMs * (0.011 + (i % 3) * 0.004) - cam.x * 0.10) % (cw + 200) + (cw + 200)) % (cw + 200) - 100;
      const cy = 38 + (i % 3) * 32;
      ctx.fillRect(cx, cy, 68, 16); ctx.fillRect(cx + 14, cy - 10, 40, 12);
    }
  }

  // Far mountain peaks parallax
  const hy = 32 * TS - cam.y;
  if (hy > -100) {
    ctx.fillStyle = night ? "#101733" : "#6c9ac7";
    for (let i = -1; i < Math.ceil(cw / 110) + 2; i++) {
      const mx = i * 110 - ((cam.x * 0.18) % 110);
      const mh = 55 + (hash32(i + 50, 3, 99) % 65);
      ctx.beginPath(); ctx.moveTo(mx - 70, hy + 180); ctx.lineTo(mx + 25, hy - mh); ctx.lineTo(mx + 120, hy + 180); ctx.fill();
    }
    // Mid green rolling hills parallax
    ctx.fillStyle = night ? "#132236" : "#4f9a62";
    for (let i = -1; i < Math.ceil(cw / 90) + 2; i++) {
      const mx = i * 90 - ((cam.x * 0.34) % 90);
      const mh = 22 + (hash32(i + 80, 7, 131) % 34);
      ctx.beginPath(); ctx.moveTo(mx - 60, hy + 180); ctx.lineTo(mx + 20, hy - mh); ctx.lineTo(mx + 100, hy + 180); ctx.fill();
    }
  }
}

function drawDoor(ctx, world, x, y, sx, sy, isOpen) {
  const above = y > 0 && (world.fgAt(x, y - 1) === T.DOOR_CLOSED || world.fgAt(x, y - 1) === T.DOOR_OPEN);
  const below = y < WORLD_H - 1 && (world.fgAt(x, y + 1) === T.DOOR_CLOSED || world.fgAt(x, y + 1) === T.DOOR_OPEN);
  if (isOpen) {
    ctx.fillStyle = "#5d3a1a"; ctx.fillRect(sx + 2, sy, 5, TS); ctx.fillRect(sx + TS - 7, sy, 5, TS);
    ctx.fillStyle = "#8d5b2d"; ctx.fillRect(sx + 3, sy, 3, TS);
    return;
  }
  ctx.fillStyle = "#5d3a1a"; ctx.fillRect(sx + 4, sy, TS - 8, TS);
  ctx.fillStyle = "#9c6835"; ctx.fillRect(sx + 6, sy + (above ? 0 : 2), TS - 12, TS - (above ? 0 : 2));
  if (below && !above) {
    ctx.fillStyle = "#6d4520"; ctx.fillRect(sx + 10, sy + 6, 12, 12);
    ctx.fillStyle = "#b3e5fc"; ctx.fillRect(sx + 12, sy + 8, 8, 8);
    ctx.fillStyle = "#6d4520"; ctx.fillRect(sx + 15, sy + 8, 2, 8); ctx.fillRect(sx + 12, sy + 11, 8, 2);
  } else {
    ctx.fillStyle = "#825326"; ctx.fillRect(sx + 8, sy + 8, 16, 18);
    ctx.fillStyle = "#f2c14e"; ctx.fillRect(sx + 20, sy + 6, 4, 4);
  }
}

function drawCracks(ctx, sx, sy, st) {
  ctx.strokeStyle = "rgba(10, 8, 6, .88)";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(sx + 16, sy + 16); ctx.lineTo(sx + 16 - 5 - st * 2, sy + 16 - 4 - st * 2);
  if (st >= 1) { ctx.moveTo(sx + 16, sy + 16); ctx.lineTo(sx + 16 + 5 + st * 2, sy + 16 - 3 - st); }
  if (st >= 2) { ctx.moveTo(sx + 16, sy + 16); ctx.lineTo(sx + 16 - 4 - st * 2, sy + 16 + 6 + st); }
  if (st >= 3) { ctx.moveTo(sx + 16, sy + 16); ctx.lineTo(sx + 16 + 6 + st * 2, sy + 16 + 5 + st * 2); }
  ctx.stroke();
}

// Dedicated Articulated 2D Side-View Pixel Character!
function drawCharacter(ctx, p, cam, tMs, heldItem, armorTier, blink) {
  const cx = Math.round(p.x * TS - cam.x);
  const by = Math.round(p.y * TS - cam.y);
  const f = p.face || 1;
  const look = p.look || { skin: 0, hair: 0, hairColor: 0, shirt: 0, pants: 5, hat: 0 };
  const skin = SKIN_PAL[look.skin % SKIN_PAL.length];
  const hair = HAIR_PAL[look.hairColor % HAIR_PAL.length];
  const shirt = armorTier === 2 ? "#ffd54f" : armorTier === 1 ? "#cfd8dc" : CLOTH_PAL[look.shirt % CLOTH_PAL.length];
  const shirtTrim = armorTier === 2 ? "#c98f16" : armorTier === 1 ? "#78909c" : "rgba(0,0,0,.22)";
  const pants = CLOTH_PAL[look.pants % CLOTH_PAL.length];
  const moving = Math.abs(p.vx || 0) > 0.35;
  const stride = !p.onGround ? 4 : moving ? Math.sin(p.walkPhase || 0) * 5 : 0;

  ctx.save();
  if (blink) ctx.globalAlpha = 0.5;
  ctx.translate(cx, by);
  ctx.scale(f, 1);

  // Soft ground shadow
  if (p.onGround) {
    ctx.fillStyle = "rgba(0,0,0,.24)";
    ctx.fillRect(-10, -2, 20, 4);
  }

  // Back leg
  ctx.fillStyle = pants; ctx.fillRect(-3 - stride * 0.6, -16, 6, 13);
  ctx.fillStyle = "#3a281c"; ctx.fillRect(-3 - stride * 0.6, -4, 7, 4);

  // Torso (with armor chestplate details if equipped)
  ctx.fillStyle = shirt; ctx.fillRect(-7, -33, 14, 18);
  ctx.fillStyle = shirtTrim; ctx.fillRect(-7, -18, 14, 3);
  if (armorTier > 0) {
    ctx.fillStyle = armorTier === 2 ? "#4dd0e1" : "#ffffff99";
    ctx.fillRect(-2, -29, 5, 4);
  }

  // Front leg
  ctx.fillStyle = pants; ctx.fillRect(-3 + stride * 0.6, -16, 6, 13);
  ctx.fillStyle = "#2b1d14"; ctx.fillRect(-3 + stride * 0.6, -4, 7, 4);

  // Head + face + hair + hat/helmet
  const bob = moving ? Math.abs(Math.sin(p.walkPhase || 0)) * -1.5 : Math.sin(tMs / 650) * 0.6;
  ctx.translate(0, Math.round(bob));
  ctx.fillStyle = skin; ctx.fillRect(-7, -48, 14, 15);
  // Eye looking forward
  ctx.fillStyle = "#ffffff"; ctx.fillRect(2, -43, 4, 4);
  ctx.fillStyle = "#1b1b1b"; ctx.fillRect(4, -42, 2, 3);
  // Hair
  ctx.fillStyle = hair;
  ctx.fillRect(-8, -50, 16, 5);
  ctx.fillRect(-8, -46, 5, 9);
  if (look.hair === 1) ctx.fillRect(-9, -42, 4, 10); // long hair
  if (look.hair === 3) { ctx.fillRect(-6, -53, 4, 4); ctx.fillRect(0, -52, 4, 3); } // spiky
  // Armor helmet or hat
  if (armorTier > 0) {
    ctx.fillStyle = armorTier === 2 ? "#ffd54f" : "#cfd8dc";
    ctx.fillRect(-8, -51, 16, 6);
    ctx.fillStyle = armorTier === 2 ? "#c98f16" : "#78909c";
    ctx.fillRect(-8, -47, 16, 2);
  } else if (look.hat === 1) { // straw hat
    ctx.fillStyle = "#e6c367"; ctx.fillRect(-11, -50, 22, 3); ctx.fillRect(-7, -54, 14, 4);
    ctx.fillStyle = "#c0392b"; ctx.fillRect(-7, -51, 14, 2);
  } else if (look.hat === 2) { // explorer cap
    ctx.fillStyle = "#c0392b"; ctx.fillRect(-8, -52, 16, 5); ctx.fillRect(4, -49, 7, 2);
  }

  // Articulated Front Arm + Real Equipped Pixel Item/Tool/Sword!
  ctx.save();
  ctx.translate(1, -29);
  const swingAng = p.swing > 0 ? (-1.3 + (1 - p.swing / 0.22) * 2.2) : (moving ? -stride * 0.08 : -0.15);
  ctx.rotate(swingAng);
  ctx.fillStyle = shirt; ctx.fillRect(-3, -2, 6, 8);
  ctx.fillStyle = skin; ctx.fillRect(-3, 6, 6, 6);
  if (heldItem) {
    const spr = getItemSprite(heldItem);
    if (spr) {
      const sp = ITEM_SPEC[heldItem];
      const sz = (sp && (sp.kind === "tool" || sp.kind === "weapon")) ? 24 : 16;
      ctx.drawImage(spr, 0, 8 - sz, sz, sz);
    }
  }
  ctx.restore();
  ctx.restore();
}

function drawMob(ctx, m, cam, tMs) {
  const mx = Math.round(m.x * TS - cam.x), my = Math.round(m.y * TS - cam.y);
  const mw = Math.round(m.w * TS), mh = Math.round(m.h * TS);
  ctx.save();
  if (m.kind === 0) {
    // Meadow Slime — translucent emerald bounce with specular highlight
    const sq = m.onGround ? Math.sin(tMs / 160 + m.x) * 2.5 : -3;
    ctx.fillStyle = m.flash > 0 ? "#ffffff" : "rgba(67,160,71,.90)";
    ctx.fillRect(mx - mw / 2 - sq, my - mh + sq, mw + sq * 2, mh - sq);
    ctx.fillStyle = m.flash > 0 ? "#ffcdd2" : "#a5d6a7";
    ctx.fillRect(mx - mw / 2 + 4 - sq * 0.5, my - mh + 3 + sq, mw - 10, 4);
    ctx.fillStyle = "#1b1b1b";
    ctx.fillRect(mx - 6, my - mh + 8 + sq, 4, 4); ctx.fillRect(mx + 2, my - mh + 8 + sq, 4, 4);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(mx - 5, my - mh + 8 + sq, 1, 1); ctx.fillRect(mx + 3, my - mh + 8 + sq, 1, 1);
  } else if (m.kind === 1) {
    // Cave Shadow — floating dark hooded wisp with glowing purple eyes
    const bob = Math.sin(m.phase) * 3;
    ctx.fillStyle = m.flash > 0 ? "#ffffff" : "#251442";
    ctx.fillRect(mx - mw / 2, my - mh + bob, mw, mh - 5);
    ctx.fillStyle = m.flash > 0 ? "#f8bbd0" : "#512da8";
    ctx.fillRect(mx - mw / 2 + 3, my - mh + 4 + bob, mw - 6, mh - 14);
    // Wisp tail fringes
    for (let i = 0; i < 3; i++) ctx.fillRect(mx - 9 + i * 7, my - 7 + bob + ((i + Math.floor(tMs / 150)) % 2) * 3, 5, 6);
    ctx.fillStyle = "#ea80fc";
    ctx.fillRect(mx - 6, my - mh + 10 + bob, 4, 4); ctx.fillRect(mx + 2, my - mh + 10 + bob, 4, 4);
  } else {
    // Crag Golem — heavy articulated stone guardian with glowing amber runes
    const sw = Math.sin(m.phase) * 3;
    ctx.fillStyle = m.flash > 0 ? "#ffffff" : "#546e7a";
    ctx.fillRect(mx - mw / 2, my - mh, mw, mh);
    ctx.fillStyle = "#37474f";
    ctx.fillRect(mx - mw / 2 - 5, my - mh + 12 + sw, 7, 22);
    ctx.fillRect(mx + mw / 2 - 2, my - mh + 12 - sw, 7, 22);
    ctx.fillStyle = "#ffd54f";
    ctx.fillRect(mx - 7, my - mh + 9, 5, 4); ctx.fillRect(mx + 2, my - mh + 9, 5, 4);
    ctx.fillRect(mx - 3, my - mh + 22, 6, 6); // glowing rune core
  }
  if (m.hp < m.maxHp) {
    ctx.fillStyle = "rgba(0,0,0,.75)"; ctx.fillRect(mx - 15, my - mh - 10, 30, 4);
    ctx.fillStyle = "#ef5350"; ctx.fillRect(mx - 15, my - mh - 10, Math.round(30 * m.hp / m.maxHp), 4);
  }
  ctx.restore();
}

function drawTag(ctx, text, x, y, mine, color, size = 12) {
  ctx.font = `bold ${size}px ui-monospace, Consolas, monospace`;
  ctx.textAlign = "center";
  ctx.lineWidth = 3.5; ctx.strokeStyle = "rgba(0,0,0,.78)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color || (mine ? "#fff59d" : "#ffffff");
  ctx.fillText(text, x, y);
}

function drawBubble(ctx, text, x, y) {
  ctx.font = "bold 11px ui-monospace, Consolas, monospace";
  const w = ctx.measureText(text).width + 12;
  ctx.fillStyle = "#fffdf5"; ctx.strokeStyle = "#2b2b2b"; ctx.lineWidth = 2;
  ctx.fillRect(x - w / 2, y - 20, w, 18); ctx.strokeRect(x - w / 2, y - 20, w, 18);
  ctx.fillStyle = "#2b2b2b"; ctx.textAlign = "center"; ctx.fillText(text, x, y - 7);
}
