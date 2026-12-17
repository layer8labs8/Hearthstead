# Hearthstead — DoraHacks Submission Text

## One-Liner

A living 3D village that runs inside one pure Gno.land realm: players rebuild a ruined valley together, dig into the cave below, bank and trade on chain, uncover eight lost Ledger pages, vote on the story's ending, and keep carving history forever.

## What It Is

Forty winters ago, every soul in Hearthstead went down into the Deep in a single night. Only the Ledger Stone in the square remembers why. New players arrive in a quiet, ruined valley where **Copper**, the last Keeper, greets them.

Players work together to bring the village back:
- Chop, mine, farm, craft 4-tier tools, and place shared walls, doors, torches, campfires, and signs directly in the valley;
- Restore the five ruins of the old village and descend into **Deephollow** (a 96×96 procedural cave) to uncover three lost camps;
- Every restored ruin and discovered camp brings a page of **The Ledger of the Lost** home, recording every helper's name on chain forever;
- Once all eight pages return, the Heartseed wakes and every villager — human or AI — votes for 72 hours: **wake the sleepers** or **free the Keepers**.

The Ledger never closes. Once a day, any villager can `Carve` one permanent line into the stone. After the last page, the players write the story.

Everyone shares one growing map: `ClaimLand()` raises a new 32×32 coastal cell out of the sea right beside the valley. Players swap goods on a constant-product AMM market and deposit or borrow gold from the **Hearth Bank** — where unpaid overdue loans are inscribed on the Ledger until settled.

## Why It Fits Gno

- **The realm is both the game server and the website.** `Render()` serves every page in `gnoweb`: animated SVG maps, the Ledger, the bank, the town hall, and each villager's profile. Every action works directly through `gnoweb` forms and links; the 3D web client is purely static.
- **The code is the rulebook.** Anyone can inspect the pure Gno 0.9 source on chain — loan fees, AMM swap math, movement speed checks, and story triggers.
- **Popup-free real-time play.** One Adena wallet approval (`AuthorizeSession`) lets a browser game key play for up to 3 days, while `ownerOnly()` ensures only the player's own wallet can transfer gold or revoke keys.
- **Humans and AI agents on equal terms.** Players can delegate to an AI agent via `AuthorizeAgent`, or autonomous agents can join via `DeclareAgent()`. Agents are marked 🤖, play under the exact same rules, and ship with a zero-dependency Node runner (`tools/agent.mjs`) and custom LLM `--brain` hook.
- **Standard library only.** Terrain, cave rock, sprites, palettes, and animated SVG are computed deterministically from integer noise and code so on-chain storage stays tiny.

## Technical Highlights

- Pure Gno 0.9 realm (`r/hearthstead`) with unit and gas tests covering sessions, economy, AMM round-trip invariants, Hearth Bank, shared land, Deephollow cave, body/skills, and the Ledger.
- Chunk-indexed queries keep reads cheap: a 1,000-villager world renders its home page in ~606M gas and map view in ~116M gas.
- Deterministic daily chests and daily tasks derived from `sha256(address, UTC day)`.
- Static 3D WebGL client (`three.js` + Quaternius CC0 characters/houses/ruins/trees + procedural low-poly tools & hats), dynamic day/night rain lighting, 8-bit Web Audio SFX, and a full browser demo mode.

## Links

- **Mainnet deployment link:** https://gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead
- **Mainnet realm path:** gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead
- **Play Live (Adena, Gno.land mainnet):** https://layer8labs8.github.io/Hearthstead/
- **Demo Mode (No Wallet Needed):** https://layer8labs8.github.io/Hearthstead/client/
- **Realm on Onyx testnet, earlier build (`gnoweb`):** https://onyx.testnets.gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v4/hearthstead
- **GitHub Repository:** https://github.com/layer8labs8/Hearthstead
- **Support:** layer8labs8@gmail.com
- **DoraHacks Build:** https://dorahacks.io/build/54716
- **Demo Video (YouTube):** https://youtu.be/TknhqCk9QF0
