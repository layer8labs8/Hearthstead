// Copper, the last Keeper, tells the story as it happens. Copper kept the
// hearth alone for forty winters and is glad of the company. Lines come one
// at a time in the box above the Town Square chat; story beats are said once,
// everyday advice comes back now and then.
(() => {
  const SEEN = "hs-narrator-seen";
  const seen = new Set(JSON.parse(localStorage.getItem(SEEN) || "[]"));
  const once = (id) => { if (seen.has(id)) return false; seen.add(id); localStorage.setItem(SEEN, JSON.stringify([...seen])); return true; };

  const LINES = {
    arrive: "I am Copper. I kept the hearth for forty winters, waiting. You are the first to come over the pass in a long time.",
    ruins: "The village is in ruins. Every log and stone you bring to a building site is written in the Ledger, with your name beside it.",
    night: "Night. The lanterns the Frost lost are walking again. Stay near the fire, or carry a blade.",
    dawn: "Morning. The night things have gone back to the trees. The fields are wet with dew.",
    page: "Another page came home. I remember a little more of who I was.",
    seed: "All eight pages are home. The Heartseed is awake, and every one of you must choose. I will not choose for you.",
    debt: "Your loan is late. The Ledger has written your name. It does not forget, but it forgives once you pay.",
    deep: "This is Deephollow. They came down here with lanterns and bread, forty winters ago. Somewhere below are their camps.",
  };
  const AMBIENT = [
    "The stone in the square is the Ledger. Press J to read it.",
    "Once a day you may carve one line into the Ledger. That is how the story goes on after the last page.",
    "The Hearth Bank lends gold for a week. Pay it back on time and the town trusts you more.",
    "Below the valley is Deephollow. Three camps were left down there, and a page waits in each.",
    "Bram's mill stands on warm stone. I never learned why it hums.",
    "A hungry village works slowly. If you have food to spare, the granary takes it.",
    "Trees grow back. Plant a sapling where you cut one and the valley stays green.",
  ];

  const box = document.createElement("div");
  box.id = "narrator";
  box.className = "panel hidden";
  box.innerHTML = '<div class="n-face"><i></i><i></i></div><div class="n-body"><div class="n-name">Copper, the last Keeper</div><div class="n-text"></div></div>';
  const dock = document.getElementById("left-dock");
  if (dock) dock.insertBefore(box, dock.firstChild);
  const text = box.querySelector(".n-text");
  box.addEventListener("click", () => { hideAt = 0; });

  const queue = [];
  let shown = "", typed = 0, hideAt = 0, lastAmbient = Date.now(), ambientIx = Math.floor(Math.random() * AMBIENT.length);
  function say(line) { if (line && !queue.includes(line) && line !== shown) queue.push(line); }

  function tick() {
    const now = Date.now();
    if (shown && typed < shown.length) {
      typed = Math.min(shown.length, typed + 2);
      text.textContent = shown.slice(0, typed);
      return;
    }
    if (shown && now < hideAt) return;
    if (queue.length) {
      shown = queue.shift(); typed = 0;
      hideAt = now + 4000 + shown.length * 55;
      box.classList.remove("hidden");
      return;
    }
    if (shown) { shown = ""; box.classList.add("hidden"); }
  }
  setInterval(tick, 30);

  // watch the world for story beats
  let night = null, pages = -1;
  setInterval(() => {
    if (typeof S === "undefined" || !S || !S.player) return;
    const now = Date.now();
    if (once("arrive")) { say(LINES.arrive); say(LINES.ruins); }
    const n = typeof nightOverride !== "undefined" && nightOverride !== null ? nightOverride : typeof isNightNow === "function" && isNightNow();
    if (night !== null && n !== night) say(n ? LINES.night : LINES.dawn);
    night = n;
    const st = S.story;
    if (st && st.pages) {
      const back = st.pages.filter(Boolean).length;
      if (pages >= 0 && back > pages) say(LINES.page);
      if (st.seed && once("seed")) say(LINES.seed);
      pages = back;
    }
    if (S.bank && S.bank.due && now > S.bank.due && once("debt:" + S.bank.due)) say(LINES.debt);
    if (window.HSDeep && HSDeep.isActive() && once("deep")) say(LINES.deep);
    if (now - lastAmbient > 240000 && !queue.length && !shown) {
      lastAmbient = now;
      say(AMBIENT[ambientIx++ % AMBIENT.length]);
    }
  }, 1500);

  window.HSNarrator = { say };
})();
