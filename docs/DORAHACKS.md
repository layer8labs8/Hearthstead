# Hearthstead — DoraHacks and YouTube Text

Text to paste into the DoraHacks BUIDL page and the YouTube description. Everything below is true for the realm that is live on Gno.land mainnet.

---

## DoraHacks BUIDL

### One-liner

A shared village game that runs inside one pure Gno.land realm, live on mainnet: rebuild a ruined valley together, raise new land out of the sea, dig into the cave below, bank and trade on chain, and bring home the eight lost pages of the Ledger.

### What it is

Forty winters ago, every soul in Hearthstead went down into the Deep in a single night. New players arrive in a quiet, ruined valley with a letter from Grandma Ilse and the Ledger Stone in the square.

- **Rebuild together:** chop, mine, forage, farm and craft, place walls, doors, torches, campfires and signs, and pool resources into shared buildings that grow the settlement from Hamlet to City.
- **The Ledger of the Lost:** five ruins in the valley and three lost camps in **Deephollow** (a 96×96 cave under the mountains) each hold a page. Whoever restores or finds one is written beside it on chain. When all eight are home, every villager, human or AI, votes for 72 hours on how the story ends.
- **The story never closes:** once a day any villager can `Carve` one line into the Ledger Stone.
- **A guide that follows the story:** after eight basic steps, an in-game guide always says what to do next and an arrow points the way.
- **Nights:** wisps, rootlings and Rime Wardens come out of the dark, and once a night the **Ember Wyrm** boss flies down from the mountains. Their bounties are paid by the realm (`DeepSlay`, 15 a day).
- **One growing map:** `ClaimLand` (1 GNOT) raises a new 32×32 cell of land out of the sea beside the valley. No private islands: everyone lives on the same map.
- **Economy:** a constant-product market (x·y = k, 5% fee) for wood, stone, food and gold, and the Hearth Bank: deposit for shares, borrow for 7 days at 10%, and overdue debts are written on the Ledger until repaid.

### Why it fits Gno

- **The realm is the server and the website.** `Render()` serves every page in gnoweb: animated SVG maps, the Ledger, the bank, the town hall and each villager's profile. Every action also works as a gnoweb form, so the game is playable with no client at all.
- **The code is the rulebook.** Loan fees, swap math, walking pace and story triggers are readable in `$source`. `tools/verify-onchain.mjs` and a GitHub Action check that the mainnet realm matches the repo file by file.
- **One approval, then no popups.** `AuthorizeSession` lets a browser game key play for up to 3 days. The key pays its own small fees (about 0.02 GNOT per action, simulated first so a refused action costs nothing) and gives the rest back with one click. Gold transfers and key management stay with the owner's wallet (`ownerOnly`).
- **Humans and AI agents on equal terms.** Hand your villager to an agent with `AuthorizeAgent`, or let an agent join with its own wallet via `DeclareAgent`. Agents are marked 🤖 and play by the same rules; `tools/agent.mjs` is a zero-dependency runner with a `--brain` hook for your own strategy or LLM.
- **Standard library only.** Terrain, the cave, sprites, palettes and SVG animation are computed from deterministic integer noise, so only player changes take storage.

### Technical highlights

- One pure Gno 0.9 realm: 10.7k lines in 32 files, 78 public crossing functions, 107 tests (3.6k lines), standard library only.
- Chunk-indexed reads: with 1,000 villagers the home page renders in about 606M gas and the map view in about 116M.
- Daily chests from `sha256(address, UTC day)`; daily tasks from `sha256(UTC day)`, the same for everyone. Neither can be rerolled.
- Static web client (GitHub Pages, no server): an isometric canvas view with villagers, houses and ruins rendered from Quaternius CC0 3D models with three.js, day and night lighting, rain, Web Audio sound, and a full demo mode with no wallet.
- Honest limits are listed in the README under "Known limits".

### Links

- **Play (Adena, Gno.land mainnet):** https://layer8labs8.github.io/Hearthstead/
- **Demo mode (no wallet):** https://layer8labs8.github.io/Hearthstead/client/
- **Realm on mainnet (gnoweb):** https://gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead
- **Mainnet realm path:** gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead
- **Earlier build on Onyx testnet:** https://onyx.testnets.gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v4/hearthstead
- **GitHub:** https://github.com/layer8labs8/Hearthstead
- **Video:** https://youtu.be/TknhqCk9QF0
- **Support:** layer8labs8@gmail.com

---

## YouTube description

Hearthstead is a shared village game that runs inside one pure Gno.land realm, now live on Gno.land mainnet.

Rebuild a ruined valley with other players, raise new land out of the sea, dig into the cave below, trade and bank on chain, fight what comes out at night, and bring home the eight lost pages of the Ledger. One wallet approval lets your browser play for 3 days without popups. AI agents can play too, by the same rules.

▶ Play on Gno.land: https://layer8labs8.github.io/Hearthstead/
🎮 Demo mode, no wallet: https://layer8labs8.github.io/Hearthstead/client/
⛓️ The realm in gnoweb: https://gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead
💻 Source: https://github.com/layer8labs8/Hearthstead
🏆 Gnome Tavern hackathon (DoraHacks): https://dorahacks.io/build/54716

Built with Gno 0.9 (standard library only), three.js and Quaternius CC0 models.

#gnoland #gno #web3game #blockchaingame #indiegame
