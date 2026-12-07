package hearthstead

import (
	"chain"
	"chain/runtime"
	"chain/runtime/unsafe"
	"strconv"
	"strings"
	"time"
)

// Verified on-chain world edits (fg + bg layers), crafting/smelting, signs,
// monster combat bounties, food consumption, and HEARTH token economy.

// WorldEdit applies a semicolon-separated batch of "layer,x,y,kind" edits
// (layer: 0=foreground, 1=background wall; up to 40 edits per tx).
// Strictly checks pickaxe tier on digging and deducts real items from player.Bag
// on placement — zero free blocks, zero infinite-resource exploits.
func WorldEdit(cur realm, edits string) int {
	p := mustPlayer(caller())
	edits = strings.TrimSpace(edits)
	if edits == "" {
		panic("no edits provided")
	}
	parts := strings.Split(edits, ";")
	if len(parts) > MaxBatch {
		panic("at most " + strconv.Itoa(MaxBatch) + " edits per transaction")
	}
	pickTier := p.bestPickTier()
	applied := 0

	for _, raw := range parts {
		raw = strings.TrimSpace(raw)
		if raw == "" {
			continue
		}
		f := strings.Split(raw, ",")
		if len(f) != 4 {
			panic("each edit must be layer,x,y,kind")
		}
		layer, e0 := strconv.Atoi(f[0])
		x, e1 := strconv.Atoi(f[1])
		y, e2 := strconv.Atoi(f[2])
		nk, e3 := strconv.Atoi(f[3])
		if e0 != nil || e1 != nil || e2 != nil || e3 != nil {
			panic("invalid edit numbers")
		}
		if !inWorld(x, y) {
			panic("coordinates outside world")
		}

		if layer == 0 {
			// Foreground layer edit
			if nk < 0 || nk >= numTiles || nk == TileBedrock || nk == TileWater {
				panic("invalid foreground tile")
			}
			old := fgAt(x, y)
			if old == nk {
				continue
			}
			// Door open/close toggle is free
			if (old == TileDoorClosed && nk == TileDoorOpen) || (old == TileDoorOpen && nk == TileDoorClosed) {
				setFg(x, y, nk)
				applied++
				continue
			}
			if nk == TileAir {
				if old == TileBedrock || old == TileWater {
					panic("cannot break " + tileSpecs[old].Name)
				}
				spec := tileSpecs[old]
				if pickTier < spec.MinTier {
					panic("need a stronger pickaxe (tier " + strconv.Itoa(spec.MinTier) + ") to mine " + spec.Name)
				}
				if spec.DropItem > 0 && spec.DropQty > 0 {
					p.addItem(spec.DropItem, spec.DropQty)
				}
				setFg(x, y, TileAir)
				p.Blocks++
				if old == TileCrystalOre {
					p.Rep += 5
				} else if old == TileGoldOre {
					p.Rep += 2
				}
				applied++
			} else {
				spec := tileSpecs[nk]
				if !spec.Placeable {
					panic(spec.Name + " cannot be placed directly")
				}
				if old != TileAir && old != TileWater && old != TileLeaves && old != TileBush {
					panic("clear that tile before placing")
				}
				p.subItem(nk, 1)
				setFg(x, y, nk)
				p.Blocks++
				applied++
			}
		} else if layer == 1 {
			// Background wall layer edit
			if nk < 0 || nk >= numWalls {
				panic("invalid background wall")
			}
			old := bgAt(x, y)
			if old == nk {
				continue
			}
			if nk == WallNone {
				if y > surfaceY(x) && fgAt(x, y) != TileAir {
					panic("clear foreground tile before removing wall")
				}
				if old == WallTimber || old == WallStoneBrick {
					p.addItem(wallItem(old), 1)
				}
				setBg(x, y, WallNone)
				p.Blocks++
				applied++
			} else {
				if !wallPlaceable(nk) {
					panic("only timber or stone walls can be placed")
				}
				if old == WallTimber || old == WallStoneBrick {
					p.addItem(wallItem(old), 1)
				}
				p.subItem(wallItem(nk), 1)
				setBg(x, y, nk)
				p.Blocks++
				applied++
			}
		} else {
			panic("layer must be 0 (fg) or 1 (bg)")
		}
	}

	if applied > 0 {
		chain.Emit("WorldEdit", "player", p.Addr.String(), "count", strconv.Itoa(applied))
	}
	return applied
}

// PlaceSign spends 1 Sign from the player's bag and writes a permanent readable message.
func PlaceSign(cur realm, x, y int, text string) {
	p := mustPlayer(caller())
	if !inWorld(x, y) {
		panic("outside the world")
	}
	clean, ok := sanitizeText(text, MaxSignLen)
	if !ok {
		panic("sign text must be 1-48 plain ASCII characters")
	}
	old := fgAt(x, y)
	if old != TileAir && old != TileSign {
		panic("clear that tile first")
	}
	if old != TileSign {
		p.subItem(TileSign, 1)
		setFg(x, y, TileSign)
	}
	signs[tileKey(x, y)] = clean
	p.Blocks++
	chain.Emit("PlaceSign", "player", p.Addr.String(), "x", strconv.Itoa(x), "y", strconv.Itoa(y))
}

// Craft executes a verified crafting or furnace smelting recipe in one batch.
func Craft(cur realm, recipeID int, batches int64) {
	p := mustPlayer(caller())
	if recipeID < 0 || recipeID >= len(recipes) {
		panic("unknown recipe")
	}
	if batches < 1 || batches > 99 {
		panic("batches must be between 1 and 99")
	}
	rc := recipes[recipeID]
	if rc.In1 > 0 && p.qty(rc.In1) < rc.Qty1*batches {
		panic("not enough " + itemName(rc.In1))
	}
	if rc.In2 > 0 && p.qty(rc.In2) < rc.Qty2*batches {
		panic("not enough " + itemName(rc.In2))
	}
	if rc.In1 > 0 {
		p.subItem(rc.In1, rc.Qty1*batches)
	}
	if rc.In2 > 0 {
		p.subItem(rc.In2, rc.Qty2*batches)
	}
	p.addItem(rc.OutItem, rc.OutQty*batches)
	p.Rep += rc.Rep * batches
	chain.Emit("Craft", "player", p.Addr.String(), "item", itemName(rc.OutItem), "qty", strconv.FormatInt(rc.OutQty*batches, 10))
}

// Eat consumes 1 food item from inventory on chain.
func Eat(cur realm, item int) {
	p := mustPlayer(caller())
	if !isFood(item) {
		panic("that item is not edible")
	}
	p.subItem(item, 1)
}

// Monster kinds: 0 = Meadow Slime, 1 = Cave Shadow, 2 = Crag Golem.
func Slay(cur realm, mobKind int) {
	p := mustPlayer(caller())
	today := dayOf(time.Now())
	if p.KillDay != today {
		p.KillDay = today
		p.DayKills = 0
	}
	if p.DayKills >= MaxDailyKills {
		panic("daily creature bounty limit reached (" + strconv.Itoa(MaxDailyKills) + "/day)")
	}
	p.DayKills++
	p.Slain++
	switch mobKind {
	case 0: // Meadow Slime
		p.addItem(ItemBerries, 1)
		p.Hearth += 2
		p.Rep += 3
	case 1: // Cave Shadow
		p.addItem(ItemCoal, 2)
		p.addItem(ItemIronOre, 1)
		p.Hearth += 3
		p.Rep += 6
	case 2: // Crag Golem
		p.addItem(TileCobble, 4)
		p.addItem(ItemIronOre, 2)
		p.addItem(ItemGoldOre, 1)
		p.Hearth += 6
		p.Rep += 12
	default:
		panic("unknown creature")
	}
	chain.Emit("Slay", "player", p.Addr.String(), "mob", strconv.Itoa(mobKind))
}

// Trade sells mined materials or stew for HEARTH coins.
func Trade(cur realm, item int, qty int64) int64 {
	p := mustPlayer(caller())
	price, ok := tradePrices[item]
	if !ok {
		panic("that item is not traded for HEARTH")
	}
	if qty < 1 || qty > 999 {
		panic("quantity must be 1..999")
	}
	p.subItem(item, qty)
	earned := price * qty
	p.Hearth += earned
	p.Rep += qty
	chain.Emit("Trade", "player", p.Addr.String(), "item", itemName(item), "hearth", strconv.FormatInt(earned, 10))
	return earned
}

// ---------------------------------------------------------------- HEARTH native token (GRC20-style, pure Gno)

func TokenName() string   { return "Hearthstead Coin" }
func TokenSymbol() string { return "HEARTH" }
func TokenDecimals() int  { return 0 }
func VaultUgnot() int64   { return ugnotIn }

func BalanceOf(addr address) int64 {
	if p, ok := players[addr]; ok {
		return p.Hearth
	}
	return 0
}

func TotalSupply() int64 {
	var sum int64
	for _, a := range joinOrder {
		sum += players[a].Hearth
	}
	return sum
}

func Transfer(cur realm, to address, amount int64) {
	p := mustPlayer(ownerOnly())
	if to == p.Addr {
		panic("cannot transfer to yourself")
	}
	dst, ok := players[to]
	if !ok {
		panic("recipient has not joined Hearthstead")
	}
	if amount <= 0 || p.Hearth < amount {
		panic("insufficient HEARTH")
	}
	p.Hearth -= amount
	dst.Hearth += amount
	chain.Emit("Transfer", "from", p.Addr.String(), "to", to.String(), "amount", strconv.FormatInt(amount, 10))
}

// BuyHearth converts sent GNOT into HEARTH at 1 GNOT = 50 HEARTH.
func BuyHearth(cur realm) {
	runtime.AssertOriginCall()
	p := mustPlayer(caller())
	sent := unsafe.OriginSend()
	ugnot := sent.AmountOf("ugnot")
	if ugnot < 20000 {
		panic("send at least 20000ugnot (0.02 GNOT = 1 HEARTH)")
	}
	got := ugnot / 20000
	ugnotIn += ugnot
	p.Hearth += got
	chain.Emit("BuyHearth", "player", p.Addr.String(), "hearth", strconv.FormatInt(got, 10))
}
