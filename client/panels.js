// Crafting Table, 4-Tier Functional Tools, Town Hall, Market AMM Swap,
// Granary, Festival, Wandering Merchant, Daily Tavern Order, Clickable
// Buildings, Crop Fertilize, and Live Collapsible Town Square Chat Feed.
(() => {
  const CRAFT = D.craft || {
    parts: ["planks", "bricks", "nails"],
    tools: ["axe", "pickaxe", "hoe", "rod"],
    tiers: ["Bare hands", "Wooden", "Stone", "Iron", "Golden"],
    boosts: [0, 20, 45, 75, 110],
    blades: ["#cfd8dc", "#c08a50", "#9aa5b1", "#e0f2fe", "#ffd700"],
    recipes: [
      { planks: 4, bricks: 0, nails: 0, gold: 5, rep: 0 },
      { planks: 4, bricks: 6, nails: 0, gold: 15, rep: 0 },
      { planks: 4, bricks: 0, nails: 6, gold: 35, rep: 0 },
      { planks: 0, bricks: 0, nails: 8, gold: 90, rep: 200 },
    ],
  };
  const PART_ICON = [RES_ICON[R.WOOD], "🧱", "🔩"];
  const TOOL_EMOJI = ["🪓", "⛏️", "🌾", "🎣"];
  const TOOL_LOOK = [1, 2, 4, 3]; // ToolAxe->1, ToolPickaxe->2, ToolHoe->4, ToolRod->3
  const EXPAND_COSTS = [30, 60];
  const ENERGY_COSTS = [40, 80];
  const FERTILIZE_COST = 6;
  const FESTIVAL_COST = 20;

  const safe = (s) => String(s || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  const playerParts = () => (S.player && (S.player.parts || (S.player.parts = [0, 0, 0]))) || [0, 0, 0];
  const playerTools = () => (S.player && (S.player.tools || (S.player.tools = [0, 0, 0, 0]))) || [0, 0, 0, 0];
  const ensureTown = () => {
    if (!S.town) {
      S.town = {
        treasury: S.treasury ? S.treasury.slice() : [0, 0, 0, 0],
        granary: [0, population() * 2, 0, Math.max(30, population() * 4)],
        festivalEnd: 0,
        marketOpen: S.buildings.some((b) => b.kind === K.MARKET),
        marketPool: [400, 260, 400, 60],
        merchant: null,
      };
    }
    return S.town;
  };

  function swapQuote(give, want, amount) {
    const pool = ensureTown().marketPool || [400, 260, 400, 60];
    if (give === want || amount <= 0 || amount > 100000) return 0;
    const inFee = amount * 95;
    const den = pool[give] * 100 + inFee;
    return den > 0 ? Math.floor((inFee * pool[want]) / den) : 0;
  }

  // Deterministic Tavern daily order (mirrors r/hearthstead/tavern.gno)
  const orderCache = {};
  async function tavernOrder(day) {
    if (orderCache[day]) return orderCache[day];
    const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("hearthstead/tavern/" + day)));
    const a = h[0] % 3;
    const b = (a + 1 + (h[1] % 2)) % 3;
    const qtyA = 20 + 5 * (h[2] % 9);
    const qtyB = 10 + 5 * (h[3] % 5);
    const repUnit = [1, 2, 1, 5];
    const reward = 5 + Math.floor((qtyA * repUnit[a] + qtyB * repUnit[b]) / 5);
    return (orderCache[day] = { day, resA: a, qtyA, resB: b, qtyB, reward });
  }

  // ------------------------------------------------------------ actions (demo + optimistic chain)
  Actions.craft = (partIdx, batches) => {
    const p = S.player, parts = playerParts();
    batches = Math.max(1, Math.min(500, Math.floor(batches || 1)));
    let made = 0;
    if (partIdx === 0) {
      const needW = 3 * batches;
      if (p.res[R.WOOD] < needW) throw new Error("Crafting " + batches + "x planks needs " + needW + " wood.");
      p.res[R.WOOD] -= needW; made = 2 * batches;
    } else if (partIdx === 1) {
      const needS = 3 * batches;
      if (p.res[R.STONE] < needS) throw new Error("Crafting " + batches + "x bricks needs " + needS + " stone.");
      p.res[R.STONE] -= needS; made = 2 * batches;
    } else if (partIdx === 2) {
      const needI = 2 * batches, needW = batches;
      if (p.iron < needI) throw new Error("Crafting " + batches + "x nails needs " + needI + " iron.");
      if (p.res[R.WOOD] < needW) throw new Error("Crafting " + batches + "x nails needs " + needW + " wood.");
      p.iron -= needI; p.res[R.WOOD] -= needW; made = 4 * batches;
    } else throw new Error("Unknown part.");
    parts[partIdx] += made;
    floatText(p.px, p.py, "+" + made + " " + CRAFT.parts[partIdx]);
    return [];
  };

  Actions.craftTool = (toolIdx) => {
    const p = S.player, parts = playerParts(), tools = playerTools();
    const cur = tools[toolIdx] || 0;
    if (cur >= 4) throw new Error("Your " + CRAFT.tools[toolIdx] + " is already Golden (max tier).");
    const rec = CRAFT.recipes[cur];
    if (p.rep < rec.rep) throw new Error(CRAFT.tiers[cur + 1] + " tools need " + rec.rep + " reputation.");
    if (parts[0] < rec.planks) throw new Error("Needs " + rec.planks + " planks (you have " + parts[0] + ").");
    if (parts[1] < rec.bricks) throw new Error("Needs " + rec.bricks + " bricks (you have " + parts[1] + ").");
    if (parts[2] < rec.nails) throw new Error("Needs " + rec.nails + " nails (you have " + parts[2] + ").");
    if (p.res[R.GOLD] < rec.gold) throw new Error("Needs " + rec.gold + " gold (you have " + p.res[R.GOLD] + ").");
    parts[0] -= rec.planks; parts[1] -= rec.bricks; parts[2] -= rec.nails;
    p.res[R.GOLD] -= rec.gold;
    tools[toolIdx] = cur + 1;
    p.look.tool = TOOL_LOOK[toolIdx];
    p.rep += (cur + 1) * 10;
    celebrate(p.px, p.py);
    toast("⚒️ Forged " + CRAFT.tiers[cur + 1] + " " + CRAFT.tools[toolIdx] + " (+" + CRAFT.boosts[cur + 1] + "% yield)!");
    return rec.gold ? [[R.GOLD, -rec.gold]] : [];
  };

  Actions.deliverPart = (siteId, partIdx, qty) => {
    const p = S.player, parts = playerParts();
    const s = S.sites.find((q) => q.id === siteId);
    if (!s) throw new Error("That construction site is already finished.");
    const targetRes = partIdx === 0 ? R.WOOD : partIdx === 1 ? R.STONE : (s.need[R.STONE] - s.paid[R.STONE] > 0 ? R.STONE : R.WOOD);
    const unitCredit = partIdx === 2 ? 2 : 3;
    const left = s.need[targetRes] - s.paid[targetRes];
    if (left <= 0) throw new Error("This site needs no more " + RES_NAMES[targetRes] + ".");
    const maxQty = Math.ceil(left / unitCredit);
    qty = Math.min(qty, parts[partIdx], maxQty);
    if (qty <= 0) throw new Error("You have no " + CRAFT.parts[partIdx] + " to deliver.");
    const credit = Math.min(left, qty * unitCredit);
    parts[partIdx] -= qty;
    s.paid[targetRes] += credit;
    p.rep += Math.floor(credit * [1, 2, 1, 5][targetRes] * 1.5);
    floatText(s.x, s.y, "+" + credit + " " + RES_NAMES[targetRes] + "!");
    if (s.paid.every((v, i) => v >= s.need[i])) {
      S.sites = S.sites.filter((q) => q !== s);
      S.buildings.push({ id: S.buildings.length + 1, kind: s.kind, tier: 0, x: s.x, y: s.y });
      celebrate(s.x, s.y);
      toast("🎉 " + D.kinds.names[s.kind] + " finished at " + s.x + "," + s.y + "!");
    }
    return [[targetRes, -qty]]; // carry actual qty in negative slot for chain.js toCall
  };

  Actions.upgradeHouse = (buildingId) => {
    const p = S.player, parts = playerParts();
    const b = S.buildings.find((q) => q.id === buildingId);
    if (!b || b.kind !== K.HOUSE) throw new Error("Only Houses can be upgraded into Stone Manors.");
    if (b.tier >= 1) throw new Error("This House is already a Stone Manor.");
    if (parts[0] < 6) throw new Error("Needs 6 planks.");
    if (parts[1] < 6) throw new Error("Needs 6 bricks.");
    if (parts[2] < 4) throw new Error("Needs 4 nails.");
    if (p.res[R.GOLD] < 20) throw new Error("Needs 20 gold.");
    parts[0] -= 6; parts[1] -= 6; parts[2] -= 4; p.res[R.GOLD] -= 20;
    b.tier = 1;
    p.rep += 60;
    celebrate(b.x, b.y);
    toast("🏰 House #" + b.id + " upgraded into a Stone Manor! (+4 pop, +60 rep)");
    return [[R.GOLD, -20]];
  };

  Actions.feed = (amount) => {
    const p = S.player, t = ensureTown();
    const [fed, need, res, cap] = t.granary;
    const room = Math.max(0, need - fed) + Math.max(0, cap - res);
    if (room <= 0) throw new Error("The town granary and reserve are full.");
    amount = Math.min(amount, room, p.res[R.FOOD]);
    if (amount <= 0) throw new Error("You have no food to feed the granary.");
    p.res[R.FOOD] -= amount;
    p.rep += amount;
    const forToday = Math.min(amount, Math.max(0, need - fed));
    t.granary[0] += forToday;
    t.granary[2] += amount - forToday;
    toast("🌾 Fed " + amount + " food to Hearthstead's granary (+" + amount + " rep)!");
    return [[R.FOOD, -amount]];
  };

  Actions.swap = (give, want, amount) => {
    valleyOnly();
    const p = S.player, t = ensureTown();
    if (!S.buildings.some((b) => b.kind === K.MARKET)) throw new Error("Hearthstead has no Market yet.");
    if (countNear(K.MARKET, Math.round(p.px), Math.round(p.py), BOOST_RADIUS) === 0) throw new Error("Stand within " + BOOST_RADIUS + " tiles of a Market to swap.");
    if (lateLoan()) throw new Error("Your loan is overdue: repay it at the bank first.");
    amount = Math.floor(amount || 0);
    if (give === want || amount <= 0) throw new Error("Pick two different resources and a positive amount.");
    if (p.res[give] < amount) throw new Error("You only have " + p.res[give] + " " + RES_NAMES[give] + ".");
    const out = swapQuote(give, want, amount);
    if (out <= 0) throw new Error("Trade is too small to receive any " + RES_NAMES[want] + ".");
    p.res[give] -= amount;
    p.res[want] += out;
    t.marketPool[give] += amount;
    t.marketPool[want] -= out;
    toast("⚖️ Swapped " + amount + " " + RES_NAMES[give] + " → +" + out + " " + RES_NAMES[want] + "!");
    return [[want, out]];
  };

  // ------------------------------------------------------------ Hearth Bank (mirrors r/hearthstead/bank.gno)
  const LOAN_DAYS = 7, LOAN_FEE = 10, LATE_FEE = 2, LATE_CAP = 30;
  const DAY = 86400000;
  function bank() {
    // in demo mode the founders already keep 300 gold in the vault
    if (!S.bank) S.bank = { cash: 300, lent: 0, shares: 300, fees: 0, mine: 0, loan: null };
    const b = S.bank;
    if (!LIVE) {
      b.worth = b.shares ? Math.floor((b.mine * (b.cash + b.lent)) / b.shares) : 0;
      b.limit = Math.min(500, 20 + Math.floor((S.player ? S.player.rep : 0) / 5));
      if (b.loan) { b.owed = loanOwed(b.loan, Date.now()); b.due = b.loan.due; } else { delete b.owed; delete b.due; }
    }
    return b;
  }
  function loanOwed(l, now) {
    const late = now > l.due ? Math.floor((now - l.due) / DAY) + 1 : 0;
    const pct = Math.min(LATE_CAP, late * LATE_FEE);
    return l.p + l.fee + Math.floor((l.p * pct) / 100) - l.paid;
  }
  const lateLoan = () => { const b = bank(); return !!(b.due && Date.now() > b.due); };
  Actions.deposit = (amount) => {
    const p = S.player, b = bank();
    amount = Math.floor(amount || 0);
    if (lateLoan()) throw new Error("Your loan is overdue: repay it at the bank first.");
    if (amount < 1) throw new Error("Deposit at least 1 gold.");
    if (p.res[R.GOLD] < amount) throw new Error("You only have " + p.res[R.GOLD] + " gold.");
    const sh = b.shares && b.cash + b.lent ? Math.floor((amount * b.shares) / (b.cash + b.lent)) : amount;
    if (sh <= 0) throw new Error("Deposit too small to buy a share.");
    p.res[R.GOLD] -= amount; b.cash += amount; b.shares += sh; b.mine += sh;
    toast("🏦 Put " + amount + " gold in the Hearth Bank.");
    return [[R.GOLD, -amount]];
  };
  Actions.withdraw = (amount) => {
    const p = S.player, b = bank();
    amount = Math.floor(amount || 0);
    if (amount <= 0) throw new Error("Amount must be positive.");
    if (b.worth < amount) throw new Error("Your shares are worth " + b.worth + " gold.");
    if (b.cash < amount) throw new Error("Only " + b.cash + " gold is in the vault; the rest is lent out.");
    const value = b.cash + b.lent;
    const sh = Math.min(b.mine, Math.ceil((amount * b.shares) / value));
    b.mine -= sh; b.shares -= sh; b.cash -= amount; p.res[R.GOLD] += amount;
    toast("🏦 Took " + amount + " gold out of the bank.");
    return [[R.GOLD, amount]];
  };
  Actions.borrow = (amount) => {
    const p = S.player, b = bank();
    amount = Math.floor(amount || 0);
    if (b.loan || b.owed) throw new Error("Repay your loan before taking another.");
    if (amount <= 0) throw new Error("Amount must be positive.");
    if (amount > b.limit) throw new Error("You may borrow up to " + b.limit + " gold (reputation raises the limit).");
    if (amount > b.cash) throw new Error("The bank only has " + b.cash + " gold to lend.");
    b.loan = { p: amount, fee: Math.ceil((amount * LOAN_FEE) / 100), paid: 0, due: Date.now() + LOAN_DAYS * DAY };
    b.cash -= amount; b.lent += amount; p.res[R.GOLD] += amount;
    toast("🏦 Borrowed " + amount + " gold. Repay " + (amount + b.loan.fee) + " within " + LOAN_DAYS + " days.");
    return [[R.GOLD, amount]];
  };
  Actions.repay = (amount) => {
    const p = S.player, b = bank(), l = b.loan;
    if (!l) throw new Error("You have no loan.");
    const left = loanOwed(l, Date.now());
    amount = Math.floor(amount || 0);
    if (amount <= 0 || amount > left) amount = left;
    if (p.res[R.GOLD] < amount) throw new Error("You only have " + p.res[R.GOLD] + " gold.");
    const back = Math.min(amount, Math.max(0, l.p - l.paid));
    p.res[R.GOLD] -= amount; b.lent -= back; b.cash += amount; b.fees += amount - back; l.paid += amount;
    if (amount === left) { b.loan = null; p.rep += Math.floor(l.p / 10); toast("🏦 Loan paid in full. The town trusts you a little more."); }
    else toast("🏦 Paid " + amount + " gold. " + (left - amount) + " left.");
    return [[R.GOLD, -amount]];
  };
  function bankHtml() {
    const b = bank(), now = Date.now();
    const late = b.due && now > b.due;
    return `<h3>🏦 Hearth Bank <small>(vault ${b.cash} · lent ${b.lent} · fees earned ${b.fees || 0})</small></h3>
      <p><small>Put gold in and share every loan fee. Borrow for ${LOAN_DAYS} days for a ${LOAN_FEE}% fee. Late loans cost ${LATE_FEE}% more a day, keep you out of the market, and your name goes in the Ledger.</small></p>
      <div class="row">
        <span class="val" style="width:auto">Your shares: ${b.mine || 0} (worth ${b.worth || 0} ${RES_ICON[R.GOLD]})</span>
        <input id="bk-amt" type="number" min="1" value="10" style="width:70px">
        <button id="bk-dep">Deposit</button><button id="bk-wd">Withdraw</button>
      </div>
      <div class="row">
        ${b.owed ? `<span class="${late ? "err" : "val"}" style="width:auto">Loan: ${b.owed} ${RES_ICON[R.GOLD]} due ${late ? "<b>overdue</b>" : "in " + fmtDur(b.due - now)}</span><button id="bk-repay">Repay all</button>`
          : `<span class="val" style="width:auto">You may borrow up to ${b.limit || 20} ${RES_ICON[R.GOLD]}</span><button id="bk-borrow">Borrow</button>`}
      </div>`;
  }
  function bankWire(reopen) {
    const amt = () => Math.max(1, Number($("#bk-amt").value) || 1);
    $("#bk-dep").onclick = () => { if (run("deposit", amt())) reopen(); };
    $("#bk-wd").onclick = () => { if (run("withdraw", amt())) reopen(); };
    if ($("#bk-borrow")) $("#bk-borrow").onclick = () => { if (run("borrow", amt())) reopen(); };
    if ($("#bk-repay")) $("#bk-repay").onclick = () => { if (run("repay", 0)) reopen(); };
  }

  Actions.startFestival = () => {
    const p = S.player, t = ensureTown(), now = Date.now();
    if (p.rep < 50) throw new Error("Starting a festival needs Builder rank (50 reputation).");
    if (t.festivalEnd > now) throw new Error("A festival is already underway!");
    const fromT = Math.min(t.treasury[R.GOLD], FESTIVAL_COST);
    const fromP = FESTIVAL_COST - fromT;
    if (p.res[R.GOLD] < fromP) throw new Error("Festival needs " + fromP + " more gold (treasury covers " + fromT + ").");
    t.treasury[R.GOLD] -= fromT;
    p.res[R.GOLD] -= fromP;
    t.festivalEnd = now + 86400000;
    p.rep += 15;
    celebrate(p.px, p.py);
    toast("🎆 24-hour Town Festival started! +25% yields & rep for everyone!");
    return fromP ? [[R.GOLD, -fromP]] : [];
  };

  Actions.fillOrder = () => {
    valleyOnly();
    const p = S.player;
    if (!S.buildings.some((b) => b.kind === K.TAVERN)) throw new Error("Hearthstead has no Tavern yet.");
    if (countNear(K.TAVERN, Math.round(p.px), Math.round(p.py), 3) === 0) throw new Error("Stand within 3 tiles of a Tavern to deliver.");
    const today = dayOf(Date.now());
    const o = orderCache[today];
    if (!o) throw new Error("Loading today's tavern order… try again.");
    if (!LIVE && p.orderDay === today) throw new Error("You already filled today's tavern order.");
    if (p.res[o.resA] < o.qtyA || p.res[o.resB] < o.qtyB) throw new Error("You need " + o.qtyA + " " + RES_NAMES[o.resA] + " and " + o.qtyB + " " + RES_NAMES[o.resB] + ".");
    p.res[o.resA] -= o.qtyA; p.res[o.resB] -= o.qtyB;
    p.res[R.GOLD] += o.reward;
    p.rep += 20;
    p.orderDay = today;
    celebrate(p.px, p.py);
    toast("🍺 Tavern order delivered! +" + o.reward + " gold, +20 rep!");
    return [[R.GOLD, o.reward]];
  };

  Actions.visitMerchant = () => {
    valleyOnly();
    const p = S.player, t = ensureTown(), m = t.merchant;
    if (!m) throw new Error("No Wandering Merchant info yet.");
    if (!nearPlayer(m[0], m[1], 2)) throw new Error("Stand within 2 tiles of the Wandering Merchant at (" + m[0] + "," + m[1] + ").");
    if (p.res[m[2]] < m[3]) throw new Error("The merchant wants " + m[3] + " " + RES_NAMES[m[2]] + ".");
    p.res[m[2]] -= m[3];
    p.res[R.GOLD] += m[4];
    p.rep += 15;
    celebrate(m[0], m[1]);
    toast("🧭 Traded with the Wandering Merchant for +" + m[4] + " gold!");
    return [[R.GOLD, m[4]]];
  };

  Actions.expandFarm = () => {
    const p = S.player;
    const extra = Math.floor((maxPlots() - ISL.basePlots) / 2);
    if (extra >= EXPAND_COSTS.length) throw new Error("Farm capacity is already at max (" + maxPlots() + " plots).");
    const cost = EXPAND_COSTS[extra];
    if (p.res[R.GOLD] < cost) throw new Error("Expanding your farm costs " + cost + " gold.");
    p.res[R.GOLD] -= cost;
    p.maxPlots = maxPlots() + 2;
    toast("🌱 Farm expanded to " + p.maxPlots + " plots!");
    return [[R.GOLD, -cost]];
  };

  Actions.upgradeEnergy = () => {
    const p = S.player;
    const extra = RULES.maxEnergy - 4;
    if (extra >= ENERGY_COSTS.length) throw new Error("Daily energy is already at max (" + RULES.maxEnergy + "/day).");
    const cost = ENERGY_COSTS[extra];
    if (p.res[R.GOLD] < cost) throw new Error("Upgrading daily energy costs " + cost + " gold.");
    p.res[R.GOLD] -= cost;
    RULES.maxEnergy++;
    toast("⚡ Daily energy upgraded to " + RULES.maxEnergy + "/day!");
    return [[R.GOLD, -cost]];
  };

  Actions.fertilize = (x, y) => {
    const now = Date.now();
    mustHome();
    if (!nearPlayer(x, y, RULES.buildReach)) throw new Error("Stand within " + RULES.buildReach + " tiles to fertilize.");
    const pl = plotAt(x, y);
    if (!pl || pl.crop < 0) throw new Error("Nothing is growing there.");
    if (pl.fertilized) throw new Error("This crop is already fertilized.");
    if (now >= pl.readyAt) throw new Error("It is already ripe: harvest it!");
    if (S.player.res[R.GOLD] < FERTILIZE_COST) throw new Error("Fertilizing costs " + FERTILIZE_COST + " gold.");
    S.player.res[R.GOLD] -= FERTILIZE_COST;
    pl.readyAt = now + (pl.readyAt - now) * 0.4;
    pl.fertilized = true;
    toast("✨ Fertilized! Grow time -60% & bonus harvest!");
    return [[R.GOLD, -FERTILIZE_COST]];
  };

  // ------------------------------------------------------------ Crafting Table & Tools (R)
  function openCraft() {
    if (!S.player) return;
    const p = S.player, parts = playerParts(), tools = playerTools();
    const partRows = [
      { idx: 0, name: "Planks", recipe: `3 ${RES_ICON[R.WOOD]} → 2`, have: parts[0] },
      { idx: 1, name: "Bricks", recipe: `3 ${RES_ICON[R.STONE]} → 2`, have: parts[1] },
      { idx: 2, name: "Nails", recipe: `2 ⚙️ + 1 ${RES_ICON[R.WOOD]} → 4`, have: parts[2] },
    ].map((x) => `<div class="row">
      <label>${PART_ICON[x.idx]} ${x.name}</label>
      <span class="val"><b>${x.have}</b> <small>(${x.recipe})</small></span>
      <button data-cp="${x.idx}" data-n="1">Craft 1×</button>
      <button data-cp="${x.idx}" data-n="5">5×</button>
    </div>`).join("");

    const toolRows = CRAFT.tools.map((tn, i) => {
      const tier = tools[i] || 0;
      const swatch = `<span class="blade" style="background:${CRAFT.blades[tier]}"></span>`;
      if (tier >= 4) {
        return `<div class="row"><label>${TOOL_EMOJI[i]} ${tn}</label><span class="val">${swatch} <b>Golden</b> (+110%)</span><span class="ok">★ MAX</span></div>`;
      }
      const rec = CRAFT.recipes[tier];
      const need = [
        rec.planks ? rec.planks + "pl" : "",
        rec.bricks ? rec.bricks + "br" : "",
        rec.nails ? rec.nails + "nl" : "",
        rec.gold ? rec.gold + RES_ICON[R.GOLD] : "",
        rec.rep ? rec.rep + " rep" : "",
      ].filter(Boolean).join(" ");
      return `<div class="row"><label>${TOOL_EMOJI[i]} ${tn}</label><span class="val">${swatch} ${CRAFT.tiers[tier]} (+${CRAFT.boosts[tier]}%)</span><button data-ct="${i}">→ ${CRAFT.tiers[tier + 1]} (${need})</button></div>`;
    }).join("");

    const houses = S.buildings.filter((b) => b.kind === K.HOUSE && (!b.tier || b.tier < 1));
    const manorHtml = houses.length
      ? `<h3>🏰 Upgrade House → Stone Manor <small>(6 planks · 6 bricks · 4 nails · 20${RES_ICON[R.GOLD]} · +4 pop · +60 rep)</small></h3>
         <div class="grid">${houses.slice(0, 4).map((b) => `<button data-mh="${b.id}">House #${b.id} (${b.x},${b.y})<small>Upgrade to Stone Manor</small></button>`).join("")}</div>`
      : "";

    openModal(`<h2>⚒️ Crafting Table & Tools</h2>
      <p>Craft parts in one batch, forge 4-tier tools that tint your villager's blade on the map, or deliver parts to building sites for <b>2× efficiency & +50% rep</b>.</p>
      <h3>1. Craft Building & Tool Parts</h3>
      ${partRows}
      <h3>2. Upgrade Functional Tools</h3>
      ${toolRows}
      ${manorHtml}
      <div class="actions"><button id="cancel">Close</button></div>`);
    $("#cancel").onclick = closeModal;
    document.querySelectorAll("#modal [data-cp]").forEach((b) => (b.onclick = () => {
      if (run("craft", Number(b.dataset.cp), Number(b.dataset.n))) openCraft();
    }));
    document.querySelectorAll("#modal [data-ct]").forEach((b) => (b.onclick = () => {
      if (run("craftTool", Number(b.dataset.ct))) openCraft();
    }));
    document.querySelectorAll("#modal [data-mh]").forEach((b) => (b.onclick = () => {
      if (run("upgradeHouse", Number(b.dataset.mh))) openCraft();
    }));
  }

  // ------------------------------------------------------------ Town Hall, Market AMM, Bank & Granary (M)
  let swapGive = 0, swapWant = 3, swapAmt = 20;
  function openTown(focusTab) {
    if (!S.player) return;
    const p = S.player, t = ensureTown(), now = Date.now();
    const [fed, need, res, cap] = t.granary;
    const pct = Math.min(100, Math.round((100 * fed) / Math.max(1, need)));
    const festLeft = t.festivalEnd > now ? fmtDur(t.festivalEnd - now) : "";
    const mkt = S.buildings.find((b) => b.kind === K.MARKET);
    const nearMkt = !ISLE && mkt && countNear(K.MARKET, Math.round(p.px), Math.round(p.py), BOOST_RADIUS) > 0;
    const quote = swapQuote(swapGive, swapWant, swapAmt);
    const poolStr = (t.marketPool || [400, 260, 400, 60]).map((v, i) => RES_ICON[i] + v).join(" · ");
    const extraPlots = Math.floor((maxPlots() - ISL.basePlots) / 2);
    const extraEnergy = RULES.maxEnergy - 4;
    const m = t.merchant;
    const nearMerch = !ISLE && m && nearPlayer(m[0], m[1], 2);

    const opt = (sel) => RES_NAMES.map((n, i) => `<option value="${i}"${i === sel ? " selected" : ""}>${n}</option>`).join("");
    openModal(`<h2>🏛️ Town Hall, Market & Bank</h2>
      <h3>🌾 Daily Granary (${fed}/${need} fed · Reserve ${res}/${cap})</h3>
      <div class="task"><div><div class="bar"><i style="width:${pct}%"></i></div><small>${fed >= need ? "✅ Village is fed today! Surplus fills the reserve." : "Feed food to earn rep & gold thank-yous at 00:00 UTC."}</small></div>
        <button id="feed10">Feed 10</button><button id="feedall">Feed max</button>
      </div>

      <h3>🎆 Town Treasury & Festival</h3>
      <div class="row"><span class="val" style="width:auto">Treasury: ${t.treasury.map((v, i) => RES_ICON[i] + v).join(" ")}</span>
        ${festLeft ? `<span class="ok">🎉 Festival live (${festLeft} left, +25% yields!)</span>` : `<button id="start-fest">Start 24h Festival (20${RES_ICON[R.GOLD]}, 50 rep)</button>`}
      </div>

      <h3>⚖️ Market AMM Exchange <small>(x·y = k · 5% fee · Pool: ${poolStr})</small></h3>
      ${mkt ? `
        <div class="row">
          <select id="sw-give">${opt(swapGive)}</select>
          <input id="sw-amt" type="number" min="1" max="10000" value="${swapAmt}" style="width:76px">
          <span>→</span>
          <select id="sw-want">${opt(swapWant)}</select>
          <span id="sw-q" style="color:#ffe082;font-weight:bold">= +${quote}</span>
          ${nearMkt ? `<button id="do-swap">Swap</button>` : `<button id="walk-mkt">Walk to Market</button>`}
        </div>` : `<p><small>Build a Market (Level 2 Village) to unlock the on-chain AMM exchange.</small></p>`}

      <h3>${RES_ICON[R.GOLD]} HEARTH Token Bank & Permanent Upgrades</h3>
      <div class="row">
        ${extraPlots < EXPAND_COSTS.length ? `<button id="exp-farm">🌱 +2 Max Plots (${EXPAND_COSTS[extraPlots]}${RES_ICON[R.GOLD]})</button>` : `<span class="ok">🌱 Max plots (${maxPlots()})</span>`}
        ${extraEnergy < ENERGY_COSTS.length ? `<button id="up-en">⚡ +1 Daily Energy (${ENERGY_COSTS[extraEnergy]}${RES_ICON[R.GOLD]})</button>` : `<span class="ok">⚡ Max energy (${RULES.maxEnergy}/day)</span>`}
        ${LIVE ? `<button id="buy-hearth">💎 Buy 50 HEARTH (1 GNOT)</button>` : ""}
      </div>

      ${bankHtml()}

      ${m ? `<h3>🧭 Seasonal Wandering Merchant <small>at (${m[0]}, ${m[1]})</small></h3>
        <div class="row">
          <span class="val" style="width:auto">Deal: ${m[3]} ${RES_ICON[m[2]]} ${RES_NAMES[m[2]]} → <b>+${m[4]} ${RES_ICON[R.GOLD]}</b> + 15 rep</span>
          ${nearMerch ? `<button id="do-merch">Trade</button>` : !ISLE ? `<button id="walk-merch">Walk to (${m[0]},${m[1]})</button>` : `<small>Sail to valley first</small>`}
        </div>` : ""}

      <div class="actions"><button id="cancel">Close</button></div>`);

    $("#cancel").onclick = closeModal;
    $("#feed10").onclick = () => { if (run("feed", 10)) openTown(); };
    $("#feedall").onclick = () => { if (run("feed", 9999)) openTown(); };
    const sf = $("#start-fest");
    if (sf) sf.onclick = () => { if (run("startFestival")) openTown(); };

    const updateQuote = () => {
      swapGive = Number($("#sw-give").value);
      swapWant = Number($("#sw-want").value);
      swapAmt = Math.max(1, Number($("#sw-amt").value) || 1);
      const q = swapQuote(swapGive, swapWant, swapAmt);
      $("#sw-q").textContent = swapGive === swapWant ? "pick 2 diff" : "= +" + q;
    };
    if ($("#sw-give")) {
      $("#sw-give").onchange = updateQuote;
      $("#sw-want").onchange = updateQuote;
      $("#sw-amt").oninput = updateQuote;
    }
    if ($("#do-swap")) $("#do-swap").onclick = () => { if (run("swap", swapGive, swapWant, swapAmt)) openTown("market"); };
    if ($("#walk-mkt")) $("#walk-mkt").onclick = () => { closeModal(); if (ISLE) { toast("Sail to the valley first (H).", true); return; } walkTo(mkt.x, mkt.y); toast("Walking to the Market…"); };
    if ($("#exp-farm")) $("#exp-farm").onclick = () => { if (run("expandFarm")) openTown(); };
    if ($("#up-en")) $("#up-en").onclick = () => { if (run("upgradeEnergy")) openTown(); };
    if ($("#buy-hearth")) $("#buy-hearth").onclick = () => { window.HSChain.buyToken(1); };
    bankWire(() => openTown());
    if ($("#do-merch")) $("#do-merch").onclick = () => { if (run("visitMerchant")) openTown(); };
    if ($("#walk-merch")) $("#walk-merch").onclick = () => { closeModal(); walkTo(m[0], m[1]); toast("Walking to the Wandering Merchant at (" + m[0] + "," + m[1] + ")…"); };
    void focusTab;
  }

  // ------------------------------------------------------------ Daily Tavern Order Modal
  async function openTavern() {
    if (!S.player) return;
    const o = await tavernOrder(dayOf(Date.now()));
    const near = !ISLE && countNear(K.TAVERN, Math.round(S.player.px), Math.round(S.player.py), 3) > 0;
    const tav = S.buildings.find((b) => b.kind === K.TAVERN);
    openModal(`<h2>🍺 Daily Tavern Order</h2>
      <p>The first 3 villagers each day to deliver the innkeeper's order win HEARTH gold and +20 reputation.</p>
      <div class="sign-plaque">Wanted today: <b>${o.qtyA} ${RES_NAMES[o.resA]}</b> + <b>${o.qtyB} ${RES_NAMES[o.resB]}</b><br>Reward: <b>+${o.reward} gold</b> + 20 rep</div>
      <div class="actions">
        ${near ? `<button id="fill-ord">Deliver Order</button>` : tav && !ISLE ? `<button id="walk-tav">Walk to Tavern</button>` : ""}
        <button id="cancel">Close</button>
      </div>`);
    $("#cancel").onclick = closeModal;
    if ($("#fill-ord")) $("#fill-ord").onclick = () => { if (run("fillOrder")) closeModal(); };
    if ($("#walk-tav")) $("#walk-tav").onclick = () => { closeModal(); walkTo(tav.x, tav.y); toast("Walking to the Tavern…"); };
  }

  // ------------------------------------------------------------ House / Manor Modal
  function openHouse(b) {
    const parts = playerParts();
    const isManor = b.tier >= 1;
    openModal(`<h2>${isManor ? "🏰 Stone Manor" : "🏡 Village House"} #${b.id || "?"} <small>(${b.x},${b.y})</small></h2>
      <p>${isManor ? "This grand Stone Manor houses 8 villagers (+4 bonus population)." : "Provides +4 population. Upgrade it into a <b>Stone Manor</b> (+4 extra population & +60 rep) using crafted parts from the Crafting Table (<kbd>R</kbd>)."}</p>
      ${!isManor ? `<p>Cost: <b>6 planks</b> (you: ${parts[0]}), <b>6 bricks</b> (you: ${parts[1]}), <b>4 nails</b> (you: ${parts[2]}), <b>20 ${RES_ICON[R.GOLD]}</b></p>` : ""}
      <div class="actions">
        ${!isManor && b.id ? `<button id="up-manor">🏰 Upgrade to Stone Manor</button>` : ""}
        <button id="open-craft">⚒️ Crafting Table</button>
        <button id="cancel">Close</button>
      </div>`);
    $("#cancel").onclick = closeModal;
    if ($("#open-craft")) $("#open-craft").onclick = openCraft;
    if ($("#up-manor")) $("#up-manor").onclick = () => { if (run("upgradeHouse", b.id)) closeModal(); };
  }

  // ------------------------------------------------------------ Enhance Site Modal with 2x Crafted Parts Delivery!
  const baseOpenSite = openSite;
  openSite = function (site) {
    baseOpenSite(site);
    const parts = playerParts();
    if (!parts.some((v) => v > 0)) return;
    const acts = document.querySelector("#modal .actions");
    if (!acts) return;
    const box = document.createElement("div");
    box.style.marginTop = "10px";
    const needW = site.need[R.WOOD] - site.paid[R.WOOD];
    const needS = site.need[R.STONE] - site.paid[R.STONE];
    const btns = [];
    if (parts[0] > 0 && needW > 0) btns.push(`<button data-dp="0">Deliver Planks (${parts[0]} · 1→3 wood)</button>`);
    if (parts[1] > 0 && needS > 0) btns.push(`<button data-dp="1">🧱 Deliver Bricks (${parts[1]} · 1→3 stone)</button>`);
    if (parts[2] > 0 && (needS > 0 || needW > 0)) btns.push(`<button data-dp="2">🔩 Deliver Nails (${parts[2]} · 1→2 mat)</button>`);
    if (!btns.length) return;
    box.innerHTML = `<p style="margin-bottom:4px"><small><b>2× Efficiency Crafted Parts (+50% rep):</b></small></p><div class="row" style="flex-wrap:wrap">${btns.join("")}</div>`;
    acts.parentNode.insertBefore(box, acts);
    box.querySelectorAll("[data-dp]").forEach((b) => {
      b.onclick = () => {
        if (run("deliverPart", site.id, Number(b.dataset.dp), 999)) {
          if (S.sites.includes(site)) openSite(site); else closeModal();
        }
      };
    });
  };

  // ------------------------------------------------------------ Clickable Valley Buildings & Crop Fertilize
  const prevIntent = intentFor;
  intentFor = function (x, y) {
    const base = prevIntent(x, y);
    const mode = window.HSBlocks ? window.HSBlocks.activeMode() : null;
    if (mode !== null) return base;

    // Your own plots: offer Fertilize on watered growing crops
    const pl = plotAt(x, y);
    if (pl && S.home && S.home.plots.includes(pl)) {
      if (pl.crop >= 0 && Date.now() < pl.readyAt && pl.watered && !pl.fertilized) {
        return { label: "✨ Fertilize " + D.crops[pl.crop].name + " (" + FERTILIZE_COST + " gold, -60% time)", reach: RULES.buildReach, go: () => run("fertilize", x, y) };
      }
      return base;
    }

    // Valley: clickable Merchant camp & interactive Buildings
    if (!ISLE) {
      const m = S.town && S.town.merchant;
      if (m && x === m[0] && y === m[1]) {
        return { label: "🧭 Wandering Merchant (" + m[3] + " " + RES_NAMES[m[2]] + " → +" + m[4] + " gold)", reach: 2, go: () => run("visitMerchant") };
      }
      const b = buildingAt(x, y);
      if (b) {
        if (b.kind === K.HOUSE) return { label: (b.tier >= 1 ? "🏰 Stone Manor" : "🏡 House · click to upgrade"), reach: 99, go: () => openHouse(b) };
        if (b.kind === K.MARKET) return { label: "⚖️ Market AMM · click to swap resources", reach: 99, go: () => openTown("market") };
        if (b.kind === K.TAVERN) return { label: "🍺 Tavern · click for today's order", reach: 99, go: openTavern };
        if (b.kind === K.TOWNHALL || b.kind === K.CHAPEL || (b.kind === K.WELL && !thirsty())) return { label: "🏛️ " + D.kinds.names[b.kind] + " · click for Town Hall & Granary", reach: 99, go: () => openTown("granary") };
      }
    }
    return base;
  };

  // ------------------------------------------------------------ Live Collapsible Town Square Chat Feed
  let chatOpen = true;
  let lastChatSig = "";
  function renderChat(force) {
    const el = $("#chatbox");
    if (!el || !S.player) return;
    const msgs = S.chat || [];
    const sig = chatOpen + "|" + msgs.length + "|" + (msgs.length ? msgs[msgs.length - 1][1] : "");
    if (!force && sig === lastChatSig) return;
    lastChatSig = sig;
    const rows = msgs.slice(-6).map(([who, text]) => `<div class="cline"><b>${safe(who)}:</b> ${safe(text)}</div>`).join("") || `<div class="cline" style="opacity:.6">No messages yet. Press T to say hello!</div>`;
    el.innerHTML = `<div class="chead"><span>💬 Town Square</span><span><button id="chat-say" title="Say something (T)">Say</button><button id="chat-tog" title="Collapse/expand">${chatOpen ? "−" : "+"}</button></span></div>${chatOpen ? `<div class="clist">${rows}</div>` : ""}`;
    $("#chat-say").onclick = openChat;
    $("#chat-tog").onclick = () => { chatOpen = !chatOpen; renderChat(true); };
  }

  // ------------------------------------------------------------ Keys & HUD buttons
  addEventListener("keydown", (e) => {
    if (!S.player || !$("#modal").classList.contains("hidden") || /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === "r") openCraft();
    if (k === "m") openTown();
  });
  document.querySelectorAll("#bar button").forEach((b) => b.addEventListener("click", () => {
    if (b.dataset.act === "craft") openCraft();
    if (b.dataset.act === "town") openTown();
  }));
  setInterval(() => renderChat(false), 1200);
  setTimeout(() => renderChat(true), 250);

  window.HSPanels = { openCraft, openTown, openTavern, openHouse, renderChat };
})();
