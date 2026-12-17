// Hearthstead sandbox blocks: 14 placeable blocks across BOTH the shared
// shared valley and on your own land (PlaceBlock / PlaceSign / BreakBlock on chain).
// Provides a 1-9 hotbar, translucent ghost preview, auto-tiling pixel art,
// dynamic night light pools, wooden bridges over valley water, and readable signs.
(() => {
  const KINDS = D.blocks.kinds;
  const MAX_ISLE = D.blocks.max || 120;
  const MAX_VALLEY = D.blocks.valleyMax || 800;
  const MAX_OWN_VALLEY = D.blocks.ownValleyMax || 60;

  // Flat ground-layer blocks render under players; standing blocks Y-sort with players.
  const FLOOR_KINDS = new Set([1, 4, 7, 12]); // path, flowers, wood floor/bridge, water
  const WALL_KINDS = new Set([2, 6, 8, 9]);   // stone wall, wood wall, brick wall, door
  const BREAK_COLORS = [
    "#a0703c", "#a89f91", "#8a8f96", "#ffe082", "#e74c3c", "#2e7d32",
    "#9c6631", "#c08a50", "#b84a39", "#8a5a2b", "#ff9800", "#ff5722",
    "#4fc3f7", "#b07a3e",
  ];

  // 1-9 hotbar slots (slot 5 can be swapped from the V full palette).
  const HOTBAR = [
    { type: "act", label: "Act", emoji: "⛏️" },
    { type: "break", label: "Break", emoji: "🔨" },
    { type: "block", k: 6 },  // wood wall
    { type: "block", k: 7 },  // wood floor / bridge
    { type: "block", k: 2 },  // stone wall
    { type: "block", k: 9 },  // door
    { type: "block", k: 10 }, // torch
    { type: "block", k: 11 }, // campfire
    { type: "block", k: 13 }, // sign
  ];
  let activeSlot = 0;
  let lastSignText = "Welcome!";

  // Fast O(1) spatial lookup index rebuilt lazily when block arrays mutate.
  let idxRef = null, idxLen = -1, idxMap = new Map();
  function currentList() {
    if (ISLE) return ISLE.blocks || (ISLE.blocks = []);
    return S.vblocks || (S.vblocks = []);
  }
  function invalidate() { idxRef = null; idxLen = -1; }
  function ensureIndex() {
    const list = currentList();
    if (list === idxRef && list.length === idxLen) return;
    idxRef = list;
    idxLen = list.length;
    idxMap = new Map();
    const isIsle = !!ISLE;
    for (let i = 0; i < list.length; i++) {
      const b = list[i];
      const x = b[0], y = b[1], k = b[2];
      const owner = isIsle ? (ISLE.owner || "") : (b[3] || "");
      const text = isIsle ? (b[3] || "") : (b[4] || "");
      idxMap.set(y * W + x, { x, y, k, owner, text, idx: i });
    }
  }
  function blockAt(x, y) {
    if (!inWorld(x, y)) return null;
    ensureIndex();
    return idxMap.get(y * W + x) || null;
  }

  const solid = (x, y) => { const b = blockAt(x, y); return !!b && !!KINDS[b.k] && KINDS[b.k].solid; };
  const bridge = (x, y) => !ISLE && (() => { const b = blockAt(x, y); return !!b && !!KINDS[b.k] && KINDS[b.k].bridge; })();
  const nameOfKind = (k) => (KINDS[k] && KINDS[k].name) || "block";
  const jetty = (x, y) => x === ISL.jetty[0] && (y === ISL.jetty[1] || y === ISL.jetty[1] - 1);
  const currentSlot = () => HOTBAR[activeSlot] || HOTBAR[0];
  const activeMode = () => {
    const sl = currentSlot();
    return sl.type === "act" ? null : sl.type === "break" ? "break" : sl.k;
  };
  const canBreak = (b) => {
    if (!b || !S.player) return false;
    if (ISLE) return atHome();
    return !b.owner || b.owner === S.player.name;
  };
  const ownValleyCount = () => {
    if (!S.player || !S.vblocks) return 0;
    let n = 0;
    for (const b of S.vblocks) if (!b[3] || b[3] === S.player.name) n++;
    return n;
  };

  // Why a block cannot go on (x, y), or "" if it can. Mirrors r/hearthstead/blocks.gno.
  function placeProblem(k, x, y) {
    const spec = KINDS[k];
    if (!spec) return "Unknown block.";
    if (!inWorld(x, y)) return "Outside the world.";
    if (ISLE) {
      if (!atHome()) return "You can only place blocks on your own island or in the valley.";
      const c = isleChar(x, y);
      if (c !== "g" && c !== "s") return "Blocks go on grass or sand.";
      if (jetty(x, y)) return "Keep the jetty clear.";
      if (plotAt(x, y)) return "There is a plot there.";
      if (blockAt(x, y)) return "There is already a block there.";
      if (spec.solid && x === Math.round(S.player.px) && y === Math.round(S.player.py)) return "You are standing there.";
      if (currentList().length >= MAX_ISLE) return "Your island holds at most " + MAX_ISLE + " blocks.";
    } else {
      const t = terrainAt(x, y);
      if (t === T.WATER) {
        if (!spec.bridge) return "Only wood floor can be laid over water as a bridge.";
      } else if (!buildable(t)) {
        return "Blocks go on grass, meadow or sand.";
      }
      if (buildingAt(x, y) || siteAt(x, y)) return "There is already a building or site there.";
      if (blockAt(x, y)) return "There is already a block there.";
      if (spec.solid && x === Math.round(S.player.px) && y === Math.round(S.player.py)) return "You are standing there.";
      if (currentList().length >= MAX_VALLEY) return "The valley holds at most " + MAX_VALLEY + " blocks.";
      if (ownValleyCount() >= MAX_OWN_VALLEY) return "You can place at most " + MAX_OWN_VALLEY + " blocks in the valley.";
    }
    if (spec.cost.some((v, r) => S.player.res[r] < v)) return "A " + spec.name + " costs " + costText(spec.cost) + ".";
    return "";
  }

  function commitPlace(k, text, x, y) {
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to place a block.");
    const why = placeProblem(k, x, y);
    if (why) throw new Error(why);
    const cost = KINDS[k].cost;
    cost.forEach((v, r) => (S.player.res[r] -= v));
    if (ISLE) {
      const entry = text ? [x, y, k, text] : [x, y, k];
      currentList().push(entry);
    } else {
      const entry = text ? [x, y, k, S.player.name, text] : [x, y, k, S.player.name];
      currentList().push(entry);
    }
    invalidate();
    burst(x, y, BREAK_COLORS[k] || "#e8c97a");
    if (window.HSSfx) window.HSSfx.play("place");
    return cost.map((v, r) => [r, -v]).filter(([, v]) => v);
  }

  // ------------------------------------------------------------ actions (demo + optimistic chain)
  Actions.placeBlock = (k, x, y) => commitPlace(k, "", x, y);
  Actions.placeSign = (text, x, y) => {
    const clean = String(text || "").replace(/[^ -~]|[<>"\\`\[\]|]/g, "").trim().slice(0, 48);
    if (!clean) throw new Error("Write 1-48 plain ASCII characters on your sign.");
    return commitPlace(13, clean, x, y);
  };
  Actions.breakBlock = (x, y) => {
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to break a block.");
    const b = blockAt(x, y);
    if (!b) throw new Error("There is no block there.");
    if (!canBreak(b)) throw new Error("Only " + b.owner + " can break that block.");
    const cost = KINDS[b.k].cost;
    cost.forEach((v, r) => (S.player.res[r] += v));
    currentList().splice(b.idx, 1);
    invalidate();
    burst(x, y, BREAK_COLORS[b.k] || "#c08a50");
    if (window.HSSfx) window.HSSfx.play("break");
    return cost.map((v, r) => [r, v]).filter(([, v]) => v);
  };

  function promptSign(x, y) {
    openModal(`<h2>🪧 Place a wooden sign</h2>
      <p>Leave a permanent on-chain message at (${x}, ${y}). Anyone who hovers or clicks it can read it.</p>
      <div class="row"><label>message</label><input id="sign-msg" type="text" maxlength="48" value="${lastSignText.replace(/"/g, "")}" placeholder="Welcome to my cabin!"></div>
      <div class="err" id="err"></div>
      <div class="actions"><button id="cancel">Cancel</button><button id="ok-sign">Place Sign (2 wood)</button></div>`);
    $("#cancel").onclick = closeModal;
    const go = () => {
      const msg = $("#sign-msg").value.replace(/[^ -~]|[<>"\\`\[\]|]/g, "").trim();
      if (!msg) { $("#err").textContent = "Write 1-48 plain ASCII characters (no < > \" \\ ` [ ] |)."; return; }
      lastSignText = msg;
      closeModal();
      run("placeSign", msg, x, y);
    };
    $("#ok-sign").onclick = go;
    $("#sign-msg").onkeydown = (e) => { if (e.key === "Enter") go(); };
    setTimeout(() => { const inp = $("#sign-msg"); if (inp) { inp.focus(); inp.select(); } }, 40);
  }

  function showSign(b) {
    const safe = (s) => String(s || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
    openModal(`<h2>🪧 Wooden Sign</h2>
      <div class="sign-plaque">${safe(b.text || "(blank sign)")}</div>
      <p><small>Placed at (${b.x}, ${b.y})${b.owner ? " by <b>" + safe(b.owner) + "</b>" : ""}</small></p>
      <div class="actions">${canBreak(b) ? '<button id="brk-sign">🔨 Break sign (refund 2 wood)</button>' : ""}<button id="cancel">Close</button></div>`);
    $("#cancel").onclick = closeModal;
    const brk = $("#brk-sign");
    if (brk) brk.onclick = () => { closeModal(); run("breakBlock", b.x, b.y); };
  }

  // ------------------------------------------------------------ clicking / intent
  const baseIntent = intentFor;
  intentFor = function (x, y) {
    // a creature under the cursor is a fight, even while holding a block
    const fight = window.HSNight && window.HSNight.intent(x, y);
    if (fight) return fight;
    const reach = RULES.buildReach;
    const m = activeMode();
    if (m !== null && (!ISLE || atHome())) {
      const b = blockAt(x, y);
      if (m === "break") {
        if (!b) return { label: "Nothing to break here", reach: 0 };
        if (!canBreak(b)) return { label: nameOfKind(b.k) + " (owned by " + b.owner + ")", reach: 0 };
        return { label: "Break " + nameOfKind(b.k) + " (refund " + costText(KINDS[b.k].cost) + ")", reach, go: () => run("breakBlock", x, y) };
      }
      const why = placeProblem(m, x, y);
      if (why) return { label: why, reach: 0 };
      const label = (m === 7 && !ISLE && terrainAt(x, y) === T.WATER ? "Build plank bridge" : "Place " + nameOfKind(m)) + " (" + costText(KINDS[m].cost) + ")";
      return { label, reach, go: () => (m === 13 ? promptSign(x, y) : run("placeBlock", m, x, y)) };
    }
    const b = blockAt(x, y);
    if (b) {
      if (b.k === 13) return { label: '🪧 "' + (b.text || "Sign") + '" (click to read)', reach: 99, go: () => showSign(b) };
      if (KINDS[b.k] && KINDS[b.k].solid) {
        const who = !ISLE && b.owner ? " · by " + b.owner : "";
        return { label: nameOfKind(b.k) + who + (canBreak(b) ? " (press 2 to break)" : ""), reach: 0 };
      }
    }
    return baseIntent(x, y);
  };

  // ------------------------------------------------------------ icons & 1-9 hotbar
  const iconCache = [];
  function iconDataUrl(k) {
    if (!iconCache[k]) {
      const c = document.createElement("canvas");
      c.width = c.height = 32;
      const g = c.getContext("2d");
      g.fillStyle = k === 7 ? "#4d8ac8" : "#6fae4a";
      g.fillRect(0, 0, 32, 32);
      paint(g, k, 0, 0, 32, 2, 1200, false, { l: k === 0 || WALL_KINDS.has(k), r: k === 0 || WALL_KINDS.has(k), u: false, d: false, water: false }, 1);
      iconCache[k] = c.toDataURL();
    }
    return iconCache[k];
  }
  const icon = (k) => `<img src="${iconDataUrl(k)}" width="32" height="32" alt="">`;

  function shortCost(cost) {
    const sym = ["W", "S", "F", "G"];
    return cost.map((v, r) => (v ? v + sym[r] : "")).filter(Boolean).join(" ");
  }

  function renderHotbar() {
    const bar = $("#hotbar");
    if (!bar) return;
    bar.innerHTML = HOTBAR.map((sl, i) => {
      const on = i === activeSlot ? " on" : "";
      if (sl.type === "block") {
        const spec = KINDS[sl.k];
        return `<button class="slot${on}" data-slot="${i}" title="${spec.name} (${costText(spec.cost)})${spec.bridge ? " · builds bridges over water" : ""}${spec.light ? " · glows at night" : ""} [${i + 1}]"><span class="num">${i + 1}</span>${icon(sl.k)}<span class="tag">${shortCost(spec.cost)}</span></button>`;
      }
      return `<button class="slot${on}" data-slot="${i}" title="${sl.label} [${i + 1}]"><span class="num">${i + 1}</span><span class="em">${sl.emoji}</span><span class="tag">${sl.label}</span></button>`;
    }).join("") + `<button class="slot more" id="hotbar-all" title="All 14 blocks (V)"><span class="num">V</span><span class="em">🧱</span><span class="tag">All 14</span></button>`;
    bar.querySelectorAll("[data-slot]").forEach((b) => {
      b.onclick = () => selectSlot(Number(b.dataset.slot));
    });
    const allBtn = $("#hotbar-all");
    if (allBtn) allBtn.onclick = openBlocks;
    updateBanner();
  }

  function updateBanner() {
    const el = $("#blockmode");
    if (!el) return;
    const m = activeMode();
    if (m === null) { el.classList.add("hidden"); return; }
    if (m === "break") {
      el.innerHTML = '🔨 <b>Break mode</b> · click your block for 100% refund <small><kbd>1</kbd> or <kbd>Esc</kbd> to stop</small>';
    } else {
      const spec = KINDS[m];
      const extra = spec.bridge ? " · works over water as a bridge!" : spec.light ? " · glows at night!" : m === 13 ? " · custom text!" : "";
      el.innerHTML = `${icon(m)} <b>${spec.name}</b> (${costText(spec.cost)}${extra}) <small>click to place · <kbd>1</kbd>/<kbd>Esc</kbd> Act</small>`;
    }
    el.classList.remove("hidden");
  }

  function selectSlot(i) {
    if (i < 0 || i >= HOTBAR.length) return;
    activeSlot = i;
    renderHotbar();
  }

  function pickBlock(k) {
    // If already on the hotbar, select that slot; otherwise put it in slot 5 (index 4).
    const existing = HOTBAR.findIndex((s) => s.type === "block" && s.k === k);
    if (existing >= 0) {
      selectSlot(existing);
    } else {
      const target = activeSlot >= 2 ? activeSlot : 4;
      HOTBAR[target] = { type: "block", k };
      selectSlot(target);
    }
  }

  function openBlocks() {
    if (!S.player) return;
    if (ISLE && !atHome()) { toast("You can place blocks on your own island or in the valley.", true); return; }
    const where = ISLE ? "Your Island" : "Shared Valley";
    const count = ISLE ? currentList().length + "/" + MAX_ISLE : ownValleyCount() + "/" + MAX_OWN_VALLEY + " yours · " + currentList().length + "/" + MAX_VALLEY + " world";
    const rows = KINDS.map((b, k) => {
      const tag = b.bridge ? "bridge" : b.light ? "glows" : b.solid ? "solid" : "walkable";
      return `<button class="blk" data-k="${k}"><span class="ico">${icon(k)}</span><b>${b.name}</b><small>${shortCost(b.cost)} · ${tag}</small></button>`;
    }).join("");
    openModal(`<h2>🧱 Hearthstead Blocks <small>${where} (${count})</small></h2>
      <p>Build cabins, castles, torches, campfires, river bridges and readable signs — anywhere in the valley or on your own land! Breaking refunds 100%.</p>
      <div class="blocks">${rows}<button class="blk" data-k="break"><span class="ico">🔨</span><b>break</b><small>100% refund</small></button></div>
      <div class="actions"><button id="cancel">Close</button></div>`);
    $("#cancel").onclick = closeModal;
    document.querySelectorAll("#modal .blk").forEach((b) => (b.onclick = () => {
      closeModal();
      if (b.dataset.k === "break") selectSlot(1);
      else pickBlock(Number(b.dataset.k));
    }));
  }

  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeSlot !== 0 && $("#modal").classList.contains("hidden")) {
      selectSlot(0);
      return;
    }
    if (!S.player || !$("#modal").classList.contains("hidden") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (e.key >= "1" && e.key <= "9") {
      selectSlot(Number(e.key) - 1);
      return;
    }
    if (e.key.toLowerCase() === "v") openBlocks();
  });
  document.querySelectorAll('#bar [data-act="blocks"]').forEach((b) => b.addEventListener("click", openBlocks));
  setInterval(() => {
    if (activeSlot !== 0 && ISLE && !atHome()) selectSlot(0);
  }, 500);

  // ------------------------------------------------------------ auto-tiling & pixel art
  function neighborsFor(x, y, k) {
    const match = (bx, by) => {
      const o = blockAt(bx, by);
      if (!o) return false;
      if (k === 0) return o.k === 0 || WALL_KINDS.has(o.k);
      if (WALL_KINDS.has(k)) return WALL_KINDS.has(o.k);
      return o.k === k;
    };
    return {
      l: match(x - 1, y),
      r: match(x + 1, y),
      u: match(x, y - 1),
      d: match(x, y + 1),
      water: !ISLE && terrainAt(x, y) === T.WATER,
    };
  }

  function tint(hex, k) {
    const n = parseInt(hex.slice(1), 16);
    const c = (v) => Math.max(0, Math.min(255, Math.round(v * k)));
    return "rgb(" + c(n >> 16) + "," + c((n >> 8) & 255) + "," + c(n & 255) + ")";
  }

  function drawFloor(x, y, X, Y, ts, px, tMs, night) {
    const b = blockAt(x, y);
    if (!b || !FLOOR_KINDS.has(b.k)) return;
    paint(ctx, b.k, X, Y, ts, px, tMs, night, neighborsFor(x, y, b.k), x * 7 + y * 13);
  }

  function drawTile(x, y, X, Y, ts, px, tMs, night) {
    const b = blockAt(x, y);
    if (!b || FLOOR_KINDS.has(b.k)) return;
    if (WALL_KINDS.has(b.k) && window.HSIso && typeof isoBox === "function") {
      drawWall(x, y, b.k, night);
      return;
    }
    // Small props stand on the ground at a person's scale, not a whole tile's.
    const s = PROP_SCALE[b.k] || 1;
    paint(ctx, b.k, X + 8 * px * (1 - s), Y + 16 * px * (1 - s), ts * s, px * s, tMs, night, neighborsFor(x, y, b.k), x * 7 + y * 13);
  }
  // torch, sign, lamp, campfire
  const PROP_SCALE = { 10: 0.45, 13: 0.5, 3: 0.6, 11: 0.55 };

  // A tile is about five metres across, so a wall is drawn as a thin wall (about a
  // metre thick, as tall as a house wall) running through the middle of its tile
  // and joining the walls next to it, not as a five-metre cube. Doors are the
  // same wall line, lower and in door wood.
  const WALL_T = 0.11; // half thickness, in tiles
  // a piece of wall in horizontal courses: planks for wood, rows for stone and brick
  function courses(q, z0, z1, color, lit, n) {
    const h = (z1 - z0) / n;
    for (let i = 0; i < n; i++) isoBox(q[0], q[1], q[2], q[3], Math.round(z0 + i * h), Math.round(z0 + (i + 1) * h), color, lit * (i % 2 ? 0.9 : 1));
  }
  function drawWall(x, y, k, night) {
    const A = window.HSIso.A(), lit = night ? 0.55 : 1, zh = Math.round(A * 0.78);
    const isWall = (dx, dy) => { const o = blockAt(x + dx, y + dy); return o && WALL_KINDS.has(o.k) ? o : null; };
    let arms = [[1, 0], [-1, 0], [0, 1], [0, -1]].filter(([dx, dy]) => isWall(dx, dy));
    if (arms.length === 1) arms.push([-arms[0][0], -arms[0][1]]); // a wall end runs to the tile edge
    if (!arms.length) arms = (x + y) % 2 ? [[1, 0], [-1, 0]] : [[0, 1], [0, -1]];
    const m0 = 0.5 - WALL_T, m1 = 0.5 + WALL_T;
    const depth = (q) => { const v = rotP((q[0] + q[2]) / 2, (q[1] + q[3]) / 2); return v[0] + v[1]; };
    if (k === 9) {
      // a doorway: two posts in the colour of the wall it sits in, a lintel and a plank door
      const nb = arms.map(([dx, dy]) => isWall(dx, dy)).find((o) => o && o.k !== 9);
      const wallC = nb ? BREAK_COLORS[nb.k] : BREAK_COLORS[6];
      const alongX = arms.some(([dx]) => dx);
      const span = (a0, a1) => (alongX ? [x + a0, y + m0, x + a1, y + m1] : [x + m0, y + a0, x + m1, y + a1]);
      const zd = Math.round(A * 0.6);
      const parts = [
        [span(0, 0.22), 0, zh, wallC, 4],
        [span(0.78, 1), 0, zh, wallC, 4],
        [span(0.22, 0.78), 0, zd, "#6b4226", 5],
        [span(0.22, 0.78), zd, zh, "#4a3020", 1],
      ].sort((p, q) => depth(p[0]) - depth(q[0]));
      for (const [q, z0, z1, c, n] of parts) courses(q, z0, z1, c, lit, n);
      return;
    }
    const color = BREAK_COLORS[k], n = k === 6 ? 5 : 4;
    const post = [x + m0, y + m0, x + m1, y + m1];
    const boxes = [post];
    for (const [dx, dy] of arms) {
      if (dx) boxes.push(dx > 0 ? [x + m1, y + m0, x + 1, y + m1] : [x, y + m0, x + m0, y + m1]);
      else boxes.push(dy > 0 ? [x + m0, y + m1, x + m1, y + 1] : [x + m0, y, x + m1, y + m0]);
    }
    boxes.sort((p, q) => depth(p) - depth(q)); // far pieces first, in the current camera turn
    const straight = arms.length === 2 && arms[0][0] === -arms[1][0] && arms[0][1] === -arms[1][1];
    // where wooden walls meet or turn, a darker post
    for (const q of boxes) courses(q, 0, zh, q === post && k === 6 && !straight ? "#6b4a2a" : color, lit, n);
  }

  function drawGhost(g, tx, ty, X, Y, ts, px, tMs, night) {
    const m = activeMode();
    if (m === null || !S.player || (ISLE && !atHome())) return false;
    const inReach = nearPlayer(tx, ty, RULES.buildReach);
    if (m === "break") {
      const b = blockAt(tx, ty);
      const ok = !!b && canBreak(b);
      g.save();
      g.fillStyle = ok ? (inReach ? "rgba(255,112,67,.28)" : "rgba(255,213,79,.22)") : "rgba(239,83,80,.18)";
      g.fillRect(X, Y, ts, ts);
      if (ok) {
        // pixel break cracks
        g.strokeStyle = "rgba(20,14,10,.75)";
        g.lineWidth = Math.max(1.5, px * 0.7);
        g.beginPath();
        g.moveTo(X + 4 * px, Y + 4 * px); g.lineTo(X + 8 * px, Y + 8 * px); g.lineTo(X + 12 * px, Y + 5 * px);
        g.moveTo(X + 8 * px, Y + 8 * px); g.lineTo(X + 6 * px, Y + 13 * px);
        g.moveTo(X + 8 * px, Y + 8 * px); g.lineTo(X + 12 * px, Y + 12 * px);
        g.stroke();
      }
      g.strokeStyle = ok ? (inReach ? "#ffab91" : "#ffe082") : "#ef5350";
      g.lineWidth = 2;
      g.strokeRect(X + 1, Y + 1, ts - 2, ts - 2);
      g.restore();
      return true;
    }
    const why = placeProblem(m, tx, ty);
    const valid = !why;
    g.save();
    if (WALL_KINDS.has(m) && window.HSIso && typeof isoBox === "function" && typeof screenXf === "function") {
      // a see-through copy of the real wall, joined to the walls beside it
      g.fillStyle = !valid ? "rgba(239,83,80,.18)" : "rgba(129,236,144,.16)";
      g.fillRect(X, Y, ts, ts);
      screenXf();
      g.globalAlpha = valid ? 0.6 : 0.3;
      drawWall(tx, ty, m, night);
      g.globalAlpha = 1;
      groundXf(0);
    } else {
      g.globalAlpha = valid ? 0.62 : 0.34;
      const s = PROP_SCALE[m] || 1; // same size as the placed prop
      paint(g, m, X + 8 * px * (1 - s), Y + 16 * px * (1 - s), ts * s, px * s, tMs, night, neighborsFor(tx, ty, m), tx * 7 + ty * 13);
      g.globalAlpha = 1;
    }
    g.strokeStyle = !valid ? "rgba(255,110,100,.95)" : inReach ? "rgba(129,236,144,.95)" : "rgba(255,224,130,.95)";
    g.lineWidth = 2;
    g.strokeRect(X + 1, Y + 1, ts - 2, ts - 2);
    g.restore();
    return true;
  }

  function paint(g, k, X, Y, ts, px, tMs, night, nb, seed) {
    const col = (c, glow) => (night && !glow ? shade(c) : c);
    const r = (x0, y0, w, h, c, glow) => {
      g.fillStyle = c[0] === "#" ? col(c, glow) : c;
      g.fillRect(X + x0 * px, Y + y0 * px, w * px, h * px);
    };
    switch (k) {
      case 0: { // fence (4-way auto-tiling)
        const x0 = nb.l ? 0 : 2, w = 16 - x0 - (nb.r ? 0 : 2);
        if (nb.u) { r(6, 0, 4, 6, "#8a5a2b"); r(7, 0, 2, 6, "#a0703c"); }
        if (nb.d) { r(6, 10, 4, 6, "#8a5a2b"); r(7, 10, 2, 6, "#a0703c"); }
        r(x0, 5, w, 2, "#a0703c"); r(x0, 10, w, 2, "#a0703c");
        r(2, 3, 2, 11, "#6d4c33"); r(12, 3, 2, 11, "#6d4c33");
        r(2, 3, 2, 1, "#c08a50"); r(12, 3, 2, 1, "#c08a50");
        break;
      }
      case 1: // cobblestone path
        r(0, 0, 16, 16, "#a89f91");
        r(0, 5, 16, 1, "#857b6e"); r(0, 11, 16, 1, "#857b6e");
        r(6, 0, 1, 5, "#857b6e"); r(12, 0, 1, 5, "#857b6e");
        r(3, 6, 1, 5, "#857b6e"); r(10, 6, 1, 5, "#857b6e");
        r(7, 12, 1, 4, "#857b6e");
        r(1, 1, 3, 2, "#c2baae"); r(8, 7, 3, 2, "#c2baae"); r(12, 13, 2, 2, "#c2baae");
        break;
      case 2: // stone wall (auto-tiling 3D top + masonry face)
        r(0, nb.u ? 0 : 2, 16, nb.u ? 16 : 14, "#8a8f96");
        if (!nb.u) r(0, 1, 16, 3, "#b6bcc4");
        else r(0, 0, 16, 2, "#a4aab2");
        r(0, 7, 16, 1, "#5f646b"); r(0, 11, 16, 1, "#5f646b");
        r(5, 4, 1, 3, "#5f646b"); r(11, 4, 1, 3, "#5f646b");
        r(2, 8, 1, 3, "#5f646b"); r(8, 8, 1, 3, "#5f646b"); r(14, 8, 1, 3, "#5f646b");
        r(5, 12, 1, 4, "#5f646b"); r(11, 12, 1, 4, "#5f646b");
        if (!nb.l) r(0, 1, 1, 15, "#555a61");
        if (!nb.r) r(15, 1, 1, 15, "#555a61");
        if (!nb.d) r(0, 15, 16, 1, "rgba(0,0,0,.35)");
        break;
      case 3: { // glowing iron lamp
        r(7, 6, 2, 9, "#3e3e3e"); r(5, 14, 6, 2, "#2b2b2b");
        r(5, 1, 6, 5, "#2b2b2b"); r(6, 0, 4, 1, "#2b2b2b");
        const bright = night || Math.floor(tMs / 800 + seed) % 4;
        r(6, 2, 4, 3, bright ? "#ffe082" : "#fff5cc", true);
        r(7, 3, 2, 1, "#ffffff", true);
        break;
      }
      case 4: // wildflowers
        for (const [fx, fy, c] of [[3, 4, "#e74c3c"], [9, 3, "#f1c40f"], [12, 8, "#9b59b6"], [5, 10, "#ff8fab"], [10, 12, "#e74c3c"], [2, 13, "#f1c40f"], [13, 1, "#ff8fab"]]) {
          r(fx, fy + 1, 1, 2, "#2e7d32"); r(fx - 1, fy, 3, 1, c); r(fx, fy - 1, 1, 1, c); r(fx, fy, 1, 1, "#fff59d");
        }
        break;
      case 5: { // planted oak tree
        const sway = (Math.floor(tMs / 700) + seed) % 9 === 0 ? 1 : 0;
        r(4, 14, 8, 2, "rgba(0,0,0,.22)");
        r(7, 9, 3, 6, "#6d4c33"); r(7, 9, 1, 6, "#8a5a2b");
        r(3 + sway, 2, 10, 7, "#2e7d32"); r(2 + sway, 4, 12, 4, "#2e7d32");
        r(5 + sway, 1, 6, 1, "#2e7d32"); r(4 + sway, 9, 8, 1, "#1b5e20");
        r(5 + sway, 3, 3, 2, "#43a047"); r(10 + sway, 5, 2, 2, "#43a047");
        break;
      }
      case 6: // wood wall (cabin timber logs)
        r(0, nb.u ? 0 : 2, 16, nb.u ? 16 : 14, "#8d5b2d");
        if (!nb.u) { r(0, 1, 16, 3, "#b88248"); r(0, 1, 16, 1, "#cfa065"); }
        r(0, 5, 16, 1, "#5d3a1a"); r(0, 9, 16, 1, "#5d3a1a"); r(0, 13, 16, 1, "#5d3a1a");
        r(3, 6, 4, 1, "#a46f38"); r(10, 10, 4, 1, "#a46f38"); r(2, 14, 5, 1, "#a46f38");
        if (!nb.l) { r(0, 1, 2, 15, "#6b421f"); r(0, 2, 1, 13, "#4e2e14"); }
        if (!nb.r) { r(14, 1, 2, 15, "#6b421f"); r(15, 2, 1, 13, "#4e2e14"); }
        if (!nb.d) r(0, 15, 16, 1, "rgba(0,0,0,.35)");
        break;
      case 7: // wood floor (doubles as a wooden bridge with pilings on valley water!)
        r(0, 0, 16, 16, "#b78349");
        r(0, 4, 16, 1, "#7d5228"); r(0, 8, 16, 1, "#7d5228"); r(0, 12, 16, 1, "#7d5228");
        r(5, 0, 1, 4, "#7d5228"); r(11, 4, 1, 4, "#7d5228"); r(4, 8, 1, 4, "#7d5228"); r(12, 12, 1, 4, "#7d5228");
        r(1, 1, 3, 1, "#cc995e"); r(7, 5, 3, 1, "#cc995e"); r(6, 9, 3, 1, "#cc995e");
        r(2, 2, 1, 1, "#593818"); r(13, 6, 1, 1, "#593818"); r(10, 14, 1, 1, "#593818");
        if (nb.water) {
          // Bridge railings & dark oak posts over river water
          r(0, 0, 16, 2, "#6b421f"); r(0, 14, 16, 2, "#6b421f");
          r(1, 0, 2, 3, "#4a2c12"); r(13, 0, 2, 3, "#4a2c12");
          r(1, 13, 2, 3, "#4a2c12"); r(13, 13, 2, 3, "#4a2c12");
        }
        break;
      case 8: // brick wall (terracotta red bricks + mortar)
        r(0, nb.u ? 0 : 2, 16, nb.u ? 16 : 14, "#b24c3d");
        if (!nb.u) r(0, 1, 16, 3, "#cf6857");
        r(0, 4, 16, 1, "#d9cfc1"); r(0, 8, 16, 1, "#d9cfc1"); r(0, 12, 16, 1, "#d9cfc1");
        r(4, 5, 1, 3, "#d9cfc1"); r(12, 5, 1, 3, "#d9cfc1");
        r(8, 9, 1, 3, "#d9cfc1"); r(0, 9, 1, 3, "#d9cfc1");
        r(4, 13, 1, 3, "#d9cfc1"); r(12, 13, 1, 3, "#d9cfc1");
        r(1, 5, 2, 1, "#c85b4a"); r(9, 13, 2, 1, "#c85b4a");
        if (!nb.d) r(0, 15, 16, 1, "rgba(0,0,0,.35)");
        break;
      case 9: // walkable cabin door (with archway & golden handle)
        r(0, 13, 16, 3, "#a8743d"); // threshold floor
        r(0, 1, 3, 15, "#5d3a1a"); r(13, 1, 3, 15, "#5d3a1a"); // jambs
        r(0, 0, 16, 3, "#704620"); r(1, 0, 14, 1, "#a46f38"); // lintel
        r(3, 3, 10, 11, "#8d5b2d");
        r(4, 4, 8, 9, "#a46f38");
        r(7, 4, 1, 9, "#6b421f"); r(4, 8, 8, 1, "#6b421f");
        r(10, 9, 2, 2, "#f2c14e", true); // golden doorknob
        break;
      case 10: { // torch with flickering flame + rising ember
        const fl = Math.floor(tMs / 130 + seed) % 3;
        r(6, 13, 4, 2, "rgba(0,0,0,.22)");
        r(7, 7, 2, 8, "#6d4c33"); r(7, 7, 1, 8, "#8d6342");
        r(6, 6, 4, 2, "#3e2723"); // coal head
        r(6, 3 + (fl === 1 ? 1 : 0), 4, 3, "#ff6d00", true);
        r(7, 2 + (fl === 2 ? 1 : 0), 2, 3, "#ffca28", true);
        r(7, 4, 2, 1, "#fff9c4", true);
        // rising spark
        const sy = (Math.floor(tMs / 240 + seed * 3) % 4);
        r(7 + ((fl + seed) % 2), 2 - sy, 1, 1, "#ffe082", true);
        break;
      }
      case 11: { // animated crackling campfire!
        const fl = Math.floor(tMs / 110 + seed) % 4;
        // stone ring
        r(2, 10, 12, 5, "rgba(0,0,0,.22)");
        for (const [sx2, sy2] of [[3, 9], [7, 8], [11, 9], [2, 11], [12, 11], [4, 13], [8, 13], [11, 13]]) {
          r(sx2, sy2, 2, 2, "#78808a"); r(sx2, sy2, 1, 1, "#a2aab3");
        }
        // crossed logs + coals
        r(4, 10, 8, 3, "#5d3a1a"); r(5, 9, 6, 4, "#7a4d24");
        r(6, 10, 4, 2, "#d84315", true);
        // flickering 3-layer flame
        r(5, 6 + (fl & 1), 6, 5, "#ff5722", true);
        r(6, 4 + ((fl + 1) % 2), 4, 6, "#ff9800", true);
        r(7, 5 + (fl % 2), 2, 4, "#ffeb3b", true);
        r(7, 8, 2, 2, "#fffde7", true);
        // rising ember sparks
        const sp1 = Math.floor(tMs / 190 + seed) % 5;
        const sp2 = Math.floor(tMs / 230 + seed + 2) % 5;
        r(6 + (sp1 % 2), 4 - sp1, 1, 1, "#ffca28", true);
        r(9 - (sp2 % 2), 5 - sp2, 1, 1, "#ff8a65", true);
        break;
      }
      case 12: { // decorative shimmering water pond
        r(0, 0, 16, 16, "#78808a"); // mossy stone rim
        r(1, 1, 14, 14, "#2979b8");
        r(2, 2, 12, 12, "#3592d4");
        const ph = Math.floor(tMs / 360 + seed) % 4;
        r(3 + ph, 5, 4, 1, "#81d4fa");
        r(6 + ((ph + 2) % 4), 10, 4, 1, "#b3e5fc");
        break;
      }
      case 13: // readable wooden sign
        r(6, 14, 4, 2, "rgba(0,0,0,.22)");
        r(7, 9, 2, 6, "#6d4c33");
        r(2, 3, 12, 7, "#8d5b2d");
        r(3, 4, 10, 5, "#c08a50");
        r(4, 5, 8, 1, "#5d3a1a");
        r(4, 7, 6, 1, "#5d3a1a");
        break;
    }
  }

  // ------------------------------------------------------------ dynamic night lighting mask
  const lightCanvas = document.createElement("canvas");
  const lightCtx = lightCanvas.getContext("2d");

  function drawNightLight(g, cw, ch, sx, sy, ts, px, x0, y0, x1, y1, tMs, night) {
    if (!night) return;
    // the darkness mask is soft, so it is drawn at half size and scaled up
    if (lightCanvas.width !== Math.ceil(cw / 2) || lightCanvas.height !== Math.ceil(ch / 2)) {
      lightCanvas.width = Math.ceil(cw / 2);
      lightCanvas.height = Math.ceil(ch / 2);
    }
    ensureIndex();
    const lights = [];

    // 1. Placed light blocks (torch, campfire, lamp)
    for (let y = y0 - 2; y <= y1 + 2; y++) {
      for (let x = x0 - 2; x <= x1 + 2; x++) {
        const b = blockAt(x, y);
        if (!b || !KINDS[b.k] || !KINDS[b.k].light) continue;
        const flick = b.k === 3 ? 1 : 0.93 + 0.08 * Math.sin(tMs / 95 + x * 7 + y * 13);
        const rad = (b.k === 11 ? 4.4 : b.k === 3 ? 3.8 : 3.2) * ts * flick;
        const s = PROP_SCALE[b.k] || 1;
        lights.push({ cx: window.HSIso.top(x, y)[0] + 8 * px, cy: window.HSIso.top(x, y)[1] + 16 * px * (1 - s) + (b.k === 3 ? 4 : 7) * px * s, rad, warm: b.k === 11 ? 0.22 : 0.16 });
      }
    }
    // 2. Lit building windows (Houses, Taverns, Town Halls, Chapels, Island house)
    if (!ISLE) {
      for (const b of S.buildings) {
        if (b.x < x0 - 2 || b.x > x1 + 2 || b.y < y0 - 2 || b.y > y1 + 2) continue;
        if (b.kind === K.HOUSE || b.kind === K.TAVERN || b.kind === K.TOWNHALL || b.kind === K.CHAPEL) {
          lights.push({ cx: window.HSIso.top(b.x, b.y)[0] + 8 * px, cy: window.HSIso.top(b.x, b.y)[1] + 10 * px, rad: 2.5 * ts, warm: 0.11 });
        }
      }
    } else {
      // Island cottage glow
      for (let y = 0; y < IH; y++) for (let x = 0; x < IW; x++) {
        if (isleChar(x, y) === "H") lights.push({ cx: window.HSIso.top(x, y)[0] + 8 * px, cy: window.HSIso.top(x, y)[1] + 10 * px, rad: 2.8 * ts, warm: 0.12 });
      }
    }
    // Camp fires
    if (window.HSLand) for (const c of window.HSLand.camps()) {
      const t = window.HSIso.top(c.x, c.y);
      if (t[0] < -200 || t[1] < -200 || t[0] > cw + 200 || t[1] > ch + 200) continue;
      lights.push({ cx: t[0] + 8 * px, cy: t[1] + 8 * px, rad: 3.4 * ts * (0.95 + 0.06 * Math.sin(tMs / 110 + c.x)), warm: 0.2 });
    }
    // 3. Soft lantern aura around the player (brighter when holding a light block!)
    // night creatures carry a faint glow, so you can see what is coming
    if (window.HSNight && !ISLE) {
      for (const mob of window.HSNight.mobs()) {
        const t = window.HSIso.top(mob.x, mob.y);
        lights.push({ cx: t[0] + 8 * px, cy: t[1] + 8 * px, rad: 1.3 * ts, warm: mob.kind === 2 ? 0.02 : 0.08 });
      }
    }
    if (S.player) {
      const m = activeMode();
      const holdingLight = typeof m === "number" && KINDS[m] && KINDS[m].light;
      const flick = holdingLight ? 0.95 + 0.06 * Math.sin(tMs / 100) : 1;
      lights.push({
        cx: window.HSIso.top(S.player.px, S.player.py)[0] + 8 * px,
        cy: window.HSIso.top(S.player.px, S.player.py)[1] + 8 * px,
        rad: (holdingLight ? 3.6 : 2.3) * ts * flick,
        warm: holdingLight ? 0.14 : 0.04,
      });
    }

    // Punch light holes out of the midnight darkness overlay
    lightCtx.setTransform(0.5, 0, 0, 0.5, 0, 0);
    lightCtx.globalCompositeOperation = "source-over";
    lightCtx.clearRect(0, 0, cw, ch);
    lightCtx.fillStyle = "rgba(10, 11, 22, 0.5)";
    lightCtx.fillRect(0, 0, cw, ch);

    lightCtx.globalCompositeOperation = "destination-out";
    for (const l of lights) {
      const gr = lightCtx.createRadialGradient(l.cx, l.cy, l.rad * 0.12, l.cx, l.cy, l.rad);
      gr.addColorStop(0, "rgba(0,0,0,1)");
      gr.addColorStop(0.55, "rgba(0,0,0,0.68)");
      gr.addColorStop(1, "rgba(0,0,0,0)");
      lightCtx.fillStyle = gr;
      lightCtx.beginPath();
      lightCtx.arc(l.cx, l.cy, l.rad, 0, Math.PI * 2);
      lightCtx.fill();
    }
    const sm = g.imageSmoothingEnabled;
    g.imageSmoothingEnabled = true;
    g.drawImage(lightCanvas, 0, 0, cw, ch);
    g.imageSmoothingEnabled = sm;

    // Warm golden additive glow around torches, campfires & lamps
    g.save();
    for (const l of lights) {
      if (l.warm <= 0.05) continue;
      const gr = g.createRadialGradient(l.cx, l.cy, l.rad * 0.05, l.cx, l.cy, l.rad * 0.85);
      gr.addColorStop(0, `rgba(255, 204, 96, ${l.warm})`);
      gr.addColorStop(1, "rgba(255, 160, 40, 0)");
      g.fillStyle = gr;
      g.beginPath();
      g.arc(l.cx, l.cy, l.rad * 0.85, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  // Initialize hotbar as soon as DOM is ready
  renderHotbar();

  window.HSBlocks = {
    drawFloor,
    drawTile,
    drawGhost,
    drawNightLight,
    solid,
    bridge,
    blockAt,
    openBlocks,
    selectSlot,
    activeMode,
    invalidate,
    renderHotbar,
    showSign,
  };
})();
