// Island blocks: fences, paths, stone walls, lamps, flowers and trees that
// players place and break on their own island (PlaceBlock / BreakBlock on
// chain). Placing costs resources, breaking gives them back, and solid blocks
// cannot be walked through. game.js calls HSBlocks.drawTile and .solid.
(() => {
  const KINDS = D.blocks.kinds, MAX = D.blocks.max;
  // Palette icons: each block drawn on grass, as on the island.
  const iconCache = [];
  function icon(k) {
    if (!iconCache[k]) {
      const c = document.createElement("canvas");
      c.width = c.height = 32;
      const g = c.getContext("2d");
      g.fillStyle = "#6fae4a"; g.fillRect(0, 0, 32, 32);
      paint(g, k, 0, 0, 32, 2, 1000, false, true, true, 1);
      iconCache[k] = c.toDataURL();
    }
    return `<img src="${iconCache[k]}" width="32" height="32" alt="">`;
  }
  let mode = null; // null, a block kind, or "break"

  const blocksOf = (is) => (is && is.blocks) || (is ? (is.blocks = []) : []);
  function blockAt(x, y) {
    if (!ISLE) return null;
    const b = blocksOf(ISLE).find((b) => b[0] === x && b[1] === y);
    return b ? { x, y, k: b[2] } : null;
  }
  const solid = (x, y) => { const b = blockAt(x, y); return !!b && KINDS[b.k].solid; };
  const name = (k) => KINDS[k].name;
  const jetty = (x, y) => x === ISL.jetty[0] && (y === ISL.jetty[1] || y === ISL.jetty[1] - 1);

  // Why a block cannot go on (x, y), or "" if it can. Mirrors the realm.
  function placeProblem(k, x, y) {
    const c = isleChar(x, y);
    if (c !== "g" && c !== "s") return "Blocks go on grass or sand.";
    if (jetty(x, y)) return "Keep the jetty clear.";
    if (plotAt(x, y)) return "There is a plot there.";
    if (blockAt(x, y)) return "There is already a block there.";
    if (KINDS[k].solid && x === Math.round(S.player.px) && y === Math.round(S.player.py)) return "You are standing there.";
    if (blocksOf(S.home).length >= MAX) return "Your island holds at most " + MAX + " blocks.";
    if (KINDS[k].cost.some((v, r) => S.player.res[r] < v)) return "A " + name(k) + " costs " + costText(KINDS[k].cost) + ".";
    return "";
  }

  // ------------------------------------------------------------ rules (demo and optimistic chain)
  Actions.placeBlock = (k, x, y) => {
    const is = mustHome();
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to place a block.");
    const why = placeProblem(k, x, y);
    if (why) throw new Error(why);
    const cost = KINDS[k].cost;
    cost.forEach((v, r) => (S.player.res[r] -= v));
    blocksOf(is).push([x, y, k]);
    return cost.map((v, r) => [r, -v]).filter(([, v]) => v);
  };
  Actions.breakBlock = (x, y) => {
    const is = mustHome();
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to break a block.");
    const list = blocksOf(is), i = list.findIndex((b) => b[0] === x && b[1] === y);
    if (i < 0) throw new Error("There is no block there.");
    const cost = KINDS[list[i][2]].cost;
    cost.forEach((v, r) => (S.player.res[r] += v));
    list.splice(i, 1);
    return cost.map((v, r) => [r, v]).filter(([, v]) => v);
  };

  // ------------------------------------------------------------ clicking
  const baseIntent = intentFor;
  intentFor = function (x, y) {
    const reach = RULES.buildReach;
    if (ISLE && atHome() && mode !== null) {
      const b = blockAt(x, y);
      if (mode === "break") return b ? { label: "Break " + name(b.k) + " (get " + costText(KINDS[b.k].cost) + " back)", reach, go: () => run("breakBlock", x, y) } : { label: "Nothing to break here", reach: 0 };
      const why = placeProblem(mode, x, y);
      return why ? { label: why, reach: 0 } : { label: "Place " + name(mode) + " (" + costText(KINDS[mode].cost) + ")", reach, go: () => run("placeBlock", mode, x, y) };
    }
    const b = blockAt(x, y);
    if (b && KINDS[b.k].solid) return atHome() ? { label: "Break " + name(b.k) + " (get " + costText(KINDS[b.k].cost) + " back)", reach, go: () => run("breakBlock", x, y) } : { label: name(b.k), reach: 0 };
    return baseIntent(x, y);
  };

  function setMode(m) {
    mode = m;
    const el = $("#blockmode");
    if (m === null) { el.classList.add("hidden"); return; }
    el.innerHTML = (m === "break" ? "⛏ Breaking blocks" : icon(m) + " Placing " + name(m) + " · " + costText(KINDS[m].cost)) + ' <small>click near you · <kbd>Esc</kbd> to stop</small>';
    el.classList.remove("hidden");
  }

  function openBlocks() {
    if (!atHome()) { toast("Blocks go on your own island. Press H to sail home.", true); return; }
    const n = blocksOf(S.home).length;
    const rows = KINDS.map((b, k) => `<button class="blk" data-k="${k}"><span class="ico">${icon(k)}</span><b>${b.name}</b><small>${costText(b.cost)}${b.solid ? "" : " · walk on it"}</small></button>`).join("");
    openModal(`<h2>🧱 Island blocks <small>${n}/${MAX}</small></h2><p>Shape your island: lay paths, fence your fields, raise walls, light lamps. Breaking a block gives everything back. Solid blocks stop anyone walking through.</p>
      <div class="blocks">${rows}<button class="blk" data-k="break"><span class="ico">⛏</span><b>break</b><small>get it all back</small></button></div>
      <div class="actions"><button id="cancel">Close</button></div>`);
    $("#cancel").onclick = closeModal;
    document.querySelectorAll("#modal .blk").forEach((b) => (b.onclick = () => {
      closeModal();
      setMode(b.dataset.k === "break" ? "break" : Number(b.dataset.k));
    }));
  }

  addEventListener("keydown", (e) => {
    if (e.key === "Escape" && mode !== null) { setMode(null); return; }
    if (!S.player || !$("#modal").classList.contains("hidden") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    if (e.key.toLowerCase() === "v") openBlocks();
  });
  document.querySelectorAll('#bar [data-act="blocks"]').forEach((b) => b.addEventListener("click", openBlocks));
  setInterval(() => { if (mode !== null && !atHome()) setMode(null); }, 500); // sailed away

  // ------------------------------------------------------------ drawing
  function drawTile(x, y, X, Y, ts, px, tMs, night) {
    const b = blockAt(x, y);
    if (!b) return;
    const fence = (bx) => { const o = blockAt(bx, y); return !!o && o.k === 0; };
    paint(ctx, b.k, X, Y, ts, px, tMs, night, fence(x - 1), fence(x + 1), x + y * 3);
  }
  function paint(g, k, X, Y, ts, px, tMs, night, joinL, joinR, seed) {
    const r = (x0, y0, w, h, c) => { g.fillStyle = c; g.fillRect(X + x0 * px, Y + y0 * px, w * px, h * px); };
    switch (k) {
      case 0: { // fence: joins up with fences beside it
        const x0 = joinL ? 0 : 2, w = 16 - x0 - (joinR ? 0 : 2);
        r(x0, 5, w, 2, "#a0703c"); r(x0, 10, w, 2, "#a0703c");
        r(2, 3, 2, 11, "#6d4c33"); r(12, 3, 2, 11, "#6d4c33");
        r(2, 3, 2, 1, "#c08a50"); r(12, 3, 2, 1, "#c08a50");
        break;
      }
      case 1: // path
        r(0, 0, 16, 16, "#a89f91");
        r(0, 5, 16, 1, "#857b6e"); r(0, 11, 16, 1, "#857b6e");
        r(6, 0, 1, 5, "#857b6e"); r(12, 0, 1, 5, "#857b6e"); r(3, 6, 1, 5, "#857b6e"); r(10, 6, 1, 5, "#857b6e"); r(7, 12, 1, 4, "#857b6e");
        r(1, 1, 2, 1, "#c2baae"); r(8, 7, 2, 1, "#c2baae"); r(12, 13, 2, 1, "#c2baae");
        break;
      case 2: // stone wall
        r(0, 3, 16, 13, "#8a8f96"); r(0, 1, 16, 2, "#b0b6bd");
        r(0, 7, 16, 1, "#5f646b"); r(0, 11, 16, 1, "#5f646b");
        r(5, 3, 1, 4, "#5f646b"); r(11, 3, 1, 4, "#5f646b"); r(2, 8, 1, 3, "#5f646b"); r(8, 8, 1, 3, "#5f646b"); r(14, 8, 1, 3, "#5f646b"); r(5, 12, 1, 4, "#5f646b"); r(11, 12, 1, 4, "#5f646b");
        r(0, 15, 16, 1, "rgba(0,0,0,.3)");
        break;
      case 3: { // lamp, glowing at night
        if (night) {
          const glow = g.createRadialGradient(X + 8 * px, Y + 3 * px, px, X + 8 * px, Y + 3 * px, ts * 1.6);
          glow.addColorStop(0, "rgba(255,214,106,.45)"); glow.addColorStop(1, "rgba(255,214,106,0)");
          g.fillStyle = glow; g.fillRect(X - ts * 1.6, Y - ts * 1.6, ts * 4.2, ts * 4.2);
        }
        r(7, 6, 2, 9, "#3e3e3e"); r(5, 14, 6, 2, "#2b2b2b");
        r(5, 1, 6, 5, "#2b2b2b"); r(6, 0, 4, 1, "#2b2b2b");
        r(6, 2, 4, 3, night || Math.floor(tMs / 900) % 4 ? "#ffe082" : "#fff3c4");
        break;
      }
      case 4: // flowers
        for (const [fx, fy, c] of [[3, 4, "#e74c3c"], [9, 3, "#f1c40f"], [12, 8, "#9b59b6"], [5, 10, "#ff8fab"], [10, 12, "#e74c3c"], [2, 13, "#f1c40f"], [13, 1, "#ff8fab"]]) {
          r(fx, fy + 1, 1, 2, "#2e7d32"); r(fx - 1, fy, 3, 1, c); r(fx, fy - 1, 1, 1, c); r(fx, fy, 1, 1, "#fff59d");
        }
        break;
      case 5: { // tree
        const sway = (Math.floor(tMs / 700) + seed) % 9 === 0 ? 1 : 0;
        r(4, 14, 8, 2, "rgba(0,0,0,.2)");
        r(7, 9, 3, 6, "#6d4c33");
        r(3 + sway, 2, 10, 7, "#2e7d32"); r(2 + sway, 4, 12, 4, "#2e7d32"); r(5 + sway, 1, 6, 1, "#2e7d32"); r(4 + sway, 9, 8, 1, "#1b5e20");
        r(5 + sway, 3, 3, 2, "#43a047"); r(10 + sway, 5, 2, 2, "#43a047");
        break;
      }
    }
  }

  window.HSBlocks = { drawTile, solid, openBlocks };
})();
