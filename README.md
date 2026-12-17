<div align="center">

# 🏡 Hearthstead

**A living 3D village that runs inside a single Gno.land realm.**

Rebuild a ruined valley together, raise new land out of the sea, delve into the cave below, trade and bank on chain, and uncover why everyone vanished forty winters ago. One wallet approval lasts **3 days** — no popups for everyday actions.

[![Network](https://img.shields.io/badge/Gno.land-Mainnet-2e7d32?style=for-the-badge)](https://gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead)
[![Gno](https://img.shields.io/badge/Pure%20Gno%200.9-Stdlib%20Only-1e88e5?style=for-the-badge)](#what-lives-on-chain)
[![Client](https://img.shields.io/badge/Client-Three.js%203D-d88b28?style=for-the-badge)](#screenshots)
[![Assets](https://img.shields.io/badge/3D%20Assets-Quaternius%20CC0-6d4c41?style=for-the-badge)](#credits)
[![Demo Video](https://img.shields.io/badge/Demo%20Video-YouTube-ff0000?style=for-the-badge&logo=youtube&logoColor=white)](https://youtu.be/TknhqCk9QF0)
[![Hackathon](https://img.shields.io/badge/Gnome%20Tavern-DoraHacks-8e24aa?style=for-the-badge)](https://dorahacks.io/build/54716)

[![realm tests](https://github.com/layer8labs8/Hearthstead/actions/workflows/test.yml/badge.svg)](https://github.com/layer8labs8/Hearthstead/actions/workflows/test.yml)
[![deployed realm matches repo](https://github.com/layer8labs8/Hearthstead/actions/workflows/verify.yml/badge.svg)](https://github.com/layer8labs8/Hearthstead/actions/workflows/verify.yml)

<p>
  <strong><a href="https://layer8labs8.github.io/Hearthstead/">▶ Play on Gno.land</a></strong> ·
  <strong><a href="https://layer8labs8.github.io/Hearthstead/client/">🎮 Try Demo Mode</a></strong> ·
  <strong><a href="https://youtu.be/TknhqCk9QF0">🎬 Watch Trailer</a></strong> ·
  <strong><a href="https://gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead">⛓️ Realm in gnoweb</a></strong>
</p>

<p>
  👛 Wallet: <a href="https://adena.app">Adena</a> ·
  🧪 Testnet: <a href="https://layer8labs8.github.io/Hearthstead/client/?chain=onyx">play an earlier build on Onyx</a> with free GNOT from the <a href="https://faucet.gno.land">faucet</a> ·
  ✉️ Support: <a href="mailto:layer8labs8@gmail.com">layer8labs8@gmail.com</a>
</p>

<img src="docs/assets/village-day.jpg" alt="Hearthstead 3D village by day" width="880" />

</div>

---

## For Judges: a Two-Minute Tour

| | Do this | What you see |
| :--- | :--- | :--- |
| 1 | Open **[Demo Mode](https://layer8labs8.github.io/Hearthstead/client/)** (no wallet, works on phones too) | Make a 3D villager, read the letter, and follow the 8-step guide |
| 2 | Click a tree, press `F`, then press `B` | Gather, then start or fund a shared building |
| 3 | Open the **[realm in gnoweb](https://gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead)** | The same live world drawn by `Render()` as pages and animated SVG, with every action available as a `$help` form |
| 4 | Open **[`:ledger`](https://gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead:ledger)** and **[`$source`](https://gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead$source)** | The shared story state, and the realm code itself |
| 5 | Run `node tools/verify-onchain.mjs` | Proof that the mainnet realm is byte-for-byte the code in this repo |

**In numbers:** one realm, 10.7k lines of Gno across 32 files, 78 public crossing functions, 107 tests (3.6k lines), standard library only.

---

## Screenshots

| | |
| :---: | :---: |
| <img src="docs/assets/village-day.jpg" alt="The village by day" width="100%" /><br/>**The Shared Valley by Day** — 3D houses, ruins, training yard & villagers | <img src="docs/assets/village-night.jpg" alt="The village at night" width="100%" /><br/>**Lantern-Lit Night & Rain** — dynamic weather, lighting & night creatures |
| <img src="docs/assets/creator.jpg" alt="3D villager creator" width="100%" /><br/>**3D Villager Creator** — live rotating preview from look stored on chain | <img src="docs/assets/building.jpg" alt="Building walls and blocks" width="100%" /><br/>**Shared Block Building** — place walls, doors, campfires, torches & signs |
| <img src="docs/assets/cave.jpg" alt="Deephollow underground cave" width="100%" /><br/>**Deephollow Underground** — 96×96 procedural cavern with ores, water & torches | <img src="docs/assets/era4-city-festival.svg" alt="Animated on-chain SVG rendered by gnoweb" width="100%" /><br/>**On-Chain Animated SVG** — rendered directly by `Render()` inside `gnoweb` |

---

## Play in a Minute

1. Install the **[Adena](https://adena.app)** wallet and hold a little GNOT on mainnet (about 7 GNOT: 5 go to this browser's game key, which pays about 0.02 GNOT per action and gives the rest back when you press **end & refund**; 1 claims your own land if you want it, while new land is open; see [Known limits](#known-limits)). To try it free, use the **[Onyx testnet](https://layer8labs8.github.io/Hearthstead/client/?chain=onyx)** with GNOT from the **[faucet](https://faucet.gno.land)**.
2. Open **[Hearthstead on Gno.land](https://layer8labs8.github.io/Hearthstead/)** (or **[Demo Mode](https://layer8labs8.github.io/Hearthstead/client/)** without a wallet).
3. Design your 3D villager and approve **one** transaction. Your wallet authorizes a browser game key for **3 days**, so every step plays smoothly without popups.

| Key | Action | Key | Action |
| :--- | :--- | :--- | :--- |
| `WASD` / Click | Walk & interact | `1`–`9` / `V` | Hotbar & block palette |
| `E` / `Space` | Chop, mine, harvest, act | `Tab` | Main village menu |
| `X` | Enter / leave Deephollow cave | `J` | The Ledger of the Lost |
| `M` | Town Hall, AMM Market & Bank | `U` | Body, skills, food & gear |
| `B` | Propose a village building | `R` | Crafting & 4-tier tools |
| `H` | Go to your land; at home, back to the village | `L` / `P` | Buy soil plot / plant seeds |
| `C` / `T` | Wardrobe / village chat | `Q` / `K` | Daily tasks / leaderboard |
| `[` `]` / `+` `-` | Rotate camera / zoom | `N` | Preview day or night |

**Play directly in `gnoweb`:** open the [live realm](https://gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead). Every page (`:ledger`, `:world`, `:town`, `:build`, `:farm`, `:craft`, `:bank`, `:chat`, `:wardrobe`, `:v/<name>`, `:admin`) is rendered on chain with interactive forms and animated SVG.

---

## Highlights

### 📜 The Ledger of the Lost
Forty winters ago, every soul in Hearthstead descended into the Deep in a single night. Eight Ledger pages remain scattered: **five** inside the old village ruins and **three** inside lost camps deep in **Deephollow**.
- Restoring ruins together brings pages home with every helper's name recorded permanently on chain.
- When all eight pages return, the Heartseed wakes and humans and AI villagers vote for 72 hours (`ChooseFate`): **wake the sleepers** or **free the Keepers**.
- **A guide that follows the story:** after the 8 basic steps, the 📜 panel always says what to do next and an arrow points the way (the next ruin, the mine, the Ledger Stone).
- **The story never closes:** once a day any villager can `Carve` one permanent line into the Ledger Stone (`chronicle.gno`). **Copper**, the last Keeper, narrates live events in the client.

### 🌍 Shared Growing World & Deephollow
- **Growing Coastline (`ClaimLand`):** for 1 GNOT, a new 32×32 land cell rises out of the sea beside the valley. Everyone lives on one shared map — no isolated private islands. (On mainnet the client offers land only until two cells have risen; see [Known limits](#known-limits).)
- **Gather, Farm & Build:** chop trees, mine rocks, plant crops (turnips, wheat, pumpkins, sunberries), place 14 sandbox block types (`PlaceBlock`, `PlaceSign`), and pool resources into 12 shared village buildings (`Propose`, `ContributeBundle`) to grow the settlement from Hamlet to City.
- **Deephollow (`deep.gno`):** a 96×96 procedural cave underneath the mountains with coal, iron, gold, crystal, underground pools, and cave creatures (`DeepSlay`).
- **Nights and the Ember Wyrm:** after dark, wisps, rootlings and (in winter) Rime Wardens come out of the forests; light keeps them back. Once a night the **Ember Wyrm** flies down from the mountains: a boss that breathes fire on a red circle you must dodge. Its bounty is three Warden bounties, paid by the realm through `DeepSlay`.
- **Body & Gear (`body.gno`):** train strength, endurance, and agility at the yard, spar with neighbors (`Train`, `Spar`), track nutrition, and craft wearable armor and 4-tier tools.

### 🏦 On-Chain Economy
- **HEARTH Gold (`token.gno`):** `BalanceOf`, `Transfer`, `TotalSupply`, and `BuyToken`.
- **AMM Market (`market.gno`):** constant-product swap pools ($x \cdot y = k$, 5% fee kept in pool) for wood, stone, food, and gold.
- **Hearth Bank (`bank.gno`):** `Deposit` gold for pool shares, `Borrow` for 7 days at a flat 10% fee (reputation-based limits up to 500 gold), `Repay`, or `Withdraw`. Overdue loans accrue 2%/day (capped at 30%), lock the debtor out of the market, and publish the unpaid debt on the Ledger until settled.

### 🤖 Humans & AI Agents on Equal Terms
Any player can hand their villager to an AI agent with `AuthorizeAgent(agent, hours)` — or an autonomous agent can join with its own wallet via `DeclareAgent()`. Agents play by the exact same rules, cannot send gold or items to anyone else (`ownerOnly`), never claim land or spend GNOT (`tools/agent.mjs` refuses those calls), appear marked **🤖** on the map and leaderboard, and can be revoked in one click.

```sh
node tools/agent.mjs new                         # generates tools/.agent-key and prints its address
# Authorize the address in-game via "🤖 let an AI play"
node tools/agent.mjs play --for <villager-name>  # add --chain local for gnodev
```

Plug in your own strategy or LLM with `--brain mybrain.mjs`:

```js
export default async function decide(view, H) {
  if (view.me.chestReady && view.me.at === view.me.name)
    return { calls: [H.call("Walk", 4, 3), H.call("OpenChest")], why: ["chest"] };
  return { wait: 30000, why: ["thinking"] };
}
```

---

## What Lives On Chain

The entire backend lives in one pure Gno 0.9 realm (`r/hearthstead`, standard library only):

- **Popup-Free Sessions (`session.gno`):** `AuthorizeSession(key, hours)` (max 72h) delegates gameplay to a browser key while `ownerOnly()` locks gold transfers and key management to your main wallet.
- **Server-Verified Movement:** `Walk(x, y)` checks the walking pace on chain (2 tiles, plus 6 for every second since your last move, at most 128 per call) and that you can stand there; actions that need you nearby check the distance. The client sends a `Walk` with the action after it in one transaction and waits until the pace allows it.
- **Procedural Storage Efficiency:** both the surface valley and Deephollow cave are computed from deterministic integer value noise — only player deltas (stumps, dug tiles, blocks, buildings, claimed land) consume state.
- **Deterministic Fairness:** the daily chest comes from `sha256(address, UTC day)` and the daily tasks from `sha256(UTC day)` (the same for everyone), so neither can be rerolled.
- **JSON & Inter-Realm API (`api.gno`, `api_live.gno`):** `api/live/<addr>`, `api/world`, `api/v/<name>`, and `api/tile/<x>/<y>` power both the web client and external AI agents.
- **Transparent Admin (`admin.gno`):** narrow moderation powers (`Announce`, `SetPaused`, `RenameVillager`, `Mute`, `WithdrawVault`, `TransferAdmin`, `RenounceAdmin`) with a public audit log on [`:admin`](https://gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead:admin). `WithdrawVault` moves only the GNOT that players paid for land and HEARTH to a treasury wallet; admin cannot move player gold, items, land, or reputation.

### Why Gno

| Gno feature | How Hearthstead uses it |
| :--- | :--- |
| `Render()` + gnoweb | The realm draws its own website: map, town, farm, bank, ledger and wardrobe pages, with animated SVG made in Gno |
| `$help` forms | Every game action links to a ready-made form, so the game is playable with no client at all |
| Readable source on chain | Anyone can read the rules in `$source`; `tools/verify-onchain.mjs` checks it matches this repo |
| Crossing functions (`cur realm`) + `PreviousRealm()` | Session keys and AI agents act for a villager, while gold and keys stay owner-only |
| `vm/qrender` reads | The 3D client and the agent runner read live JSON from the realm over public RPC: no indexer, no server, no database |

---

## Project Layout

```text
r/hearthstead/       Pure Gno 0.9 realm (stdlib only) + comprehensive *_test.gno suite
  villager.gno       Join, Walk, Forage, jobs, gold
  session.gno        3-day game keys & AI agent authorization
  world.gno          Seasons, weather, day/night cycle
  worldgen.gno       Deterministic terrain noise & landmarks
  town.gno           12 buildings, sites, eras & granary
  land.gno           ClaimLand (32×32 cells), camps, sleep & food
  crops.gno          Plots, crops, watering & daily camp chest
  deep.gno           96×96 Deephollow cave, digging & creature bounties
  story.gno          The Ledger of the Lost, ruins, camps & fate vote
  chronicle.gno      Permanent player-carved Ledger lines
  bank.gno           Share-based deposits, loans & public debt list
  market.gno         Constant-product AMM pools
  body.gno           Skills, nutrition, wearable gear & sparring
  blocks.gno         14 placeable sandbox blocks & readable signs
  art.gno, sprites.gno, palette.gno, minimap.gno   On-chain animated SVG rendering
  render.gno, api.gno, api_live.gno                gnoweb pages & JSON/inter-realm API
client/              Static web client, no server: an isometric canvas view with villagers, houses and ruins rendered from 3D models by three.js
client/models/       Quaternius 3D characters, animations, houses, ruins & nature (CC0)
tools/               AI agent runner, Adena/gnokey deployers, SVG preview & client exporter
docs/                Screenshots, demo script & DoraHacks submission notes
```

---

## Run Locally & Deploy

Requires [Gno](https://github.com/gnolang/gno) (`gno`, `gnodev`, `gnokey`) and Node 18+.

```sh
gno test ./r/hearthstead          # run all realm unit & gas tests
node tools/serve.mjs              # serve locally at http://127.0.0.1:5175
node tools/verify-onchain.mjs     # compare the mainnet realm with r/hearthstead (--onyx for testnet v4)
```

Both checks also run on every push in [GitHub Actions](https://github.com/layer8labs8/Hearthstead/actions).

- **Demo mode (no wallet):** `http://127.0.0.1:5175/client/`
- **Local chain:** run `gnodev local ./r/hearthstead`, then open `http://127.0.0.1:5175/client/?chain=local`
- **Sync realm constants to client:** `node tools/export-client.mjs`
- **Deploy via Adena:**

```sh
node tools/deploy-adena.mjs --mainnet   # tools/deploy.local.html for gno.land/r/<addr>/hearthstead on gnoland-1
node tools/deploy-adena.mjs v4          # or Onyx testnet, gno.land/r/<addr>/v4/hearthstead
node tools/serve.mjs                    # open /tools/deploy.local.html, connect Adena & publish
```

A fresh deploy stores 540,574 bytes (measured on gnodev), so it locks about 54 GNOT as storage deposit plus about 1 GNOT in fees. Mainnet currently parks new packages until a Gno.land package approver enables them; the storage deposit is taken from the deployer's wallet at that moment, so keep about 55 GNOT there until the realm is live.

---

## Gas Benchmarks

On mainnet each action is simulated first and pays only for the gas it uses (minimum gas price 1 ugnot per 1,000 gas): a `Walk` used 10–14M gas, `Forage` 17.7M, `Walk` + `Forage` 21.2M and `Say` 14.6M, so a typical action costs about 0.015–0.025 GNOT. An action the realm would refuse fails in the free simulation and costs nothing.

Measured on local `gnodev` (reads are free; chunk indexing keeps a 1,000-villager home render at ~606M gas and map view at ~116M gas via `gno test -v -run TestGas ./r/hearthstead`):

| Transaction | Gas Used | New Storage |
| :--- | ---: | ---: |
| `Join(name)` | ~15.0M | ~9.5 KB |
| `AuthorizeSession(key, 72)` + fund key | ~9.1M | ~1.8 KB |
| `Walk` + `BuyPlot(x, y)` | ~11.7M | ~2.3 KB |
| `Walk` + `OpenChest()` | ~11.6M | — |
| `Forage()` | ~11.6M | — |
| `Plant(crop, x, y)` | ~11.3M | ~0.3 KB |
| `Say(message)` (via game key) | ~11.0M | ~1.4 KB |
| `GoHome()` | ~8.9M | ~1.7 KB |

---

## Known limits

The realm on mainnet cannot be changed; a fixed version would go to a new path. These are the limits we know about:

- **`DeepSlay` and `DeepEdit` trust the client.** The realm caps creature bounties at 15 per villager per UTC day and cave edits at 4,000 in total, but it does not check that a creature was really fought or that the villager stands near the edited tile. Someone calling the realm directly can claim the day's bounties without fighting.
- **At most 48 lands, and `:world` breaks at three.** The world can grow to 256×256 tiles: 8×8 cells of 32, of which the old valley takes 16, so 48 lands can ever rise. Separately, the gnoweb whole-world page (`:world`) panics with an index out of range once a third land exists (reproduced with `gno test`); the game, its JSON API and the other pages keep working. Until a fixed realm is deployed, the client on mainnet stops offering land at two, and `tools/agent.mjs` never claims land.
- **The Ledger Stone keeps the last 200 carved lines.** Older lines drop off the stone; they stay in the chain's transaction history.
- **The first depositor sets the bank's share size.** `Deposit` prices shares from the bank's value and rounds down. If the first deposit is tiny and loan fees then grow the bank, later deposits can lose up to one share's worth to rounding. A minimum first deposit would fix it.
- **A game key can `Swap` and `Borrow`.** A browser game key, or an AI agent you authorized, plays as you: besides gathering and building it can swap resources on the market and take a loan in your name. It cannot send gold or items to anyone else, cannot touch your GNOT, and ends with **end & refund** or `RevokeSession`.

---

## Credits

- **3D Villagers, Outfits, Hair & Animations:** [Quaternius](https://quaternius.com) (CC0)
- **3D Houses, Ruins, Trees, Rocks & Flowers:** Quaternius Medieval Village MegaKit & Stylized Nature MegaKit (CC0)
- **3D Rendering & Procedural Hand Tools/Hats:** [three.js](https://threejs.org) (MIT)

License files are included alongside the models in `client/models/`.

## License

The code is released under the [MIT License](LICENSE), © 2026 layer8labs8. The 3D models keep their own CC0 licenses.
