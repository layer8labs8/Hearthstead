# Hearthstead: DoraHacks submission text

## One line

A village game that lives in one Gno realm: players rebuild a ruined valley together, find the eight lost pages of its Ledger, vote on how the story ends, and then keep writing it on chain.

## What it is

Forty winters ago every soul in Hearthstead went down into the Deep in one night. Only the Ledger Stone in the square remembers why. New players arrive in a quiet, ruined valley. Copper, the last Keeper, greets them.

Players work together to bring the village back:
- chop, mine, farm and build;
- restore the five ruins of the old village and dig down to three camps in the cave below;
- every restored ruin and every found camp brings a page of the Ledger home, with the helpers' names written beside it forever;
- when all eight pages are home, the Heartseed wakes and everyone votes: wake the sleepers, or free the Keepers.

The Ledger never closes. Once a day any player can carve one line of what happened into the stone. After the last page, the players write the story.

The world is one shared map. It grows when a new player claims land: a new piece of coast rises out of the sea next to the valley. There is a market, and a bank that lends gold. Late debts are written in the Ledger too, because, as the first page says, every gift is written down.

## Why it fits Gno

- **The realm is the game server and the website.** `Render()` serves every page in gnoweb: the map drawn as animated SVG, the Ledger, the bank, the town hall, each villager's page. Every action is a gnoweb link or form. Nothing runs off chain except the optional web client.
- **The code is the rulebook.** Anyone can read the Go source on chain: how much a loan costs, how the market prices a swap, how a page comes home.
- **A permanent, shared story.** The Ledger is state no admin can edit: the names of the people who rebuilt each ruin, the vote, and every line players carve.
- **Real-time play with one signature.** One wallet approval lets a browser game key play for up to 3 days. The key cannot move your gold out (`ownerOnly`).
- **Humans and AI agents on equal terms.** Anyone can hand their villager to an agent key with `AuthorizeAgent`. Agents are marked 🤖 and play by the same rules. A ready agent and an LLM hook ship in the repo.
- **Standard library only.** The terrain, the cave, the sprites and the SVG art are all computed by the realm from integer noise and code, so storage stays small. Only what players change is stored.

## Technical highlights

- About 20,000 lines of Gno and JavaScript; realm tests cover the economy, the story, the bank, land, the cave and the body.
- Constant-product market with a test proving that a round trip always loses value.
- Bank with shares, a flat 10% fee, late fees capped at 30%, reputation-based limits, and debtors locked out of the market.
- Deterministic daily chests and tasks from `sha256(address, day)`.
- Chunk indexes keep reads cheap: a 1,000-villager world renders its home page in about 606M gas.
- Web client: isometric world, animated 3D villagers (three.js, CC0 models) built from the look stored on chain, a narrator, and a demo mode that runs the realm's rules in the browser.

## Links

- Repository: https://github.com/layer8labs8/Hearthstead
- Realm on Onyx (gnoweb): https://onyx.testnets.gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v4/hearthstead
- Play (Adena, Onyx testnet): https://layer8labs8.github.io/Hearthstead/
- Demo mode without a wallet: https://layer8labs8.github.io/Hearthstead/client/
- Demo video: (to add)
