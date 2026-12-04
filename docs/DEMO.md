# Hearthstead — 2-Minute Demo Script & DoraHacks Checklist

## 🎬 Shot-by-Shot Demo Video Script (~2:00)

### 0:00–0:20 · The Hook (Open Live Onyx Realm in `gnoweb`)
- Show the live `gnoweb` realm page (`https://onyx.gno.land/r/<namespace>/hearthstead`) with the animated pixel-art map front and center (chimney smoke, spinning windmill, drifting clouds, custom avatars, auto-generated village paths).
- **Voiceover:** *"This is Hearthstead — a 128×128 multiplayer pixel-art world running 100% inside a single pure-Gno smart contract. Zero React, zero Web2 servers, zero external dependencies, and zero storage for all 16,384 tiles."*

### 0:20–0:55 · 60-Second Live Gameplay (Adena Wallet)
1. Type a name in `<gno-form exec="Join">` and sign in Adena → refresh to show your villager spawned in the central valley.
2. Open your villager card (`:v/<name>`) → point out the `<gno-columns>` profile, **⚡ 4/4 Daily Forage Energy**, and **1-click Smart Travel buttons** (no coordinate typing!).
3. Click **`[⚡ Forage now]`** → instant resource harvest in 1 transaction!
4. Go back to Home → click **`ContributeBundle`** (1 low-fee tx for multiple resources) to **finish the open House** → refresh and watch the finished house with chimney smoke & auto-generated footpath appear live on the SVG map!
5. Click into the building's plaque (`:b/<id>`) to show the focused map and your **animated pixel-art avatar carved as Lead Builder**.

### 0:55–1:30 · World Depth & Visual Polish
- Open **`:wardrobe`** → show the animated SVG hat/tool showcase and equip an outfit (`SetLook`).
- Open **`:world`** → show the 128×128 minimap with rare landmarks (+30% yield) and the pulsing **Wandering Merchant** camp.
- Open **`:town`** → show the **Town Treasury**, **Market constant-product AMM (`x·y=k`)**, and **24h Festival** (show `preview.html` Era 4 Royal City with animated fireworks, night fireflies, and autumn falling leaves!).

### 1:30–2:00 · Gno Engineering, Gas & AI Composability
- Show **`:api/world`** and **`:api/v/<name>`** live JSON endpoints (ready for `gnomcp` / autonomous AI villagers) and mention `RenderBadgeSVG(name)` for embedding live citizen cards in other Gno realms.
- Show `gno test -v ./r/hearthstead` passing all **53 tests** and flash the Before/After gas table (62% lower minimap gas, 15–17× faster town operations, ~80K–1.6M net gas per player write tx).
- **Closing line:** *"Pure Gno, ultra-low fees, composable, and alive on Onyx testnet — come build Hearthstead together."*

---

## ✅ DoraHacks Submission Checklist
- [ ] Update `r/hearthstead/gnomod.toml` with your Onyx namespace (`gno.land/r/<username>/hearthstead`).
- [ ] Run `gno test ./r/hearthstead` and verify 53/53 pass.
- [ ] Deploy to Onyx testnet (`./tools/deploy-onyx.sh`) and seed 1–2 finished buildings + 1 almost-finished site (e.g. 30/40 wood, 10/10 stone) so judges can finish a building in 1 click!
- [ ] Push repository publicly to GitHub (verify all 6 animated SVGs in `README.md` render properly on GitHub).
- [ ] Record the 2-minute demo video (1080p, crisp audio) and attach the live Onyx URL + GitHub repo link on DoraHacks before **Dec 18, 2026 01:00 UTC**.
