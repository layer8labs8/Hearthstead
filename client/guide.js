// Beginner guide, daily tasks and the leaderboard. Loaded after game.js and
// uses its globals (S, D, run, toast, openModal ...).
(() => {
  // ------------------------------------------------------------ daily tasks
  // The same pick as the realm's dailyTasks: sha256 of the UTC day.
  const POOL = D.tasks.pool, PER_DAY = D.tasks.perDay;
  const KIND = { chop: 0, mine: 1, forage: 2, plant: 3, harvest: 4, water: 5, contribute: 6, sell: 7, placeBlock: 8, placeSign: 8 };
  const taskCache = {};
  async function dailyTasks(day) {
    if (taskCache[day]) return taskCache[day];
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hearthstead/tasks/" + day)));
    const out = [];
    let used = 0;
    for (let k = 0; out.length < PER_DAY; k++) {
      let j = h[k % h.length] % POOL.length;
      while (used & (1 << j)) j = (j + 1) % POOL.length;
      used |= 1 << j;
      out.push(POOL[j]);
    }
    return (taskCache[day] = out);
  }
  let today = [];
  async function refreshTasks() {
    today = LIVE && S.tasks && S.tasks.length ? S.tasks.map((t, i) => ({ ...t, kind: -1, i })) : await dailyTasks(dayOf(Date.now()));
  }
  // Demo progress lives in the save; on chain it comes from api/live.
  function demoTaskState() {
    const p = S.player, d = dayOf(Date.now());
    if (p.taskDay !== d) Object.assign(p, { taskDay: d, taskProg: Array(POOL.length).fill(0), taskDone: Array(PER_DAY).fill(false) });
    return p;
  }
  function taskRows() {
    const p = S.player;
    return today.map((t, i) => {
      const got = LIVE ? ((p.taskGot || [])[i] || 0) : demoTaskState().taskProg[t.kind];
      const done = LIVE ? !!(p.taskDone || [])[i] : demoTaskState().taskDone[i];
      return { ...t, i, got: Math.min(got, t.goal), done };
    });
  }
  function claim(i) {
    const t = taskRows()[i];
    if (!t || t.done || t.got < t.goal) return;
    if (LIVE) { window.HSChain.claimTask(i, t.text); openTasks(); return; }
    const p = demoTaskState();
    p.taskDone[i] = true;
    p.res[R.GOLD] += t.gold; p.rep += t.rep;
    let msg = "📋 " + t.text + " done: +" + t.gold + " gold";
    if (p.taskDone.every(Boolean)) { p.res[R.GOLD] += D.tasks.bonusGold; p.rep += D.tasks.bonusRep; msg += ". All three done: +" + D.tasks.bonusGold + " gold bonus!"; }
    toast(msg); celebrate(p.px, p.py); save();
    openTasks();
  }
  async function openTasks() {
    if (!S.player) return;
    await refreshTasks();
    mark("tasks");
    const rows = taskRows().map((t) => {
      const pct = Math.round((100 * t.got) / t.goal);
      const btn = t.done ? `<span class="ok">✅ claimed</span>` : t.got >= t.goal ? `<button data-claim="${t.i}">Claim +${t.gold} ${RES_ICON[R.GOLD]}</button>` : `<small>+${t.gold} ${RES_ICON[R.GOLD]} · +${t.rep} rep</small>`;
      return `<div class="task"><div><b>${t.text}</b> <small>${t.got}/${t.goal}</small><div class="bar"><i style="width:${pct}%"></i></div></div>${btn}</div>`;
    }).join("");
    const left = 86400000 - (Date.now() % 86400000);
    openModal(`<h2>📋 Today's tasks</h2><p>Everyone in the village gets the same three tasks today. Finish all three for +${D.tasks.bonusGold} ${RES_ICON[R.GOLD]} more. New tasks in ${fmtDur(left)}.</p>${rows}<div class="actions"><button id="cancel">Close</button></div>`);
    $("#cancel").onclick = closeModal;
    document.querySelectorAll("[data-claim]").forEach((b) => b.addEventListener("click", () => claim(Number(b.dataset.claim))));
  }

  // ------------------------------------------------------------ leaderboard
  function leaders() {
    if (LIVE) return (S.leaders || []).map((l) => ({ ...l, me: S.player && l.name === S.player.name }));
    // Demo: you and the demo villagers, with steady made-up reputation.
    const npcs = NPC_NAMES.map((n, i) => ({ name: n, rep: [180, 140, 95, 70, 52, 31, 18, 9][i], ai: i % 3 === 1, harvests: 12 - i, built: Math.max(0, 3 - (i >> 1)) }));
    return [...npcs, { name: S.player.name, rep: S.player.rep, ai: false, harvests: S.player.harvests || 0, built: 0, me: true }].sort((a, b) => b.rep - a.rep).slice(0, 10);
  }
  // Humans against AI agents: [count, total reputation] for each side.
  function teams() {
    if (LIVE) return S.teams || { humans: [0, 0], ai: [0, 0] };
    const all = leaders();
    const sum = (ai) => all.filter((l) => !!l.ai === ai).reduce((t, l) => [t[0] + 1, t[1] + l.rep], [0, 0]);
    return { humans: sum(false), ai: sum(true) };
  }
  let boardTab = "all";
  function openLeaders() {
    if (!S.player) return;
    mark("leaders");
    let list = leaders();
    if (boardTab === "humans") list = list.filter((l) => !l.ai);
    if (boardTab === "ai") list = LIVE ? (S.aiLeaders || []).map((l) => ({ ...l, me: l.name === S.player.name })) : list.filter((l) => l.ai);
    const rows = list.map((l, i) => `<tr class="${l.me ? "me" : ""}"><td>${i + 1}</td><td>${l.ai ? "🤖 " : ""}${l.name}</td><td>${l.rep}</td><td>${l.harvests}</td><td>${l.built}</td></tr>`).join("");
    const t = teams();
    const tab = (id, label) => `<button class="tab${boardTab === id ? " on" : ""}" data-tab="${id}">${label}</button>`;
    const lead = t.humans[1] === t.ai[1] ? "level" : t.humans[1] > t.ai[1] ? "humans lead" : "AI agents lead";
    openModal(`<h2>🏆 Village leaders</h2><p>Ranked by reputation, earned by building, farming and helping neighbours. 🤖 marks villagers played by an AI agent.</p>
      <div class="vs"><span>🧑‍🌾 Humans <b>${t.humans[0]}</b> · ${t.humans[1]} rep</span><span>${lead}</span><span>🤖 AI agents <b>${t.ai[0]}</b> · ${t.ai[1]} rep</span></div>
      <div class="tabs">${tab("all", "All")}${tab("humans", "Humans")}${tab("ai", "AI agents")}</div>
      <table class="board"><tr><th>#</th><th>Villager</th><th>Rep</th><th>Harvests</th><th>Built</th></tr>${rows || '<tr><td colspan="5">Nobody here yet.</td></tr>'}</table>
      <div class="actions">${LIVE && !window.HSChain.agentPlaying() ? '<button id="agent">🤖 Let an AI play for me</button>' : ""}<button id="cancel">Close</button></div>`);
    $("#cancel").onclick = closeModal;
    document.querySelectorAll("#modal [data-tab]").forEach((b) => (b.onclick = () => { boardTab = b.dataset.tab; openLeaders(); }));
    const ag = $("#agent");
    if (ag) ag.onclick = () => window.HSChain.letAgent();
  }

  // ------------------------------------------------------------ beginner guide
  const GKEY = () => "hs-guide:" + (LIVE ? "chain:" : "demo:") + S.player.name;
  let G = null; // { step, flags: {}, off }
  function loadGuide() {
    try { G = JSON.parse(localStorage.getItem(GKEY())) || null; } catch { G = null; }
    if (!G) G = { step: 0, flags: {}, off: false };
  }
  function saveGuide() { try { localStorage.setItem(GKEY(), JSON.stringify(G)); } catch { /* full */ } }
  function mark(flag) { if (G && !G.flags[flag]) { G.flags[flag] = true; saveGuide(); } }

  // Where to point: the nearest ripe tree, the chest, a free grass tile ...
  function nearestTree() {
    const p = S.player, now = Date.now(), px = Math.round(p.px), py = Math.round(p.py);
    let best = null, bd = 1e9;
    for (let dy = -12; dy <= 12; dy++) for (let dx = -12; dx <= 12; dx++) {
      const x = px + dx, y = py + dy;
      if (terrainAt(x, y) === T.FOREST && treeStage(x, y, now) === 2) { const d = Math.abs(dx) + Math.abs(dy); if (d < bd) { bd = d; best = [x, y]; } }
    }
    return best;
  }
  const homePlots = () => (S.home && S.home.plots) || [];
  const STEPS = [
    { id: "chop", text: "Chop a tree: click a tree in the forest, or walk next to one and press <kbd>E</kbd>.", done: () => G.flags.chop, at: "valley", target: nearestTree },
    { id: "forage", text: "Press <kbd>F</kbd> to forage. Work costs stamina: watch the ⚡ bar at the top.", done: () => G.flags.forage, at: "valley" },
    { id: "home", text: "Press <kbd>H</kbd> to claim your own land" + (LIVE ? " (" + D.island.price / 1e6 + " GNOT, optional)" : "") + ". A new piece of the island rises from the sea, with your camp in the middle.", done: () => G.flags.home || atHome(), target: null },
    { id: "chest", text: "Click your camp and open the daily chest. Come back every day for a bigger streak gift.", done: () => G.flags.chest || !chestState().ready, at: "home", target: () => { const l = myLand(); return l ? [l.x, l.y] : null; } },
    { id: "plot", text: "Press <kbd>L</kbd>, then click grass on your land to buy a plot of soil.", done: () => homePlots().length > 0, at: "home" },
    { id: "plant", text: "Press <kbd>P</kbd>, choose turnip, then click your plot to plant it.", done: () => G.flags.plant || homePlots().some((q) => q.crop >= 0), at: "home", target: () => { const q = homePlots()[0]; return q ? [q.x, q.y] : null; } },
    { id: "tasks", text: "Press <kbd>Q</kbd> to see today's tasks. Finished tasks pay gold.", done: () => G.flags.tasks },
    { id: "build", text: "Walk back to the village in the old valley and help it: click a building site to give wood or stone, or press <kbd>B</kbd> to start one.", done: () => G.flags.contribute || G.flags.propose, at: "valley", target: () => { const s = S.sites[0]; return s ? [s.x, s.y] : null; } },
  ];
  const agentOn = () => LIVE && window.HSChain.agentPlaying();
  function step() { return G && !G.off && !agentOn() && G.step < STEPS.length ? STEPS[G.step] : null; }
  function advance() {
    let moved = false;
    while (step() && step().done()) { G.step++; moved = true; }
    if (moved) {
      saveGuide();
      if (G.step >= STEPS.length) { toast("🧭 You know the basics. Have fun in Hearthstead!"); celebrate(S.player.px, S.player.py); }
    }
    drawPanel();
  }
  function drawPanel() {
    const el = $("#guide");
    const s = step();
    if (!s) { el.classList.add("hidden"); return; }
    el.classList.remove("hidden");
    const wrong = s.at === "home" && !atHome() ? " <small>(go to your land first: <kbd>H</kbd>)</small>" : s.at === "valley" && ISLE ? " <small>(sail to the valley first: <kbd>H</kbd>)</small>" : "";
    el.innerHTML = `<div class="g-head">🧭 Step ${G.step + 1} of ${STEPS.length}<span><button id="g-skip" title="Hide the guide (G brings it back)">✕</button></span></div><div>${s.text}${wrong}</div>`;
    $("#g-skip").onclick = () => { G.off = true; saveGuide(); drawPanel(); toast("Guide hidden. Press G to show it again."); };
  }
  // A bouncing arrow over the tile the current step is about.
  function drawArrow(tMs) {
    const s = step();
    if (!s || !s.target || !S.player) return;
    if ((s.at === "home" && !atHome()) || (s.at === "valley" && ISLE)) return;
    const t = s.target();
    if (!t) return;
    const c = window.HSIso.pt(t[0] + 0.5, t[1] + 0.5), x = c[0], y = c[1] - cam.ts * 1.2 - Math.abs(Math.sin(tMs / 250)) * 3;
    ctx.save();
    ctx.fillStyle = "#ffe082"; ctx.strokeStyle = "#3e2412"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y - 6); ctx.lineTo(x - 2, y - 6); ctx.lineTo(x - 2, y - 11); ctx.lineTo(x + 2, y - 11); ctx.lineTo(x + 2, y - 6); ctx.lineTo(x + 5, y - 6); ctx.closePath();
    ctx.stroke(); ctx.fill();
    ctx.restore();
  }

  // ------------------------------------------------------------ hooks
  // Count what the player does, for the guide and demo tasks.
  const baseRun = run;
  run = function (name, ...args) {
    const away = !atHome();
    const before = S.player ? S.player.res.slice() : null;
    const ok = baseRun(name, ...args);
    if (!ok || !S.player) return ok;
    if (G) mark(name === "goHome" ? "home" : name);
    if (!LIVE && name in KIND) {
      const p = demoTaskState();
      let n = 1;
      if (name === "water" && !away) n = 0;
      if (name === "contribute") n = Math.max(0, before[args[1]] - S.player.res[args[1]]);
      if (name === "sell") n = Math.round((S.player.res[R.GOLD] - before[R.GOLD]) / D.crops[args[0]].gold);
      if (name === "harvest") S.player.harvests = (S.player.harvests || 0) + 1;
      p.taskProg[KIND[name]] += n;
      save();
    }
    advance();
    return ok;
  };
  const baseOpenChest = openChest;
  openChest = async function () { await baseOpenChest(); setTimeout(advance, 500); };

  addEventListener("keydown", (e) => {
    if (!S.player || !$("#modal").classList.contains("hidden") || /INPUT|TEXTAREA/.test(document.activeElement.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === "q") openTasks();
    if (k === "k") openLeaders();
    if (k === "g" && G) { G.off = false; if (G.step >= STEPS.length) G.step = 0; saveGuide(); drawPanel(); }
  });
  document.querySelectorAll("#bar button").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.act === "tasks") openTasks();
    if (b.dataset.act === "leaders") openLeaders();
  }));

  // Start once there is a player, then keep the panel in step with the world.
  let started = false, wasAgent = false;
  setInterval(() => {
    if (!S.player) return;
    if (!started) { started = true; loadGuide(); refreshTasks(); }
    if (agentOn() !== wasAgent) { wasAgent = agentOn(); drawPanel(); } // an AI agent took over, or handed back
    advance();
  }, 1000);
  window.HSGuide = { draw: drawArrow, openTasks, openLeaders };
})();
