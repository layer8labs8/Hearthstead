// Clean Gno.land v4 Chain Bridge (popup-free browser session key + batched WorldEdit).
// Only active when ?chain=onyx or ?chain=local is present; otherwise runs instant local Demo.

const params = new URLSearchParams(location.search);
export const LIVE = params.has("chain");

const NETWORKS = {
  local: {
    name: "Local gnodev", chainId: "dev", rpc: "http://127.0.0.1:26657",
    realm: params.get("realm") || "gno.land/r/test/hearthstead", gasWanted: 50000000, gasFee: 100000,
  },
  onyx: {
    name: "Onyx testnet", chainId: "onyx-1", rpc: "https://rpc.onyx.testnets.gno.land:443",
    realm: params.get("realm") || "gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v4/hearthstead", gasWanted: 50000000, gasFee: 100000,
  },
};
const NET = NETWORKS[params.get("chain")] || NETWORKS.onyx;
const SESSION_HOURS = 72;
const SESSION_FUND = 8000000;
const SESSION_LOW = 2000000;

let provider = null, owner = null, sess = null, sessAddr = "", me = null;
let queue = [], busy = false;
const pendingEdits = new Map(); // "layer,x,y" -> kind

const call = (func, args = [], coins = "") => ({ func, args: args.map(String), coins });
const sendCoins = (to, ugnot) => ({ send: true, to, amount: ugnot + "ugnot" });

function toProto(m, from) {
  const L = window.GnoLib;
  if (m.send) return { type_url: "/bank.MsgSend", value: L.MsgSend.encode({ from_address: from, to_address: m.to, amount: m.amount }).finish() };
  return { type_url: "/vm.m_call", value: L.MsgCall.encode({ caller: from, send: m.coins || "", max_deposit: "", pkg_path: NET.realm, func: m.func, args: m.args }).finish() };
}
function toAdena(m, from) {
  if (m.send) return { type: "/bank.MsgSend", value: { from_address: from, to_address: m.to, amount: m.amount } };
  return { type: "/vm.m_call", value: { caller: from, send: m.coins || "", pkg_path: NET.realm, func: m.func, args: m.args } };
}
async function signAndSend(wallet, from, msgs) {
  const L = window.GnoLib;
  const tx = { messages: msgs.map((m) => toProto(m, from)), fee: { gas_wanted: BigInt(NET.gasWanted), gas_fee: NET.gasFee + "ugnot" }, memo: "", signatures: [] };
  const signed = await wallet.signTransaction(tx, L.decodeTxMessages);
  return wallet.sendTransaction(signed, L.TransactionEndpoint.BROADCAST_TX_COMMIT);
}
function errText(e) {
  const s = String((e && (e.log || e.message)) || e);
  const m = s.match(/panic: ([^\n]+)/) || s.match(/Data: [^\n]*?"([^"\n]{3,})"/) || s.match(/^([^\n]{3,160})/);
  return m ? m[1].replace(/\\n.*/, "").trim() : "Transaction failed.";
}
function loadScript(src) {
  return new Promise((ok, fail) => {
    const s = document.createElement("script");
    s.src = src; s.onload = ok; s.onerror = () => fail(new Error("failed to load " + src));
    document.head.appendChild(s);
  });
}

async function loadSession(ownerAddr) {
  const L = window.GnoLib;
  const k = "hs-v4-sess:" + NET.chainId + ":" + NET.realm + ":" + ownerAddr;
  let hex = localStorage.getItem(k);
  if (!hex || !/^[0-9a-f]{64}$/.test(hex)) {
    hex = [...crypto.getRandomValues(new Uint8Array(32))].map((v) => v.toString(16).padStart(2, "0")).join("");
    localStorage.setItem(k, hex);
  }
  sess = await L.GnoWallet.fromPrivateKey(new Uint8Array(hex.match(/../g).map((h) => parseInt(h, 16))));
  sess.connect(provider);
  sessAddr = await sess.getAddress();
}
async function sessBal() { try { return Number(await sess.getBalance("ugnot")); } catch { return 0; } }
const sessionOk = (m) => m && m.session === sessAddr && m.sessionUntil - Date.now() > 3600000;

async function grantMsgs() {
  const msgs = [call("AuthorizeSession", [sessAddr, SESSION_HOURS])];
  if (await sessBal() < SESSION_LOW) msgs.push(sendCoins(sessAddr, SESSION_FUND));
  return msgs;
}

export class ChainBridge {
  constructor(hooks) {
    this.hooks = hooks; // { onLive(data, force), onStatus(state, text), openModal, closeModal, toast }
    this.lastMove = [0, 0];
  }

  status() {
    if (!LIVE) return { state: "demo", text: "Demo" };
    if (busy || queue.length || pendingEdits.size) return { state: "saving", text: "Saving..." };
    return { state: "ok", text: NET.name };
  }

  async connectOwner() {
    if (params.get("chain") === "local" && params.has("dev")) {
      await loadScript("dev-key.js");
      const n = Math.max(1, Number(params.get("dev")) || 1);
      const w = await window.GnoLib.GnoWallet.fromMnemonic(window.HS_DEV_MNEMONIC, { accountIndex: n - 1 });
      w.connect(provider);
      const address = await w.getAddress();
      return { address, sign: (msgs) => signAndSend(w, address, msgs) };
    }
    for (let i = 0; i < 25 && !window.adena; i++) await new Promise((r) => setTimeout(r, 100));
    if (!window.adena) {
      this.hooks.openModal(`<h2>Adena Wallet</h2><p>Install Adena to play on ${NET.name}, or play instant demo.</p><div class="actions"><a href="./"><button>Play Demo</button></a></div>`);
      throw new Error("no wallet");
    }
    await new Promise((ok) => {
      this.hooks.openModal(`<h2>Hearthstead · ${NET.name}</h2><p>Connect Adena once. After one approval, gameplay runs without popups.</p><div class="actions"><a href="./"><button>Demo</button></a><button id="c-go">Connect Adena</button></div>`);
      document.querySelector("#c-go").onclick = ok;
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
    const address = acc.data?.address;
    if (!address) throw new Error("wallet not connected");
    this.hooks.closeModal();
    return {
      address,
      sign: async (msgs) => {
        const r = await window.adena.DoContract({ messages: msgs.map((m) => toAdena(m, address)), gasFee: NET.gasFee, gasWanted: NET.gasWanted, memo: "" });
        if (r.status !== "success") throw new Error((r.data && r.data.message) || r.message || "Wallet rejected.");
        return r;
      },
    };
  }

  async fetchLive() {
    const out = await provider.getRenderOutput(NET.realm, "api/live/" + owner.address);
    const data = JSON.parse(out);
    if (data.v !== 4) throw new Error("Realm is not v4 yet — deploy v4 or play Demo.");
    return data;
  }

  async refresh(force = false) {
    try {
      const data = await this.fetchLive();
      me = data.me || null;
      if (force || (!busy && !queue.length && !pendingEdits.size)) this.hooks.onLive(data, force);
    } catch (e) {
      this.hooks.onStatus("err", errText(e));
    }
  }

  async start(openJoin) {
    if (!LIVE) return;
    try {
      await loadScript("vendor/gno.js");
      provider = await window.GnoLib.GnoJSONRPCProvider.create(NET.rpc);
      owner = await this.connectOwner();
      await loadSession(owner.address);
      const data = await this.fetchLive();
      me = data.me || null;
      this.hooks.onLive(data, true);
      if (!me) openJoin();
      else if (!sessionOk(me) || await sessBal() < 2 * NET.gasFee) this.askSession();
    } catch (e) {
      if (String(e.message) !== "no wallet") {
        this.hooks.openModal(`<h2>Connection</h2><p>${errText(e)}</p><div class="actions"><a href="./"><button>Play Demo</button></a></div>`);
      }
      return;
    }
    setInterval(() => this.flushEdits(), 3200);
    setInterval(() => this.refresh(false), 3000);
  }

  askSession() {
    this.hooks.openModal(`<h2>Enable Game Key</h2><p>Approve once in Adena for ${SESSION_HOURS / 24} days of popup-free play.</p><div class="err" id="err"></div><div class="actions"><button id="s-go">Approve</button></div>`);
    document.querySelector("#s-go").onclick = async () => {
      try {
        await owner.sign(await grantMsgs());
        this.hooks.closeModal();
        await this.refresh(true);
      } catch (e) { document.querySelector("#err").textContent = errText(e); }
    };
  }

  async join(name, look) {
    const msgs = [call("Join", [name]), call("SetLook", [look.skin, look.hair, look.hairColor, look.shirt, look.pants, look.hat]), ...(await grantMsgs())];
    await owner.sign(msgs);
    await this.refresh(true);
  }

  queueEdit(layer, x, y, kind) {
    if (!LIVE || !me) return;
    pendingEdits.set(`${layer},${x},${y}`, kind);
    if (pendingEdits.size >= 16) this.flushEdits();
  }

  flushEdits() {
    if (!LIVE || !me || !pendingEdits.size) return;
    const entries = [...pendingEdits.entries()].slice(0, 40);
    const str = entries.map(([k, v]) => `${k},${v}`).join(";");
    entries.forEach(([k]) => pendingEdits.delete(k));
    this.enqueue(call("WorldEdit", [str]));
  }

  enqueue(c) {
    if (!LIVE || !me) return;
    queue.push(c);
    this.flush();
  }

  async flush() {
    if (busy || !queue.length || !sess) return;
    busy = true;
    const batch = queue.splice(0);
    let failed = false;
    try {
      await signAndSend(sess, sessAddr, batch);
    } catch (e) {
      failed = true;
      this.hooks.toast(errText(e), true);
    }
    busy = false;
    await this.refresh(failed);
    if (queue.length) this.flush();
  }

  craft(recipeID, qty) { this.flushEdits(); this.enqueue(call("Craft", [recipeID, qty])); }
  placeSign(x, y, text) { this.flushEdits(); this.enqueue(call("PlaceSign", [x, y, text])); }
  slay(mobKind) { this.enqueue(call("Slay", [mobKind])); }
  eat(item) { this.enqueue(call("Eat", [item])); }
  trade(item, qty) { this.flushEdits(); this.enqueue(call("Trade", [item, qty])); }
  say(text) { this.enqueue(call("Say", [text])); }
  setLook(l) { this.enqueue(call("SetLook", [l.skin, l.hair, l.hairColor, l.shirt, l.pants, l.hat])); }
  reportPos(x, y) {
    if (!LIVE || !me || busy) return;
    if (Math.abs(x - this.lastMove[0]) + Math.abs(y - this.lastMove[1]) < 3) return;
    this.lastMove = [x, y];
    this.enqueue(call("Move", [x, y]));
  }
}
