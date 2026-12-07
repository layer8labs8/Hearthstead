# 🏡 Hearthstead

A cozy farming village that lives in one Gno realm. Players gather and build a town together in a shared valley, farm their own islands, and play in real time with one wallet approval every 3 days. All game state and rules are on chain.

Built for the **Gnome Tavern Hackathon** (DoraHacks) on the **Gno.land Onyx testnet**.

| | |
|---|---|
| ▶ **Play** | [layer8labs8.github.io/Hearthstead](https://layer8labs8.github.io/Hearthstead/) (Adena wallet, Onyx) |
| 🎮 **Try without a wallet** | [demo mode](https://layer8labs8.github.io/Hearthstead/client/) (the realm's rules run in the browser) |
| ⛓️ **Realm on Onyx** | [`gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v2/hearthstead`](https://onyx.testnets.gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v2/hearthstead) |
| 🎬 **Demo video** | coming soon |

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

---

## Play in a minute

**In the web client** ([play](https://layer8labs8.github.io/Hearthstead/)):
1. Connect the [Adena](https://adena.app) wallet on the Onyx testnet. Free GNOT: [faucet.gno.land](https://faucet.gno.land).
2. Pick a name and a look, and approve **one** transaction. It lets a game key in your browser play for you for 3 days, so there are no more popups.
3. Follow the beginner guide: chop a tree, forage, sail home, open the daily chest, buy a plot and plant.

| Key | Action | Key | Action |
|---|---|---|---|
| WASD / click | walk | E / Space | act on what you face |
| F | forage | B | propose a building |
| H | sail home / back | L | buy a plot (island) |
| P | plant (island) | I | depot (island) |
| V | place blocks (island) | C | change your look |
| T | chat | Q | today's tasks |
| K | leaderboard | N | preview night |

**In `gnoweb`:** open the [realm page](https://onyx.testnets.gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v2/hearthstead). Every action is a form or a link signed in your wallet. Pages: `:world` (minimap), `:town`, `:build`, `:farm`, `:craft`, `:bank`, `:chat`, `:wardrobe`, `:v/<name>`, `:admin`.

---

## What is on chain

Everything that matters is in the realm `r/hearthstead`:

- **Sessions (`session.gno`).** Your wallet signs `AuthorizeSession(key, hours)` once (at most 72 hours) and sends a little GNOT to a key made in the browser. The game key then signs actions silently. `caller()` maps the key back to your villager; `ownerOnly()` keeps transfers and key changes for your own wallet, so a game key can play but cannot move your gold.
- **Movement is checked.** `Walk(x, y)` is limited by walking speed since your last move, and actions check that you are close enough. The client batches a walk with the action after it in one transaction.
- **The world is computed, not stored.** The 128×128 terrain comes from value noise over a fixed seed. Only changes (stumps, mined rocks, buildings, islands) take storage.
- **Randomness is deterministic.** Daily chests and daily tasks come from `sha256` of the address and the UTC day, so they cannot be rerolled.
- **Rendering.** `Render()` returns Markdown with `<gno-columns>`, `<gno-form>` and animated SVG (SMIL, no scripts).
- **JSON for clients and agents.** `api/live/<address>` is what the web client reads every few seconds; `api/world`, `api/v/<name>` and `api/tile/<x>/<y>` give town, villager and tile data.

---

## Gameplay

### The shared valley
- **Gather:** `Chop` trees and `Mine` rocks near you (they regrow), `Forage` with 4 energy a day, or run 3–8 hour jobs (`StartJob`, `CollectAndStart`).
- **Build together:** anyone can `Propose` one of 12 buildings; everyone can pay into the site with `ContributeBundle`. Finished buildings boost work nearby and grow the town from Hamlet to Village, Town and City, each with its own look.
- **Seasons and weather:** four seasons of 3 days each change yields; weather, day and night, and a wandering merchant are derived from time.
- **Crafting:** planks, bricks and nails; four tool tiers (wooden to golden) that raise yields.
- **Economy:** HEARTH gold with `BalanceOf`, `Transfer` and `TotalSupply`; `BuyToken` turns GNOT into gold (1 GNOT = 50); a constant-product market (`Swap`) near a built Market; a town treasury, 24-hour festivals and daily tavern orders.
- **Chat:** `Say` posts in the town square and shows a speech bubble on the map; `Whisper` sends mail.

### Your island
Every villager gets a 14×10 island with a house, a depot and a jetty (`GoHome`, `GoValley`, `Visit(name)`).
- **Farm:** `BuyPlot` (3, 8, 15, 25... gold, up to 8 plots, 12 with `ExpandFarm`), then `Plant`, `Water` and `Harvest` turnips, wheat, pumpkins or sunberries. `Sell` or `Cook` from the depot.
- **Help friends:** watering a friend's crop helps it grow and pays you gold and reputation (4 times a day).
- **Daily chest:** once a UTC day by your house, with a 7-day streak.
- **Blocks:** place fences, paths, stone walls, lamps, flowers and trees (up to 80). Breaking gives the resources back, and solid blocks stop walking on chain as well as on screen.

### Daily tasks and leaderboard
Three tasks a day, the same for everyone ("Chop 3 trees", "Water a friend's crop"...). Actions count toward them on chain; `ClaimTask(i)` pays out, with a bonus for all three. The leaderboard ranks villagers by reputation and counts humans and AI agents side by side.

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

It opens the chest, farms the island, gathers in the valley guided by today's tasks, pays into building sites and claims tasks. Plug in your own logic or an LLM with `--brain mybrain.mjs`:

```js
export default async function decide(view, H) {
  if (view.me.chestReady && view.me.at === view.me.name)
    return { calls: [H.call("Walk", 4, 3), H.call("OpenChest")], why: ["chest"] };
  return { wait: 30000, why: ["thinking"] };
}
```

---

## Admin

The deployer starts as admin with a short list of powers, shown with a public log on the [`:admin`](https://onyx.testnets.gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v2/hearthstead:admin) page:

- `Announce(text)` shows a notice in gnoweb and the game (empty text removes it).
- `SetPaused(true|false)` stops or resumes player actions; reading keeps working.
- `RenameVillager(name, newName)` and `Mute(name, hours)` handle bad names and chat.
- `TransferAdmin(address)` hands the role on; `RenounceAdmin()` ends it for good.

The admin cannot touch anyone's gold, items, island or reputation, and a game key never has admin rights.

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
  crops.gno          islands, plots, crops, depot
  blocks.gno         island blocks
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
client/              static web client (no server)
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

With `gnokey`, `tools/deploy-onyx.sh` deploys and seeds a starter village (a founder, a house site and a planted island).

---

## Gas

Measured on a local `gnodev` chain, one real transaction each:

| Transaction | Gas used | New storage |
|---|---:|---:|
| `Join(name)` | ~15.0M | ~9.5 KB |
| `AuthorizeSession(key, 72)` + fund the key | ~9.1M | ~1.8 KB |
| `Say(message)` by the game key | ~11.0M | ~1.4 KB |
| `GoHome()` (first visit creates the island) | ~8.9M | ~1.7 KB |
| `Walk` + `BuyPlot(x, y)` | ~11.7M | ~2.3 KB |
| `Plant(crop, x, y)` | ~11.3M | ~0.3 KB |
| `Walk` + `OpenChest()` | ~11.6M | — |
| `Forage()` | ~11.6M | — |

Reads are free for players. In a test world with 1,000 villagers, the home page renders in about 606M gas and a map view in about 116M (`gno test -v -run TestGas ./r/hearthstead`). It stays cheap because terrain, sprites and palettes are code rather than state, and buildings and villagers are indexed by 16×16 chunks.
