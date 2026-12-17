// Night in the valley: when the sun goes down, lantern wisps and rootlings creep out of
// the forests and the old mine. Lamplight, camps and houses keep them back.
// Fight them for the same bounty as the creatures in Deephollow (DeepSlay).
(() => {
  const MOBS = [
    { kind: 0, name: "Lantern Wisp", hp: 12, atk: 2, spd: 1.5 },
    { kind: 1, name: "Rootling", hp: 18, atk: 3, spd: 2.2 },
    { kind: 2, name: "Rime Warden", hp: 30, atk: 4, spd: 1.2 }, // winter nights only
    // The boss: once a night it flies down from the mountains. Light does not
    // scare it and it breathes fire where you stand, so keep moving. Its bounty
    // is three Warden bounties, paid on chain as three DeepSlay calls.
    { kind: 3, name: "Ember Wyrm", hp: 150, atk: 3, spd: 2.0, boss: true },
  ];
  const WYRM_KEY = "hs-wyrm-night";
  const nightId = () => (nightOverride === null ? Math.floor((Date.now() + 6 * 3600000) / 86400000) : "test");
  let nightFor = 0; // seconds of night seen so far
  function spawnWyrm() {
    const p = S.player;
    for (let t = 0; t < 20; t++) {
      const a = Math.random() * 6.283, r = 10 + Math.random() * 3;
      const x = p.px + Math.cos(a) * r, y = p.py + Math.sin(a) * r;
      if (!walkable(Math.round(x), Math.round(y))) continue;
      mobs.push({ ...MOBS[3], maxHp: MOBS[3].hp, x, y, kx: 0, ky: 0, flash: 0, hop: 0, fade: 0, breath: 3, facing: 1 });
      toast("🐉 The Ember Wyrm wakes and flies down from the mountains! Watch for the red circle: it breathes fire there.");
      sfx("err");
      return;
    }
  }
  const H = { hp: 20, max: 20, invuln: 0, swing: 0 };
  let mobs = [], spawnT = 4, fx = [];
  const isNight = () => (nightOverride === null ? isNightNow() : nightOverride);
  const swordDmg = () => ([5, 7, 9, 12, 16][toolTierOf(S.player)] || 5) + (window.HSBody ? window.HSBody.dmgBonus() : 0);
  const sfx = (n) => window.HSSfx && window.HSSfx.play(n);

  // Light: a building, a camp or a light block nearby.
  function lit(x, y) {
    if (S.buildings.some((b) => Math.abs(b.x - x) <= 3 && Math.abs(b.y - y) <= 3)) return true;
    if (window.HSLand.camps().some((c) => Math.abs(c.x - x) <= 4 && Math.abs(c.y - y) <= 4)) return true;
    if (window.HSBlocks) {
      for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) {
        const b = window.HSBlocks.blockAt(x + dx, y + dy);
        if (b && D.blocks.kinds[b.k] && D.blocks.kinds[b.k].light) return true;
      }
    }
    return false;
  }
  function spawn() {
    const p = S.player;
    if (mobs.length >= 4) return;
    for (let t = 0; t < 12; t++) {
      const a = Math.random() * 6.283, r = 9 + Math.random() * 6;
      const x = Math.round(p.px + Math.cos(a) * r), y = Math.round(p.py + Math.sin(a) * r);
      const ter = terrainAt(x, y);
      if (!walkable(x, y) || (ter !== T.FOREST && ter !== T.GRASS) || lit(x, y)) continue;
      const roll = Math.random();
      const kind = seasonAt(Date.now()) === 3 && roll < 0.2 ? 2 : roll < (ter === T.FOREST ? 0.6 : 0.3) ? 1 : 0;
      mobs.push({ ...MOBS[kind], maxHp: MOBS[kind].hp, x, y, kx: 0, ky: 0, flash: 0, hop: Math.random() * 6, fade: 0 });
      return;
    }
  }
  function attack() {
    const p = S.player;
    let hit = false;
    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i], d = Math.hypot(m.x - p.px, m.y - p.py);
      if (d > (m.boss ? 2.8 : 1.7)) continue;
      const dmg = swordDmg();
      m.hp -= dmg; m.flash = 0.18; hit = true;
      const push = m.boss ? 1.5 : 5;
      m.kx = (m.x - p.px) / (d || 1) * push; m.ky = (m.y - p.py) / (d || 1) * push;
      fx.push({ x: m.x + 0.5, y: m.y + 0.5, text: "-" + dmg, color: "#ff8a80", t0: performance.now() });
      sfx("chop");
      if (m.hp <= 0) {
        mobs.splice(i, 1);
        if (m.boss) { slayWyrm(m); continue; }
        // the same loot the realm pays for DeepSlay
        if (m.kind === 0) { p.res[R.FOOD] += 2; p.res[R.GOLD] += 2; p.rep += 3; }
        else if (m.kind === 1) { p.iron += 2; p.res[R.GOLD] += 3; p.rep += 5; }
        else { p.res[R.STONE] += 4; p.iron += 3; p.res[R.GOLD] += 5; p.rep += 8; }
        fx.push({ x: m.x + 0.5, y: m.y, text: ["+2🍞 +2🪙", "+2⚙️ +3🪙", "+4🪨 +3⚙️ +5🪙"][m.kind], color: "#ffe082", t0: performance.now() });
        sfx("coin");
        if (window.HSBody) window.HSBody.slay(m.kind);
        if (LIVE && window.HSChain && window.HSChain.deepSlay) window.HSChain.deepSlay(m.kind); else save();
      }
    }
    if (hit) H.swing = 0.25;
    return hit;
  }

  function slayWyrm(m) {
    const p = S.player;
    localStorage.setItem(WYRM_KEY, String(nightId()));
    p.res[R.STONE] += 12; p.iron += 9; p.res[R.GOLD] += 15; p.rep += 24; // 3 Warden bounties
    fx.push({ x: m.x + 0.5, y: m.y, text: "+12🪨 +9⚙️ +15🪙", color: "#ffe082", t0: performance.now() });
    toast("🐉 You slew the Ember Wyrm! The valley will tell of it. (+12 stone, +9 iron, +15 gold)");
    if (typeof celebrate === "function") celebrate(m.x, m.y);
    sfx("coin");
    for (let n = 0; n < 3; n++) {
      if (window.HSBody) window.HSBody.slay(2);
      if (LIVE && window.HSChain && window.HSChain.deepSlay) window.HSChain.deepSlay(2);
    }
    if (!LIVE) save();
  }
  function wyrmMove(m, p, dt, dx, dy, d) {
    m.facing = dx < -0.3 ? -1 : dx > 0.3 ? 1 : m.facing;
    if (m.flash > 0) m.flash -= dt;
    m.breath -= dt;
    if (m.aim) {
      // the breath: a red circle where you stood, then fire
      m.aim.t -= dt;
      if (m.aim.t <= 0) {
        const a = m.aim; m.aim = null; m.burst = 0.35; m.bx = a.x; m.by = a.y;
        for (let n = 0; n < 6; n++) fx.push({ x: a.x + 0.5 + (Math.random() - 0.5) * 2, y: a.y + 0.5 + (Math.random() - 0.5) * 2, text: "🔥", color: "#ff9800", t0: performance.now() - n * 60 });
        sfx("err");
        if (Math.hypot(p.px - a.x, p.py - a.y) < 1.4) hurtPlayer(p, 5, "🔥");
      }
      return;
    }
    if (m.burst > 0) m.burst -= dt;
    if (m.breath <= 0 && d < 8) { m.aim = { x: p.px, y: p.py, t: 1.0 }; m.breath = 3.5 + Math.random() * 1.5; return; }
    // it flies, so trees and walls do not stop it; it hovers next to you
    let vx = m.kx, vy = m.ky;
    m.kx *= 0.85; m.ky *= 0.85;
    if (d > 2.3) { vx += dx / d * m.spd; vy += dy / d * m.spd; }
    else if (d < 1.5) { vx -= dx / (d || 1) * m.spd; vy -= dy / (d || 1) * m.spd; }
    m.x += vx * dt; m.y += vy * dt;
    // a swipe of the tail now and then when you stand close
    m.tail = (m.tail || 1.5) - dt;
    if (d < 2.6 && m.tail <= 0 && H.invuln <= 0) { m.tail = 2.2; hurtPlayer(p, 3, "🐉"); }
  }
  function hurtPlayer(p, atk, icon) {
    const hit = window.HSBody ? window.HSBody.hurt(atk) : atk;
    H.hp = Math.max(0, H.hp - hit); H.invuln = 0.9;
    fx.push({ x: p.px + 0.5, y: p.py, text: hit ? "-" + hit + " " + (icon || "❤️") : "dodged!", color: hit ? "#ff5252" : "#b3e5fc", t0: performance.now() });
    sfx("err");
    if (H.hp <= 0) blackout(p);
  }
  function blackout(p) {
    H.hp = H.max; H.invuln = 3; mobs = [];
    p.path = [];
    if (LIVE) {
      // on chain the realm knows where you stand, so you wake up where you fell
      toast("You blacked out. The night things lost interest; you wake where you fell.", true);
    } else {
      const home = window.HSLand.camps().find((c) => c.owner === p.name);
      const [hx, hy] = home ? [home.x, home.y + 1] : [64, 66];
      p.px = hx; p.py = hy;
      toast(home ? "You blacked out and woke at your camp." : "You blacked out and woke in the village square.", true);
    }
  }
  function update(dt) {
    const p = S.player;
    if (!p) return; // no villager yet (wallet screen)
    H.max = window.HSBody ? window.HSBody.hearts() : 20; // endurance adds hearts
    if (H.invuln > 0) H.invuln -= dt;
    if (H.swing > 0) H.swing -= dt;
    const night = isNight();
    // hearts come back slowly when nothing is hurting you
    if (H.hp < H.max && H.invuln <= -6) { H.hp++; H.invuln = -5; }
    fx = fx.filter((f) => performance.now() - f.t0 < 1200);
    // creatures wait while a window (craft, ledger, chat…) is open
    if (!document.querySelector("#modal").classList.contains("hidden")) return;
    if (night) {
      spawnT -= dt;
      if (spawnT <= 0) { spawnT = 5 + Math.random() * 4; spawn(); }
      nightFor += dt;
      const inDeep = window.HSDeep && window.HSDeep.isActive();
      if (nightFor > 25 && !ISLE && !inDeep && !mobs.some((m) => m.boss) && localStorage.getItem(WYRM_KEY) !== String(nightId())) { nightFor = -40; spawnWyrm(); }
    } else nightFor = 0;
    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i];
      if (!night) { m.fade += dt; if (m.fade > 1.5) mobs.splice(i, 1); continue; } // they melt at dawn
      const dx = p.px - m.x, dy = p.py - m.y, d = Math.hypot(dx, dy);
      if (m.boss) {
        if (d > 40) { mobs.splice(i, 1); continue; } // it lost you; it comes back later
        wyrmMove(m, p, dt, dx, dy, d);
        if (!mobs.length) break; // blacked out
        continue;
      }
      if (d > 24) { mobs.splice(i, 1); continue; }
      if (m.flash > 0) m.flash -= dt;
      m.hop += dt;
      let vx = m.kx, vy = m.ky;
      m.kx *= 0.85; m.ky *= 0.85;
      const inLight = lit(Math.round(m.x), Math.round(m.y));
      if (inLight) { vx -= dx / (d || 1) * m.spd; vy -= dy / (d || 1) * m.spd; }
      else if (d < 10 && d > 0.6) { vx += dx / d * m.spd; vy += dy / d * m.spd; }
      // stuck on a tree or a wall: step sideways for a moment, then try again
      if (m.sideT > 0) { m.sideT -= dt; vx += -dy / (d || 1) * m.spd * m.side; vy += dx / (d || 1) * m.spd * m.side; }
      if (m.kind === 0 && Math.sin(m.hop * 5) < 0) { vx *= 0.3; vy *= 0.3; }
      const ox = m.x, oy = m.y;
      const nx = m.x + vx * dt, ny = m.y + vy * dt;
      if (walkable(Math.round(nx), Math.round(m.y))) m.x = nx;
      if (walkable(Math.round(m.x), Math.round(ny))) m.y = ny;
      const chasing = !inLight && d < 10 && d > 0.8;
      m.stuckT = chasing && Math.abs(m.x - ox) + Math.abs(m.y - oy) < m.spd * dt * 0.15 ? (m.stuckT || 0) + dt : 0;
      if (m.stuckT > 1) { m.side = Math.random() < 0.5 ? 1 : -1; m.sideT = 1.2; m.stuckT = 0; m.unstuck = (m.unstuck || 0) + 1; }
      if (m.unstuck > 6) { mobs.splice(i, 1); continue; } // hopelessly stuck: it slinks off into the dark
      if (d < 0.75 && H.invuln <= 0) {
        hurtPlayer(p, m.atk);
        if (!mobs.length) break; // blacked out: the list was just emptied
      }
    }
    const now = performance.now();
    fx = fx.filter((f) => now - f.t0 < 1200);
  }
  function drawMob(m, tMs) {
    const c = isoPt(m.x + 0.5, m.y + 0.5), X = Math.round(c[0]), Y = Math.round(c[1]);
    ctx.globalAlpha = Math.max(0, 1 - m.fade / 1.5);
    const top = window.HSCreatures.draw(m, X, Y, tMs);
    ctx.globalAlpha = 1;
    if (m.boss) return;
    if (m.hp < m.maxHp) {
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(X - 7, top - 5, 14, 3);
      ctx.fillStyle = "#ef5350"; ctx.fillRect(X - 6, top - 4, Math.round(12 * m.hp / m.maxHp), 1);
    }
  }
  // Called by the valley renderer: creatures sorted with the people, then floating numbers.
  function people() { return mobs.map((m) => ({ who: { px: m.x, py: m.y }, draw: (tMs) => drawMob(m, tMs) })); }
  function drawFx() {
    const now = performance.now();
    for (const m of mobs) {
      if (!m.boss) continue;
      const ts = cam.ts;
      if (m.aim) { // where the fire will land
        const c = isoPt(m.aim.x + 0.5, m.aim.y + 0.5), a = 0.25 + 0.35 * (1 - m.aim.t);
        ctx.fillStyle = "rgba(255,60,30," + a.toFixed(2) + ")"; ctx.strokeStyle = "rgba(255,200,80,.9)"; ctx.lineWidth = 1;
        ctx.beginPath(); ctx.ellipse(c[0], c[1], ts * 1.4, ts * 0.7, 0, 0, 7); ctx.fill(); ctx.stroke();
      }
      if (m.burst > 0) { // the breath itself
        const from = isoPt(m.x + 0.5, m.y + 0.5), to = isoPt(m.bx + 0.5, m.by + 0.5);
        ctx.strokeStyle = "rgba(255,150,40," + (m.burst / 0.35).toFixed(2) + ")"; ctx.lineWidth = Math.max(2, ts * 0.35);
        ctx.beginPath(); ctx.moveTo(from[0], from[1] - ts * 1.3); ctx.lineTo(to[0], to[1]); ctx.stroke();
      }
      // the boss bar, at the top of the screen
      const u = Math.max(1, VIEW.w / 1024), w = Math.round(Math.min(420, VIEW.w * 0.45)), x0 = Math.round(VIEW.w / 2 - w / 2), y0 = Math.round(VIEW.h - 128 * u);
      ctx.fillStyle = "rgba(20,8,6,.85)"; ctx.fillRect(x0 - 3, y0 - 3, w + 6, Math.round(10 * u) + 6);
      ctx.fillStyle = "#e53935"; ctx.fillRect(x0, y0, Math.round(w * Math.max(0, m.hp) / m.maxHp), Math.round(10 * u));
      outlined("🐉 Ember Wyrm  " + Math.max(0, m.hp) + "/" + m.maxHp, VIEW.w / 2, y0 - 6, 14, "#ffccbc");
    }
    for (const f of fx) {
      const a = 1 - (now - f.t0) / 1200, c = isoPt(f.x, f.y);
      ctx.globalAlpha = Math.min(1, a * 2); outlined(f.text, c[0], c[1] - 18 - (1 - a) * 10, 12, f.color);
    }
    ctx.globalAlpha = 1;
  }
  function intent(x, y) {
    const m = mobs.find((q) => Math.hypot(q.x - x, q.y - y) <= (q.boss ? 2 : 1.05));
    if (!m) return null;
    return { label: "Fight the " + m.name, reach: m.boss ? 2 : 1, go: attack };
  }
  // shown in the HUD when it matters: at night or when hurt
  function hearts() {
    if (!isNight() && H.hp >= H.max) return "";
    let s = "";
    for (let i = 0; i < 10; i++) s += H.hp >= (i + 1) * 2 ? "♥" : H.hp === i * 2 + 1 ? "❥" : "♡";
    return `<span class="r hearts" title="Hearts: creatures hurt you at night. They come back slowly.">${s}</span>`;
  }

  window.HSNight = { update, people, drawFx, intent, attack, hearts, mobs: () => mobs, state: H };
})();
