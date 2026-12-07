// Ultra-Minimal Zero-Clutter HUD + Pure Visual Icon Inventory/Crafting Modal (E).
// Zero walls of text: 90%+ of the viewport stays pure pixel-art world.
import { T, IT, ITEM_SPEC, RECIPES, TRADE_PRICES, getItemURL, getCoinURL, bestArmor } from "./items.js";
import { SKIN_PAL, HAIR_PAL, CLOTH_PAL, activeItemId } from "./entities.js";
import { isMuted, toggleMute, playSfx } from "./sfx.js";

const $ = (s) => document.querySelector(s);
const esc = (s) => String(s || "").replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));

export class UI {
  constructor(hooks) {
    this.hooks = hooks; // { getState, onSelectSlot, onAssignSlot, onCraft, onTrade, onSay, onJoin, onSetLook, onToggleNight, onPlaceSign }
    this.lastHud = 0;
    this.labelUntil = 0;
    this.craftTab = 0; // 0=All/Hand+Bench, 1=Furnace, 2=Trade
    this.modalOpen = false;
    this.bindTopIcons();
  }

  bindTopIcons() {
    $("#ic-night").onclick = () => this.hooks.onToggleNight();
    $("#ic-bag").onclick = () => this.openBag();
    $("#ic-chat").onclick = () => this.openChat();
    $("#ic-top").onclick = () => this.openLeaders();
    $("#ic-look").onclick = () => this.openLook(false);
    const sfxBtn = $("#ic-sfx");
    sfxBtn.textContent = isMuted() ? "🔇" : "🔊";
    sfxBtn.onclick = () => { sfxBtn.textContent = toggleMute() ? "🔇" : "🔊"; };
    $("#modal").onclick = (e) => { if (e.target.id === "modal" && this.hooks.getState().ready) this.closeModal(); };
  }

  openModal(html) {
    $("#modal-body").innerHTML = html;
    $("#modal").classList.remove("hidden");
    this.modalOpen = true;
  }
  closeModal() {
    $("#modal").classList.add("hidden");
    this.modalOpen = false;
  }

  toast(msg, bad = false) {
    const el = document.createElement("div");
    el.textContent = msg;
    if (bad) el.className = "bad";
    const box = $("#toasts");
    box.prepend(el);
    setTimeout(() => el.remove(), 2600);
    while (box.children.length > 2) box.lastChild.remove();
  }

  flashSlotLabel() { this.labelUntil = performance.now() + 2000; }

  updateHUD(force = false) {
    const now = performance.now();
    if (!force && now - this.lastHud < 110) return;
    this.lastHud = now;
    const { player, night, chainStatus } = this.hooks.getState();
    if (!player) return;

    // Top-left: crisp Hearts + Hunger + HEARTH Coin + tiny Sync dot
    let hearts = "";
    for (let i = 0; i < 10; i++) {
      const full = player.hp >= (i + 1) * 2;
      const half = !full && player.hp === i * 2 + 1;
      hearts += `<i class="ht${full ? " on" : half ? " hf" : ""}">${full || half ? "♥" : "♡"}</i>`;
    }
    let food = "";
    for (let i = 0; i < 10; i++) {
      const full = player.hunger >= (i + 1) * 2;
      food += `<i class="fd${full ? " on" : ""}">●</i>`;
    }
    const arm = bestArmor(player.bag);
    const armBadge = arm.tier ? `<span class="arm">${arm.tier === 2 ? "🛡️★" : "🛡️"}</span>` : "";
    const dot = chainStatus.state === "ok" ? "ok" : chainStatus.state === "saving" ? "save" : "demo";
    $("#vitals").innerHTML =
      `<div class="vrow"><span class="hearts">${hearts}</span>${armBadge}</div>` +
      `<div class="vrow"><span class="hunger">${food}</span><span class="coin"><img src="${getCoinURL()}" width="14" height="14" alt="">${player.hearth}</span><span class="sync ${dot}" title="${esc(chainStatus.text)}">● ${esc(chainStatus.text)}</span></div>`;

    $("#ic-night").textContent = night ? "🌙" : "☀️";

    // Subtle fading selected item label right above hotbar
    const heldId = activeItemId(player);
    const lbl = $("#slot-label");
    if (heldId && now < this.labelUntil) {
      lbl.textContent = ITEM_SPEC[heldId]?.name || "";
      lbl.classList.remove("hidden");
    } else {
      lbl.classList.add("hidden");
    }

    this.renderHotbar(player);
  }

  renderHotbar(player) {
    const hb = $("#hotbar");
    const sig = player.slot + "|" + player.hotbar.map((id) => id + ":" + (player.bag[id] || 0)).join(",");
    if (hb.dataset.sig === sig) return;
    hb.dataset.sig = sig;
    hb.innerHTML = player.hotbar.map((id, i) => {
      const qty = id ? (player.bag[id] || 0) : 0;
      const on = i === player.slot ? " on" : "";
      const img = qty > 0 ? `<img src="${getItemURL(id)}" width="28" height="28" alt="">` : "";
      const cnt = qty > 1 ? `<span class="cnt">${qty}</span>` : "";
      const tip = qty > 0 ? ITEM_SPEC[id]?.name || "" : `Slot ${i + 1}`;
      return `<button class="slot${on}" data-slot="${i}" title="${esc(tip)} [${i + 1}]"><span class="num">${i + 1}</span>${img}${cnt}</button>`;
    }).join("");
    hb.querySelectorAll("[data-slot]").forEach((b) => {
      b.onclick = () => this.hooks.onSelectSlot(Number(b.dataset.slot));
    });
  }

  // ---- Pure Visual Icon Inventory + Crafting / Smelting / Trade Modal (E)
  openBag(forceTab) {
    if (forceTab !== undefined) this.craftTab = forceTab;
    const { player, world } = this.hooks.getState();
    const nearBench = world.nearStation(player.x, player.y, T.WORKBENCH, 4.5);
    const nearFurn = world.nearStation(player.x, player.y, T.FURNACE, 4.5);

    const bagIds = Object.keys(player.bag).map(Number).filter((id) => player.bag[id] > 0).sort((a, b) => a - b);
    const bagHtml = bagIds.map((id) => {
      const q = player.bag[id];
      const inBar = player.hotbar.includes(id);
      const name = ITEM_SPEC[id]?.name || "Item";
      return `<button class="inv-cell${inBar ? " eq" : ""}" data-bid="${id}" title="${esc(name)} (click to equip in slot ${player.slot + 1})"><img src="${getItemURL(id)}" width="28" height="28" alt=""><span class="cnt">${q > 1 ? q : ""}</span></button>`;
    }).join("") || `<div class="empty-bag">Empty</div>`;

    let rightHtml = "";
    if (this.craftTab === 2) {
      // Visual Trade Grid: Item -> HEARTH Coins
      const items = Object.entries(TRADE_PRICES).map(([k, price]) => {
        const id = Number(k);
        const have = player.bag[id] || 0;
        return `<button class="rcp${have > 0 ? " can" : ""}" data-tr="${id}" ${have > 0 ? "" : "disabled"} title="Sell ${esc(ITEM_SPEC[id]?.name)} for ${price} HEARTH">
          <span class="r-in"><img src="${getItemURL(id)}" width="24" height="24" alt=""><small>×1</small></span>
          <span class="r-arr">→</span>
          <span class="r-out"><img src="${getCoinURL()}" width="22" height="22" alt=""><b>+${price}</b></span>
        </button>`;
      }).join("");
      rightHtml = `<div class="rcp-grid">${items}</div>`;
    } else {
      const wantedStations = this.craftTab === 1 ? [2] : [0, 1];
      const cards = RECIPES.map((r, idx) => ({ r, idx })).filter(({ r }) => wantedStations.includes(r.st)).map(({ r, idx }) => {
        const stationOk = r.st === 0 || (r.st === 1 && nearBench) || (r.st === 2 && nearFurn);
        const has1 = (player.bag[r.in1] || 0) >= r.q1;
        const has2 = !r.in2 || (player.bag[r.in2] || 0) >= r.q2;
        const can = stationOk && has1 && has2;
        const outName = ITEM_SPEC[r.out]?.name || "";
        const lock = !stationOk ? `<span class="lock" title="Stand near ${r.st === 1 ? "Workbench" : "Furnace"}">🔒</span>` : "";
        return `<button class="rcp${can ? " can" : ""}" data-rcp="${idx}" ${can ? "" : "disabled"} title="${esc(outName)}">
          ${lock}
          <span class="r-in">
            <img src="${getItemURL(r.in1)}" width="22" height="22" alt=""><small>${r.q1}</small>
            ${r.in2 ? `<img src="${getItemURL(r.in2)}" width="22" height="22" alt=""><small>${r.q2}</small>` : ""}
          </span>
          <span class="r-arr">→</span>
          <span class="r-out"><img src="${getItemURL(r.out)}" width="26" height="26" alt=""><b>${r.qty > 1 ? "×" + r.qty : ""}</b></span>
        </button>`;
      }).join("");
      rightHtml = `<div class="rcp-grid">${cards}</div>`;
    }

    const tBtn = (i, label) => `<button class="tab${this.craftTab === i ? " on" : ""}" data-ctab="${i}">${label}</button>`;
    this.openModal(`
      <div class="bag-wrap">
        <div class="bag-col">
          <div class="bhead"><span>🎒 Bag</span><small>Slot ${player.slot + 1}</small></div>
          <div class="inv-grid">${bagHtml}</div>
        </div>
        <div class="craft-col">
          <div class="bhead">
            <div class="tabs">${tBtn(0, "⚒️ Craft" + (nearBench ? " ✓" : ""))}${tBtn(1, "🔥 Smelt" + (nearFurn ? " ✓" : ""))}${tBtn(2, `<img src="${getCoinURL()}" width="12" height="12" style="vertical-align:-2px;image-rendering:pixelated"> Trade`)}</div>
            <button id="m-close" class="xbtn">✕</button>
          </div>
          ${rightHtml}
        </div>
      </div>`);

    $("#m-close").onclick = () => this.closeModal();
    document.querySelectorAll("[data-ctab]").forEach((b) => { b.onclick = () => this.openBag(Number(b.dataset.ctab)); });
    document.querySelectorAll("[data-bid]").forEach((b) => {
      b.onclick = () => {
        this.hooks.onAssignSlot(Number(b.dataset.bid));
        playSfx("pickup");
        this.openBag();
      };
    });
    document.querySelectorAll("[data-rcp]").forEach((b) => {
      b.onclick = () => {
        if (this.hooks.onCraft(Number(b.dataset.rcp))) this.openBag();
      };
    });
    document.querySelectorAll("[data-tr]").forEach((b) => {
      b.onclick = () => {
        if (this.hooks.onTrade(Number(b.dataset.tr))) this.openBag();
      };
    });
  }

  openChat() {
    const { chat } = this.hooks.getState();
    const rows = (chat || []).slice(-10).map(([who, txt]) => `<div class="chat-row"><b>${esc(who)}:</b> ${esc(txt)}</div>`).join("") || `<div class="chat-row dim">No messages yet.</div>`;
    this.openModal(`
      <div class="bhead"><span>💬 Chat</span><button id="m-close" class="xbtn">✕</button></div>
      <div class="chat-list">${rows}</div>
      <div class="row"><input id="say-in" type="text" maxlength="120" placeholder="Say something..." style="flex:1"><button id="say-go">Send</button></div>`);
    $("#m-close").onclick = () => this.closeModal();
    const go = () => {
      const v = $("#say-in").value.replace(/[^ -~]|[<>"\\`\[\]|]/g, "").trim();
      if (!v) return;
      this.hooks.onSay(v);
      this.closeModal();
    };
    $("#say-go").onclick = go;
    $("#say-in").onkeydown = (e) => { if (e.key === "Enter") go(); };
    setTimeout(() => $("#say-in")?.focus(), 30);
  }

  openLeaders() {
    const { leaders, teams, player } = this.hooks.getState();
    const rows = (leaders || []).map((l, i) => `<tr class="${l.name === player.name ? "me" : ""}"><td>${i + 1}</td><td>${l.ai ? "🤖 " : ""}${esc(l.name)}</td><td>${l.rep}</td><td>${l.blocks}</td><td>${l.slain}</td></tr>`).join("");
    const t = teams || { humans: [1, player.rep], ai: [0, 0] };
    this.openModal(`
      <div class="bhead"><span>🏆 Leaders</span><button id="m-close" class="xbtn">✕</button></div>
      <div class="vs"><span>🧑‍🌾 Humans ${t.humans[0]} · ${t.humans[1]} rep</span><span>🤖 AI ${t.ai[0]} · ${t.ai[1]} rep</span></div>
      <table class="board"><tr><th>#</th><th>Player</th><th>Rep</th><th>Blocks</th><th>Slain</th></tr>${rows}</table>`);
    $("#m-close").onclick = () => this.closeModal();
  }

  openSignRead(x, y, text) {
    this.openModal(`
      <div class="bhead"><span>🪧 Sign (${x},${y})</span><button id="m-close" class="xbtn">✕</button></div>
      <div class="sign-plaque">${esc(text || "...")}</div>`);
    $("#m-close").onclick = () => this.closeModal();
  }

  openSignWrite(x, y) {
    this.openModal(`
      <div class="bhead"><span>🪧 Write Sign</span><button id="m-close" class="xbtn">✕</button></div>
      <div class="row"><input id="sg-in" type="text" maxlength="48" placeholder="Welcome to my cabin!" style="flex:1"><button id="sg-go">Place</button></div>`);
    $("#m-close").onclick = () => this.closeModal();
    const go = () => {
      const v = $("#sg-in").value.replace(/[^ -~]|[<>"\\`\[\]|]/g, "").trim();
      if (!v) return;
      this.closeModal();
      this.hooks.onPlaceSign(x, y, v);
    };
    $("#sg-go").onclick = go;
    $("#sg-in").onkeydown = (e) => { if (e.key === "Enter") go(); };
    setTimeout(() => $("#sg-in")?.focus(), 30);
  }

  openLook(first) {
    const { player } = this.hooks.getState();
    const l = player ? { ...player.look } : { skin: 0, hair: 0, hairColor: 0, shirt: 0, pants: 5, hat: 0 };
    const fields = [["skin", 5], ["hair", 5], ["hairColor", 6], ["shirt", 8], ["pants", 8], ["hat", 3]];
    const rows = fields.map(([k]) => `<div class="row"><label>${k}</label><button data-lk="${k}" data-d="-1">◀</button><span id="lv-${k}" class="val"></span><button data-lk="${k}" data-d="1">▶</button></div>`).join("");
    this.openModal(`
      <div class="bhead"><span>${first ? "🏡 Hearthstead" : "👕 Look"}</span>${first ? "" : '<button id="m-close" class="xbtn">✕</button>'}</div>
      ${first ? '<div class="row"><label>Name</label><input id="nm-in" type="text" maxlength="16" placeholder="3-16 letters"></div>' : ""}
      ${rows}
      <div class="err" id="err"></div>
      <div class="actions"><button id="lk-ok">${first ? "Play ➜" : "Save"}</button></div>`);
    if ($("#m-close")) $("#m-close").onclick = () => this.closeModal();
    const labels = {
      skin: ["Fair", "Warm", "Tan", "Amber", "Deep"],
      hair: ["Short", "Long", "Classic", "Spiky", "Parted"],
      hairColor: ["Brown", "Black", "Blond", "Auburn", "Silver", "Chestnut"],
      shirt: ["Blue", "Red", "Green", "Violet", "Amber", "Navy", "Slate", "Gold"],
      pants: ["Blue", "Red", "Green", "Violet", "Amber", "Navy", "Slate", "Gold"],
      hat: ["None", "Straw Hat", "Explorer Cap"],
    };
    const paint = () => fields.forEach(([k]) => { $("#lv-" + k).textContent = labels[k][l[k] % labels[k].length]; });
    document.querySelectorAll("[data-lk]").forEach((b) => {
      b.onclick = () => {
        const k = b.dataset.lk, max = fields.find((f) => f[0] === k)[1];
        l[k] = (l[k] + Number(b.dataset.d) + max) % max;
        paint();
      };
    });
    $("#lk-ok").onclick = async () => {
      if (first) {
        const name = $("#nm-in").value.trim();
        if (!/^[A-Za-z0-9_-]{3,16}$/.test(name)) { $("#err").textContent = "3-16 letters, digits, _ or -."; return; }
        try { await this.hooks.onJoin(name, l); this.closeModal(); } catch (e) { $("#err").textContent = e.message || "Error"; }
      } else {
        this.hooks.onSetLook(l);
        this.closeModal();
      }
    };
    paint();
    if (first) setTimeout(() => $("#nm-in")?.focus(), 40);
  }
}
