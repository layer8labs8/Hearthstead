# Hearthstead — Technical Design

A village game that lives in one Gno realm (`gno 0.9`, standard library only), live on Gno.land mainnet at `gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead`. Players share a 128×128 valley where they gather, build the town together and restore the ruins of the old village; new land rises out of the sea around the valley as players claim it, and a cave lies underneath. All game state and rules are on chain.

Target: **Gnome Tavern Hackathon (DoraHacks)**, deadline Dec 18 2026 01:00 UTC.

## Two ways to play
- **`gnoweb`:** the realm's `Render()` returns Markdown with `<gno-columns>`, `<gno-form>` and inline animated SVG (SMIL, no scripts). Every action is a form or an action link signed in the wallet.
- **Browser client (`client/`):** static HTML/JS with no server. It reads the realm's `api/live` JSON every few seconds, draws the world as an isometric canvas view (villagers, houses and ruins are rendered from 3D models with three.js), and sends signed transactions over the node's RPC. A demo mode runs the same rules in the browser without a chain.

## Sessions: one approval every 3 days (`session.gno`)
- The wallet signs `AuthorizeSession(key, hours)` (at most 72h) plus a small GNOT transfer to a key generated in the browser. After that the game key signs actions silently and pays its own fees. Each transaction is simulated first and pays only for the gas it uses, so a refused action costs nothing.
- Every action resolves its villager with `caller()`: the session's owner if the signer is an active game key, otherwise the signer. Sending gold or items to someone else (`Transfer`, `Give`) and managing keys use `ownerOnly()`, so a game key can play but cannot move your HEARTH away. It can still do anything a player does for themselves, including `Swap` and `Borrow` (see Known limits in the README).
- `RevokeSession` ends it from either the wallet or the game key; the client's **end & refund** sends the key's leftover GNOT back to the wallet.
- Movement is checked on chain: `Walk(x, y)` allows 2 tiles plus `WalkTilesPerSec` (6) for every second since your last move, at most 128 per call, and actions that need you nearby check the distance. The client sends a `Walk` with the action after it in one transaction and waits until the realm's pace allows it.

## World (`worldgen.gno`, `world.gno`, `land.gno`)
- The 128×128 valley comes from power-of-two integer value noise over a fixed seed, with a coast and a starter valley around `(64, 64)`. No tile is stored; only changes are (stumps, mined rocks, buildings, sites, blocks, claimed land).
- Terrains: grass, forest, mountain, water, sand, meadow. Deterministic rare landmarks give +30% to one resource.
- Seasons last 3 days and change yields; weather and a wandering merchant camp are derived from time, not stored.
- **Growing land:** around the valley lies sea cut into 32×32 cells, up to a 256×256 world. `ClaimLand` (1 GNOT) raises the next free cell, nearest the valley first; the coast moves outward and the same noise fills the new land. Your camp stands in its middle: sleep (`Sleep`), eat (`Eat`), drink at water (`Drink`) and the daily chest. `GoHome` takes you to your camp and `Visit(name)` to a friend's. 48 cells can ever rise.

## Valley: gather and build together
- `Chop` and `Mine` work on nearby trees and rocks, which regrow; `PlantTree` grows new ones. `Forage` gives instant resources. Idle jobs (`StartJob`, `CollectAndStart`) run for hours.
- Anyone can `Propose` a building; everyone can `Contribute` or `ContributeBundle` to its site. Finished buildings boost work within 6 tiles and grow the town through eras, from Hamlet to City.

## Farms (`crops.gno`)
- `BuyPlot(x, y)` buys a plot of soil on your own land for gold, each one dearer than the last: 8 plots, plus 2 for each `ExpandFarm`. Plot fees go to the Town Treasury.
- Crops: turnip, wheat, pumpkin, sunberry, with different seed costs, grow times and values. Units at harvest depend on watering, fertilizer, season, festival, hunger and your hoe.
- `Water` cuts a crop's remaining grow time and adds a unit at harvest. Watering a friend's crop also pays you gold and reputation.
- Harvests go to a depot with a capacity per level (`UpgradeDepot`); `Sell` turns produce into gold, `Cook` into food.

## Daily chest (`chest.gno`)
- Once per UTC day, at your camp. The gift is `sha256(address, day)`, so it cannot be rerolled. Consecutive days build a 7-day streak; day 7 is large, and 1 in 20 chests is lucky.

## The Ledger of the Lost (`story.gno`, `chronicle.gno`)
- Five ruins in the valley and three lost camps in Deephollow each hold a page. Restoring a ruin (a building site everyone contributes to) or breaking into a camp brings its page home, with every helper's name beside it.
- When all eight pages are home, the Heartseed wakes and every villager votes for 72 hours with `ChooseFate`.
- After that, once a day, any villager can `Carve` one line into the Ledger Stone for 2 gold; the stone keeps the last 200 lines.

## Deephollow (`deep.gno`)
- A 96×96 cave under the mountains, computed from noise like the valley, with coal, iron, gold, crystal and pools. Only edits are stored (`DeepEdit`, batched, at most 4,000 in total).
- `DeepSlay(kind)` pays a creature bounty, at most 15 per villager per UTC day. The client's night creatures and the Ember Wyrm boss (three Warden bounties) are paid through it. The realm does not check the fight itself (see Known limits in the README).

## Economy and town
- **HEARTH** is the gold resource with GRC20-style `BalanceOf`, `Transfer` and `TotalSupply` (villagers + treasury + market pool, conserved by swaps and transfers). `BuyToken` converts GNOT at a fixed rate.
- **Market** (`market.gno`): constant-product pool (`x · y = k`, 5% fee kept in the pool) within 6 tiles of a built Market.
- **Hearth Bank** (`bank.gno`): `Deposit` gold for shares, `Withdraw`, `Borrow` for 7 days at a 10% fee (limit 20 gold plus 1 per 5 reputation, up to 500), `Repay`. Late loans cost 2% a day more, up to a cap; an overdue debtor cannot deposit or swap, and the debt is shown on the Ledger until paid. While any loan is open, you cannot give or transfer gold away.
- **Treasury and festivals** (`festival.gno`): proposal fees, cosmetics and plot fees fill the treasury. Builders can start a 24h festival (+25% yields and reputation, fireworks); Masons can grant treasury materials to sites.
- **Tavern** (`tavern.gno`): a daily order paid to the first 3 villagers who deliver it (`FillOrder`).
- **Ranks** by reputation: Peasant (0), Builder (50), Mason (200), Elder (600).

## Body (`body.gno`)
- Strength, endurance and agility grow by working, training at the yard (`Train`), sparring with neighbours (`Spar`) and fighting creatures. Food adds calories and protein; craftable gear and 4-tier tools raise yields and damage.

## Blocks, tasks and agents
- **Blocks** (`blocks.gno`): 14 kinds (walls, floors and bridges, doors, torches, campfires, signs and more). The shared valley holds up to 800 blocks, at most 60 per villager; placing costs resources and breaking your own refunds them. Solid blocks are checked by `Walk`.
- **Daily tasks** (`tasks.gno`): three tasks per UTC day from `sha256` of the day (the same for everyone), counted on chain and claimed with `ClaimTask`.
- **AI agents** (`session.gno`): `AuthorizeAgent` is a session for an agent key that marks the villager 🤖; `DeclareAgent` marks an agent's own villager. `api/live` reports humans against agents. `tools/agent.mjs` plays by the same calls and never claims land or spends GNOT.

## Admin (`admin.gno`)
- The deployer is admin (`init` records the origin caller). Powers: `Announce`, `SetPaused`, `RenameVillager`, `Mute`, `WithdrawVault`, `TransferAdmin`, `RenounceAdmin`. Every action goes to a public log on `:admin`.
- `WithdrawVault` moves only the GNOT players paid for land and HEARTH. Admin checks use the real signer, never a session key, and the admin cannot change anyone's resources.

## Storage and gas
- No stored map, and sprites, palettes and avatar options are functions rather than package variables, so they never enter realm storage.
- Buildings and villagers are indexed in 16×16 chunks (`map[int]`), so nearby checks and viewport renders do not scan the world.
- The leaderboard (`topBoard`) is kept up to date instead of being recomputed on render.
- Measured gas per transaction is in the README.

## Pages and API
- `""` home, `map/<x>/<y>` viewport, `world` minimap, `v/<name>` villager, `b/<id>` building, `farm`, `build`, `wardrobe`, `town`, `bank`, `chat`, `craft`, `ledger`, `admin`.
- `api/live/<name or address>`: everything the client needs in one JSON (world changes, nearby villagers, your land and farm).
- `api/world`, `api/v/<name>`, `api/tile/<x>/<y>`: JSON for agents and indexers. Other realms can embed `RenderAvatarSVG(name)` and `RenderBadgeSVG(name)`.
