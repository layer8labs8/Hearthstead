# Hearthstead — Technical Design

A cozy farming village that lives in one Gno realm (`gno 0.9`, standard library only). Players share a 128×128 valley where they gather wood and stone and build the town together, and each player farms their own island: buy plots, plant, water a friend's crops, fill a depot, open a daily chest. All game state and rules are on chain.

Target: **Gnome Tavern Hackathon (DoraHacks)**, deadline Dec 18 2026 01:00 UTC.

## Two ways to play
- **`gnoweb`:** the realm's `Render()` returns Markdown with `<gno-columns>`, `<gno-form>` and inline animated SVG (SMIL, no scripts). Every action is a form or an action link signed in the wallet.
- **Browser client (`client/`):** static HTML/JS with no server. It reads the realm's `api/live` JSON every few seconds, draws the world on a canvas, and sends signed transactions over the node's RPC. A demo mode runs the same rules in the browser without a chain.

## Sessions: one approval every 3 days (`session.gno`)
- The wallet signs `AuthorizeSession(key, hours)` (at most 72h) plus a small GNOT transfer to a key generated in the browser. After that the game key signs actions silently.
- Every action resolves its villager with `caller()`: the session's owner if the signer is an active game key, otherwise the signer. Gold transfers (`Transfer`, `Give`) and session changes use `ownerOnly()`, so a game key can play but cannot move your HEARTH away.
- `RevokeSession` ends it from either the wallet or the game key; the client sends the key's leftover GNOT back to the wallet in the same transaction.
- Movement is checked on chain: `Walk(x, y)` is limited to `WalkTilesPerSec` since your last move, and actions that need you nearby check the distance. The client batches a `Walk` with the action after it in one transaction.

## World (`worldgen.gno`, `world.gno`)
- The 128×128 terrain comes from power-of-two integer value noise over a fixed seed, with an ocean border and a starter valley around `(64, 64)`. No tile is stored; only changes are (stumps, mined rocks, buildings, sites).
- Terrains: grass, forest, mountain, water, sand, meadow. Deterministic rare landmarks give +30% to one resource.
- Seasons last 3 days and change yields; weather and a wandering merchant camp are derived from time, not stored.

## Valley: gather and build together
- `Chop` and `Mine` work on nearby trees and rocks, which regrow. `Forage` gives instant resources (4 energy a day). Idle jobs (`StartJob`, `CollectAndStart`) run for hours.
- Anyone can `Propose` a building; everyone can `Contribute` or `ContributeBundle` to its site. Finished buildings boost work near them and grow the town through eras.
- Valley-only actions (`Chop`, `Mine`, `Forage`, `Propose`, `Swap`, `FillOrder`, `VisitMerchant`, jobs) refuse while you are on an island.

## Island farms (`crops.gno`)
- `GoHome` sails to your own 14×10 island (created on first visit): house, depot, daily chest, jetty. `Visit(name)` sails to a friend's; `GoValley` returns.
- `BuyPlot(x, y)` buys a plot for gold, each one dearer than the last, up to 8 plots (12 with `ExpandFarm`). Plot fees go to the Town Treasury.
- Crops: turnip, wheat, pumpkin, sunberry, with different seed costs, grow times and values. Units at harvest depend on watering, fertilizer, season, festival, hunger and your hoe.
- `Water` cuts a crop's remaining grow time by 40% and adds a unit at harvest. Watering a friend's crop also pays you gold and reputation (4 a day).
- Harvests go to a depot with a capacity per level (`UpgradeDepot`); `Sell` turns produce into gold, `Cook` into food.

## Daily chest (`chest.gno`)
- Once per UTC day, by your house. The gift is `sha256(address, day)`, so it cannot be rerolled. Consecutive days build a 7-day streak; day 7 is large, and 1 in 20 chests is lucky.

## Economy and town
- **HEARTH** is the gold resource with GRC20-style `BalanceOf`, `Transfer` and `TotalSupply` (villagers + treasury + market pool, conserved by swaps and transfers). `BuyToken` converts GNOT at a fixed rate.
- **Market** (`market.gno`): constant-product pool (`x · y = k`, 5% fee kept in the pool) within 6 tiles of a built Market.
- **Treasury and festivals** (`festival.gno`): proposal fees, cosmetics and plot fees fill the treasury. Builders can start a 24h festival (+25% yields and reputation, fireworks); Masons can grant treasury materials to sites.
- **Tavern**: a daily order paid to the first 3 villagers who deliver it.
- **Ranks** by reputation: Peasant (0), Builder (50), Mason (200), Elder (600). The town's daily food need is covered by feeding a capped granary.

## Blocks, tasks and agents
- **Blocks** (`blocks.gno`): up to 80 fences, paths, walls, lamps, flowers and trees per island. Placing costs resources and breaking refunds them; solid blocks are checked by `Walk`.
- **Daily tasks** (`tasks.gno`): three tasks per UTC day from `sha256` of the day, counted on chain and claimed with `ClaimTask`.
- **AI agents** (`session.gno`): `AuthorizeAgent` is a session for an agent key that marks the villager 🤖; `DeclareAgent` marks an agent's own villager. `api/live` reports humans against agents.

## Admin (`admin.gno`)
- The deployer is admin (`init` records the origin caller). Powers: `Announce`, `SetPaused`, `RenameVillager`, `Mute`, `TransferAdmin`, `RenounceAdmin`. Every action goes to a public log on `:admin`.
- Admin checks use the real signer, never a session key, and the admin cannot change anyone's resources.

## Storage and gas
- No stored map, and sprites, palettes and avatar options are functions rather than package variables, so they never enter realm storage.
- Buildings and villagers are indexed in 16×16 chunks (`map[int]`), so nearby checks and viewport renders do not scan the world.
- Each island keeps its own small plot list. The leaderboard (`topBoard`) is kept up to date instead of being recomputed on render.
- Measured gas per transaction is in the README.

## Pages and API
- `""` home, `map/<x>/<y>` viewport, `world` minimap, `v/<name>` villager, `b/<id>` building, `farm` islands, `build`, `wardrobe`, `town`, `bank`, `chat`, `craft`, `admin`.
- `api/live/<name or address>`: everything the client needs in one JSON (world changes, nearby villagers, your island).
- `api/world`, `api/v/<name>`, `api/tile/<x>/<y>`: JSON for agents and indexers. Other realms can embed `RenderAvatarSVG(name)` and `RenderBadgeSVG(name)`.
