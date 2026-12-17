// Chain mode (?chain=local): the world comes from the realm's api/live, and
// actions are signed by a session key that lives in this browser. The
// player's wallet approves that key once (AuthorizeSession), so playing needs
// no wallet popups. game.js calls HSChain.start / send / join / setLook.
(() => {
  const params = new URLSearchParams(location.search);
  if (!params.has("chain")) return;

  const NETWORKS = {
    local: {
      name: "Local gnodev", chainId: "dev", rpc: "http://127.0.0.1:26657",
      // ?realm= only here: on public networks a link must never redirect GNOT to another realm.
      realm: params.get("realm") || "gno.land/r/test/hearthstead", gasWanted: 50000000, gasFee: 100000,
    },
    onyx: {
      // Testnet minimum is 1 ugnot per 1,000 gas, so 50M gas needs 50,000 ugnot; we pay 2x.
      name: "Onyx testnet", chainId: "onyx-1", rpc: "https://rpc.onyx.testnets.gno.land:443",
      realm: "gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v4/hearthstead", gasWanted: 50000000, gasFee: 100000,
      faucet: "https://faucet.gno.land", fund: 10000000, low: 3000000,
    },
    mainnet: {
      // Real GNOT. Each tx is simulated first and pays for the gas it uses
      // (actions use 10-21M gas at 1 ugnot per 1,000: about 0.015-0.025 GNOT).
      // gasWanted/gasFee are only the fallback when simulation cannot run.
      name: "Gno.land", chainId: "gnoland-1", rpc: "https://rpc.gno.land:443",
      realm: "gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead", gasWanted: 40000000, gasFee: 50000,
      fund: 5000000, low: 1500000,
    },
  };
  const NET = NETWORKS[params.get("chain")] || NETWORKS.local;
  const FAUCET_LINK = NET.faucet ? ` · 💧 <a href="${NET.faucet}" target="_blank" rel="noopener">${NET.name} faucet</a>` : "";
  const WALLET_LINKS = `<p class="wallet-links">👛 <a href="https://adena.app" target="_blank" rel="noopener">Adena wallet</a>${FAUCET_LINK} · ✉️ <a href="mailto:layer8labs8@gmail.com">Support</a></p>`;
  const SESSION_HOURS = 72;           // one approval lasts 3 days
  const SESSION_FUND = NET.fund || 10000000; // ugnot sent to the game key for fees and storage (a few hundred actions)
  const SESSION_LOW = NET.low || 3000000;     // top up below this
  const POLL_MS = 2500;
  const IDLE_REPORT_MS = 20000;
  const MAINNET_LANDS = 2;            // see landOpen()
  const KEEPERS_UNTIL = 8;            // real villagers in view before the Keepers step aside
  const KEEPERS = [
    { name: "Keeper Copper", x: 63, y: 64, look: { skin: 4, hair: 0, hairColor: 5, shirt: 6, pants: 2, hat: 0, gloves: 1, tool: 1 }, job: "wood" },
    { name: "Keeper Tin", x: 66, y: 65, look: { skin: 3, hair: 2, hairColor: 3, shirt: 2, pants: 4, hat: 3, gloves: 0, tool: 3 }, job: "farm" },
    { name: "Keeper Brass", x: 62, y: 67, look: { skin: 2, hair: 4, hairColor: 1, shirt: 4, pants: 6, hat: 1, gloves: 1, tool: 2 }, job: "stone" },
    { name: "Keeper Glass", x: 65, y: 67, look: { skin: 1, hair: 3, hairColor: 2, shirt: 7, pants: 1, hat: 2, gloves: 0, tool: 0 }, job: "wander" },
  ];
  const keeper = (k) => ({ name: k.name, keeper: true, job: k.job, px: k.x, py: k.y, path: [], look: { ...k.look }, worn: [0, 0, 0], next: Date.now() + 1500 + Math.random() * 3000, say: null });       // tell the chain where you stopped (each report is a paid tx)

  let provider, owner, sess, sessAddr, me = null;
  let queue = [], busy = false, reported = null, stillSince = 0, lastSessionCheck = 0;

  // ------------------------------------------------------------ messages
  const call = (func, args, coins) => ({ func, args: args.map(String), coins: coins || "" });
  const send = (to, ugnot) => ({ send: true, to, amount: ugnot + "ugnot" });
  function toProto(m, from) {
    if (m.send) return { type_url: "/bank.MsgSend", value: GnoLib.MsgSend.encode({ from_address: from, to_address: m.to, amount: m.amount }).finish() };
    return { type_url: "/vm.m_call", value: GnoLib.MsgCall.encode({ caller: from, send: m.coins || "", max_deposit: "", pkg_path: NET.realm, func: m.func, args: m.args }).finish() };
  }
  function toAdena(m, from) {
    if (m.send) return { type: "/bank.MsgSend", value: { from_address: from, to_address: m.to, amount: m.amount } };
    return { type: "/vm.m_call", value: { caller: from, send: m.coins || "", pkg_path: NET.realm, func: m.func, args: m.args } };
  }
  // The chain keeps the whole fee, even unused gas, so each tx is simulated
  // first and pays for the gas it really needs (about 0.015-0.025 GNOT on
  // mainnet). A tx the realm would refuse is not sent at all: no fee for it.
  async function signAndSend(wallet, from, msgs) {
    const build = (gas, fee) => ({ messages: msgs.map((m) => toProto(m, from)), fee: { gas_wanted: BigInt(gas), gas_fee: fee + "ugnot" }, memo: "", signatures: [] });
    let gas = NET.gasWanted, fee = NET.gasFee;
    try {
      const used = Number(await wallet.estimateGas(await wallet.signTransaction(build(gas, fee), GnoLib.decodeTxMessages)));
      if (used > 0) {
        gas = Math.ceil(used * 1.3);
        fee = Math.ceil(gas * 1.2 / 1000); // minimum price is 1 ugnot per 1,000 gas; 20% headroom
      }
    } catch (e) {
      // The chain answered and said no: do not send. Only a network failure falls back.
      if ((e && e.log) || (/panic|abort|error|insufficient/i.test(String((e && e.message) || e)) && !/fetch|network|timeout/i.test(String(e && e.message)))) throw e;
      // the simulation itself could not run: send with the safe default
    }
    const signed = await wallet.signTransaction(build(gas, fee), GnoLib.decodeTxMessages);
    return wallet.sendTransaction(signed, GnoLib.TransactionEndpoint.BROADCAST_TX_COMMIT);
  }
  // The realm's panic message, without the VM's stack trace.
  const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  function errText(e) {
    const log = String((e && (e.log || e.message)) || e);
    if (!(e && e.log) && /reject|denied|cancel/i.test(log)) return "You cancelled it in the wallet.";
    if (/insufficient (coins|funds)/i.test(log)) return "Not enough GNOT for this. Add a little to your wallet (or refund the game key) and try again.";
    const m = log.match(/panic: ([^\n]+)/) || log.match(/Data: [^\n]*?"([^"\n]{3,})"/) || log.match(/^([^\n]{3,200})/);
    return m ? m[1].replace(/\\n.*/, "").trim() : "The transaction failed.";
  }

  // ------------------------------------------------------------ helpers
  function loadScript(src) {
    return new Promise((ok, fail) => {
      const s = document.createElement("script");
      s.src = src; s.onload = ok; s.onerror = () => fail(new Error("could not load " + src));
      document.head.appendChild(s);
    });
  }
  const lookObj = (l) => ({ skin: l[0], hair: l[1], hairColor: l[2], shirt: l[3], pants: l[4], hat: l[5], gloves: l[6], tool: l[7] });
  const lookArgs = (l) => [l.skin, l.hair, l.hairColor, l.shirt, l.pants, l.hat, l.gloves, l.tool];
  function setMode(text) { const el = document.querySelector("#mode"); if (el) el.textContent = text; }
  function showMode() {
    if (!me) return;
    const el = document.querySelector("#mode");
    if (!el) return;
    const left = me.sessionUntil - Date.now();
    const days = Math.floor(left / 86400000), hours = Math.floor(left / 3600000) % 24;
    const text = me.agentLive
      ? "🤖 an AI agent is playing " + me.name + " · " + NET.name + " · " + (days ? days + "d " : "") + hours + "h left "
      : (busy || queue.length ? "⏳ saving · " : "✓ on chain · ") + NET.name + " · " + me.name + (left <= 0 ? " · no key " : me.session === sessAddr ? " · game key " + (days ? days + "d " : "") + hours + "h left" + (lastBalance !== null ? ", " + (lastBalance / 1e6).toFixed(2) + " GNOT " : " ") : " · game key is in another browser ");
    // Update in place: rebuilding the button on every poll would swallow clicks.
    if (!modeText || !el.contains(modeText)) { el.textContent = ""; modeText = document.createTextNode(""); el.appendChild(modeText); }
    if (modeText.nodeValue !== text) modeText.nodeValue = text;
    const canRevoke = left > 0 && me.session === sessAddr;
    if (canRevoke && !el.contains(revokeBtn)) {
      if (!revokeBtn) {
        revokeBtn = document.createElement("button");
        revokeBtn.className = "mini";
        revokeBtn.textContent = "end & refund";
        revokeBtn.title = "Ends this browser's game key and sends its leftover GNOT back to your wallet";
        revokeBtn.onclick = () => window.HSChain.revoke();
      }
      el.appendChild(revokeBtn);
    } else if (!canRevoke && revokeBtn) revokeBtn.remove();
    if (!takeBtn) {
      takeBtn = document.createElement("button");
      takeBtn.className = "mini";
      takeBtn.onclick = () => (me.agentLive ? askToStart() : window.HSChain.letAgent());
    }
    const label = me.agentLive ? "take back" : "🤖 let an AI play";
    if (takeBtn.textContent !== label) takeBtn.textContent = label;
    if (!el.contains(takeBtn)) el.appendChild(takeBtn);
  }
  let modeText = null, revokeBtn = null, takeBtn = null, lastTakeBack = 0;

  // The admin's announcement (or the pause notice), until the player closes it.
  function showAnnounce(text) {
    const el = document.querySelector("#announce");
    if (!el) return;
    const seen = localStorage.getItem("hs-announce-seen") === text;
    if (!text || seen) { el.classList.add("hidden"); return; }
    if (el.dataset.text !== text) {
      el.dataset.text = text;
      el.textContent = text + " ";
      const x = document.createElement("button");
      x.textContent = "✕";
      x.title = "Hide";
      x.onclick = () => { localStorage.setItem("hs-announce-seen", text); el.classList.add("hidden"); };
      el.appendChild(x);
    }
    el.classList.remove("hidden");
  }

  async function fetchLive() {
    // A hung RPC call must not stop updates for good.
    const out = await Promise.race([
      provider.getRenderOutput(NET.realm, "api/live/" + owner.address),
      new Promise((_, no) => setTimeout(() => no(new Error("the network is slow to answer")), 10000)),
    ]);
    return JSON.parse(out);
  }

  // Copy chain state into the game, unless our own actions are still on their
  // way (the optimistic local result is newer than the chain's).
  function apply(live, force) {
    if (!force && (busy || queue.length)) return;
    S.level = live.level;
    S.buildings = live.buildings.map(([id, kind, x, y, tier, ruin]) => ({ id, kind, x, y, tier: tier || 0, ruin: ruin || 0 }));
    S.sites = live.sites;
    if (live.story && window.HSStory) window.HSStory.sync(live.story);
    if (live.bank) S.bank = live.bank;
    if (live.chronicle) S.chronicle = live.chronicle;
    S.stumps = {}; for (const [x, y, u] of live.stumps) S.stumps[key(x, y)] = u;
    S.planted = {}; for (const [x, y] of live.planted || []) S.planted[key(x, y)] = true;
    S.mined = {}; for (const [x, y, u] of live.mined) S.mined[key(x, y)] = u;
    S.vblocks = live.vblocks || [];
    if (window.HSBlocks) window.HSBlocks.invalidate();
    if (live.deep) {
      S.deep = live.deep;
      if (window.HSDeep) window.HSDeep.onChainSync();
    }
    if (live.town) S.town = live.town;
    if (live.chat) {
      S.chat = live.chat;
      if (window.HSPanels) window.HSPanels.renderChat();
    }
    S.tasks = live.tasks || []; S.leaders = live.leaders || [];
    S.teams = live.teams || null; S.aiLeaders = live.aiLeaders || [];
    S.paused = !!live.paused;
    showAnnounce(live.paused ? "⏸ The village is paused by its admin while something is fixed. You can look around; actions wait." : live.announce ? "📣 " + live.announce : "");
    me = live.me || null;
    const old = new Map(S.npcs.map((n) => [n.name, n]));
    S.npcs = live.villagers.filter((v) => !me || v.name !== me.name).map((v) => {
      const n = old.get(v.name) || { name: v.name, px: v.x, py: v.y, path: [], next: 0 };
      n.goal = [v.x, v.y];
      if (n.at !== v.at) { n.px = v.x; n.py = v.y; n.path = []; } // they jumped somewhere
      n.at = v.at;
      n.look = lookObj(v.look);
      n.ai = !!v.ai;
      n.worn = v.worn || [0, 0, 0];
      if (v.say && (!n.say || n.say.text !== v.say)) n.say = { text: v.say, until: Date.now() + 6000 };
      return n;
    });
    // The Keepers, the village's copper helpers from the story, tend the square
    // while few people are around. They live only in this browser: they are not
    // villagers on chain, are never counted as players, and carry a ⚙️ tag.
    if (live.villagers.length < KEEPERS_UNTIL) S.npcs.push(...KEEPERS.map((k) => old.get(k.name) || keeper(k)));
    if (!me) return;
    const mine = live.villagers.find((v) => v.name === me.name);
    S.home = live.isle;
    S.land = live.land || [];
    S.farms = (live.farms || []).filter(([x, y]) => !S.home.plots.some((p) => p.x === x && p.y === y))
      .map(([x, y, crop, planted, readyAt, watered]) => ({ x, y, crop, planted, readyAt, watered }));
    if (!S.player) {
      S.player = { name: me.name, look: mine ? lookObj(mine.look) : { skin: 0, hair: 0, hairColor: 0, shirt: 0, pants: 5, hat: 0, gloves: 0, tool: 1 }, path: [], face: [0, 1] };
      document.querySelector("#hud").classList.remove("hidden");
      force = true;
    }
    if (me.agentLive && S.player && (S.at !== me.at || (me.at ? [me.ix, me.iy] : [me.x, me.y]).join() !== [S.player.px, S.player.py].join())) force = true; // watch the agent play
    if (!force && (S.at || "").toLowerCase() === me.at.toLowerCase()) S.at = me.at; // the chain spells names right
    // After a refused tx keep the player where they stand when the chain can
    // still reach it: the next action walks there (paced), with no jump back.
    const near = force === "soft" && S.at === me.at && !me.at && Math.max(Math.abs(Math.round(S.player.px) - me.x), Math.abs(Math.round(S.player.py) - me.y)) <= 120 && walkable(Math.round(S.player.px), Math.round(S.player.py));
    if (force && !near) {
      S.at = me.at;
      Object.assign(S.player, me.at ? { px: me.ix, py: me.iy } : { px: me.x, py: me.y }, { vx: me.x, vy: me.y, path: [] });
      setScene();
    }
    const sparsBefore = S.player.spars, winsBefore = S.player.sparWins;
    Object.assign(S.player, {
      res: me.res, iron: me.iron, rep: me.rep,
      parts: me.parts || [0, 0, 0], tools: me.tools || [0, 0, 0, 0],
      job: me.job || 0, jobEnd: me.jobEnd || 0,
      stamina: me.energy, staminaAt: Date.now(), sleptAt: me.sleptAt || 0, drankAt: me.drankAt || 0, saplings: me.saplings || 0,
      skills: me.skills || [0, 0, 0], kcal: me.kcal || 0, protein: me.protein || 0, fedDay: dayOf(Date.now()),
      gear: me.gear || 0, worn: me.worn || [0, 0, 0], spars: me.spars || 0, sparDay: dayOf(Date.now()), sparWins: me.sparWins || 0,
    });
    if (sparsBefore != null && (me.spars || 0) > sparsBefore) toast((me.sparWins || 0) > (winsBefore || 0) ? "🥋 You won the bout!" : "🥋 You lost the bout, but you learned from it.", (me.sparWins || 0) <= (winsBefore || 0));
    RULES.maxEnergy = me.maxEnergy;
    S.player.maxPlots = me.maxPlots;
    S.chest = { ready: me.chestReady, streak: me.chestStreak, last: me.lastChest };
    Object.assign(S.player, { taskGot: me.taskGot || [0, 0, 0], taskDone: me.taskDone || [false, false, false], ai: !!me.ai });
    if (me.agentLive) S.chest.ready = false; // the agent opens it
    setScene();
    if (S.at === me.at) reported = me.at ? [me.ix, me.iy] : [me.x, me.y];
  }

  let pollFails = 0;
  async function refresh(force) {
    try { apply(await fetchLive(), force); pollFails = 0; } catch (e) { pollFails++; setMode("⚠ cannot reach " + NET.name + ": " + errText(e)); return; }
    showMode();
  }

  // ------------------------------------------------------------ the game key
  async function loadSession(ownerAddr) {
    const k = "hs-session:" + NET.chainId + ":" + NET.realm + ":" + ownerAddr;
    let hex = localStorage.getItem(k);
    if (!hex || !/^[0-9a-f]{64}$/.test(hex)) {
      const b = crypto.getRandomValues(new Uint8Array(32));
      hex = [...b].map((v) => v.toString(16).padStart(2, "0")).join("");
      localStorage.setItem(k, hex);
    }
    const bytes = new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16)));
    sess = await GnoLib.GnoWallet.fromPrivateKey(bytes);
    sess.connect(provider);
    sessAddr = await sess.getAddress();
  }
  async function sessionBalance() {
    // A new key reads as 0; null means the network did not answer, so we never fund blindly.
    try { return Number(await sess.getBalance("ugnot")); } catch { return null; }
  }
  const sessionOk = (m) => m && m.session === sessAddr && m.sessionUntil - Date.now() > 3600000;
  const keyLow = (bal) => bal !== null && bal < 2 * NET.gasFee;
  // The game key only sends when the chain will accept it; failed txs still pay fees.
  const canSend = () => me && sessionOk(me) && !me.agentLive && !S.paused && !keyLow(lastBalance);
  let lastBalance = null, ownerBusy = false, slainToday = 0;
  const MOVES = new Set(["Walk", "GoHome", "Visit", "Join", "ClaimLand"]);
  // When our last move was committed: the next block is at least this late, so
  // the realm's walk budget is at least what we compute from it.
  let lastSent = 0, flushTimer = 0, softFails = 0, walkRetry = 0;
  const chebyshev = (a, b) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]));
  function walkWait(d) {
    if (d <= 2) return 0;
    if (d > 128) d = 128; // MaxWalk; longer trips are refused anyway
    const need = Math.ceil((d - 2) / 6) * 1000 + 400; // whole seconds, plus a little slack
    return Math.max(0, need - (Date.now() - lastSent));
  }

  // Messages that (re)authorize this browser's key and pay for its fees.
  async function grantMsgs() {
    const msgs = [call("AuthorizeSession", [sessAddr, SESSION_HOURS])];
    const bal = await sessionBalance();
    if (bal === null) throw new Error("The network did not answer. Try again in a moment.");
    if (bal < SESSION_LOW) msgs.push(send(sessAddr, SESSION_FUND));
    return msgs;
  }

  // ------------------------------------------------------------ the owner's wallet
  async function connectOwner() {
    const onLocalhost = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
    if (params.has("dev") && NET !== NETWORKS.mainnet && (params.get("chain") === "local" || onLocalhost)) {
      // Local testing only: client/dev-key.js (gitignored) holds a gnodev test
      // mnemonic, client/onyx-key.local.js (never committed) a testnet one.
      // ?dev=2, ?dev=3 ... are more players from the same mnemonic, funded by
      // the first one, so several tabs can play together.
      await loadScript(params.get("chain") === "local" ? "dev-key.js" : "onyx-key.local.js");
      const n = Math.max(1, Number(params.get("dev")) || 1);
      const w = await GnoLib.GnoWallet.fromMnemonic(window.HS_DEV_MNEMONIC, { accountIndex: n - 1 });
      w.connect(provider);
      const address = await w.getAddress();
      if (n > 1 && Number(await w.getBalance("ugnot").catch(() => 0)) < 10000000) {
        const bank = await GnoLib.GnoWallet.fromMnemonic(window.HS_DEV_MNEMONIC);
        bank.connect(provider);
        await signAndSend(bank, await bank.getAddress(), [send(address, 100000000)]);
      }
      return { address, kind: "dev key", sign: (msgs) => signAndSend(w, address, msgs) };
    }
    // The wallet extension can inject window.adena after the page has loaded.
    for (let i = 0; i < 30 && !window.adena; i++) await new Promise((r) => setTimeout(r, 100));
    if (!window.adena) {
      openModal(`<h2>👛 A Gno wallet is needed</h2><p>Install the <a href="https://adena.app" target="_blank" rel="noopener"><b>Adena</b></a> wallet extension to play on chain, ${NET.faucet ? `grab free testnet GNOT from the <a href="${NET.faucet}" target="_blank" rel="noopener">${NET.name} faucet</a>` : "add a little GNOT for network fees"}, then reload this page. Or try the game in demo mode first.</p>${WALLET_LINKS}<div class="actions"><a href="https://adena.app" target="_blank" rel="noopener"><button>Install Adena</button></a><a href="./"><button>Play the demo</button></a></div>`);
      throw new Error("no wallet");
    }
    await new Promise((ok) => {
      openModal(`<h2>🏡 Hearthstead on ${NET.name}</h2><p>Connect your <a href="https://adena.app" target="_blank" rel="noopener">Adena</a> wallet. You approve one transaction to start; after that the game plays without popups.</p>${WALLET_LINKS}<div class="actions"><a href="./"><button>Play the demo</button></a><button id="connect">Connect wallet</button></div>`);
      document.querySelector("#connect").onclick = ok;
    });
    await window.adena.AddEstablish("Hearthstead");
    let acc = await window.adena.GetAccount();
    if (acc.data && acc.data.chainId !== NET.chainId) {
      const sw = await window.adena.SwitchNetwork(NET.chainId);
      if (sw.status !== "success") {
        await window.adena.AddNetwork({ chainId: NET.chainId, chainName: NET.name, rpcUrl: NET.rpc });
        await window.adena.SwitchNetwork(NET.chainId);
      }
      acc = await window.adena.GetAccount();
    }
    if (!acc.data || !acc.data.address) throw new Error("wallet not connected");
    if (acc.data.chainId !== NET.chainId) throw new Error("Switch Adena to " + NET.name + " (" + NET.chainId + ") and reload.");
    const address = acc.data.address;
    closeModal();
    return {
      address, kind: "Adena",
      sign: async (msgs) => {
        const r = await window.adena.DoContract({ messages: msgs.map((m) => toAdena(m, address)), gasFee: NET.gasFee, gasWanted: NET.gasWanted, memo: "" });
        if (r.status !== "success") throw new Error((r.data && r.data.message) || r.message || "The wallet did not send it.");
        return r;
      },
    };
  }

  async function ownerSign(msgs, waitText) {
    // One wallet request at a time: a double click must never send GNOT twice.
    if (ownerBusy) throw new Error("Your wallet is already asking. Finish that first.");
    ownerBusy = true;
    document.querySelectorAll("#modal button").forEach((b) => { b.disabled = true; });
    try {
      setMode("✍ " + waitText);
      await owner.sign(msgs);
      if (msgs.some((m) => MOVES.has(m.func))) lastSent = Date.now();
    } finally {
      ownerBusy = false;
      document.querySelectorAll("#modal button").forEach((b) => { b.disabled = false; });
    }
    lastBalance = await sessionBalance();
    await refresh(true);
  }

  function askToStart() {
    if (me && me.agentLive) {
      openModal(`<h2>🎮 Take back control</h2><p>Approve one transaction to play <b>${me.name}</b> yourself again. Your AI agent's key stops working at once.</p><div class="err" id="err"></div><div class="actions"><button id="cancel">Cancel</button><button id="go">Approve</button></div>`);
      document.querySelector("#cancel").onclick = closeModal;
      document.querySelector("#go").onclick = async () => {
        try { await ownerSign(await grantMsgs(), "approve taking back control"); closeModal(); toast("You are playing again."); }
        catch (e) { document.querySelector("#err").textContent = errText(e); }
      };
      return;
    }
    openModal(`<h2>🔑 Start playing</h2><p>Approve one transaction in your wallet. It lets this browser play as <b>${me.name}</b> for ${SESSION_HOURS / 24} days without asking again, and tops up a game key in this browser with ${SESSION_FUND / 1e6} GNOT if it is low; the key pays the network fees (about 0.02 GNOT per action). Press <b>end &amp; refund</b> any time to get the rest back.</p><p>The game key cannot send your gold or items anywhere; only your own wallet can.</p>${WALLET_LINKS}<div class="err" id="err"></div><div class="actions"><button id="go">Approve</button></div>`);
    document.querySelector("#go").onclick = async () => {
      try { await ownerSign(await grantMsgs(), "approve the game key in your wallet"); closeModal(); toast("You are playing on chain. No more popups."); }
      catch (e) { document.querySelector("#err").textContent = errText(e); }
    };
  }

  // ------------------------------------------------------------ actions
  function toCall(name, args, got) {
    switch (name) {
      case "chop": return call("Chop", args);
      case "mine": return call("Mine", args);
      case "forage": return call("Forage", []);
      case "plant": return call("Plant", [D.crops[args[0]].name, args[1], args[2]]);
      case "buyPlot": return call("BuyPlot", args);
      case "plantTree": return call("PlantTree", args);
      case "train": return call("Train", [D.body.skills[args[0]]]);
      case "eatProduce": return call("EatProduce", [D.crops[args[0]].name, args[1]]);
      case "craftGear": return call("CraftGear", [D.body.gear[args[0]].name]);
      case "wear": return call("Wear", [D.body.gear[args[0]].name]);
      case "spar": return call("Spar", args);
      case "sell": return call("Sell", [D.crops[args[0]].name, got[0][1] / D.crops[args[0]].gold]);
      case "cook": return call("Cook", [D.crops[args[0]].name, got[0][1] / D.crops[args[0]].food]);
      case "upgradeDepot": return call("UpgradeDepot", []);
      case "goHome": return call("GoHome", []);
      case "sleep": return call("Sleep", []);
      case "drink": return call("Drink", []);
      case "eat": return call("Eat", [args[0]]);
      case "goValley": return call("GoValley", []);
      case "water": return call("Water", args);
      case "harvest": return call("Harvest", args);
      case "contribute": return call("Contribute", [args[0], RES_NAMES[args[1]], -got[0][1]]);
      case "propose": return call("Propose", [D.kinds.names[args[0]], args[1], args[2]]);
      case "placeBlock": return call("PlaceBlock", [D.blocks.kinds[args[0]].name, args[1], args[2]]);
      case "placeSign": return call("PlaceSign", [args[0], args[1], args[2]]);
      case "breakBlock": return call("BreakBlock", args);
      case "craft": return call("Craft", [D.craft.parts[args[0]], args[1]]);
      case "craftTool": return call("CraftTool", [D.craft.tools[args[0]]]);
      case "deliverPart": return call("DeliverPart", [args[0], D.craft.parts[args[1]], -got[0][1]]);
      case "upgradeHouse": return call("UpgradeHouse", [args[0]]);
      case "feed": return call("Feed", [-got[0][1]]);
      case "swap": return call("Swap", [RES_NAMES[args[0]], RES_NAMES[args[1]], args[2]]);
      case "startFestival": return call("StartFestival", []);
      case "fillOrder": return call("FillOrder", []);
      case "visitMerchant": return call("VisitMerchant", []);
      case "expandFarm": return call("ExpandFarm", []);
      case "upgradeEnergy": return call("UpgradeEnergy", []);
      case "fertilize": return call("Fertilize", [args[0], args[1]]);
      case "chooseFate": return call("ChooseFate", [args[0]]);
      case "deposit": return call("Deposit", [args[0]]);
      case "withdraw": return call("Withdraw", [args[0]]);
      case "borrow": return call("Borrow", [args[0]]);
      case "repay": return call("Repay", [args[0] || 0]);
      case "carve": return call("Carve", [args[0]]);
    }
    return null;
  }
  // Calls that don't need you standing anywhere in particular.
  const STAY_PUT = new Set(["Contribute", "SetLook", "Sell", "Cook", "UpgradeDepot", "GoValley", "Say", "ClaimTask", "Craft", "CraftTool", "DeliverPart", "UpgradeHouse", "Feed", "StartFestival", "ExpandFarm", "UpgradeEnergy", "DeepEdit", "DeepSlay", "ChooseFate", "Deposit", "Withdraw", "Borrow", "Repay", "Carve", "Eat", "EatProduce", "CraftGear", "Wear"]);
  // Where a call leaves you: at a camp (null:
  // unknown, so the next action reports where you are).
  const campOf = (name) => { const l = window.HSLand.camps().find((q) => q.owner.toLowerCase() === String(name).toLowerCase()); return l ? [l.x, l.y + 1] : null; };
  const ARRIVE = { GoHome: () => campOf(me.name), Visit: (args) => campOf(args && args[0]) };

  function enqueue(c, x, y, done) {
    const p = S.player;
    if (x === undefined) { x = Math.round(p.px); y = Math.round(p.py); }
    queue.push({ x, y, c, done });
    flush();
  }
  async function flush() {
    if (busy || !queue.length || !me) return;
    if (!canSend()) {
      queue = [];
      if (S.paused) toast("The village is paused by its admin. Try again soon.", true);
      else if (me.agentLive) window.HSChain.takeBack();
      else if (keyLow(lastBalance)) { toast("Your game key is out of GNOT for fees.", true); askToStart(); }
      else askToStart();
      await refresh(true);
      return;
    }
    // The realm lets a villager walk 2 tiles plus 6 per whole second since
    // their last move, timed by block. Sending a Walk too early fails the whole
    // batch and snaps the player back, so wait until it fits, and never put two
    // long walks in one tx (they share one block time).
    const batch = [];
    const msgs = [];
    let pos = reported, walked = false, wait = 0;
    while (queue.length) {
      const it = queue[0];
      if (!STAY_PUT.has(it.c.func) && (!pos || pos[0] !== it.x || pos[1] !== it.y)) {
        const d = pos ? chebyshev(pos, [it.x, it.y]) : 0;
        if (walked && d > 2) break; // next tx, after a pause
        if (!walked && (wait = walkWait(d)) > 0) break;
        msgs.push(call("Walk", [it.x, it.y]));
        pos = [it.x, it.y];
        walked = true;
      }
      batch.push(queue.shift());
      msgs.push(it.c);
      if (it.c.func in ARRIVE) pos = ARRIVE[it.c.func](it.c.args);
    }
    if (!batch.length) { clearTimeout(flushTimer); flushTimer = setTimeout(flush, wait || 500); return; }
    busy = true;
    showMode();
    let failed = false;
    try {
      if (msgs.length) await signAndSend(sess, sessAddr, msgs);
      walkRetry = 0;
      if (walked || msgs.some((m) => MOVES.has(m.func))) lastSent = Date.now();
      reported = pos;
    } catch (e) {
      // The chain times walks by its last block, which can lag a second or two
      // behind us. The refusal came from the free simulation, so just try the
      // same batch again shortly, without a jump back.
      if (/too far to walk so quickly/.test(String((e && (e.log || e.message)) || e)) && walkRetry < 12) {
        walkRetry++;
        queue.unshift(...batch);
        busy = false;
        clearTimeout(flushTimer); flushTimer = setTimeout(flush, 1200);
        return;
      }
      walkRetry = 0;
      failed = true;
      toast(errText(e), true);
    }
    busy = false;
    // a refusal that keeps coming back means our spot is wrong: then trust the chain
    softFails = failed ? softFails + 1 : 0;
    await refresh(failed && (softFails > 2 ? true : "soft"));
    slainToday = queue.filter((it) => it.c.func === "DeepSlay").length; // the rest are counted by the chain now
    if (!failed) batch.forEach((it) => it.done && it.done());
    flush();
  }

  // Report where the player stopped, so other players see them there.
  function idleReport() {
    const p = S.player;
    if (!p || !me || busy || queue.length || !canSend()) return;
    if (p.moving || (p.path && p.path.length)) { stillSince = 0; return; }
    const x = Math.round(p.px), y = Math.round(p.py);
    if (reported && reported[0] === x && reported[1] === y) return;
    if (!stillSince) { stillSince = performance.now(); return; }
    if (performance.now() - stillSince < IDLE_REPORT_MS) return;
    stillSince = 0;
    walkOnly(x, y);
  }
  async function walkOnly(x, y) {
    if (reported && walkWait(chebyshev(reported, [x, y])) > 0) return; // too soon: idleReport tries again
    busy = true;
    // On failure, do not retry this spot: every failed tx still pays a fee.
    // The next action walks again from wherever the chain says we are.
    try {
      await signAndSend(sess, sessAddr, [call("Walk", [x, y])]);
      lastSent = Date.now();
      reported = [x, y];
    } catch (e) {
      // too soon for the chain's clock: the free simulation said no, try again shortly
      if (/too far to walk so quickly/.test(String((e && (e.log || e.message)) || e))) stillSince = performance.now() - IDLE_REPORT_MS + 1500;
      else reported = [x, y]; // blocked: do not pay for the same refusal again
    }
    busy = false;
    flush();
  }

  async function poll() {
    // A hidden tab asks nothing; errors back off up to 20 s.
    if (document.hidden) { setTimeout(poll, POLL_MS); return; }
    if (!busy && !queue.length) await refresh(false);
    if (me && Date.now() - lastSessionCheck > 60000) {
      lastSessionCheck = Date.now();
      lastBalance = await sessionBalance();
      if (!me.agentLive && (!sessionOk(me) || keyLow(lastBalance)) && !ownerBusy && document.querySelector("#modal").classList.contains("hidden")) askToStart();
    }
    setTimeout(poll, POLL_MS * Math.min(8, 2 ** pollFails));
  }

  // ------------------------------------------------------------ public
  window.HSChain = {
    async start() {
      setMode("Connecting to " + NET.name + "…");
      try {
        await loadScript("vendor/gno.js");
        provider = await GnoLib.GnoJSONRPCProvider.create(NET.rpc);
        // Reading is free: show the real village behind the wallet screen.
        try {
          apply(JSON.parse(await provider.getRenderOutput(NET.realm, "api/live/none")), true); // the world, no player
          if (!S.player) scale = Math.max(scale, 5);
        } catch (e) { /* the wallet screen still works on an empty valley */ }
        owner = await connectOwner();
        await loadSession(owner.address);
        apply(await fetchLive(), true);
      } catch (e) {
        if (String(e.message) !== "no wallet") {
          setMode("⚠ " + errText(e));
          // Before joining the status bar is hidden, so say it where it can be seen.
          if (!me) {
            openModal(`<h2>⚠ Could not connect</h2><p>${esc(errText(e))}</p>${WALLET_LINKS}<div class="actions"><a href="./"><button>Play the demo</button></a><button id="retry">Try again</button></div>`);
            document.querySelector("#retry").onclick = () => location.reload();
          }
        }
        return;
      }
      if (!me) { setMode("Not in the village yet · " + NET.name); openCreator(true); }
      else if (me.agentLive) toast("🤖 Your AI agent is playing " + me.name + ". Press \"take back\" to play yourself.");
      else if (!sessionOk(me) || keyLow(lastBalance = await sessionBalance())) askToStart();
      else toast("Welcome back, " + me.name + "!");
      lastSessionCheck = Date.now();
      showMode();
      setInterval(idleReport, 500);
      poll();
    },
    fundGnot() { return SESSION_FUND / 1e6; },
    async join(name, look) {
      // Fancy wardrobe items are bought on chain later; arrive in plain clothes.
      const plain = { ...look };
      for (const slot of Object.keys(PREMIUM)) if (PREMIUM[slot][plain[slot]]) plain[slot] = 0;
      openModal(`<h2>✍ Approve in your wallet</h2><p>One approval: <b>${esc(name)}</b> joins the village and ${SESSION_FUND / 1e6} GNOT goes to this browser's game key for fees.</p>`);
      try {
        await ownerSign([call("Join", [name]), call("SetLook", lookArgs(plain)), ...(await grantMsgs())], "approve joining in your wallet");
        closeModal();
        toast("Welcome, " + name + "! Chop trees in the valley. Later press H to claim your own land" + (ISL.price ? " (" + ISL.price / 1e6 + " GNOT)" : "") + ".");
      } catch (e) {
        closeModal();
        openCreator(true, name, look);
        const err = document.querySelector("#err");
        if (err) err.textContent = errText(e);
      }
    },
    send(name, args, got) {
      const c = toCall(name, args, got);
      if (!c) return;
      enqueue(c);
    },
    async visit(name) {
      // Ask the realm first, so a wrong name does not cost a transaction.
      try {
        const v = JSON.parse(await provider.getRenderOutput(NET.realm, "api/v/" + name));
        if (v.error) { toast("No villager is called " + name + ".", true); return; }
        if (v.name) name = v.name;
      } catch { /* the chain will check it */ }
      enqueue(call("Visit", [name]));
      toast("Walking to " + name + "'s camp…");
    },
    // Claiming land pays 1 GNOT from your own wallet, so it is signed there.
    // The realm's whole-world map page (:world) breaks once a third piece of
    // land rises, so on mainnet the client stops offering land at two.
    landOpen() { return NET !== NETWORKS.mainnet || (S.land || []).length < MAINNET_LANDS; },
    async claimLand() {
      if (!this.landOpen()) { toast("New land is closed for now.", true); return; }
      try {
        await ownerSign([{ ...call("ClaimLand", []), coins: ISL.price + "ugnot" }], "approve claiming your land in your wallet");
        toast("🌊 Your land is rising from the sea…");
        setTimeout(() => refresh(true), 2500);
      } catch (e) { toast(errText(e), true); }
    },
    setLook(look) { enqueue(call("SetLook", lookArgs(look))); },
    say(text) { enqueue(call("Say", [text])); },
    claimTask(i, text) {
      S.player.taskDone[i] = true;
      enqueue(call("ClaimTask", [i]), undefined, undefined, () => { toast("📋 " + text + " done!"); celebrate(S.player.px, S.player.py); });
    },
    async revoke() {
      if (!me || busy) return;
      busy = true;
      setMode("⏳ revoking game key…");
      try {
        // Send what is left on the game key back to your wallet in the same tx.
        const left = (await sessionBalance()) - NET.gasFee - 10000;
        const msgs = [call("RevokeSession", [])];
        if (left > 0) msgs.push(send(owner.address, left));
        await signAndSend(sess, sessAddr, msgs);
        localStorage.removeItem("hs-session:" + NET.chainId + ":" + NET.realm + ":" + owner.address);
        await loadSession(owner.address);
        toast("Game key revoked on chain. Its leftover GNOT went back to your wallet.");
      } catch (e) {
        toast(errText(e), true);
      }
      busy = false;
      await refresh(true);
      if (me && !sessionOk(me)) askToStart();
    },
    agentPlaying() { return !!(me && me.agentLive); },
    // once per few seconds, so held keys do not stack popups
    takeBack() { if (Date.now() - lastTakeBack > 4000 && document.querySelector("#modal").classList.contains("hidden")) { lastTakeBack = Date.now(); askToStart(); } },
    paused() { return !!S.paused; },
    letAgent() {
      if (!me) return;
      openModal(`<h2>🤖 Let an AI play for you</h2>
        <p>An AI agent can farm, chop, build and do the daily tasks for <b>${me.name}</b> while you are away. It plays with its own key, which your wallet authorizes on chain. Like the game key, it cannot send your gold or items anywhere.</p>
        <p>Start an agent with <code>node tools/agent.mjs new</code> (see the README), then paste the address it prints.</p>
        <p><label>Agent address<br><input id="agent-addr" placeholder="g1…" spellcheck="false" style="width:100%"></label></p>
        <p><label>Play for <select id="agent-hours"><option value="24">1 day</option><option value="72" selected>3 days</option></select></label>
           <label> · send it <select id="agent-fund"><option value="5">5</option><option value="10" selected>10</option><option value="20">20</option></select> GNOT for fees</label></p>
        <p class="hint">Your villager gets a 🤖 mark on the leaderboard from now on. Press "take back" any time to play yourself again.</p>
        <div class="err" id="err"></div><div class="actions"><button id="cancel">Cancel</button><button id="go">Approve</button></div>`);
      document.querySelector("#cancel").onclick = closeModal;
      document.querySelector("#go").onclick = async () => {
        const addr = document.querySelector("#agent-addr").value.trim();
        const hours = Number(document.querySelector("#agent-hours").value);
        const fund = Number(document.querySelector("#agent-fund").value) * 1000000;
        if (!/^g1[02-9ac-hj-np-z]{38}$/.test(addr)) { document.querySelector("#err").textContent = "That is not a Gno address (g1…, 40 characters)."; return; }
        if (addr === owner.address || addr === sessAddr) { document.querySelector("#err").textContent = "Use the agent's own address, not yours."; return; }
        try {
          await ownerSign([call("AuthorizeAgent", [addr, hours]), send(addr, fund)], "approve the AI agent in your wallet");
          closeModal();
          toast("🤖 The agent may play now. Start it and watch it here.");
        } catch (e) { document.querySelector("#err").textContent = errText(e); }
      };
    },
    openChest() {
      S.chest.ready = false;
      toast("Opening your chest…");
      enqueue(call("OpenChest", []), undefined, undefined, () => showChest(me.chestStreak, me.lastChest));
    },
    deepEdit(editsStr) {
      if (!editsStr) return;
      enqueue(call("DeepEdit", [editsStr]));
    },
    // The player jumped (the village shortcut): tell the chain soon, not after 20 s.
    reportSoon() { stillSince = performance.now() - IDLE_REPORT_MS + 1000; },
    deepSlay(mobKind) {
      // The realm pays at most 15 bounties a day; past that DeepSlay fails and
      // would take the rest of its batch down with it.
      if (!me || (me.deepKills || 0) + slainToday >= 15) return;
      slainToday++;
      enqueue(call("DeepSlay", [mobKind]));
    },
    async buyToken(gnot) {
      if (!me) return;
      try {
        await ownerSign([call("BuyToken", [], Math.floor(gnot * 1000000) + "ugnot")], "approve buying HEARTH with GNOT");
        toast("🪙 Bought " + (gnot * 50) + " HEARTH!");
        closeModal();
      } catch (e) {
        toast(errText(e), true);
      }
    },
  };
})();
