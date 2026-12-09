// The Ledger of the Lost: the ruins of the old village, the pages of the
// Ledger, the rooms you can walk into once a ruin is restored, Grandma Ilse's
// letter and the Heartseed vote at the end. The realm decides what happens on
// chain; in demo mode this file plays the realm's part.
(() => {
  const ST = D.story;
  const NP = ST.pages.length, NR = ST.ruins.length;
  const LEDGER_TILE = [63, 66];
  const READ_KEY = "hs-ledger-read";
  const seen = new Set(JSON.parse(localStorage.getItem(READ_KEY) || "[]"));
  const markRead = (i) => { seen.add(i); localStorage.setItem(READ_KEY, JSON.stringify([...seen])); };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  function state() {
    if (!S.story) S.story = { pages: ST.pages.map(() => null), seed: 0, wake: 0, free: 0, fate: 0, fateAt: 0 };
    return S.story;
  }
  const pagesBack = () => state().pages.filter(Boolean).length;
  const isBack = (i) => !!state().pages[i];

  // A Keeper (an AI villager) remembers something when a page comes home.
  function keeperSpeak(i) {
    const line = ST.pages[i].keeper;
    const keepers = S.npcs.filter((n) => n.ai || (!LIVE && NPC_NAMES.indexOf(n.name) % 3 === 1));
    const k = keepers[i % Math.max(1, keepers.length)];
    if (k) k.say = { text: line, until: Date.now() + 9000 };
    toast("🤖 A Keeper remembers: \"" + line + "\"");
  }

  function pageHome(i) {
    if (window.HSSfx) window.HSSfx.play("build");
    toast("📜 A page of the Ledger came home: " + ST.pages[i].title + ". Press J to read it.");
    setTimeout(() => keeperSpeak(i), 2500);
  }

  // Demo mode only: on chain the realm brings pages home.
  function unlock(i, by) {
    const st = state();
    if (LIVE || st.pages[i]) return;
    st.pages[i] = { at: Date.now(), by: by ? [by] : [] };
    pageHome(i);
    if (pagesBack() === NP && !st.seed) {
      st.seed = Date.now();
      setTimeout(() => toast("🌱 The Heartseed is awake. Every villager may now choose how the story ends (J)."), 5000);
    }
    save();
  }

  // Live mode: the chain sent a new story state.
  function sync(next) {
    const prev = S.story;
    S.story = next;
    if (!prev) return;
    next.pages.forEach((p, i) => { if (p && !prev.pages[i]) pageHome(i); });
    if (next.fate && !prev.fate) setTimeout(showEnding, 1500);
  }

  // ------------------------------------------------------------ the letter
  function letterSeen() { return S.player && localStorage.getItem("hs-letter:" + (LIVE ? "chain:" : "demo:") + S.player.name); }
  function showLetter() {
    if (S.player) localStorage.setItem("hs-letter:" + (LIVE ? "chain:" : "demo:") + S.player.name, "1");
    openModal(`<div class="letter"><div class="letter-head">✉️ A letter, left under the door</div><p>${esc(ST.letter).replace(/ -- /, "</p><p class=\"sign\">")}</p></div>
      <p class="lead">The Ledger Stone in the square still holds its last entry:</p><blockquote>${esc(ST.lastEntry)}</blockquote>
      <div class="actions"><button id="l-ledger">📜 Open the Ledger (J)</button><button id="l-go">Begin</button></div>`);
    $("#l-go").onclick = closeModal;
    $("#l-ledger").onclick = openLedger;
  }
  setInterval(() => {
    if (S.player && !letterSeen() && $("#modal").classList.contains("hidden") && !ISLE) showLetter();
  }, 1500);

  // ------------------------------------------------------------ the Ledger book
  function ruinSite(i) { return S.sites.find((s) => s.ruin === i + 1); }
  function openLedger() {
    const st = state();
    let html = `<h2>📜 The Ledger of the Lost</h2><blockquote>${esc(ST.lastEntry)}</blockquote>
      <p><b>${pagesBack()} of ${NP} pages are home.</b> Restore a ruin of the old village, or dig into a lost camp in Deephollow (<kbd>X</kbd>), to bring a page back. Whoever does it is written beside the page forever.</p>`;
    ST.pages.forEach((p, i) => {
      const u = st.pages[i];
      if (!u) {
        const s = i < NR ? ruinSite(i) : null;
        const where = i < NR ? `In the ruin of <b>${esc(p.place)}</b>${s ? ` at ${s.x},${s.y}` : ""}.` : `Somewhere below, in Deephollow: <b>${esc(p.place)}</b>.`;
        html += `<div class="lpage locked"><div class="lnum">${i + 1}</div><div><div class="ltitle">░░░░░░░░░░</div><div class="lhint">${where}</div></div></div>`;
        return;
      }
      markRead(i);
      const by = (u.by || []).filter(Boolean).map(esc).join(", ") || "unknown hands";
      html += `<div class="lpage"><div class="lnum">${i + 1}</div><div><div class="ltitle">${esc(p.title)}</div><p>${esc(p.text)}</p>
        <p class="keeper">🤖 A Keeper remembers: "${esc(p.keeper)}"</p><div class="lhint">${esc(p.place)} · ${i < NR ? "restored" : "found"} by ${by}</div></div></div>`;
    });
    html += `<h3>🌱 The Heartseed</h3>` + heartseedHtml();
    html += `<div class="actions"><button id="l-letter">✉️ Ilse's letter</button><button id="l-close">Close</button></div>`;
    openModal(html);
    $("#l-close").onclick = closeModal;
    $("#l-letter").onclick = showLetter;
    document.querySelectorAll("[data-fate]").forEach((b) => b.addEventListener("click", () => vote(b.dataset.fate)));
  }

  function voteEnd() { const st = state(); return st.fateAt || (st.seed ? st.seed + ST.voteHours * 3600000 : 0); }
  function heartseedHtml() {
    const st = state();
    if (st.fate) return `<p><b>The story is written.</b></p><p>${esc(ST.fates[st.fate])}</p><p class="lhint">Wake ${st.wake} · Free ${st.free}</p>`;
    if (!st.seed) return `<p><i>Asleep in the root halls. It wakes when every page is home.</i></p>`;
    const left = Math.max(0, voteEnd() - Date.now());
    const mine = st.mine ? ` You chose <b>${st.mine === 1 ? "to wake the sleepers" : "to free the Keepers"}</b>; you can still change your mind.` : "";
    return `<p><b>The Heartseed is awake.</b> It can give the warmth back only once.${mine} ${LIVE ? "The vote closes in " + fmtDur(left) + "." : ""}</p>
      <div class="fates"><button data-fate="wake">🔥 Wake the sleepers<small>The people of Hearthstead come home. The Keepers go dark.</small><b>${st.wake}</b></button>
      <button data-fate="free">🤖 Free the Keepers<small>The sleepers dream on. The Keepers live on as villagers.</small><b>${st.free}</b></button></div>`;
  }

  function vote(choice) {
    if (!run("chooseFate", choice)) return;
    openLedger();
    if (!LIVE) setTimeout(() => { const st = state(); if (!st.fate) { st.fate = st.wake > st.free ? 1 : 2; st.fateAt = Date.now(); save(); showEnding(); } }, 2200);
  }
  // Demo stand-in for the realm's ChooseFate: the valley is split down the middle, so your vote decides.
  function chooseFate(choice) {
    const st = state();
    if (!st.seed) throw new Error("The Heartseed is still asleep. Bring every page home first.");
    if (st.fate) throw new Error("The fate of Hearthstead is already written.");
    const c = choice === "wake" ? 1 : choice === "free" ? 2 : 0;
    if (!c) throw new Error("Choose wake or free.");
    if (!st.wake && !st.free) { st.wake = 4; st.free = 4; }
    if (st.mine === 1) st.wake--;
    if (st.mine === 2) st.free--;
    st.mine = c;
    if (c === 1) st.wake++; else st.free++;
    return [];
  }

  function showEnding() {
    const st = state();
    if (!st.fate) return;
    const title = st.fate === 1 ? "🔥 The sleepers woke" : "🤖 The Keepers are free";
    openModal(`<div class="ending ${st.fate === 1 ? "wake" : "free"}"><h2>${title}</h2><p>${esc(ST.fates[st.fate])}</p></div>
      <p class="lhint">Wake ${st.wake} · Free ${st.free}. Written in the Ledger forever${LIVE ? " on Gno.land" : ""}.</p><div class="actions"><button id="e-close">Close</button></div>`);
    $("#e-close").onclick = closeModal;
  }

  // ------------------------------------------------------------ rooms
  // Each restored ruin can be walked into: a small 2.5D room drawn from boxes.
  const THEMES = [
    { wall: "#8d7b68", floor: "#6b5a48", name: "hall" },
    { wall: "#cdb68e", floor: "#9a7448", name: "mill" },
    { wall: "#7a5232", floor: "#5c3d22", name: "tavern" },
    { wall: "#e6dfcc", floor: "#a39d8f", name: "chapel" },
    { wall: "#d9c39a", floor: "#9a7448", name: "house" },
  ];
  const RN = 7;
  function roomPainter(g, cw, ch) {
    const a = 26, ox = cw / 2, oy = 118;
    const P = (x, y, z) => [ox + (x - y) * a, oy + (x + y) * a / 2 - (z || 0)];
    const poly = (pts, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(...pts[0]); for (const q of pts.slice(1)) g.lineTo(...q); g.closePath(); g.fill(); };
    const box = (x0, y0, x1, y1, z0, z1, c) => {
      poly([P(x0, y1, z0), P(x1, y1, z0), P(x1, y1, z1), P(x0, y1, z1)], mulHex(c, 0.85));
      poly([P(x1, y1, z0), P(x1, y0, z0), P(x1, y0, z1), P(x1, y1, z1)], mulHex(c, 0.66));
      poly([P(x0, y0, z1), P(x1, y0, z1), P(x1, y1, z1), P(x0, y1, z1)], mulHex(c, 1.05));
    };
    const wallR = (x0, x1, z0, z1, c) => poly([P(x0, 0, z0), P(x1, 0, z0), P(x1, 0, z1), P(x0, 0, z1)], c);
    const wallL = (y0, y1, z0, z1, c) => poly([P(0, y0, z0), P(0, y1, z0), P(0, y1, z1), P(0, y0, z1)], c);
    const glow = (x, y, z, r, c, k) => {
      const [gx, gy] = P(x, y, z);
      const gr = g.createRadialGradient(gx, gy, 0, gx, gy, r);
      gr.addColorStop(0, c.replace("A", String(k))); gr.addColorStop(1, c.replace("A", "0"));
      g.fillStyle = gr; g.beginPath(); g.arc(gx, gy, r, 0, 7); g.fill();
    };
    return { P, poly, box, wallR, wallL, glow, a };
  }

  function drawRoom(g, cw, ch, i, t) {
    const th = THEMES[i], d = roomPainter(g, cw, ch), H = 104;
    g.clearRect(0, 0, cw, ch);
    g.fillStyle = "#1b120c"; g.fillRect(0, 0, cw, ch);
    // walls and floor
    d.wallL(0, RN, 0, H, mulHex(th.wall, 0.78));
    d.wallR(0, RN, 0, H, mulHex(th.wall, 0.92));
    d.poly([d.P(0, 0), d.P(RN, 0), d.P(RN, RN), d.P(0, RN)], th.floor);
    g.strokeStyle = mulHex(th.floor, 0.8); g.lineWidth = 1;
    for (let k = 1; k < RN; k++) { const p0 = d.P(k, 0), p1 = d.P(k, RN); g.beginPath(); g.moveTo(...p0); g.lineTo(...p1); g.stroke(); }
    d.wallR(0, RN, 0, 8, mulHex(th.wall, 0.6)); d.wallL(0, RN, 0, 8, mulHex(th.wall, 0.5));
    // a window with a beam of light
    d.wallL(2.2, 3.8, 46, 82, "#9fd3ff");
    d.wallL(2.95, 3.05, 46, 82, mulHex(th.wall, 0.55));
    g.globalAlpha = 0.12;
    d.poly([d.P(0, 2.2, 46), d.P(0, 3.8, 46), d.P(3.2, 5.2, 0), d.P(2.2, 3.6, 0)], "#fff7d6");
    g.globalAlpha = 1;
    const pulse = 0.55 + 0.35 * Math.sin(t / 380);
    let page = [3.5, 3.5, 16];
    if (th.name === "hall") {
      d.wallR(1.2, 2, 40, 96, "#9c2f2f"); d.wallR(5, 5.8, 40, 96, "#9c2f2f");
      d.box(2.6, 0.3, 4.4, 0.9, 0, 78, "#9aa0a6");
      for (let k = 0; k < 5; k++) d.wallR(2.8, 4.2, 66 - k * 11, 64 - k * 11, "rgba(255,214,107,0.8)");
      d.box(1.2, 2.6, 5.8, 3.6, 0, 18, "#7a4f2a");
      d.box(1.2, 1.9, 5.8, 2.3, 0, 9, "#5e3c20"); d.box(1.2, 3.9, 5.8, 4.3, 0, 9, "#5e3c20");
      page = [3.6, 3.1, 18];
    } else if (th.name === "mill") {
      d.box(0.6, 0.6, 2.2, 2.2, 0, 14, "#8d8f93"); d.box(0.9, 0.9, 1.9, 1.9, 14, 22, "#a6a8ac");
      for (const [x, y] of [[5, 0.6], [5.8, 1.2], [5.2, 1.6]]) d.box(x, y, x + 0.7, y + 0.6, 0, 18, "#d8c49a");
      d.poly([d.P(3, 4), d.P(4.6, 4), d.P(4.6, 5.6), d.P(3, 5.6)], "#2a1a0e");
      d.glow(3.8, 4.8, 0, 46, "rgba(255,140,40,A)", 0.35 * pulse);
      d.box(4.5, 2.6, 6.2, 3.5, 0, 16, "#7a4f2a");
      page = [5.3, 3.0, 16];
    } else if (th.name === "tavern") {
      d.box(0.4, 1, 1.3, 5.6, 0, 22, "#6b4426"); d.box(0.4, 1, 1.4, 5.6, 22, 25, "#8a5a32");
      for (const [x, y] of [[5.4, 0.4], [6.1, 0.4], [5.4, 1.1]]) { d.box(x, y, x + 0.6, y + 0.6, 0, 20, "#8a5a32"); d.box(x, y, x + 0.6, y + 0.6, 12, 14, "#3d2a1a"); }
      d.box(3.2, 3.2, 4.8, 4.4, 0, 15, "#7a4f2a");
      d.box(4.9, 5.0, 5.5, 5.6, 0, 18, "#b87333"); d.box(5.0, 5.1, 5.4, 5.5, 18, 30, "#c98a46");
      const [hx, hy] = d.P(5.2, 5.3, 36); g.fillStyle = "#c98a46"; g.beginPath(); g.arc(hx, hy, 7, 0, 7); g.fill();
      g.fillStyle = `rgba(120,220,255,${0.4 + 0.4 * pulse})`; g.fillRect(hx - 4, hy - 2, 3, 3); g.fillRect(hx + 1, hy - 2, 3, 3);
      page = [4.0, 3.8, 15];
    } else if (th.name === "chapel") {
      d.wallR(3, 4, 44, 98, "#5a7fb0"); d.wallR(3.1, 3.9, 50, 90, "#d9a441"); d.wallR(3.3, 3.7, 58, 82, "#b04a4a");
      d.box(2.7, 0.6, 4.3, 1.4, 0, 20, "#efe9d8");
      for (const x of [2.9, 4.1]) { d.box(x, 0.9, x + 0.12, 1.02, 20, 30, "#fff3c4"); d.glow(x + 0.06, 0.96, 34, 16, "rgba(255,210,110,A)", 0.7 * pulse); }
      for (const y of [3, 4.2, 5.4]) { d.box(1.2, y, 3.2, y + 0.5, 0, 10, "#7a4f2a"); d.box(4, y, 6, y + 0.5, 0, 10, "#7a4f2a"); }
      page = [3.5, 1.0, 20];
    } else {
      d.box(0.4, 0.4, 2.2, 1.6, 0, 14, "#a14a3a"); d.box(0.4, 0.4, 0.9, 1.6, 14, 20, "#efe6d6");
      d.box(3, 0.1, 4.6, 0.6, 0, 58, "#8a6a55"); d.box(3.3, 0.1, 4.3, 0.62, 0, 26, "#2a1a0e");
      d.glow(3.8, 0.5, 12, 40, "rgba(255,150,50,A)", 0.5 + 0.3 * pulse);
      d.box(5.0, 3.4, 6.4, 4.4, 0, 16, "#7a4f2a"); d.box(1.6, 4.2, 2.4, 5.0, 0, 12, "#6b4426");
      page = [5.7, 3.9, 16];
    }
    // the page of the Ledger, glowing
    const [px, py, pz] = page;
    d.glow(px, py, pz + 2, 30, "rgba(255,230,140,A)", 0.55 * pulse + 0.25);
    d.poly([d.P(px - 0.25, py - 0.2, pz + 1), d.P(px + 0.25, py - 0.2, pz + 1), d.P(px + 0.25, py + 0.2, pz + 1), d.P(px - 0.25, py + 0.2, pz + 1)], "#f6ecd0");
  }

  function enter(i) {
    const p = ST.pages[i], u = state().pages[i];
    markRead(i);
    const by = u ? (u.by || []).filter(Boolean).map(esc).join(", ") : "";
    openModal(`<h2>🚪 ${esc(p.place)}</h2><canvas id="room" width="600" height="300"></canvas>
      <div class="lpage"><div class="lnum">${i + 1}</div><div><div class="ltitle">${esc(p.title)}</div><p>${esc(p.text)}</p><p class="keeper">🤖 A Keeper remembers: "${esc(p.keeper)}"</p>${by ? `<div class="lhint">Restored by ${by}</div>` : ""}</div></div>
      <div class="actions"><button id="r-ledger">📜 Ledger</button><button id="r-close">Leave</button></div>`);
    $("#r-close").onclick = closeModal;
    $("#r-ledger").onclick = openLedger;
    const cv = $("#room"), g = cv.getContext("2d");
    const loop = (t) => { if (!document.body.contains(cv)) return; drawRoom(g, cv.width, cv.height, i, t); requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
    if (window.HSSfx) window.HSSfx.play("door");
  }

  // ------------------------------------------------------------ valley hooks
  function intent(x, y) {
    if (ISLE) return null;
    const site = siteAt(x, y);
    if (site && site.ruin) return { label: "Restore " + ST.pages[site.ruin - 1].place + " (a page of the Ledger)", reach: 99, go: () => openSite(site) };
    const b = buildingAt(x, y);
    if (b && b.ruin) return { label: "Enter " + ST.pages[b.ruin - 1].place, reach: 2, go: () => enter(b.ruin - 1) };
    if (x === LEDGER_TILE[0] && y === LEDGER_TILE[1] && !b && !site) return { label: "The Ledger Stone (" + pagesBack() + "/" + NP + " pages)", reach: 99, go: openLedger };
    return null;
  }
  const unread = (i) => isBack(i) && !seen.has(i);

  // Deephollow: breaking into a camp's walls finds its page (the realm does the same).
  function dug(x, y) {
    ST.camps.forEach((c, i) => {
      if (x >= c.x - c.half - 1 && x <= c.x + c.half + 1 && y >= c.floor - c.height - 1 && y <= c.floor + 1) unlock(NR + i, S.player && S.player.name);
    });
  }
  function campTile(x, y, B) {
    for (const c of ST.camps) {
      if (x < c.x - c.half || x > c.x + c.half || y < c.floor - c.height || y > c.floor) continue;
      if (y === c.floor) return B.PLANKS;
      if (y === c.floor - 2 && (x === c.x - c.half + 1 || x === c.x + c.half - 1)) return B.TORCH;
      if (y === c.floor - 1 && x === c.x - 2) return B.BENCH;
      return B.AIR;
    }
    return -1;
  }
  const inCamp = (x, y) => ST.camps.findIndex((c) => x >= c.x - c.half && x <= c.x + c.half && y >= c.floor - c.height && y < c.floor);

  // Notes in the camps, and the sleepers and the Heartseed in the root halls.
  let campShown = -1;
  function drawCamps(g, TS, cam, tMs, pl) {
    ST.camps.forEach((c, i) => {
      const sx = (c.x + 1) * TS - cam.x, sy = (c.floor - 1) * TS - cam.y;
      if (sx < -400 || sx > g.canvas.width + 400 || sy < -300 || sy > g.canvas.height + 300) return;
      const k = 0.5 + 0.4 * Math.sin(tMs / 400 + i);
      const gr = g.createRadialGradient(sx + TS / 2, sy + TS / 2, 2, sx + TS / 2, sy + TS / 2, TS * 1.6);
      gr.addColorStop(0, `rgba(255,230,140,${0.5 * k})`); gr.addColorStop(1, "rgba(255,230,140,0)");
      g.fillStyle = gr; g.fillRect(sx - TS * 1.2, sy - TS * 1.2, TS * 3.4, TS * 3.4);
      g.fillStyle = "#f6ecd0"; g.fillRect(sx + TS * 0.25, sy + TS * 0.45, TS * 0.5, TS * 0.4);
      g.fillStyle = "#8a6a55"; g.fillRect(sx + TS * 0.32, sy + TS * 0.55, TS * 0.36, 2); g.fillRect(sx + TS * 0.32, sy + TS * 0.68, TS * 0.28, 2);
      if (i === ST.camps.length - 1) {
        // the Heartseed and the sleepers in its roots
        const hx = c.x * TS - cam.x + TS / 2, hy = (c.floor - c.height + 1) * TS - cam.y;
        const r = TS * (1.1 + 0.12 * Math.sin(tMs / 600));
        const hg = g.createRadialGradient(hx, hy + TS, 4, hx, hy + TS, r * 3);
        hg.addColorStop(0, "rgba(180,255,200,0.85)"); hg.addColorStop(0.35, "rgba(120,230,170,0.35)"); hg.addColorStop(1, "rgba(80,200,140,0)");
        g.fillStyle = hg; g.beginPath(); g.arc(hx, hy + TS, r * 3, 0, 7); g.fill();
        g.fillStyle = "#e9fff0"; g.beginPath(); g.ellipse(hx, hy + TS, r * 0.55, r * 0.7, 0, 0, 7); g.fill();
        g.strokeStyle = "rgba(120,90,60,0.9)"; g.lineWidth = 3;
        for (let k2 = -3; k2 <= 3; k2++) { g.beginPath(); g.moveTo(hx, hy + TS * 1.5); g.quadraticCurveTo(hx + k2 * TS * 0.8, hy + TS * 2.4, hx + k2 * TS * 1.6, (c.floor) * TS - cam.y); g.stroke(); }
        if (state().fate !== 1) {
          for (let s2 = 0; s2 < 6; s2++) {
            const lx = (c.x - c.half + 1 + s2 * 2.6) * TS - cam.x, ly = c.floor * TS - cam.y - TS * 0.45;
            if (Math.abs(lx - hx) < TS * 1.5) continue;
            const look = { skin: s2 % 5, hair: (s2 * 2) % 5, hairColor: s2 % 6, shirt: (s2 * 3) % 8, pants: s2 % 8, hat: 0, gloves: 0, tool: 0 };
            g.save(); g.translate(lx, ly); g.rotate(-Math.PI / 2); g.globalAlpha = 0.9;
            g.drawImage(avatarSprite(look, true, 0, 0), -TS * 0.5, -TS * 0.9, TS, TS); g.restore();
            g.fillStyle = "rgba(255,255,255,0.7)"; g.font = "12px monospace";
            if (Math.floor(tMs / 900 + s2) % 3 === 0) g.fillText("z", lx + TS * 0.4, ly - TS * 0.3 - (tMs / 60 % 10));
          }
        }
      }
    });
    // walking into a camp whose page is home shows it (once per visit)
    if (pl) {
      const ci = inCamp(Math.floor(pl.x), Math.floor(pl.y - 0.5));
      if (ci >= 0 && ci !== campShown && isBack(NR + ci) && $("#modal").classList.contains("hidden")) {
        campShown = ci;
        if (ci === ST.camps.length - 1) openLedger(); else showPage(NR + ci);
      }
      if (ci < 0) campShown = -1;
    }
  }
  function showPage(i) {
    const p = ST.pages[i];
    markRead(i);
    openModal(`<h2>📜 ${esc(p.place)}</h2><div class="lpage"><div class="lnum">${i + 1}</div><div><div class="ltitle">${esc(p.title)}</div><p>${esc(p.text)}</p><p class="keeper">🤖 A Keeper remembers: "${esc(p.keeper)}"</p></div></div><div class="actions"><button id="p-ledger">📜 Ledger</button><button id="p-close">Close</button></div>`);
    $("#p-close").onclick = closeModal;
    $("#p-ledger").onclick = openLedger;
  }

  addEventListener("keydown", (e) => {
    if (!S.player || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    if (e.key.toLowerCase() === "j") { if ($("#modal").classList.contains("hidden")) openLedger(); else closeModal(); }
  });
  const btn = document.querySelector('#bar button[data-act="ledger"]');
  if (btn) btn.addEventListener("click", openLedger);

  window.HSStory = { state, sync, unlock, intent, unread, enter, openLedger, showLetter, dug, campTile, drawCamps, chooseFate, LEDGER_TILE, ruinPlace: (i) => ST.pages[i].place };
})();
