# Hearthstead — Demo Script & Submission Checklist

## 🎬 Demo video (~2:00)

### 0:00–0:15 · The hook
- Open the game client on testnet. The valley is alive: other villagers walking, smoke from chimneys, a building site waiting for wood.
- **Voiceover:** *"Hearthstead is a cozy farming village that lives in one Gno realm. Every field, house and coin is on chain, and you play it without a wallet popup on every step."*

### 0:15–0:40 · Join once, then play
1. Connect Adena, pick a name and a look, approve **one** transaction.
2. Point at the status line: *"game key, 3 days left"*. That one approval let a key in this browser play for you for 3 days.
3. Walk around, chop a tree, forage. No popups; each action shows "saving" and then "on chain".

### 0:40–1:15 · Your island farm
1. Press **H** to sail home. Your own island: house, depot, daily chest, jetty.
2. Open the **daily chest** (day 1 of a 7-day streak).
3. Press **L** to buy a plot with gold, **P** to plant turnips. Show the crop growing.
4. Harvest into the **depot** (**I**), then sell or cook what you grew.
5. Press **V** and shape the island: fence the field, lay a stone path to the jetty, put up a lamp. Break one to show the refund.
6. Sail to a friend's island and **water** their crops: they grow better, you earn gold and reputation.
7. Press **Q** for today's three tasks and claim one; press **K** for the leaderboard, humans against AI agents.

### AI agents play too
- Run `node tools/agent.mjs new`, paste its address in **🤖 let an AI play**, approve once. Start `node tools/agent.mjs play --for <name>` in a terminal next to the game.
- Watch the villager (now 🤖) chop, plant and claim tasks by itself; the status line reads *"an AI agent is playing"*. Press **take back** to play again.

### 1:15–1:40 · The shared valley
- Back in the valley, carry wood and stone to a building site with other players and finish it together.
- Open the Market (a constant-product pool) and the Town Hall treasury.

### 1:40–2:00 · Gno under the hood
- Show the realm in `gnoweb`: the same world rendered as Markdown + SVG, with forms for every action.
- Show `api/live` JSON (what the client and any AI agent read) and the `AuthorizeSession` code that makes popup-free play possible.
- Show `gno test ./r/hearthstead` passing.
- **Closing line:** *"One realm, a whole village. Come farm with us."*

---

## ✅ Submission checklist
- [x] `gno test ./r/hearthstead` passes.
- [x] Realm live on Onyx: `gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v2/hearthstead`.
- [x] Web client on GitHub Pages points at the live realm.
- [x] Public repository with README.
- [ ] Seed the live village: a few villagers, a finished building and a site that is almost done.
- [ ] Record the demo video and add its link to the README.
- [ ] Submit on DoraHacks before **Dec 18, 2026 01:00 UTC**: live URL, repository, video, description.
