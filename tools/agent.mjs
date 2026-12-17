// Hearthstead AI agent: plays a villager on chain for its owner.
//
//   node tools/agent.mjs new                         make a key, print its address
//   node tools/agent.mjs play --for <villager name>  play (Ctrl+C to stop)
//
// Options for play:
//   --chain local|onyx   which network (default onyx)
//   --realm <path>       realm path (default: the network's Hearthstead realm)
//   --key <file>         key file (default tools/.agent-key)
//   --brain <file.mjs>   your own decision code: export default function decide(view, H)
//   --once               decide and act once, then stop
//
// The owner authorizes the agent's address in the game ("🤖 let an AI play"),
// which also sends it GNOT for fees. The agent signs with its own key and the
// realm treats it as a game session: it plays for the owner but cannot move
// gold or items out. The villager shows 🤖 on the leaderboard.
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import crypto from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
globalThis.window = globalThis;
vm.runInThisContext(fs.readFileSync(path.join(ROOT, "client/vendor/gno.js"), "utf8"));
vm.runInThisContext(fs.readFileSync(path.join(ROOT, "client/data.js"), "utf8"));
const L = globalThis.GnoLib, D = globalThis.HS_DATA;

const NETWORKS = {
  local: { rpc: "http://127.0.0.1:26657", realm: "gno.land/r/test/hearthstead" },
  onyx: { rpc: "https://rpc.onyx.testnets.gno.land:443", realm: "gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v4/hearthstead" },
};
const GAS_WANTED = 50000000n, GAS_FEE = "100000ugnot";

// ------------------------------------------------------------ arguments
const argv = process.argv.slice(2);
const cmd = argv[0];
const opt = (name, def) => { const i = argv.indexOf("--" + name); return i < 0 ? def : argv[i + 1]; };
const flag = (name) => argv.includes("--" + name);
const KEY_FILE = path.resolve(opt("key", path.join(ROOT, "tools/.agent-key")));

async function walletFromKey(hex) {
  return L.GnoWallet.fromPrivateKey(new Uint8Array(Buffer.from(hex, "hex")));
}

if (cmd === "new") {
  if (fs.existsSync(KEY_FILE)) {
    const w = await walletFromKey(fs.readFileSync(KEY_FILE, "utf8").trim());
    console.log("A key already exists in " + KEY_FILE + "\nAgent address: " + await w.getAddress());
    process.exit(0);
  }
  const hex = crypto.randomBytes(32).toString("hex");
  fs.writeFileSync(KEY_FILE, hex + "\n", { mode: 0o600 });
  const w = await walletFromKey(hex);
  console.log("Saved a new agent key to " + KEY_FILE + " (keep it private).");
  console.log("Agent address: " + await w.getAddress());
  console.log('Paste it in the game: "🤖 let an AI play". Then run: node tools/agent.mjs play --for <your villager>');
  process.exit(0);
}
if (cmd !== "play") {
  console.log("usage: node tools/agent.mjs new | play --for <villager name> [--chain local|onyx] [--brain file.mjs] [--once]");
  process.exit(1);
}

const WHO = opt("for");
if (!WHO) { console.log("Say which villager to play: --for <name>"); process.exit(1); }
const NET = NETWORKS[opt("chain", "onyx")] || NETWORKS.onyx;
const REALM = opt("realm", NET.realm);
const provider = await L.GnoJSONRPCProvider.create(NET.rpc);
if (!fs.existsSync(KEY_FILE)) { console.log("No key yet. Run: node tools/agent.mjs new"); process.exit(1); }
const wallet = await walletFromKey(fs.readFileSync(KEY_FILE, "utf8").trim());
wallet.connect(provider);
const ADDR = await wallet.getAddress();

// ------------------------------------------------------------ chain
const log = (...a) => console.log("🤖 " + new Date().toTimeString().slice(0, 8), ...a);
const call = (func, ...args) => ({ func, args });

async function look() {
  return JSON.parse(await provider.getRenderOutput(REALM, "api/live/" + WHO));
}
// Calls an agent never makes, whatever its brain says: they spend GNOT or
// grow the shared map, which is for the people who own the villagers.
const NEVER = new Set(["ClaimLand", "BuyGold", "BuyToken"]);
async function act(calls) {
  calls = calls.filter((c) => !NEVER.has(c.func) || (log("skipped " + c.func + ": agents never do that"), false));
  if (!calls.length) return;
  const tx = {
    messages: calls.map((c) => ({
      type_url: "/vm.m_call",
      value: L.MsgCall.encode({ caller: ADDR, send: "", max_deposit: "", pkg_path: REALM, func: c.func, args: c.args.map(String) }).finish(),
    })),
    fee: { gas_wanted: GAS_WANTED, gas_fee: GAS_FEE }, memo: "", signatures: [],
  };
  const signed = await wallet.signTransaction(tx, L.decodeTxMessages);
  await wallet.sendTransaction(signed, L.TransactionEndpoint.BROADCAST_TX_COMMIT);
}
function errText(e) {
  const s = String((e && (e.log || e.message)) || e);
  const m = s.match(/panic: ([^\n]+)/) || s.match(/insufficient[^\n]*/) || s.match(/Data: ([^\n]{0,160})/);
  return m ? (m[1] || m[0]) : s.slice(0, 200);
}

// ------------------------------------------------------------ the world
const W = D.world.w, H = D.world.h;
const TERRAIN = D.world.terrain;
const T = { GRASS: 0, FOREST: 1, MOUNTAIN: 2, WATER: 3 };
const terrainAt = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? T.WATER : Number(TERRAIN[y * W + x]));
const walkable = (x, y) => { const t = terrainAt(x, y); return t !== T.WATER && t !== T.MOUNTAIN; };
const ISLE = D.island.map;
const isleTile = (x, y) => (ISLE[y] || "")[x] || "~";
const isleWalkable = (x, y) => "sgJ".includes(isleTile(x, y));
const dist = (x1, y1, x2, y2) => Math.max(Math.abs(x1 - x2), Math.abs(y1 - y2));
const CHEST = (() => { for (let y = 0; y < ISLE.length; y++) { const x = ISLE[y].indexOf("C"); if (x >= 0) return [x, y]; } return [4, 2]; })();
const GATHER = D.rules.gatherReach, BUILD = D.rules.buildReach;
const RES = ["wood", "stone", "food", "gold"];

// walkBudget mirrors the realm: 2 tiles plus 6 per second since the last move.
const budget = (v) => Math.min(128, 2 + Math.floor(Math.max(0, v.now - v.me.lastMove) / 1000) * 6);

// A tile to stand on within `reach` of (tx, ty), closest to (x, y).
function standNear(x, y, tx, ty, reach, ok) {
  if (dist(x, y, tx, ty) <= reach && ok(x, y)) return [x, y];
  let best = null, bd = 1e9;
  for (let dy = -reach; dy <= reach; dy++) for (let dx = -reach; dx <= reach; dx++) {
    const sx = tx + dx, sy = ty + dy;
    if (!ok(sx, sy)) continue;
    const d = dist(x, y, sx, sy);
    if (d < bd) { bd = d; best = [sx, sy]; }
  }
  return best;
}
// The furthest walkable tile on the way to (tx, ty) that fits in `max` tiles.
function hop(x, y, tx, ty, max, ok) {
  const d = dist(x, y, tx, ty);
  for (let s = Math.min(d, max); s > 0; s--) {
    const hx = Math.round(x + ((tx - x) * s) / d), hy = Math.round(y + ((ty - y) * s) / d);
    if (dist(x, y, hx, hy) <= max && ok(hx, hy)) return [hx, hy];
  }
  return null;
}
function nearest(x, y, test) {
  let best = null, bd = 1e9;
  for (let r = 0; r < 64 && !best; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dy)) !== r) continue;
    const tx = x + dx, ty = y + dy;
    if (test(tx, ty)) { const d = dist(x, y, tx, ty); if (d < bd) { bd = d; best = [tx, ty]; } }
  }
  return best;
}

// ------------------------------------------------------------ the default brain
const helpers = { call, dist, terrainAt, walkable, isleTile, isleWalkable, standNear, hop, nearest, budget, D, CHEST };

function decide(v) {
  const me = v.me, isle = v.isle, now = v.now;
  const calls = [];
  const why = [];

  // Claim finished daily tasks wherever we are.
  v.tasks.forEach((t, i) => { if (!me.taskDone[i] && me.taskGot[i] >= t.goal) { calls.push(call("ClaimTask", i)); why.push("claim task: " + t.text); } });

  const home = me.at === me.name;
  const plots = home ? isle.plots : [];
  const need = (kind) => v.tasks.some((t, i) => t.text.startsWith(kind) && !me.taskDone[i] && me.taskGot[i] < t.goal);
  const placeLeft = v.tasks.reduce((n, t, i) => (t.text.startsWith("Place") && !me.taskDone[i] ? Math.max(n, t.goal - me.taskGot[i]) : n), 0);
  const turnip = D.crops[0];
  const res = me.res.slice();
  const ripe = (p) => p.crop >= 0 && now >= p.readyAt;
  const islandWork = (isle.owner === me.name) && (me.chestReady || isle.plots.some(ripe) || isle.plots.some((p) => p.crop >= 0 && !ripe(p) && !p.watered) ||
    isle.plots.some((p) => p.crop < 0) && res[2] >= turnip.seedCost || isle.produce.some((n) => n > 0) ||
    isle.plots.length < Math.min(me.maxPlots, 6) && me.nextPlot > 0 && res[3] >= me.nextPlot + 5 ||
    placeLeft > 0 && res[1] >= placeLeft);

  // Building sites: give wood and stone we do not need.
  for (const s of v.sites) {
    for (const r of [0, 1]) {
      const left = s.need[r] - s.paid[r];
      const give = Math.min(left, res[r] - 10);
      if (give > 0) { calls.push(call("Contribute", s.id, RES[r], give)); res[r] -= give; why.push(`give ${give} ${RES[r]} to site #${s.id}`); }
    }
    if (calls.length > 3) break;
  }

  if (me.at && !home) return { calls: [...calls, call("GoHome")], why: [...why, "sail home"] };

  if (home && islandWork) {
    // Things to do on the island, most urgent first.
    const todo = [];
    if (me.chestReady) todo.push({ at: CHEST, c: call("OpenChest"), w: "open the daily chest" });
    for (const p of plots) if (ripe(p)) todo.push({ at: [p.x, p.y], c: call("Harvest", p.x, p.y), w: "harvest " + D.crops[p.crop].name, after: (q) => { q.crop = -1; } });
    for (const p of plots) if (p.crop < 0 || ripe(p)) todo.push({ at: [p.x, p.y], plant: true, p });
    for (const p of plots) if (p.crop >= 0 && !ripe(p) && !p.watered) todo.push({ at: [p.x, p.y], c: call("Water", p.x, p.y), w: "water a crop" });
    if (plots.length < Math.min(me.maxPlots, 6) && me.nextPlot > 0 && res[3] >= me.nextPlot + 5) {
      const taken = new Set(plots.map((p) => p.x + "," + p.y));
      const spot = nearest(me.ix, me.iy, (x, y) => isleTile(x, y) === "g" && !taken.has(x + "," + y) && dist(x, y, CHEST[0], CHEST[1]) > 1 && y < 7);
      if (spot) todo.push({ at: spot, c: call("BuyPlot", spot[0], spot[1]), w: "buy a plot" });
    }
    if (placeLeft > 0 && res[1] >= placeLeft) {
      // Today's task wants blocks: lay a short stone path by the house.
      const used = new Set([...plots.map((p) => p.x + "," + p.y), ...(isle.blocks || []).map((b) => b[0] + "," + b[1])]);
      for (let n = 0; n < placeLeft; n++) {
        const spot = nearest(CHEST[0], CHEST[1] + 2, (x, y) => "gs".includes(isleTile(x, y)) && !used.has(x + "," + y) && y < 8 && !(x === me.ix && y === me.iy));
        if (!spot) break;
        used.add(spot[0] + "," + spot[1]);
        todo.push({ at: spot, c: call("PlaceBlock", "path", spot[0], spot[1]), w: "lay a path" });
      }
    }
    if (todo.length) {
      const first = todo[0].at;
      const stand = standNear(me.ix, me.iy, first[0], first[1], BUILD, isleWalkable);
      if (stand && (stand[0] !== me.ix || stand[1] !== me.iy)) calls.push(call("Walk", stand[0], stand[1]));
      const [sx, sy] = stand || [me.ix, me.iy];
      for (const t of todo) {
        if (dist(sx, sy, t.at[0], t.at[1]) > BUILD) continue;
        if (t.plant) {
          if (res[2] < turnip.seedCost) continue;
          res[2] -= turnip.seedCost;
          calls.push(call("Plant", turnip.name, t.at[0], t.at[1]));
          why.push("plant a turnip");
          continue;
        }
        calls.push(t.c); why.push(t.w);
      }
    }
    D.crops.forEach((c, i) => { if (isle.produce[i] > 0) { calls.push(call("Sell", c.name, isle.produce[i])); why.push(`sell ${isle.produce[i]} ${c.name}`); } });
    if (calls.length) return { calls, why };
  }

  if (!home && islandWork && (me.energy <= 0 || me.chestReady)) return { calls: [...calls, call("GoHome")], why: [...why, "sail home to tend the island"] };
  if (me.energy <= 0) {
    if (calls.length) return { calls, why };
    return { wait: 60000, why: ["resting: no energy left today and nothing to tend"] };
  }
  if (home) return { calls: [...calls, call("GoValley")], why: [...why, "sail to the valley"] };

  // Valley work, steered by today's tasks.
  const stump = new Set(v.stumps.filter(([, , u]) => u > now).map(([x, y]) => x + "," + y));
  const mined = new Set(v.mined.filter(([, , u]) => u > now).map(([x, y]) => x + "," + y));
  if (need("Forage")) return { calls: [...calls, call("Forage")], why: [...why, "forage"] };
  const mine = need("Mine");
  const target = nearest(me.x, me.y, mine
    ? (x, y) => terrainAt(x, y) === T.MOUNTAIN && !mined.has(x + "," + y) && standNear(x, y, x, y, GATHER, walkable)
    : (x, y) => terrainAt(x, y) === T.FOREST && !stump.has(x + "," + y));
  if (!target) return { calls: [...calls, call("Forage")], why: [...why, "forage"] };
  const stand = standNear(me.x, me.y, target[0], target[1], GATHER, walkable);
  const d = dist(me.x, me.y, stand[0], stand[1]);
  if (d === 0) return { calls: [...calls, call(mine ? "Mine" : "Chop", target[0], target[1])], why: [...why, (mine ? "mine a rock" : "chop a tree") + ` at (${target[0]},${target[1]})`] };
  const max = budget(v) - 1;
  if (d <= max) return { calls: [...calls, call("Walk", stand[0], stand[1]), call(mine ? "Mine" : "Chop", target[0], target[1])], why: [...why, `walk ${d} tiles and ${mine ? "mine a rock" : "chop a tree"}`] };
  const h = max > 0 && hop(me.x, me.y, stand[0], stand[1], max, walkable);
  if (h) return { calls: [...calls, call("Walk", h[0], h[1])], why: [...why, `walk toward (${target[0]},${target[1]})`] };
  return { calls, why, wait: 3000 };
}

// ------------------------------------------------------------ main loop
let brain = decide;
if (opt("brain")) brain = (await import(pathToFileURL(path.resolve(opt("brain"))).href)).default;

log(`playing ${WHO} on ${REALM} as ${ADDR}`);
let fails = 0;
for (;;) {
  let wait = 5000;
  try {
    const v = await look();
    if (!v.me) { log(`no villager called ${WHO}`); process.exit(1); }
    if (v.paused) {
      log("waiting: the village is paused by its admin");
      wait = 60000;
    } else if (!v.me.agentLive || v.me.session !== ADDR) {
      log(`waiting: ${v.me.name}'s owner has not let this agent play (${ADDR})`);
      wait = 30000;
    } else {
      const plan = (await brain(v, helpers)) || {};
      if (plan.calls && plan.calls.length) {
        log((plan.why || []).join(" · ") || plan.calls.map((c) => c.func).join(", "));
        await act(plan.calls);
        fails = 0;
      } else if (plan.why) log(plan.why.join(" · "));
      if (plan.wait) wait = plan.wait;
    }
  } catch (e) {
    fails++;
    log("⚠ " + errText(e));
    wait = Math.min(120000, 5000 * 2 ** Math.min(fails, 5));
  }
  if (flag("once")) break;
  await new Promise((r) => setTimeout(r, wait));
}
