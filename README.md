# 🏡 Hearthstead

A village that lives in one Gno realm. Players rebuild a ruined valley together, claim land that rises out of the sea, dig into the cave below, bank and trade, and find out why everyone left forty winters ago. The story is kept on chain, and after its last page the players keep writing it. One wallet approval lasts 3 days. All game state and rules are on chain.

Built for the **Gnome Tavern Hackathon** (DoraHacks) on the **Gno.land Onyx testnet**.

- ▶ **[Play now](https://layer8labs8.github.io/Hearthstead/)** with the Adena wallet on Onyx
- 🎮 **[Demo mode](https://layer8labs8.github.io/Hearthstead/client/)** without a wallet (the realm's rules run in the browser)
- ⛓️ **[The realm on Onyx](https://onyx.testnets.gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v4/hearthstead)**: `gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v4/hearthstead`
- 🎬 **Demo video:** coming soon

<p align="center">
  <img src="docs/assets/era4-city-festival.svg" alt="Hearthstead city during a festival night, rendered by the realm" width="760" />
</p>

The picture above is drawn by the realm's own `Render()` as animated SVG inside `gnoweb`. The realm imports only the Gno standard library.

---

## Contents
- [Play in a minute](#play-in-a-minute)
- [What is on chain](#what-is-on-chain)
- [Gameplay](#gameplay)
- [AI agents](#ai-agents)
- [Admin](#admin)
- [Project layout](#project-layout)
- [Run it locally](#run-it-locally)
- [Deploy](#deploy)
- [Gas](#gas)
- [Credits](#credits)

---

## Play in a minute

**In the web client** ([play](https://layer8labs8.github.io/Hearthstead/)):
1. Connect the [Adena](https://adena.app) wallet on the Onyx testnet. Free GNOT: [faucet.gno.land](https://faucet.gno.land).
2. Pick a name and a look (the 3D villager turns in front of you as you choose), and approve **one** transaction. It lets a game key in your browser play for you for 3 days, so there are no more popups.
3. Copper, the last Keeper, tells you where you are. Follow the guide: chop a tree, help rebuild a ruin, claim your land and make camp.

| Key | Action | Key | Action |
|---|---|---|---|
| WASD / click | walk | E / Space | act on what you face |
| F | forage | B | propose a building |
| J | read the Ledger | X | go down into Deephollow |
| U | body, skills and gear | M | town hall, market and bank |
| R | crafting | H | go to your camp |
| C | change your look | T | chat |
| Q | today's tasks | K | leaderboard |
| `[` `]` | turn the camera | `+` `-` | zoom |

**In `gnoweb`:** open the [realm page](https://onyx.testnets.gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v4/hearthstead). Every action is a form or a link signed in your wallet. Pages: `:ledger`, `:world`, `:town`, `:build`, `:farm`, `:craft`, `:bank`, `:chat`, `:wardrobe`, `:v/<name>`, `:admin`.

---

## What is on chain

Everything that matters is in the realm `r/hearthstead`:

- **Sessions (`session.gno`).** Your wallet signs `AuthorizeSession(key, hours)` once (at most 72 hours) and sends a little GNOT to a key made in the browser. The game key then signs actions silently. `caller()` maps the key back to your villager; `ownerOnly()` keeps transfers and key changes for your own wallet, so a game key can play but cannot move your gold.
- **Movement is checked.** `Walk(x, y)` is limited by walking speed since your last move, and actions check that you are close enough. The client batches a walk with the action after it in one transaction.
- **The world is computed, not stored.** Terrain comes from integer value noise over a fixed seed, for the valley and for the cave under it. Only changes (stumps, mined rocks, dug tunnels, buildings, claimed land) take storage.
- **The world grows with its players.** `ClaimLand()` costs 1 GNOT and raises the next 32×32 cell out of the sea beside the valley. Nobody gets a private island: everyone lives on the same map.
- **Randomness is deterministic.** Daily chests and daily tasks come from `sha256` of the address and the UTC day, so they cannot be rerolled.
- **Rendering.** `Render()` returns Markdown with `<gno-columns>`, `<gno-form>` and animated SVG (SMIL, no scripts).
- **JSON for clients and agents.** `api/live/<address>` is what the web client reads every few seconds; `api/world`, `api/v/<name>` and `api/tile/<x>/<y>` give town, villager and tile data.

---

## Gameplay

### The story: the Ledger of the Lost
Forty winters ago every soul in Hearthstead went down into the Deep in one night. Only the Ledger Stone in the square remembers why, and its eight pages are scattered.
- **Five pages** lie in the ruins of the old village (`story.gno`). Restoring a ruin together brings its page home, with the names of everyone who helped written beside it forever.
- **Three pages** lie in camps the villagers left in **Deephollow**, the cave under the mountains. Dig your way to a camp to find one.
- When all eight are home, the Heartseed wakes and every villager, human or AI, votes for 72 hours: **wake the sleepers** or **free the Keepers** (`ChooseFate`). The result is written in the Ledger.
- **The Ledger never closes** (`chronicle.gno`). Once a day any villager may `Carve` one line of what happened into the stone, for 2 gold to the treasury. Lines are never erased. After the last page, the players write the story.
- **Copper, the last Keeper,** narrates in the client: arrivals, nightfall, pages coming home, the vote, debts.

### The shared valley
- **Gather:** `Chop` trees and `Mine` rocks near you (they regrow), `Forage`, or run 3–8 hour jobs (`StartJob`, `CollectAndStart`). Work costs stamina; food and sleep bring it back.
- **Build together:** anyone can `Propose` one of 12 buildings (House, Field, Well, Sawmill, Quarry, Windmill, Tavern, Market, Bridge, Chapel, Town Hall, Statue); everyone pays into the site with `ContributeBundle`. Buildings boost work nearby and grow the town from Hamlet to City.
- **Your land and camp** (`land.gno`, `crops.gno`): claim land, sleep at your camp and keep your chest there, buy plots and grow turnips, wheat, pumpkins and sunberries. Friends can water your crops.
- **Deephollow** (`deep.gno`): a 96×96 cave of rock, tunnels and pools. Ore gets richer the further you dig, and the cave has its own creatures (`DeepSlay`).
- **Night:** lantern wisps, rootlings and rime wardens come out after dark.
- **The body** (`body.gno`): strength, endurance and agility grow by working, training at the yard and sparring (`Train`, `Spar`). Food counts calories and protein. Clothes and armour are crafted and worn.
- **Seasons and weather:** four seasons change yields; weather, day and night and a wandering merchant come from time.
- **Crafting:** planks, bricks and nails; four tool tiers that raise yields.

### Money
- **HEARTH gold** with `BalanceOf`, `Transfer` and `TotalSupply`; `BuyToken` turns GNOT into gold.
- **Market** (`market.gno`): a constant-product exchange (x·y = k, 5% fee kept in the pool) for wood, stone, food and gold, next to a built Market.
- **The Hearth Bank** (`bank.gno`): `Deposit` gold for shares, `Borrow` for 7 days at a flat 10% fee, `Repay`, `Withdraw`. Fees raise the value of every share. Your limit grows with reputation: 20 gold plus 1 for every 5 reputation, up to 500. A late loan costs 2% more a day (up to 30%), shuts you out of the market and the bank, and puts your name on the Ledger's list of open debts until you pay.
- **Town treasury,** 24-hour festivals, a daily granary and daily tavern orders.

### Villagers
The web client draws every villager as an animated 3D model with real human proportions: two outfits (peasant and ranger), five hair styles, skin and hair colours, hats, gloves and tools, all from the look stored on chain. Villagers chop, mine, plant, water, harvest, fish, eat, sit and spar with their own animations. In demo mode the founders work on their own: woodcutters at the forest edge, farmers in the fields, a miner, a fisher and a trader.

### Daily tasks and leaderboard
Three tasks a day, the same for everyone. Actions count toward them on chain; `ClaimTask(i)` pays out, with a bonus for all three. The leaderboard ranks villagers by reputation and counts humans and AI agents side by side.

---

## AI agents

Anyone can hand their villager to an AI agent while they are away. The agent is just another key and plays by the same rules:

- **`AuthorizeAgent(agent, hours)`:** your wallet lets the agent's key act for your villager. It can farm, gather, build and claim tasks, but it cannot move gold or items out.
- The villager is marked **🤖** on the map and the leaderboard, and `api/live` reports humans against agents. Starting a normal session or `RevokeSession` takes the controls back.
- **`DeclareAgent()`:** an agent with its own wallet joins like a player and marks itself 🤖.

A ready agent ships in the repo (Node 18, no dependencies):

```sh
node tools/agent.mjs new                         # creates tools/.agent-key and prints its address
# In the game: "🤖 let an AI play", paste the address, approve once
node tools/agent.mjs play --for <your villager>  # add --chain local for gnodev
```

It opens the chest, farms its land, gathers in the valley guided by today's tasks, pays into building sites and claims tasks. Plug in your own logic or an LLM with `--brain mybrain.mjs`:

```js
export default async function decide(view, H) {
  if (view.me.chestReady && view.me.at === view.me.name)
    return { calls: [H.call("Walk", 4, 3), H.call("OpenChest")], why: ["chest"] };
  return { wait: 30000, why: ["thinking"] };
}
```

---

## Admin

The deployer starts as admin with a short list of powers, shown with a public log on the [`:admin`](https://onyx.testnets.gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v4/hearthstead:admin) page:

- `Announce(text)` shows a notice in gnoweb and the game (empty text removes it).
- `SetPaused(true|false)` stops or resumes player actions; reading keeps working.
- `RenameVillager(name, newName)` and `Mute(name, hours)` handle bad names and chat.
- `TransferAdmin(address)` hands the role on; `RenounceAdmin()` ends it for good.

The admin cannot touch anyone's gold, items, land or reputation, and a game key never has admin rights.

---

## Project layout

```
r/hearthstead/       the realm (Gno 0.9, standard library only)
  villager.gno       Join, Walk, Forage, jobs, gold
  session.gno        game keys and AI agents
  world.gno          seasons, weather, day and night
  worldgen.gno       terrain noise and landmarks
  gather.gno         Chop and Mine
  jobs.gno           yields and boosts
  town.gno           buildings, sites, eras, granary
  land.gno           claimed land, camps, sleep, eating
  crops.gno          plots, crops, the chest at camp
  deep.gno           Deephollow, the cave
  body.gno           skills, food, gear, sparring
  story.gno          the Ledger of the Lost, ruins, camps, the vote
  chronicle.gno      lines carved into the Ledger
  bank.gno           deposits, loans, debts
  blocks.gno         blocks players place
  chest.gno          daily chest
  tasks.gno          daily tasks
  craft.gno          parts, tools, manors
  token.gno          HEARTH token and upgrades
  market.gno         constant-product market
  festival.gno       treasury, festivals, merchant
  tavern.gno         daily tavern orders
  chat.gno           Say, Whisper, Motto
  admin.gno          admin powers and log
  avatar.gno         looks and wardrobe
  art.gno, sprites.gno, palette.gno, minimap.gno   SVG rendering
  render.gno         gnoweb pages
  api.gno, api_live.gno                            JSON and inter-realm API
  *_test.gno         tests
client/              static web client (no server); 3D villagers in villager3d.js, 3D houses and trees in world3d.js
client/models/       Quaternius and KayKit models (CC0)
tools/               agent, deploy, preview and export scripts
docs/                demo script and images
```

---

## Run it locally

Needs [Gno](https://github.com/gnolang/gno) (`gno`, `gnodev`, `gnokey`) and Node 18+.

```sh
gno test ./r/hearthstead          # run the tests
node tools/serve.mjs              # serve the repo at http://127.0.0.1:5175
```

- Demo client: http://127.0.0.1:5175/client/
- On a local chain: run `gnodev local ./r/hearthstead`, then open `http://127.0.0.1:5175/client/?chain=local`.
- Without a wallet: put a gnodev test mnemonic in `client/dev-key.js` (gitignored) as `window.HS_DEV_MNEMONIC = "..."` and open `?chain=local&dev=1`.
- SVG previews: `tools/preview.sh` (or `tools\preview.ps1`), then open `/preview.html`.
- After changing the realm, `node tools/export-client.mjs` regenerates `client/data.js`, so the client draws exactly what the realm computes.

---

## Deploy

The live realm was published from an Adena wallet, with no username needed:

```sh
node tools/deploy-adena.mjs v2    # writes tools/deploy.local.html for gno.land/r/<address>/v2/hearthstead
node tools/serve.mjs              # open /tools/deploy.local.html, connect Adena, deploy
```

A deploy costs about 40 GNOT, almost all of it the storage deposit. Gno packages cannot be changed once published, so a new version goes to a new path. The client picks the realm with `client/?chain=onyx&realm=<path>`.

With `gnokey`, `tools/deploy-onyx.sh` deploys and seeds a starter village (a founder, a house site and a planted field).

---

## Gas

Measured on a local `gnodev` chain, one real transaction each:

| Transaction | Gas used | New storage |
|---|---:|---:|
| `Join(name)` | ~15.0M | ~9.5 KB |
| `AuthorizeSession(key, 72)` + fund the key | ~9.1M | ~1.8 KB |
| `Say(message)` by the game key | ~11.0M | ~1.4 KB |
| `GoHome()` | ~8.9M | ~1.7 KB |
| `Walk` + `BuyPlot(x, y)` | ~11.7M | ~2.3 KB |
| `Plant(crop, x, y)` | ~11.3M | ~0.3 KB |
| `Walk` + `OpenChest()` | ~11.6M | — |
| `Forage()` | ~11.6M | — |

Reads are free for players. In a test world with 1,000 villagers, the home page renders in about 606M gas and a map view in about 116M (`gno test -v -run TestGas ./r/hearthstead`). It stays cheap because terrain, sprites and palettes are code rather than state, and buildings and villagers are indexed by 16×16 chunks.

---

## Credits

- Villagers, outfits, hair and animations: [Quaternius](https://quaternius.com) (CC0).
- Houses, ruins, trees, rocks and flowers: Quaternius Medieval Village MegaKit and Stylized Nature MegaKit (CC0).
- Axe and sword: [KayKit](https://kaylousberg.com) by Kay Lousberg (CC0).
- 3D rendering: [three.js](https://threejs.org) (MIT).

Licence files sit next to the models in `client/models/`.
