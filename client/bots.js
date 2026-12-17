// In demo mode the founders of Hearthstead work while you watch: woodcutters
// at the forest edge, farmers in the fields, a miner at the rocks, a fisher at
// the water and a trader who carries goods to the market. Real players on
// chain move where the chain says instead (they have a goal).
(() => {
  const JOBS = ["wood", "farm", "stone", "trade", "farm", "fish", "wood", "wander"];
  const CENTER = [64, 66], R = 15;
  const SAY = {
    wood: ["Good oak, this.", "+8 wood for the hall", "Mind the tree!"],
    stone: ["Stone for the chapel.", "This rock is warm...", "+6 stone"],
    farm: ["The soil is good here.", "Rain soon, I hope.", "Turnips again!"],
    fish: ["Anyone fishing?", "They bite at dusk.", "Got one!"],
    trade: ["Wood for gold, anyone?", "Fresh bread at the market!", "Prices are up today."],
  };
  let spots = null;

  function findSpots() {
    spots = { wood: [], stone: [], farm: [], fish: [], trade: [] };
    for (let y = CENTER[1] - R; y <= CENTER[1] + R; y++) {
      for (let x = CENTER[0] - R; x <= CENTER[0] + R; x++) {
        if (!walkable(x, y) || buildingAt(x, y)) continue;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const t = terrainAt(x + dx, y + dy);
          if (t === T.FOREST) spots.wood.push([x, y, dx, dy]);
          else if (t === T.MOUNTAIN) spots.stone.push([x, y, dx, dy]);
          else if (t === T.WATER) spots.fish.push([x, y, dx, dy]);
        }
        const d = Math.abs(x - CENTER[0]) + Math.abs(y - CENTER[1]);
        if (terrainAt(x, y) === T.GRASS && d > 5 && d < 11 && (x * 3 + y) % 4 === 0) spots.farm.push([x, y, 1, 0]);
      }
    }
    for (const b of S.buildings) {
      if (b.kind !== K.MARKET && b.kind !== K.TAVERN) continue;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (walkable(b.x + dx, b.y + dy)) spots.trade.push([b.x + dx, b.y + dy, -dx, -dy]);
    }
  }

  const ACT = {
    wood: () => ["TreeChopping_Loop", "axe", 9000],
    stone: () => ["TreeChopping_Loop", "pickaxe", 8000],
    farm: () => [["Farm_PlantSeed", "Farm_Watering", "Farm_Harvest"][Math.floor(Math.random() * 3)], null, 7000],
    fish: () => ["Idle_Lantern_Loop", "rod", 11000],
    trade: () => [Math.random() < 0.5 ? "Interact" : "Idle_Talking_Loop", null, 6000],
  };

  // Called when an idle villager is ready for something new; returns true if
  // it found them work (otherwise they wander the plaza as before).
  window.npcWork = function (n, now) {
    if ((LIVE && !n.keeper) || n.goal || n.ai) return false;
    if (!spots) findSpots();
    if (!n.job) n.job = JOBS[S.npcs.indexOf(n) % JOBS.length];
    const job = n.job, w = n.work;
    if (job === "wander") return false;
    if (w && w.phase === "go") { // arrived: face the work and get on with it
      const [anim, tool, ms] = ACT[job]();
      n.face = [w.spot[2], w.spot[3]];
      n.act3d = { anim, tool, until: performance.now() + ms };
      n.work = { phase: "work" };
      n.next = now + ms;
      return true;
    }
    if (w && w.phase === "work") {
      if (Math.random() < 0.3) n.say = { text: n.keeper ? keeperLine() : SAY[job][Math.floor(Math.random() * SAY[job].length)], until: now + (n.keeper ? 5500 : 3500) };
      n.work = null;
      n.next = now + 1500 + Math.random() * 3000;
      return Math.random() < 0.75; // a short rest, then back to work (or a stroll)
    }
    const list = spots[job];
    if (!list || !list.length) return false;
    // stay near the same patch: pick among the closest few spots
    const near = list.map((s) => [s, Math.abs(s[0] - n.px) + Math.abs(s[1] - n.py) + Math.random() * 6]).sort((a, b) => a[1] - b[1]).slice(0, 6);
    const spot = near[Math.floor(Math.random() * near.length)][0];
    const path = findPath(Math.round(n.px), Math.round(n.py), (x, y) => x === spot[0] && y === spot[1], 1500);
    if (!path) return false;
    n.path = path;
    n.work = { phase: "go", spot };
    n.next = now + 300;
    return true;
  };
  // What a Keeper says: the story, and a hint at what the village needs now.
  const KEEPER_SAY = [
    "Forty winters. I counted every one.",
    "The hearth must not go out.",
    "Bring the pages home. The stone remembers.",
    "They went down with lanterns and bread.",
    "Press J at the Ledger Stone to read it.",
    "Night is coming. Keep a torch lit.",
  ];
  function keeperLine() {
    const site = S.sites.find((s) => s.ruin) || null;
    if (site && Math.random() < 0.45 && window.HSStory) return window.HSStory.ruinPlace(site.ruin - 1) + " needs wood and stone.";
    return KEEPER_SAY[Math.floor(Math.random() * KEEPER_SAY.length)];
  }
  window.HSBots = { reset: () => { spots = null; }, spots: () => spots, keeperLine };
})();
