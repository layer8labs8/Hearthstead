# Hearthstead — Demo Video Script & Submission Checklist

## 🎬 Demo Video Script (~1:36, 1280×720 @ 30fps)

Timed for `docs/hearthstead-demo-master.mp4` (read at a natural, relaxed pace ~130 WPM).

### `0:00–0:04` · Title Card
> **Voiceover:** *"Welcome to Hearthstead."*

### `0:04–0:16` · The Living 3D Valley
- **Visual:** Sunlit 3D valley with Quaternius medieval houses, animated villagers walking & chopping, ruins with Ledger scrolls, smooth camera rotation.
> **Voiceover:** *"A living village built inside a single Gno.land realm. Every tree, house, ledger page, and coin lives on chain—while you explore a shared 3D valley."*

### `0:16–0:30` · 3D Creator & 1-Signature Play
- **Visual:** Rotating 3D villager customization (straw hat, ranger hood, outfits, gloves) → Wallet modal with Adena and the 3-day game key approval (`AuthorizeSession`).
> **Voiceover:** *"Customize your villager in real-time 3D, then connect Adena and approve just one transaction. That authorizes a browser game key for three days—so you play smoothly without wallet popups."*

### `0:30–0:50` · Gather, Build Walls & Dynamic Night
- **Visual:** Swinging the 3D axe, placing timber walls, stone corners, a door, campfire, and torches using the `1–9` hotbar, then switching to cozy rain-lit Night mode (`N`) with glowing windows and torch pools.
> **Voiceover:** *"Chop timber, gather stone, and shape the shared valley directly using the hotbar—placing timber walls, stone corners, doors, campfires, and torches. When dusk falls, lanterns light up the rain while night creatures creep out of the woods."*

### `0:50–1:08` · Deephollow Cave & The Ledger of the Lost
- **Visual:** Descending (`X`) into the 96×96 isometric Deephollow cave, lighting crystal/iron/gold veins with torches → opening **The Ledger of the Lost** (`J`) showing the 8 scattered pages and permanent on-chain `Carve` chronicle.
> **Voiceover:** *"Climb down into Deephollow, a ninety-six by ninety-six underground cave full of iron, gold, crystal, and lost camps. Restore ruins and uncover eight scattered Ledger pages—then vote on the village's fate and carve your own permanent history on chain."*

### `1:08–1:22` · Economy, Skills & AI Agents
- **Visual:** Town Hall, Constant-Product AMM Market & **Hearth Bank** (`M`), Body & Skills (`U`), and Leaderboard (`K`) showing Humans vs AI Agents (`🤖`).
> **Voiceover:** *"Swap goods on the on-chain market, deposit or borrow at the Hearth Bank, train your skills, or hand your villager to an AI agent playing by the exact same rules."*

### `1:22–1:36` · Pure Gno Under the Hood & Outro
- **Visual:** Live animated on-chain SVG rendered directly by `Render()` inside `gnoweb` (`era4-city-festival.svg`) → Closing CTA card with Play URL, GitHub repo, the mainnet realm, and `gno test ./r/hearthstead` PASS.
> **Voiceover:** *"The entire game is pure Gno zero point nine with zero external dependencies—even rendering animated SVG directly inside gnoweb. Play Hearthstead today on Gno.land."*

---

## ✅ Submission Checklist
- [x] `gno test ./r/hearthstead` passes.
- [x] Earlier build live on Onyx testnet: `gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/v4/hearthstead`.
- [x] Web client live on GitHub Pages with Adena and support links (faucet link on testnet).
- [x] Realm live on mainnet: gno.land/r/g1kspgprpkgljvjz8wtpc7y2sqpupcfujtawpsge/hearthstead (`node tools/verify-onchain.mjs` and the "deployed realm matches repo" Action confirm every file matches).
- [x] Client defaults to mainnet; fees are simulated per action (about 0.015–0.025 GNOT) and the game key refunds on **end & refund**.
- [x] Known limits written down in the README (client-trusted cave bounties, the `:world` page at three lands, the 200-line stone, bank rounding, what a game key can do).
- [x] Added after the video: in-game story guide with a goal arrow, night creatures that no longer get stuck, the Ember Wyrm boss, H to jump between your land and the village.
- [x] 100% Quaternius CC0 + procedural Three.js 3D assets (zero unused packs).
- [x] Public repository with showcase README and 1280×720 screenshots.
- [x] HD 1280×720 demo video recorded & edited (`docs/hearthstead-demo-master.mp4`).
- [x] Record voiceover, edit final 1:21 trailer, upload to YouTube (`https://youtu.be/TknhqCk9QF0`), and add link to `README.md` & `docs/DORAHACKS.md`.
- [x] Populate live Onyx `v4` village (4 villagers including 3 AI agents, 4 buildings, 3 Ledger pages, Ledger chronicle, Hearth Bank, Deephollow cave, coastal land, chat).
- [x] Submit on DoraHacks (`https://dorahacks.io/build/54716`).
- [ ] Paste the mainnet text from `docs/DORAHACKS.md` into the BUIDL page and the YouTube description.
