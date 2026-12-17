// Night in the valley: when the sun goes down, lantern wisps and rootlings creep out of
// the forests and the old mine. Lamplight, camps and houses keep them back.
// Fight them for the same bounty as the creatures in Deephollow (DeepSlay).
(() => {
  const MOBS = [
    { kind: 0, name: "Lantern Wisp", hp: 12, atk: 2, spd: 1.5 },
    { kind: 1, name: "Rootling", hp: 18, atk: 3, spd: 2.2 },
    { kind: 2, name: "Rime Warden", hp: 30, atk: 4, spd: 1.2 }, // winter nights only
  ];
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
      if (d > 1.7) continue;
      const dmg = swordDmg();
      m.hp -= dmg; m.flash = 0.18; hit = true;
      m.kx = (m.x - p.px) / (d || 1) * 5; m.ky = (m.y - p.py) / (d || 1) * 5;
      fx.push({ x: m.x + 0.5, y: m.y + 0.5, text: "-" + dmg, color: "#ff8a80", t0: performance.now() });
      sfx("chop");
      if (m.hp <= 0) {
        mobs.splice(i, 1);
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
    }
    for (let i = mobs.length - 1; i >= 0; i--) {
      const m = mobs[i];
      if (!night) { m.fade += dt; if (m.fade > 1.5) mobs.splice(i, 1); continue; } // they melt at dawn
      const dx = p.px - m.x, dy = p.py - m.y, d = Math.hypot(dx, dy);
      if (d > 24) { mobs.splice(i, 1); continue; }
      if (m.flash > 0) m.flash -= dt;
      m.hop += dt;
      let vx = m.kx, vy = m.ky;
      m.kx *= 0.85; m.ky *= 0.85;
      const inLight = lit(Math.round(m.x), Math.round(m.y));
      if (inLight) { vx -= dx / (d || 1) * m.spd; vy -= dy / (d || 1) * m.spd; }
      else if (d < 10 && d > 0.6) { vx += dx / d * m.spd; vy += dy / d * m.spd; }
      if (m.kind === 0 && Math.sin(m.hop * 5) < 0) { vx *= 0.3; vy *= 0.3; }
      const nx = m.x + vx * dt, ny = m.y + vy * dt;
      if (walkable(Math.round(nx), Math.round(m.y))) m.x = nx;
      if (walkable(Math.round(m.x), Math.round(ny))) m.y = ny;
      if (d < 0.75 && H.invuln <= 0) {
        const hit = window.HSBody ? window.HSBody.hurt(m.atk) : m.atk;
        H.hp = Math.max(0, H.hp - hit); H.invuln = 0.9;
        fx.push({ x: p.px + 0.5, y: p.py, text: hit ? "-" + hit + " ❤️" : "dodged!", color: hit ? "#ff5252" : "#b3e5fc", t0: performance.now() });
        sfx("err");
        if (H.hp <= 0) {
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
    if (m.hp < m.maxHp) {
      ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(X - 7, top - 5, 14, 3);
      ctx.fillStyle = "#ef5350"; ctx.fillRect(X - 6, top - 4, Math.round(12 * m.hp / m.maxHp), 1);
    }
  }
  // Called by the valley renderer: creatures sorted with the people, then floating numbers.
  function people() { return mobs.map((m) => ({ who: { px: m.x, py: m.y }, draw: (tMs) => drawMob(m, tMs) })); }
  function drawFx() {
    const now = performance.now();
    for (const f of fx) {
      const a = 1 - (now - f.t0) / 1200, c = isoPt(f.x, f.y);
      ctx.globalAlpha = Math.min(1, a * 2); outlined(f.text, c[0], c[1] - 18 - (1 - a) * 10, 12, f.color);
    }
    ctx.globalAlpha = 1;
  }
  function intent(x, y) {
    const m = mobs.find((q) => Math.hypot(q.x - x, q.y - y) <= 1.05);
    if (!m) return null;
    return { label: "Fight the " + m.name, reach: 1, go: attack };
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
