// The body: strength, endurance and agility trained at the village yard, food
// with calories and protein, clothes and armour, and friendly sparring.
// The rules come from the realm (D.body); in demo mode they run here.
(() => {
  const B = D.body, NAMES = B.skills;
  const ICON = ["💪", "🏃", "🤸"], SLOT = ["head", "body", "feet"];
  const [YX, YY] = B.yard;
  const STATIONS = [
    { x: YX - 1, y: YY - 1, skill: 0, name: "Log press" },
    { x: YX + 1, y: YY - 1, skill: 1, name: "Stone sledge" },
    { x: YX - 1, y: YY + 1, skill: 2, name: "Balance beam" },
  ];
  const DUMMY = [YX + 1, YY + 1];
  STAMINA_COST.train = B.trainStamina;
  STAMINA_COST.spar = B.sparStamina;

  // reaching level L takes 15*L*(L-1) experience; there is no top level
  function level(xp) {
    if (xp <= 0) return 1;
    let lv = Math.floor((1 + Math.sqrt(1 + 4 * xp / 15)) / 2);
    while (15 * lv * (lv - 1) > xp) lv--;
    while (15 * (lv + 1) * lv <= xp) lv++;
    return lv;
  }
  // experience inside the current level, and what the next level needs
  function progress(xp) { const l = level(xp); return [xp - 15 * l * (l - 1), 30 * l]; }
  function me() {
    const p = S.player;
    if (!p.skills) p.skills = [0, 0, 0];
    if (!p.worn) p.worn = [0, 0, 0];
    if (p.gear == null) p.gear = 0;
    return p;
  }
  const lv = (s) => level(me().skills[s]);
  const today = () => dayOf(Date.now());
  const Cap = (s) => s[0].toUpperCase() + s.slice(1);
  // experience from training, work and fights; a new level is worth a cheer
  function gain(s, xp) {
    const p = me(), before = lv(s);
    p.skills[s] += xp;
    const after = lv(s);
    if (after > before) {
      p.rep = (p.rep || 0) + 3;
      setTimeout(() => toast(`${ICON[s]} ${Cap(NAMES[s])} reached level ${after}! Your stamina grows.`), 700);
      if (window.HSSfx) window.HSSfx.play("celebrate");
    }
  }
  // Work counts too: chopping and mining build strength, foraging agility, harvests endurance.
  for (const [name, s, xp] of [["chop", 0, 3], ["mine", 0, 4], ["forage", 2, 2], ["harvest", 1, 2]]) {
    const base = Actions[name];
    if (base) Actions[name] = function (...a) { const got = base.apply(this, a); gain(s, xp); return got; };
  }
  // A creature beaten: the bigger it was, the more you learn.
  function slay(kind) { gain(0, 4 + 3 * kind); gain(2, 3 + 2 * kind); }
  function fed() { const p = me(); return p.fedDay === today() ? [p.kcal || 0, p.protein || 0] : [0, 0]; }
  function addMeal(kcal, protein) {
    const p = me(), d = today();
    if (p.fedDay !== d) { p.fedDay = d; p.kcal = 0; p.protein = 0; }
    p.kcal += kcal; p.protein += protein;
  }
  const wornStat = (f, worn) => (worn || me().worn).reduce((n, w) => n + (w > 0 ? B.gear[w - 1][f] : 0), 0);
  const armor = () => wornStat("armor");
  const agility = () => lv(2) + wornStat("agi");
  const strPct = () => 100 + 3 * (lv(0) - 1);
  const totalLevel = () => lv(0) + lv(1) + lv(2);
  const capBonus = () => 4 * (totalLevel() - 3) + 6 * (lv(1) - 1) + wornStat("stamina");
  const hearts = () => 20 + 2 * (lv(1) - 1);
  const dmgBonus = () => Math.floor((lv(0) - 1) / 2);
  // dodging keeps growing but never reaches 60%; speed tops out at double
  const dodgePct = () => { const a = Math.max(0, agility()); return Math.round(60 * a / (a + 20)); };
  const speed = () => Math.min(2, 1 + 0.02 * Math.max(0, agility() - 1));
  const wellFed = () => fed()[1] >= B.dailyProtein;
  const atYard = (x, y) => Math.max(Math.abs(x - YX), Math.abs(y - YY)) <= B.yardReach;
  const meAtYard = () => atYard(Math.round(S.player.px), Math.round(S.player.py));
  const onYard = (x, y) => Math.abs(x - YX) <= 1 && Math.abs(y - YY) <= 1;

  // A blow from a creature: agility may dodge it, armour takes some off.
  function hurt(atk) {
    if (Math.random() * 100 < dodgePct()) return 0;
    return Math.max(1, atk - Math.floor(armor() / 2));
  }

  // ------------------------------------------------------------ what the camera shows while you train
  let pose = null;
  function startPose(kind, xp) {
    const now = performance.now();
    if (!pose) pose = { prev: scale };
    Object.assign(pose, { kind, t0: now, xp });
    scale = Math.min(9, Math.max(scale + 2, 6));
  }
  function tick() {
    if (pose && performance.now() - pose.t0 > 2600) { scale = pose.prev; pose = null; }
  }
  // How the player stands this frame while training, and what they hold.
  function poseOf(tMs) {
    tick();
    if (!pose) return null;
    const t = (performance.now() - pose.t0) / 1000, k = pose.kind;
    const out = { frame: 0, dy: 0, extra: null, kind: k };
    if (k === 0) { // lift a log over the head
      const up = Math.floor(t * 2.2) % 2;
      out.extra = (cx, Y, px) => {
        const y = Y + (up ? -3 : 3) * px;
        ctx.fillStyle = "#6b4426"; ctx.fillRect(cx - 9 * px, y, 18 * px, 3 * px);
        ctx.fillStyle = "#a87445"; ctx.fillRect(cx - 9 * px, y, 18 * px, px);
        ctx.fillStyle = "#d9b27a"; ctx.fillRect(cx - 10 * px, y, 2 * px, 3 * px); ctx.fillRect(cx + 8 * px, y, 2 * px, 3 * px);
      };
      out.dy = up ? 0 : -1;
    } else if (k === 1) { // drag the stone sledge, running in place
      out.frame = 1 + Math.floor(t * 9) % 2;
      out.dy = Math.floor(t * 9) % 2;
      out.extra = (cx, Y, px) => {
        if (Math.floor(t * 3) % 2) { ctx.fillStyle = "#9fd3ff"; ctx.fillRect(cx + 5 * px, Y + 3 * px, px, 2 * px); }
      };
    } else if (k === 2) { // hop along the beam
      out.dy = Math.round(Math.abs(Math.sin(t * 6)) * 6);
      out.frame = out.dy > 3 ? 2 : 0;
    } else { // spar: quick strikes
      out.frame = 1 + Math.floor(t * 6) % 2;
      out.extra = (cx, Y, px) => {
        if (Math.floor(t * 6) % 3 === 0) { ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = px; ctx.beginPath(); ctx.arc(cx + 4 * px, Y + 7 * px, 7 * px, -1.6, 0.2); ctx.stroke(); }
      };
    }
    // the experience rising over your head
    if (pose.xp) {
      const a = Math.max(0, 1 - t / 2.2), base = out.extra;
      out.extra = (cx, Y, px) => {
        if (base) base(cx, Y, px);
        ctx.globalAlpha = a; ctx.font = "bold " + 5 * px + "px monospace"; ctx.textAlign = "center";
        ctx.fillStyle = "#000"; ctx.fillText("+" + pose.xp + " XP", cx + px, Y - 7 * px - t * 6 * px + px);
        ctx.fillStyle = "#ffe082"; ctx.fillText("+" + pose.xp + " XP", cx, Y - 7 * px - t * 6 * px);
        ctx.globalAlpha = 1; ctx.textAlign = "left";
      };
    }
    return out;
  }

  // ------------------------------------------------------------ the yard on the map
  function drawFloor(x, y, X, Y, ts, px, night) {
    if (!onYard(x, y)) return;
    ctx.fillStyle = night ? "#6b5c40" : "#cdb27a"; ctx.fillRect(X, Y, ts, ts);
    ctx.fillStyle = night ? "#5a4d35" : "#b89a62";
    const h = (x * 7 + y * 13) % 5;
    for (let i = 0; i < 5; i++) ctx.fillRect(X + ((h + i * 3) % 14 + 1) * px, Y + ((h * 2 + i * 5) % 14 + 1) * px, px, px);
    // a rope border around the yard
    ctx.fillStyle = night ? "#7d6a4a" : "#e8d7a8";
    if (x === YX - 1) ctx.fillRect(X, Y, px, ts);
    if (x === YX + 1) ctx.fillRect(X + ts - px, Y, px, ts);
    if (y === YY - 1) ctx.fillRect(X, Y, ts, px);
    if (y === YY + 1) ctx.fillRect(X, Y + ts - px, ts, px);
  }
  function drawProp(x, y, night) {
    const lit = night ? 0.6 : 1, A = ISO.A;
    const st = STATIONS.find((s) => s.x === x && s.y === y);
    if (st && st.skill === 0) { // log press: two posts and a log across
      isoBox(x + 0.15, y + 0.42, x + 0.27, y + 0.58, 0, A * 0.9, "#5d3a1e", lit);
      isoBox(x + 0.73, y + 0.42, x + 0.85, y + 0.58, 0, A * 0.9, "#5d3a1e", lit);
      isoBox(x + 0.08, y + 0.43, x + 0.92, y + 0.57, A * 0.72, A * 0.9, "#8a5a32", lit, mulHex("#c49a66", lit));
      isoBox(x + 0.35, y + 0.25, x + 0.5, y + 0.4, 0, A * 0.18, "#80868e", lit);
      isoBox(x + 0.55, y + 0.6, x + 0.7, y + 0.75, 0, A * 0.18, "#80868e", lit);
    } else if (st && st.skill === 1) { // a sledge loaded with stones
      isoBox(x + 0.2, y + 0.28, x + 0.8, y + 0.72, 0, A * 0.12, "#7a5230", lit);
      isoBox(x + 0.26, y + 0.34, x + 0.48, y + 0.56, A * 0.12, A * 0.36, "#9aa0a8", lit);
      isoBox(x + 0.52, y + 0.4, x + 0.74, y + 0.66, A * 0.12, A * 0.3, "#80868e", lit);
      isoBox(x + 0.4, y + 0.5, x + 0.58, y + 0.68, A * 0.3, A * 0.48, "#a3a9b0", lit);
    } else if (st && st.skill === 2) { // balance beam on two stumps
      isoBox(x + 0.08, y + 0.4, x + 0.24, y + 0.6, 0, A * 0.35, "#6b4426", lit, mulHex("#c49a66", lit));
      isoBox(x + 0.76, y + 0.4, x + 0.92, y + 0.6, 0, A * 0.35, "#6b4426", lit, mulHex("#c49a66", lit));
      isoBox(x + 0.04, y + 0.46, x + 0.96, y + 0.54, A * 0.35, A * 0.45, "#9c6b3f", lit);
    } else if (x === DUMMY[0] && y === DUMMY[1]) { // a straw sparring dummy
      isoBox(x + 0.46, y + 0.46, x + 0.54, y + 0.54, 0, A * 1.25, "#5d3a1e", lit);
      isoBox(x + 0.38, y + 0.4, x + 0.62, y + 0.6, A * 0.45, A * 1.05, "#d9b860", lit, mulHex("#e8cc7a", lit));
      isoBox(x + 0.18, y + 0.47, x + 0.82, y + 0.53, A * 0.85, A * 0.93, "#5d3a1e", lit);
      isoBox(x + 0.41, y + 0.42, x + 0.59, y + 0.58, A * 1.05, A * 1.35, "#e3c77a", lit);
    }
  }
  function intent(x, y) {
    if (!S.player || !onYard(x, y)) return null;
    const st = STATIONS.find((s) => s.x === x && s.y === y);
    if (st) {
      return { label: `${ICON[st.skill]} ${st.name}: train ${NAMES[st.skill]} (${B.trainStamina} stamina${wellFed() ? ", well fed ×2" : ""})`, reach: 1, go: () => run("train", st.skill) };
    }
    return { label: "🥋 Training yard: skills, gear, sparring", reach: 2, go: open };
  }

  // ------------------------------------------------------------ demo rules (the realm runs these on chain)
  function sparPower(skills, worn, roll) {
    const l = (s) => level(skills[s]);
    return 3 * l(0) + 2 * l(1) + 2 * (l(2) + wornStat("agi", worn)) + 2 * wornStat("armor", worn) + roll;
  }
  function npcSkills(name) { // demo villagers have trained a little
    let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return [h % 200, (h >> 8) % 200, (h >> 16) % 200];
  }
  const partners = () => S.npcs.filter((n) => !n.keeper && (n.at || "") === "" && (LIVE ? atYard(Math.round(n.px), Math.round(n.py)) : true));
  Object.assign(Actions, {
    train(s) {
      const now = Date.now();
      if (!meAtYard()) throw new Error("Go to the training yard (south of the well) to train.");
      spendEnergy(now, "train");
      const xp = B.trainXP * (wellFed() ? 2 : 1);
      gain(s, xp);
      startPose(s, xp);
      if (window.HSSfx) window.HSSfx.play("craft");
      return [];
    },
    eatProduce(c, n) {
      const is = S.home, crop = D.crops[c], nu = B.crops[c];
      if (!is || is.produce[c] < n) throw new Error("Your chest has only " + ((is && is.produce[c]) || 0) + " " + crop.name + ".");
      n = Math.min(n, Math.floor((B.fullKcal - fed()[0]) / nu[0]));
      if (n <= 0) throw new Error("You are full for today.");
      is.produce[c] -= n;
      addMeal(nu[0] * n, nu[1] * n);
      setStamina(energyLeft(Date.now()) + Math.floor(nu[0] * n / 40), Date.now());
      return [];
    },
    craftGear(g) {
      const p = me(), spec = B.gear[g];
      if (p.gear & (1 << g)) throw new Error("You already have a " + spec.name + ".");
      if (spec.cost.some((c, r) => p.res[r] < c) || (p.iron || 0) < spec.iron) throw new Error("A " + spec.name + " needs " + spec.cost.map((c, r) => c ? c + " " + RES_NAMES[r] : "").filter(Boolean).concat(spec.iron ? [spec.iron + " iron"] : []).join(", ") + ".");
      spec.cost.forEach((c, r) => { p.res[r] -= c; });
      p.iron -= spec.iron;
      p.gear |= 1 << g;
      if (!p.worn[spec.slot]) p.worn[spec.slot] = g + 1;
      return spec.cost.map((c, r) => [r, -c]).filter(([, c]) => c);
    },
    wear(g) {
      const p = me(), spec = B.gear[g];
      if (!(p.gear & (1 << g))) throw new Error("You have no " + spec.name + ".");
      const s = energyLeft(Date.now());
      p.worn[spec.slot] = p.worn[spec.slot] === g + 1 ? 0 : g + 1;
      setStamina(s, Date.now());
      return [];
    },
    spar(name) {
      const p = me(), now = Date.now(), o = S.npcs.find((n) => n.name === name);
      if (!o) throw new Error("Nobody called " + name + " is here.");
      if (!meAtYard()) throw new Error("Go to the training yard to spar.");
      const d = today();
      if (p.sparDay !== d) { p.sparDay = d; p.spars = 0; }
      if (p.spars >= B.maxSpars) throw new Error("You have sparred " + B.maxSpars + " times today. Rest.");
      spendEnergy(now, "spar");
      p.spars++;
      startPose(3, 0);
      if (LIVE) { toast("🥋 You square up to " + name + "…"); return []; } // the chain decides who wins
      o.px = YX + 1; o.py = YY; o.path = []; // they step into the ring
      const mine = sparPower(p.skills, p.worn, Math.floor(Math.random() * 21));
      const theirs = sparPower(npcSkills(name), [0, 0, 0], Math.floor(Math.random() * 21));
      const won = mine > theirs, xp = won ? 6 : 3;
      [0, 1, 2].forEach((s) => gain(s, xp));
      if (won) { p.rep += 3; p.sparWins = (p.sparWins || 0) + 1; }
      pose.xp = xp * 3;
      setTimeout(() => toast(won ? `🥋 You beat ${name}, ${mine} to ${theirs}! +${xp} XP in every skill.` : `🥋 ${name} won, ${theirs} to ${mine}. You still learned: +${xp} XP in every skill.`, !won), 1400);
      return [];
    },
  });

  // ------------------------------------------------------------ the Body panel
  const costText = (g) => g.cost.map((c, r) => c ? c + " " + RES_ICON[r] : "").filter(Boolean).join(" ") + (g.iron ? " " + g.iron + " iron" : "");
  const bar = (v, max, col) => `<span class="bbar"><i style="width:${Math.min(100, Math.round(100 * v / max))}%;background:${col}"></i></span>`;
  const effect = (s, l) => [
    `+${3 * (l - 1)}% wood and stone, +${Math.floor((l - 1) / 2)} sword damage`,
    `+${10 * (l - 1)} stamina, +${2 * (l - 1)} hearts`,
    `walk ${Math.min(100, 2 * (l - 1))}% faster, dodge ${Math.round(60 * l / (l + 20))}% of blows`,
  ][s];
  function open() {
    const p = me(), [kcal, protein] = fed(), here = meAtYard();
    const skills = [0, 1, 2].map((s) => {
      const l = lv(s), [x, need] = progress(p.skills[s]);
      return `<div class="skill"><b>${ICON[s]} ${NAMES[s]} ${l}</b>${bar(x, need, "#f2c14e")}<small>${x}/${need} XP to level ${l + 1}</small><small>${effect(s, l)}</small>
        <button data-train="${s}"${here ? "" : " disabled"}>Train · ${B.trainStamina}⚡</button></div>`;
    }).join("");
    const crops = D.crops.map((c, i) => `<tr><td>${c.name}</td><td>${B.crops[i][0]}</td><td>${B.crops[i][1]} g</td><td>${(S.home && S.home.produce[i]) || 0}</td><td><button data-eat="${i}"${S.home && S.home.produce[i] > 0 ? "" : " disabled"}>Eat 1</button></td></tr>`).join("");
    const gear = B.gear.map((g, i) => {
      const own = p.gear & (1 << i), on = p.worn[g.slot] === i + 1;
      const stats = [g.armor ? "🛡️ " + g.armor : "", g.agi ? "🤸 " + (g.agi > 0 ? "+" : "") + g.agi : "", g.stamina ? "⚡ +" + g.stamina : ""].filter(Boolean).join(" ");
      return `<tr><td>${g.name}</td><td>${SLOT[g.slot]}</td><td>${stats}</td><td>${own ? (on ? "worn" : "owned") : costText(g)}</td><td>${own ? `<button data-wear="${i}">${on ? "Take off" : "Wear"}</button>` : `<button data-craft="${i}">Craft</button>`}</td></tr>`;
    }).join("");
    const mates = partners().map((n) => `<button data-spar="${n.name}"${here ? "" : " disabled"}>🥋 ${n.name}</button>`).join(" ") || "<small>Nobody is at the yard right now.</small>";
    openModal(`<h2>💪 Body</h2>
      <p>Every level in any skill adds stamina; there is no top level. Work, fights and training all count: chopping and mining build strength, harvests endurance, foraging and fights agility.</p>
      <p>${here ? "You are at the training yard." : `Walk to the <b>training yard</b> south of the well (${YX}, ${YY}) to train and spar.`} Armour ${armor()} · dodge ${dodgePct()}% · hearts ${hearts()}</p>
      <div class="skills">${skills}</div>
      <h3>🍽️ Today</h3>
      <p>Calories ${kcal} / ${B.dailyKcal} kcal ${bar(kcal, B.dailyKcal, "#ff9800")}<br>Protein ${protein} / ${B.dailyProtein} g ${bar(protein, B.dailyProtein, "#e57373")}<br>
      <small>${wellFed() ? "✅ Well fed: training gives double XP today." : "Eat " + B.dailyProtein + " g of protein today and training counts double."} Nobody eats more than ${B.fullKcal} kcal a day.</small></p>
      <table class="btab"><tr><th>food</th><th>kcal</th><th>protein</th><th>in chest</th><th></th></tr>
      <tr><td>cooked food</td><td>${B.food[0]}</td><td>${B.food[1]} g</td><td>${p.res[R.FOOD]}</td><td></td></tr>${crops}</table>
      <h3>🧥 Clothes and armour</h3>
      <table class="btab"><tr><th>piece</th><th>slot</th><th>gives</th><th>cost</th><th></th></tr>${gear}</table>
      <h3>🥋 Spar</h3><p>A friendly bout at the yard: strength, endurance, agility and armour count, with some luck. Both learn; the winner earns respect. ${B.maxSpars} a day.</p><p>${mates}</p>
      <div class="actions"><button id="cancel">Close</button></div>`);
    $("#cancel").onclick = closeModal;
    const again = () => { if (!$("#modal").classList.contains("hidden")) open(); };
    document.querySelectorAll("[data-train]").forEach((b) => b.onclick = () => { closeModal(); run("train", Number(b.dataset.train)); });
    document.querySelectorAll("[data-eat]").forEach((b) => b.onclick = () => { if (run("eatProduce", Number(b.dataset.eat), 1)) again(); });
    document.querySelectorAll("[data-craft]").forEach((b) => b.onclick = () => { if (run("craftGear", Number(b.dataset.craft))) again(); });
    document.querySelectorAll("[data-wear]").forEach((b) => b.onclick = () => { if (run("wear", Number(b.dataset.wear))) again(); });
    document.querySelectorAll("[data-spar]").forEach((b) => b.onclick = () => { closeModal(); run("spar", b.dataset.spar); });
  }

  // How gear looks on a villager: colours for the shirt, boots and headwear.
  const BODY_COL = ["#e8dcc0", "#8a5a32", "#a7b0b8"];
  function dress(worn) {
    if (!worn || !(worn[0] || worn[1] || worn[2])) return null;
    const o = {};
    const body = worn[1] ? B.gear[worn[1] - 1].name : "", head = worn[0] ? B.gear[worn[0] - 1].name : "";
    if (body === "linen tunic") o.i = BODY_COL[0];
    if (body === "leather jerkin") o.i = BODY_COL[1];
    if (body === "iron mail") o.i = BODY_COL[2];
    if (worn[2]) o.boots = "#5d3a1e";
    if (head === "iron helm") { o.hat = 2; o.h = "#9aa3ab"; o.X = "#6d757d"; o.C = "#6d757d"; }
    if (head === "wool hood") { o.hat = 3; o.h = "#8d7b68"; o.X = "#6d5e4e"; o.C = "#6d5e4e"; }
    return o;
  }

  window.HSBody = { gain, slay, tick, open, intent, drawFloor, drawProp, pose: poseOf, hurt, hearts, dmgBonus, speed, strPct, capBonus, dress, onYard, level, yard: B.yard };
})();
