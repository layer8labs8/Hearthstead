# Hearthstead — Technical Design

A cooperative 128×128 pixel-art village built entirely on Gno.land (`gno 0.9`, standard library only). Villagers customize their avatars, travel across a zero-storage procedurally generated island, gather resources via instant daily `Forage` or deep idle jobs, trade on a constant-product Market AMM, and pour materials into shared construction sites. Everything renders through native `gnoweb` `Render()` with inline SMIL-animated SVG.

Target: **Gnome Tavern Hackathon (DoraHacks)**, deadline Dec 18 2026 01:00 UTC.

## Design Constraints
- **Pure `gnoweb` UI:** Markdown, `<gno-columns>`, `<gno-form>`, `<gno-select>`, and base64-encoded inline SVG (`data:image/svg+xml;base64,...`). Zero external JS, CSS, or image hosts.
- **SMIL-Only Animation:** SVG inside `<img>` supports SMIL animations (`<animate>`, `<animateTransform>`) without scripts. All interactions flow through `<gno-form>` and `$help&func=...` action links.
- **Low-Fee Crypto UX:** Every write call is signed in Adena. Zero-storage procedural worldgen, single-pass `scan3x3`, and batched calls (`ContributeBundle`, `CollectAndStart`) keep player gas fees minimal while daily `Forage` (4/day) makes the game immediately playable in 60 seconds.
- **Zero External Imports:** Only Gno standard libraries (`chain`, `crypto/sha256`, `encoding/base64`, `strconv`, `strings`, `time`) for deterministic execution and seamless Windows/Linux `gno test`.

## World Generation (`worldgen.gno`)
- 128×128 island computed from power-of-two integer value noise (`scales 8, 16, 32`) over `worldSeed = 20261218` with an ocean border and a habitable starter valley around `(64, 64)`.
- Terrains: Grass, Forest, Mountain, Water, Sand, Meadow (flowers).
- Deterministic **Rare Landmarks** (`landmarkOnTile`): Ancient Oak (+30% wood), Gold Vein (+30% stone & bonus gold), Fertile Glade (+30% food), Rich Shoal (+30% fish).
- Batch lattice precomputation (`buildLattice`, `fillViewTerrain`, `findNearestSpots`) keeps `Render` queries bit-identical to `terrainAt` while slashing hashing overhead up to 100×.

## Spatial & Gas Architecture
- **16×16 Spatial Chunks (`[64]` fixed arrays):** `chunkBuildings` and `chunkVillagers` make `countNear`, `mapSVG`, and `renderMap` O(1) local regardless of total world population.
- **O(1) Leaderboard & Carved Plaques:** `topBoard` (top 10 by reputation, arrival-order tiebreak) and `v.Carved` eliminate linear scans during `Render`.
- **O(1) Layered Avatar SVG:** `writeAvatar` paints pre-baked constant SVG paths for body, hair, hat, and tool layers with zero 16×16 bitmap loops and `<defs>` deduplication.

## Villagers, Economy & Governance
- **Ranks:** Peasant (0) → Builder (50) → Mason (200) → Elder (600).
- **Daily Need & Granary Reserve:** Town needs `population × 2` food/day; surplus fills a capped `granaryReserve` (`max(2×need, 30)`) that automatically prevents hunger on lean/winter days and eliminates unbounded overfeed exploits.
- **Market AMM (`market.gno`):** Constant-product exchange (`x · y = k`, 5% fee retained in pool) within `BoostRadius` of a Market, plus P2P `Give`.
- **Town Treasury & Festivals (`festival.gno`):** Propose fees, cosmetic gold, and abandoned site materials enter `treasury`. Builders can host 24h **Town Festivals** (+25% yields/rep + sky fireworks); Masons can call `TreasuryGrant(site)` (0 personal rep) to recycle materials into active sites.
- **Tavern & Wandering Merchant:** Daily innkeeper orders (first 3 winners) and a seasonal nomadic merchant camp moving every 3-day season.

## Pages & Inter-Realm API
- `""` — Home dashboard (`<gno-columns>`), animated map, quick-jumps, granary, merchant, tavern, sites, Market AMM, leaders & news.
- `map/<x>/<y>` (or `map?x=..&y=..`) — Viewport camera with local sites, buildings (`b/<id>`), and villagers.
- `world` — 128×128 minimap with deduplicated path layers, rare landmark glints, and pulsing merchant marker.
- `v/<name>` — Villager profile, 1-click `Forage`, 1-click Smart Travel compass, context-aware jobs table, `Give`, `SetLook`.
- `b/<id>` — Focused building map plaque + #1 builder's live animated avatar.
- `build`, `wardrobe`, `town` — Building catalogue, visual cosmetic gallery, and Town Hall treasury/buildings/API hub.
- `api/world`, `api/v/<name>`, `api/tile/<x>/<y>` — Machine-readable JSON endpoints for AI agents (`gnomcp`) and indexers, alongside exported Go API (`GetTownSummary`, `RenderAvatarSVG`, `RenderBadgeSVG`, etc.).
