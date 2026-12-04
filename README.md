# 🏡 Hearthstead

**A 100% on-chain cooperative pixel-art world built in pure Gno for [Gno.land](https://gno.land) — zero external frontend, zero external dependencies, zero terrain storage.**

> Built for the **Gnome Tavern Hackathon (DoraHacks)** · Target: **Gno.land Onyx Testnet**

<p align="center">
  <img src="docs/assets/era4-city-festival.svg" alt="Hearthstead Era 4 Royal City during a Festival night with animated fireworks, auto-roads, chimney smoke, spinning windmill sails, and custom villagers" width="760" />
</p>

Every pixel above is rendered **directly on-chain by Gno `Render()`** into pure SMIL-animated SVG embedded inside native `gnoweb` Markdown — no React app, no Web2 image server, no JavaScript, and no imported third-party packages.

---

## ✨ Why Hearthstead?

Most on-chain games either rely on centralized Web2 frontends or drown players in repetitive high-fee transactions. **Hearthstead** is engineered from the ground up for Gno.land's native strengths:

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

## ⛽ Gas & Low-Fee Optimization Benchmarks

Measured directly via `gno test -v ./r/hearthstead` with a stress-tested world (**1,000 villagers + 12 buildings + 40 custom avatars in view**):

### Read Queries (`Render` — 0 GNOT fee to users, bounded node compute)

| Query (1,000-villager world) | Before Optimization | After Optimization | Speedup |
|---|---:|---:|---:|
| `Render("world")` net (Minimap) | `1,362,523,704` | **`518,890,928`** | **2.6× faster (-62%)** |
| `Render("v/c500")` net (Villager + Smart Nav) | `454,225,819` | **`267,568,215`** *(was 1.19B before batch-lattice!)* | **1.7× faster** (4.4× vs naive nav) |
| `Render("map/20/100")` net | `125,477,222` | **`101,073,911`** | **-19%** |
| `TestGasSetup` (1,000 villagers + town) | `384,025,347` | **`169,707,861`** | **2.3× faster (-56%)** |
| `TestProposeRules` | `274,548,484` | **`18,013,853`** | **15× faster** |
| `TestContributeAndComplete` | `271,671,627` | **`15,554,093`** | **17× faster** |

### Write Transactions (Real Full-Node `gnodev` Gas Measurements)

Measured live via `gnokey maketx call` against a running local `gnodev` blockchain node (including full Realm `Block` Amino decode/encode + IAVL persistence):

| Transaction | Real `gnodev` Gas | Fee-Saving Technique |
|---|---:|---|
| `BuyToken()` / `UpgradeEnergy()` / `ExpandFarm()` | `~7.65M – 7.70M` | Pure O(1) token & balance updates, zero sprite/palette storage vars |
| `Transfer(to, amount)` | `~7.85M` | Direct GRC20 balance move |
| `Craft(part, batches)` / `Whisper(to, msg)` | `~8.29M – 8.36M` | Batch crafting (`batches` in 1 tx) & bounded 10-msg mailbox |
| `Dress(...)` | `~8.41M` *(was 10.53M, **-20%**)* | Zero package-level avatar lookup tables |
| `Fertilize(x, y)` / `Feed(amount)` | `~9.05M – 9.44M` | O(1) granary reserve + plot boost |
| `CraftTool(tool)` / `Say(message)` / `StartJob(job)` | `~9.36M – 9.76M` | Bounded 24-msg chat ring buffer + zero-alloc stack `scan3x3` |
| `Forage()` / `ContributeBundle(...)` | `~10.41M` | Zero-alloc `[9]int` batch-lattice `scan3x3`; **4 resources in 1 tx** |
| `Chop(x, y)` / `StartFestival()` | `~10.77M – 11.00M` | Single-tx regrowing tree stump & community 24h festival |
| `Plant(crop, x, y)` | `~13.05M` | Small per-island plot list (no world index) |

Key engineering wins:
- **Zero Read-Only Realm Storage Bloat:** All 34 pixel sprites (`544` strings), era/season palettes, and avatar option tables are compiled into pure functions instead of package-level mutable `var`s — keeping Realm persistent storage tiny and cutting `Dress` gas by **-20%**.
- **Power-of-2 Value Noise + Zero-Alloc Batch Lattice:** `minimapSVG` hashes **684 lattice points** instead of **65,536**; `scan3x3` uses stack `[9]int` lattices (zero heap allocations); `findNearestSpots` scans 3 terrains in one batch pass.
- **Sparse 16×16 Spatial Chunking (`map[int]`):** Viewport rendering, building proximity (`countNear`) and villager lists stay O(1) local without storing empty chunk arrays.
- **O(1) Pre-Baked Layered Avatars & Cached Leaderboard:** `writeAvatarTiered` emits constant `<path>` primitives directly and deduplicates looks in `<defs>`, while `topBoard` and `v.Carved` eliminate O(N) scans during `Render`.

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

### AI Agent / `gnomcp` JSON Endpoints
Query pure JSON straight from `Render` with zero indexer setup:
- `:api/world` — town level, season, weather, festival, granary, treasury, AMM pool, wandering merchant camp, open sites, top builders.
- `:api/v/<name>` — villager stats, inventory, daily energy, local terrain/landmark, and **pre-computed nearest forest, mountain, water, tavern, market & merchant coordinates** so an autonomous AI villager can decide where to walk, forage, work, and build alongside humans!
- `:api/tile/<x>/<y>` — terrain, rare landmark, walkability, building/site info, and local job boost percentages.

---

## 🧪 Running Tests & Local Visual Preview

### Run all 70 unit, regression, gas, and invariant tests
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

See [tools/deploy-onyx.sh](tools/deploy-onyx.sh) for a ready-to-run script that:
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
