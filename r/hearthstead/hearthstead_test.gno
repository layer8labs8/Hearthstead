package hearthstead

import (
	"chain"
	"strconv"
	"strings"
	"testing"
	"time"
)

var (
	alice = chain.PackageAddress("gno.land/r/test/alice")
	bob   = chain.PackageAddress("gno.land/r/test/bob")
	sess1 = chain.PackageAddress("gno.land/r/test/sess1")
)

func reset() {
	fgEdits = map[int]int{}
	fgOrder = nil
	bgEdits = map[int]int{}
	bgOrder = nil
	signs = map[int]string{}
	players = map[address]*Player{}
	byName = map[string]address{}
	joinOrder = nil
	sessions = map[address]*Session{}
	sessionOf = map[address]address{}
	chatLog = nil
	ugnotIn = 0
}

func mustAbort(t *testing.T, want string, fn func()) {
	t.Helper()
	var got any
	func() {
		defer func() {
			if r := recover(); r != nil {
				got = r
			}
		}()
		got = revive(fn)
	}()
	if got == nil {
		t.Fatalf("expected panic containing %q, got none", want)
	}
	var msg string
	switch v := got.(type) {
	case string:
		msg = v
	case error:
		msg = v.Error()
	default:
		msg = "panic"
	}
	if !strings.Contains(strings.ToLower(msg), strings.ToLower(want)) {
		t.Fatalf("panic %q does not contain %q", msg, want)
	}
}

func TestWorldBiomesAndStarterLodge(cur realm, t *testing.T) {
	reset()
	// Lake exists in Pinewood
	if fgAt(51, 34) != TileWater {
		t.Fatalf("expected lake water at 51,34, got %d", fgAt(51, 34))
	}
	// Starter lodge in Meadow with real timber backwalls, doors, workbench, furnace, campfire & sign
	if fgAt(126, 31) != TileWorkbench || fgAt(130, 31) != TileFurnace || bgAt(128, 29) != WallTimber {
		t.Fatalf("starter lodge incomplete: bench=%d furnace=%d bg=%d", fgAt(126, 31), fgAt(130, 31), bgAt(128, 29))
	}
	if fgAt(136, 31) != TileCampfire || signTextAt(120, 31) != "Welcome to Hearthstead!" {
		t.Fatalf("missing campfire or welcome sign")
	}
	// Bedrock floor unbreakable
	if fgAt(128, WorldH-1) != TileBedrock {
		t.Fatal("bottom must be bedrock")
	}
}

func TestWorldEditTierGateAndBackwalls(cur realm, t *testing.T) {
	reset()
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur), "Alice")
	p := players[alice]

	// Starter kit includes Wood Pickaxe (tier 1) and 8 Planks
	if p.bestPickTier() != 1 || p.qty(TilePlanks) != 8 {
		t.Fatalf("unexpected starter kit: tier=%d planks=%d", p.bestPickTier(), p.qty(TilePlanks))
	}

	// Cannot place dirt without digging any first (zero free-block exploit!)
	mustAbort(t, "need 1 dirt", func() {
		WorldEdit(cross(cur), "0,127,31,"+strconv.Itoa(TileDirt))
	})

	// Dig a natural stone tile (tier 1 OK!) and find an iron ore tile (tier 2 required!)
	stoneX, stoneY := -1, -1
	ironX, ironY := -1, -1
	for y := 35; y < 85; y++ {
		for x := 120; x < 180; x++ {
			k := fgAt(x, y)
			if stoneX < 0 && k == TileStone {
				stoneX, stoneY = x, y
			}
			if ironX < 0 && k == TileIronOre {
				ironX, ironY = x, y
			}
		}
	}
	if stoneX < 0 || ironX < 0 {
		t.Fatalf("expected natural stone and iron ore in worldgen")
	}

	// Iron ore must reject tier-1 Wood Pickaxe
	mustAbort(t, "stronger pickaxe", func() {
		WorldEdit(cross(cur), "0,"+strconv.Itoa(ironX)+","+strconv.Itoa(ironY)+",0")
	})

	// Dig stone -> +1 cobble, craft Timber Walls from 1 Plank -> +4 Timber Wall, place bg wall & toggle door
	n := WorldEdit(cross(cur), "0,"+strconv.Itoa(stoneX)+","+strconv.Itoa(stoneY)+",0;0,122,31,"+strconv.Itoa(TileDoorClosed))
	if n != 2 || p.qty(TileCobble) != 1 || fgAt(122, 31) != TileDoorClosed {
		t.Fatalf("batch edit failed: n=%d cobble=%d door=%d", n, p.qty(TileCobble), fgAt(122, 31))
	}

	// Craft 4 Timber Walls from 1 Plank (recipe 4) and place one on background layer at (138, 30)
	Craft(cross(cur), 4, 1)
	if p.qty(ItemWallTimber) != 4 {
		t.Fatalf("expected 4 timber walls, got %d", p.qty(ItemWallTimber))
	}
	WorldEdit(cross(cur), "1,138,30,"+strconv.Itoa(WallTimber))
	if bgAt(138, 30) != WallTimber || p.qty(ItemWallTimber) != 3 {
		t.Fatalf("bg wall placement failed: bg=%d left=%d", bgAt(138, 30), p.qty(ItemWallTimber))
	}
	// Removing placed bg wall refunds exact item
	WorldEdit(cross(cur), "1,138,30,0")
	if bgAt(138, 30) != WallNone || p.qty(ItemWallTimber) != 4 {
		t.Fatalf("bg wall refund failed: bg=%d left=%d", bgAt(138, 30), p.qty(ItemWallTimber))
	}
}

func TestProgressionCraftSmeltSignSlayAndTrade(cur realm, t *testing.T) {
	reset()
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur), "Alice")
	p := players[alice]

	// Grant raw materials from mining & test Stone Pickaxe -> Iron Ingot -> Iron Pickaxe -> Sign
	p.addItem(TileCobble, 6)
	p.addItem(ItemIronOre, 5)
	p.addItem(ItemCoal, 6)

	// Recipe 1: 2 batches (4 Planks -> 8 Sticks); Recipe 10: Stone Pickaxe (3 Cobble + 2 Sticks)
	Craft(cross(cur), 1, 2)
	Craft(cross(cur), 10, 1)
	if p.bestPickTier() != 2 {
		t.Fatalf("expected tier 2 Stone Pickaxe, got %d", p.bestPickTier())
	}

	// Recipe 26: Smelt 3 Iron Ore + 3 Coal -> 3 Iron Ingots; Recipe 13: Iron Pickaxe
	Craft(cross(cur), 26, 3)
	Craft(cross(cur), 13, 1)
	if p.bestPickTier() != 3 {
		t.Fatalf("expected tier 3 Iron Pickaxe, got %d", p.bestPickTier())
	}

	// Recipe 25: Craft Sign (2 Planks + 1 Stick) & PlaceSign
	Craft(cross(cur), 25, 1)
	PlaceSign(cross(cur), 137, 31, "Alice's Forge")
	if signTextAt(137, 31) != "Alice's Forge" {
		t.Fatalf("sign text mismatch: %q", signTextAt(137, 31))
	}
	mustAbort(t, "plain ASCII", func() {
		PlaceSign(cross(cur), 137, 31, "<bad>")
	})

	// Slay creatures & verify HEARTH + loot + daily cap
	h0 := p.Hearth
	Slay(cross(cur), 0)
	Slay(cross(cur), 1)
	Slay(cross(cur), 2)
	if p.Hearth != h0+11 || p.Slain != 3 {
		t.Fatalf("slay loot mismatch: hearth=%d slain=%d", p.Hearth, p.Slain)
	}
	// Trade remaining coal for HEARTH
	earned := Trade(cross(cur), ItemCoal, 2)
	if earned != 4 {
		t.Fatalf("expected 4 HEARTH from 2 coal, got %d", earned)
	}
	for i := 3; i < MaxDailyKills; i++ {
		Slay(cross(cur), 0)
	}
	mustAbort(t, "daily creature bounty", func() {
		Slay(cross(cur), 0)
	})
}

func TestSessionsAgentsRenderAndAPI(cur realm, t *testing.T) {
	reset()
	testing.SetRealm(testing.NewUserRealm(alice))
	Join(cross(cur), "Alice")
	AuthorizeSession(cross(cur), sess1, 24)

	testing.SetRealm(testing.NewUserRealm(bob))
	Join(cross(cur), "Bob")
	DeclareAgent(cross(cur))

	// Session key acts as Alice without wallet popups
	testing.SetRealm(testing.NewUserRealm(sess1))
	Move(cross(cur), 130, 31)
	Say(cross(cur), "Building a bridge to Pinewood!")
	if players[alice].X != 130 || players[alice].LastSaid != "Building a bridge to Pinewood!" {
		t.Fatal("session key Move/Say failed")
	}
	// Session key cannot transfer HEARTH (ownerOnly guard)
	mustAbort(t, "own wallet", func() {
		Transfer(cross(cur), bob, 5)
	})

	// Owner can transfer HEARTH & revoke session
	testing.SetRealm(testing.NewUserRealm(alice))
	Transfer(cross(cur), bob, 5)
	if BalanceOf(bob) != 15 || TotalSupply() != 20 {
		t.Fatalf("transfer/supply mismatch: bob=%d total=%d", BalanceOf(bob), TotalSupply())
	}
	RevokeSession(cross(cur))
	if k, _ := SessionOf(alice); k != "" {
		t.Fatal("session not revoked")
	}

	// Render live SVG & JSON API
	home := Render("")
	if !strings.Contains(home, "data:image/svg+xml;base64,") {
		t.Fatal("home render missing SVG cross-section")
	}
	live := Render("api/live/Alice")
	if !strings.Contains(live, `"v":4`) || !strings.Contains(live, `"Building a bridge to Pinewood!"`) || !strings.Contains(live, `"bag":{`) {
		t.Fatalf("api/live missing expected fields: %s", live)
	}
	_ = time.Now()
}
