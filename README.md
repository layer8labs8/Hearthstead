# 🏡 Hearthstead

**A cozy farming village that lives in one Gno realm on [Gno.land](https://gno.land). All game state and rules are on chain; play it in `gnoweb` or in a small static browser client, with one wallet approval every 3 days.**

> Built for the **Gnome Tavern Hackathon (DoraHacks)** · Target: **Gno.land Onyx Testnet**

<p align="center">
  <img src="docs/assets/era4-city-festival.svg" alt="Hearthstead Era 4 Royal City during a Festival night with animated fireworks, auto-roads, chimney smoke, spinning windmill sails, and custom villagers" width="760" />
</p>

Every pixel above is rendered **on chain by Gno `Render()`** as animated SVG inside `gnoweb` Markdown. The realm imports only the Gno standard library. The optional browser client in `client/` is plain static files with no server: it reads the realm's `api/live` JSON and sends signed transactions.

---

## ✨ Why Hearthstead?

Most on-chain games either rely on a centralized backend or ask players to sign a transaction for every step. **Hearthstead** is engineered from the ground up for Gno.land's native strengths:

- **100% Pure Gno (`gno 0.9` stdlib only):** Complete game engine, procedural 128×128 world generator, constant-product Market AMM, animated pixel-art SVG renderer, inter-realm API, and JSON AI-agent endpoints in a single self-contained realm.
- **Zero-Storage 16,384-Tile World:** Terrain, rivers, forests, mountains, rare resource landmarks, seasonal weather, tavern orders, wandering merchant camps, and era-evolving village roads are all computed deterministically — **0 bytes of chain storage** until players actually build.
- **Playable in 60 Seconds (Hybrid Instant + Idle Loop):** New villagers start with **4 instant daily `Forage` actions** alongside deep 3–8h idle jobs, so both hackathon judges and daily players can gather, contribute, and complete buildings immediately.
- **Ultra-Low Crypto Transaction Fees:** Single-pass 3×3 neighborhood scanning (`scan3x3`), 16×16 spatial chunking, and batched actions (`ContributeBundle` up to **4× fewer txs**, `CollectAndStart` **2× fewer txs**) keep player fees tiny.
- **Composable & AI-Agent Ready (`gnomcp`):** Other Gno realms can embed live citizen portraits (`RenderAvatarSVG`, `RenderBadgeSVG`) and query town state; AI agents can read `api/world`, `api/v/<name>`, and `api/tile/<x>/<y>` JSON directly to play alongside humans.

---

## 🎨 Live On-Chain Pixel Art Showcase

All images below were generated straight from `r/hearthstead` unit tests (`TestPrintPreview`):

| Era 1 Hamlet (Summer Day) | Era 2 Village (Autumn Falling Leaves) |
| :---: | :---: |
| <img src="docs/assets/era1-hamlet.svg" alt="Era 1 Hamlet" width="380" /> | <img src="docs/assets/era2-autumn.svg" alt="Era 2 Autumn" width="380" /> |
| **Era 3 Town (Warm Night + Fireflies + Lantern Glow)** | **128×128 World Minimap (Landmarks + Merchant)** |
| <img src="docs/assets/era3-night-fireflies.svg" alt="Era 3 Night Fireflies" width="380" /> | <img src="docs/assets/world-minimap.svg" alt="World Minimap" width="260" /> |

<p align="center">
  <img src="docs/assets/wardrobe-showcase.svg" alt="Hearthstead Wardrobe Showcase" width="480" /><br/>
  <em>Visual Wardrobe Gallery (<code>:wardrobe</code>) — 7 hats, 5 hairstyles, 3 glove tiers, 5 tools, 8 cloth colours, 5 skin tones</em>
</p>

---

## ⚡ Judge Quickstart — Experience Hearthstead in 60 Seconds

**▶ Play now:** [layer8labs8.github.io/Hearthstead](https://layer8labs8.github.io/Hearthstead/) (Onyx, with the Adena wallet) · [demo without a wallet](https://layer8labs8.github.io/Hearthstead/client/)

**Live on the Onyx testnet (`onyx-1`):** [`gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v2/hearthstead`](https://onyx.testnets.gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v2/hearthstead)

1. **Open the realm in `gnoweb`** and explore the live animated map, `<gno-columns>` dashboard, `:world` minimap, `:wardrobe`, and `:town`.
2. **Arrive (`Join`):** Enter a 3–16 char name in the Home page `<gno-form exec="Join">`. You spawn in the habitable central valley around `(64, 64)` with `🪵30 🪨15 🌾30 🪙5` and **⚡ 4/4 instant daily Forage energy**.
3. **Visit your villager page (`:v/<yourname>`):**
   - Click **`[⚡ Forage now]`** for an immediate resource harvest (no 4h wait!).
   - Click a **1-click Smart Travel button** (`🌲 Forest`, `⛰️ Mountain`, `💧 Water`, `🛒 Merchant`) — no manual coordinate typing needed.
   - Start a long job (`StartJob`) or preview and equip outfits in **`:wardrobe`** (`Dress` / `SetLook`).
4. **Build together (`:build` / Home):**
   - Propose a building within 3 tiles (`Propose`), or contribute to any open site in **1 single low-fee transaction** via `ContributeBundle(site, wood, stone, food, gold)`.
   - Completed buildings immediately appear on the animated map, auto-generate era-styled paths/cobblestones, and carve their **Top 3 builders** permanently onto their plaque (`:b/<id>`).

---

## 🎮 Complete Gameplay Systems

### 1. World, Seasons & Rare Landmarks
- **128×128 deterministic island** generated via power-of-two integer value noise (`worldSeed = 20261218`) with a fertile starter valley surrounded by forests, rivers, beaches, meadows, and mountains.
- **4 Seasons (3 days each):** Summer farming `×1.25`, Winter farming `×0.50` / fishing `×0.75`, Autumn woodcutting `×1.25`, Spring quarrying `×1.25`.
- **Dynamic Weather & Day/Night:** Clear, rain, and winter snow from deterministic day hashes; lit windows, warm lantern halos, stars, moon, and spring/summer fireflies between 18:00 and 06:00 UTC.
- **Rare Landmarks (+30% yield within 1 tile):** **Ancient Oak** (forest), **Gold Vein** (mountain, also drops bonus gold on Forage & Quarrying!), **Fertile Glade** (meadow), **Rich Shoal** (water).

### 2. Interactive Gathering, Tree Chopping (`Chop`), Mining (`Mine`) & Jobs
- **Chop Real Trees (`Chop(x, y)`):** Fell any forest tree within 2 tiles directly into your inventory (`Wood`) — the tree visually turns into a **chopped stump → young sapling → full tree** over 2 hours!
- **Mine Mountains for Stone & Iron (`Mine(x, y)`):** Extract `Stone` and `Iron` ore (plus **+2 HEARTH** at rare Gold Veins!).
- **Instant `Forage()` + Deep Idle Jobs (`3h–8h`):** Daily energy (4/day, upgradeable to 6/day) powers instant `Forage`, `Chop`, and `Mine`; idle jobs scale with buildings, landmarks, seasons, festivals, and your **4-tier crafted tools**!

| Action / Job | Gives | Time | Base Yield | Boosted By |
|---|---|---:|---:|---|
| `Chop(x, y)` / `Mine(x, y)` | Wood / Stone + **Iron** | **Instant** | 8–10 + 3 ⚙️ | **Axe / Pickaxe Tier (+20%..+110%)**, Sawmill/Quarry, Landmarks |
| `Forage()` (4–6/day) | Context terrain / landmark | **Instant** | 5–8 | Local buildings + landmarks (+30%) + Festival (+25%) |
| `woodcutting` | Wood | 4h | 24 | **Axe Tier**, Sawmill (+25% each, max 2), Ancient Oak (+30%) |
| `quarrying` | Stone + **Iron** | 4h | 16 + 4 ⚙️ | **Pickaxe Tier**, Quarry (+25% each, max 2), Gold Vein (+30% & +2 🪙) |
| `farming` | Food | 4h | 30 | **Hoe Tier**, Fields (+10% max 4), Windmill (+25%), Fertile Glade (+30%) |
| `fishing` | Food | 3h | 20 | **Fishing Rod Tier**, Standing on Bridge (+25%), Rich Shoal (+30%) |
| `trading` | HEARTH | 8h | 6 | Market (+50%) |

### 3. Workshop Crafting, 4-Tier Functional Tools & Stone Manors (`:craft`)
- **Craft Building & Tool Parts (`Craft(part, batches)` in 1 low-fee tx):**
  - **🪵 Planks** (`3 Wood → 2 Planks`), **🧱 Bricks** (`3 Stone → 2 Bricks`), **🔩 Nails** (`2 Iron + 1 Wood → 4 Nails`).
- **4-Tier Functional Tools (`CraftTool`):** Upgrade your **Axe**, **Pickaxe**, **Hoe**, and **Fishing Rod** from **Wooden (+20%) → Stone (+45%) → Iron (+75%) → Golden (+110%)**. Your pixel-art avatar on the live map dynamically tints its tool blade to match your real tool tier!
- **Master Builder Efficiency (`DeliverPart` & `UpgradeHouse`):** Deliver crafted Planks/Bricks/Nails to sites for **2× material credit & +50% bonus reputation**, or upgrade any finished House into a grand **Stone Manor** (`+4 extra population`, `+60 rep`, Manor sprite on map!).

### 4. Native `HEARTH` Utility Token & Growth Bank (`:bank`)
- **GRC20-Compatible Pure-Gno Token:** `TokenName()` (`Hearthstead Coin`), `TokenSymbol()` (`HEARTH`), `TotalSupply()`, `BalanceOf(addr)`, `Transfer(to, amount)`, and `BuyToken()` (**Onyx Faucet GNOT → `HEARTH` at `1 GNOT = 50 HEARTH`**).
- **Real Spending & Growth Sinks (fees flow to Town Treasury):** `CraftTool`, `ExpandFarm` (8 → 12 island plots), `UpgradeEnergy` (4 → 6 daily instant actions), `Fertilize` (`-60%` crop grow time & `+35%` yield), `UpgradeHouse`, Wardrobe cosmetics, and 24h Town Festivals.

### 5. Island Farms (`:farm`): your own island, plots and a depot
The shared valley is for gathering and building together; farming happens at home. Every villager gets a private 14×10 island with a house, a depot and a jetty.
- **`GoHome` / `GoValley` / `Visit(name)`:** sail between the valley and islands. Chopping, mining, foraging, jobs and building only work in the valley.
- **`BuyPlot(x, y)`:** buy plots of soil with gold (3, 8, 15, 25... up to 8 plots, 12 with `ExpandFarm`) and lay them where you like on your island's grass. The gold goes to the Town Treasury.
- **`Plant` / `Water` / `Harvest` / `HarvestAll`:** sow **Turnips (10m)**, **Wheat (1h)**, **Pumpkins (3h)** or **Sunberries (6h)** on your plots. Harvests go into your depot as produce; watering, fertilizer, summer, festivals and a good hoe add one each.
- **Depot (`Sell`, `Cook`, `UpgradeDepot`):** sell produce for gold or cook it into food; upgrade the depot with wood and stone to store more (60 → 150 → 400 → 1000).
- **Daily chest (`OpenChest`):** once a UTC day, by your house: gold plus wood, stone, food or produce. Open it on consecutive days for a streak; every day gives more and day 7 is the big one. The gift comes from sha256(address, day), so it cannot be rerolled.
- **Cooperative watering:** sail to a friend's island and water their crops for **+2 🪙 & +8 rep** (4 rewarded waterings a day).

### Island blocks (`PlaceBlock` / `BreakBlock`)
Your island is a small sandbox. Press **V** in the client and place **fences, stone paths, stone walls, lamps, flowers and trees** anywhere on your grass or sand (up to 80 per island). Placing costs resources, breaking gives them all back, and solid blocks (fences, walls, lamps, trees) block walking for you and your visitors, on chain as well as on screen. Lamps glow at night.

### Daily tasks, beginner guide and leaderboard
- **Daily tasks (`ClaimTask(i)`):** three tasks a day, picked from sha256 of the UTC day, the same for everyone ("Chop 3 trees", "Water a friend's crop", "Sell 4 produce"...). Actions count toward them on chain; finish all three for a bonus.
- **Beginner guide:** the web client walks new players through eight steps (chop, forage, sail home, chest, plot, plant, tasks, build) with an arrow over the next target.
- **Leaderboard:** top villagers by reputation, with humans and AI agents counted side by side.

### 6. On-Chain Town Square Chat, Speech Bubbles & Direct Mail (`:chat`)
- **`Say(message)`:** Post in the live Town Square chat (ring-buffered to 24 messages for O(1) bounded storage, strictly sanitized against HTML/Markdown/SVG/JSON injection, 10s anti-spam cooldown) — and pop an **animated pixel speech bubble (`...`)** right above your villager on the map for 30 minutes!
- **`Whisper(toName, message)`:** Send direct mail to any villager's bounded 10-message mailbox (`:v/<name>`).
- **`SetMotto(motto)`:** Masons & Elders (200+ rep) can pin a live Town Motto banner on the Home page.

### 7. Cooperative Building & 4 Visual Eras
| Level | Era | Requirements | Visual Upgrade |
|---:|---|---|---|
| 1 | **Hamlet** | Start | Thatch roofs, dirt footpaths |
| 2 | **Village** | Pop ≥ 12 + Well | Terracotta red tile roofs, stone cobbles |
| 3 | **Town** | Pop ≥ 32 + Tavern + Market | Slate blue roofs, dressed stone plazas |
| 4 | **City** | Pop ≥ 60 + Town Hall | Royal indigo & **gold-trim** roofs, marble plazas |

12 buildable structures: **House**, **Field**, **Well**, **Sawmill**, **Quarry**, **Bridge**, **Windmill**, **Tavern**, **Market**, **Chapel**, **Town Hall**, **Statue**.

### 8. On-Chain Economy, Granary Reserve & Governance
- **Daily Granary & Reserve (`Feed`):** Town needs `population × 2` food/day. Surplus fills a bounded **Granary Reserve** (up to `max(2×need, 30)`) that automatically rescues the town on lean/winter days — eliminating infinite-gold overfeeding exploits while rewarding seasonal planning.
- **Market Constant-Product AMM (`Swap`):** Standing within 6 tiles of a Market unlocks `x · y = k` swaps (5% fee stays in pool). Mathematically zero-arbitrage (verified by 4-hop cycle tests) and never drains to zero.
- **P2P Cooperation (`Give`):** Send any resource directly to another villager by name.
- **Town Treasury, Festivals & Mason Grants (`StartFestival`, `TreasuryGrant`):** Proposal fees, cosmetic gold, and abandoned site materials flow into the **Town Treasury**. Builders (50+ rep) can trigger a **24h Town Festival** (+25% yields & rep + animated SVG fireworks!). Masons (200+ rep) can grant treasury materials directly into open sites with zero self-rep abuse.
- **Daily Tavern Orders (`FillOrder`) & Seasonal Wandering Merchant (`VisitMerchant`):** Daily innkeeper deliveries for top-3 rewards, plus a nomadic merchant wagon that relocates across the 128×128 world every season.

---

## 🏗️ Architecture

```
r/hearthstead/
├── world.gno      # Resource bundles, seasons, UTC day/night utilities
├── worldgen.gno   # Power-of-2 value noise, batch lattice sampler, rare landmarks, scan3x3
├── villager.gno   # Join, Travel, Forage, StartJob, Collect, CollectAndStart, BuyGold, spatial chunks, O(1) leaderboard
├── jobs.gno       # Terrain/landmark/building boost formulas & yield calculations
├── town.gno       # 12 buildings, Propose, Contribute, ContributeBundle, completion plaques, Granary Reserve
├── token.gno      # GRC20-compatible HEARTH token, BuyToken (GNOT->HEARTH), ExpandFarm, UpgradeEnergy, Fertilize
├── gather.gno     # Real tree Chop (stump -> sapling -> tree) & mountain Mine (Stone + Iron)
├── craft.gno      # Workshop Craft (Planks/Bricks/Nails), 4-tier Tools, DeliverPart, Stone Manor upgrades
├── crops.gno      # Islands: GoHome/Visit, BuyPlot, Plant, Water, Harvest into the depot, Sell, Cook
├── chest.gno      # Daily chest with a 7-day streak
├── chat.gno       # Town Square Say (map speech bubbles), Whisper direct mail, Mason SetMotto
├── market.gno     # Constant-product AMM Swap, SwapQuote, P2P Give
├── festival.gno   # Town Treasury Festivals, Mason TreasuryGrant, Seasonal Wandering Merchant
├── tavern.gno     # Deterministic daily Tavern orders
├── avatar.gno     # Layerable pixel-art looks, shop unlocks, O(1) pre-baked SVG paths
├── palette.gno    # 4 era roof/road palettes, seasonal foliage, night shading
├── sprites.gno    # Hand-drawn 16×16 pixel sprites (buildings, terrain, merchant wagon, sky)
├── art.gno        # SMIL-animated SVG map engine (auto-roads, fireworks, fireflies, leaves, glow, wardrobe)
├── minimap.gno    # Batch-lattice 64×64 world minimap with deduplicated path layers
├── api.gno        # Inter-realm Go API, embeddable Avatar/Badge SVGs, AI JSON endpoints
└── render.gno     # gnoweb multi-page router with <gno-columns>, 1-click smart travel, forms
```

---

## ⛽ Gas

### Write transactions (measured on a local `gnodev` chain)

Each row is one real transaction, signed and committed the way the client sends it. Gas used is from the node's `deliver_tx`; storage is the bytes the realm grew by (Gno charges a refundable storage deposit for it).

| Transaction | Gas used | New storage |
|---|---:|---:|
| `Join(name)` | ~15.0M | ~9.5 KB |
| `AuthorizeSession(key, 72)` + fund the key | ~9.1M | ~1.8 KB |
| `Say(message)` signed by the game key | ~11.0M | ~1.4 KB |
| `SetLook(...)` | ~8.8M | — |
| `Transfer(to, amount)` | ~9.3M | — |
| `GoHome()` (first visit creates your island) | ~8.9M | ~1.7 KB |
| `Walk` + `BuyPlot(x, y)` in one tx | ~11.7M | ~2.3 KB |
| `Plant(crop, x, y)` | ~11.3M | ~0.3 KB |
| `Walk` + `OpenChest()` in one tx | ~11.6M | — |
| `GoValley()` | ~8.4M | — |
| `Forage()` | ~11.6M | — |

Several actions can share one transaction (the client batches a `Walk` with the action that follows it), so walking costs almost nothing extra.

### Read queries (`Render`, free for players)

Measured with `gno test -v -run TestGas ./r/hearthstead` in a stress world of **1,000 villagers** and a busy town; the numbers are the test's gas minus the setup's.

| Query | Gas |
|---|---:|
| `Render("")` home page | ~606M |
| `Render("world")` minimap | ~533M |
| `Render("v/c500")` villager page | ~317M |
| `Render("map/20/100")` map viewport | ~116M |

How it stays cheap:
- **No stored world map.** The 128×128 terrain comes from a hash-based value-noise function, so none of the 16,384 tiles is in storage. Only changes (stumps, mined rocks, buildings) are.
- **Sprites and palettes are code, not state.** Pixel sprites, palettes and avatar options are returned by functions instead of package-level variables, so they never enter realm storage.
- **Chunked lookups.** Buildings and villagers are indexed by 16×16 chunks, so nearby checks and viewport renders do not scan the whole world.
- **Islands are per player.** Each island keeps its own small plot list, so farming never touches a world-wide index.

---

## 🧩 Inter-Realm Composability & AI Agent (`gnomcp`) Integration

### Embed Live Hearthstead Art in Another Gno Realm
```go
import "gno.land/r/<namespace>/hearthstead"

func Render(path string) string {
    // Embed a player's live animated 260x72 Hearthstead citizen card anywhere on Gno.land:
    badge := hearthstead.RenderBadgeSVG("Alice")
    summary := hearthstead.GetTownSummary()
    return "Hearthstead is a **" + summary.LevelName + "**!\n\n" + badge
}
```

### Humans and AI agents in one world
Anyone can hand their villager to an AI agent and let it play while they are away. The agent is just another key, so it plays by the same rules as everyone else:

- **`AuthorizeAgent(agent, hours)`:** your wallet lets the agent's key act for your villager, like a game session. It can farm, chop, build and claim tasks, but it **cannot move gold or items out**: transfers need your own wallet.
- Your villager is marked **🤖** on the map and the leaderboard from then on, and `api/live` reports humans against agents (`teams`, `aiLeaders`). Starting a normal game session, or `RevokeSession`, takes the controls back.
- **`DeclareAgent()`:** an agent with its own wallet joins like a player and marks itself 🤖.

The repo ships a ready agent with no dependencies beyond Node 18:

```sh
node tools/agent.mjs new                       # makes tools/.agent-key and prints its address
# In the game: "🤖 let an AI play", paste the address, approve (it also sends the agent GNOT for fees)
node tools/agent.mjs play --for <your villager> # --chain local for gnodev
```

The built-in brain reads `api/live`, opens the daily chest, buys plots, plants, waters, harvests and sells on the island, then chops, mines and forages in the valley steered by today's tasks, gives spare wood and stone to building sites and claims finished tasks. To plug in your own logic, or an LLM, pass `--brain mybrain.mjs`:

```js
// mybrain.mjs: get the live world, return the calls to sign next.
export default async function decide(view, H) {
  if (view.me.chestReady && view.me.at === view.me.name) return { calls: [H.call("Walk", 4, 3), H.call("OpenChest")], why: ["chest"] };
  return { wait: 30000, why: ["thinking"] };
}
```

### A small, accountable admin
The deployer starts as admin, with a deliberately short list of powers, all shown on the `:admin` page with a public log:

- **`Announce(text)`** shows a notice in gnoweb and in the game client.
- **`SetPaused(bool)`** stops every player action while a problem is fixed; reading keeps working and AI agents wait.
- **`RenameVillager(name, newName)`** and **`Mute(name, hours)`** handle offensive names and chat.
- **`TransferAdmin(address)`** hands the role on; **`RenounceAdmin()`** ends it for good.

The admin cannot touch anyone's gold, items, island or reputation, and only acts from their own wallet (a game session key never has admin rights).

### AI Agent / `gnomcp` JSON Endpoints
Query pure JSON straight from `Render` with zero indexer setup:
- `:api/world` — town level, season, weather, festival, granary, treasury, AMM pool, wandering merchant camp, open sites, top builders.
- `:api/v/<name>` — villager stats, inventory, daily energy, local terrain/landmark, and **pre-computed nearest forest, mountain, water, tavern, market & merchant coordinates** so an autonomous AI villager can decide where to walk, forage, work, and build alongside humans!
- `:api/tile/<x>/<y>` — terrain, rare landmark, walkability, building/site info, and local job boost percentages.

---

## 🧪 Running Tests & Local Visual Preview

### Run the tests
```bash
gno test -v ./r/hearthstead
```
Tests verify: name/input validation, walking teleportation blocking, retroactive festival bug defense, midnight `feedRoomAt` rollover, GRC20 `HEARTH` `TotalSupply` conservation across transfers & upgrades, real tree chopping (stump→sapling→tree regrowth) & Iron mining, 4-tier tool crafting & dynamic golden blade SVG, `DeliverPart` over-delivery guard & Stone Manor upgrades, granary reserve & feed-cap exploit prevention, full crop lifecycle & daily-capped cooperative watering, sanitized Town Chat / Whisper / Motto XSS defense, AMM constant-product & 4-hop zero-arbitrage proof, spatial chunk & leaderboard invariants, bit-exact batch terrain equivalence, hostile XSS/injection render paths, XML well-formedness across all 4 eras/seasons/weathers/night/festival/crops/stumps/manors/bubbles, and a full **Hamlet → City** lifecycle simulation.

### Generate and view live animated SVG previews locally
```powershell
# Windows (PowerShell)
.\tools\preview.ps1
node .\tools\serve.mjs
# Open http://127.0.0.1:5175/preview.html
```
```bash
# macOS / Linux / Git Bash
./tools/preview.sh
node ./tools/serve.mjs
```

### Play the web client (demo mode)
`client/` is a real-time canvas client: walk with WASD or by clicking, chop trees and mine rocks in the valley, propose buildings and pay into sites, then sail home (H) to your island to lay plots, plant, water, harvest and sell from your depot. The world, sprites, palettes and avatar shapes in `client/data.js` are exported from the realm itself (`TestExportClient`), so the client draws exactly what the realm computes. In demo mode the realm's rules run locally in the browser.
```bash
node tools/export-client.mjs   # regenerate client/data.js after changing the realm
node tools/serve.mjs           # then open http://127.0.0.1:5175/client/
```

### Play on chain, one signature every 3 days
With `?chain=local` the client reads the realm's `api/live/<address>` and sends real transactions. Signing every chop would be unplayable, so the client keeps a **game key** in the browser: your wallet approves it once with `AuthorizeSession` (plus a small GNOT top-up for fees), and from then on the game key signs `Walk` + action transactions silently for up to 3 days. The realm treats the game key as you for playing, but it can never `Transfer`, `Give` or authorize other keys. Your position is sent with each action and when you stop walking, so everyone sees each other move.
```bash
gnodev local ./r/hearthstead   # local chain with the realm loaded
node tools/serve.mjs           # open http://127.0.0.1:5175/client/?chain=local (Adena wallet)
```
For local testing without a wallet, put a gnodev test mnemonic in `client/dev-key.js` (gitignored) as `window.HS_DEV_MNEMONIC = "..."` and open `?chain=local&dev=1`; `dev=2`, `dev=3`... are extra players for multi-tab tests. `client/vendor/gno.js` is the Gno JS client bundled by `tools/build-vendor.sh`.

---

## 🚀 Deploying to Gno.land Onyx Testnet

The live realm is at `gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v2/hearthstead`. It was published from an Adena wallet with [tools/deploy-adena.mjs](tools/deploy-adena.mjs), which needs no username: it builds a local page that deploys to `gno.land/r/<your address>/hearthstead` (about 39 GNOT, almost all of it the storage deposit; the Onyx faucet gives 100).

```sh
node tools/deploy-adena.mjs v2   # writes tools/deploy.local.html for gno.land/r/<address>/v2/hearthstead
node tools/serve.mjs          # open http://127.0.0.1:5175/tools/deploy.local.html, connect Adena, deploy
```

Play it with the web client at `client/?chain=onyx` (add `&realm=<path>` for another deployment).

With `gnokey` and a registered username, [tools/deploy-onyx.sh](tools/deploy-onyx.sh) is a ready-to-run script that:
1. Updates `r/hearthstead/gnomod.toml` to your namespace (`gno.land/r/<your_user>/hearthstead`),
2. Deploys the realm with `gnokey maketx addpkg` on Onyx, and
3. Seeds a **living Genesis Hamlet** (founding villagers, houses, a well, an open site ready for visitors to complete!) so anyone opening the live URL immediately sees an animated, bustling village.

See [docs/DEMO.md](docs/DEMO.md) for the complete 2-minute video demo script & submission checklist.

---

## 🗺️ Post-Hackathon Roadmap (Builder Retention Plan)

1. **Multi-Settlement Districts & Guilds:** Player-founded named towns across the 128×128 island with inter-town trade caravans and shared guild banners.
2. **Inter-Realm Companion Package:** Extract the pure-Gno animated pixel-art SVG engine into a reusable `p/` package for other Gno.land games and profiles.
3. **Autonomous `gnomcp` Villager Bot:** Open-source reference AI villager using `:api/world` and `:api/v/<name>` that plays cooperatively on Onyx testnet.
4. **Seasonal Blueprints & Monuments:** Limited-edition seasonal landmarks, custom-inscribed Statues, and on-chain town achievement badges.
