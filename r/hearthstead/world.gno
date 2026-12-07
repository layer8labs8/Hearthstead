package hearthstead

// Deterministic 256x96 3-biome side-view world generator (fg + bg layers).
// Bit-identical to client/src/world.js so only modified tiles are stored on chain.

const (
	WorldW     = 256
	WorldH     = 96
	SpawnX     = 128
	SpawnY     = 31
	WorldSeed  = 20261218
	MaxEdits   = 6000
	MaxBatch   = 40
	MaxSignLen = 48
)

var (
	fgEdits = map[int]int{}    // y*WorldW + x -> foreground tile ID
	fgOrder []int              // deterministic order for API & SVG
	bgEdits = map[int]int{}    // y*WorldW + x -> background wall ID
	bgOrder []int              // deterministic order
	signs   = map[int]string{} // y*WorldW + x -> sign text
)

func abs(n int) int {
	if n < 0 {
		return -n
	}
	return n
}

func tileKey(x, y int) int { return y*WorldW + x }

func inWorld(x, y int) bool { return x >= 0 && x < WorldW && y >= 0 && y < WorldH }

func hash32(x, y, seed int) uint32 {
	h := uint32(x)*374761393 + uint32(y)*668265263 + uint32(seed)*2246822519
	h = (h ^ (h >> 13)) * 1274126177
	return h ^ (h >> 16)
}

// biomeOf returns 0 = Pinewood & Lake (0..84), 1 = Hearthstead Meadow (85..170), 2 = Iron Peaks (171..255).
func biomeOf(x int) int {
	if x < 85 {
		return 0
	}
	if x <= 170 {
		return 1
	}
	return 2
}

// surfaceY computes the natural ground height for column x (pure integer math).
func surfaceY(x int) int {
	if x < 0 {
		x = 0
	}
	if x >= WorldW {
		x = WorldW - 1
	}
	// Coarse + medium waves
	x1, f1 := x>>4, x&15
	h1a := int(hash32(x1, 0, WorldSeed+11)%11) - 5
	h1b := int(hash32(x1+1, 0, WorldSeed+11)%11) - 5
	w1 := (h1a*(16-f1) + h1b*f1) / 16

	x2, f2 := x>>2, x&3
	h2a := int(hash32(x2, 1, WorldSeed+17)%5) - 2
	h2b := int(hash32(x2+1, 1, WorldSeed+17)%5) - 2
	w2 := (h2a*(4-f2) + h2b*f2) / 4

	base := 32
	if x >= 171 {
		// Smoothly rise into Iron Peaks
		rise := (x - 171) / 5
		if rise > 8 {
			rise = 8
		}
		base -= rise
	}
	y := base + w1 + w2

	// Natural lake basin in Pinewood (x = 42..60, water level y = 33)
	if x >= 40 && x <= 62 {
		d := abs(x - 51)
		if d <= 9 {
			dip := (10 - d) / 2
			if y < 33+dip {
				y = 33 + dip
			}
		}
	}
	// Flat welcoming meadow around spawn (118..138 -> y = 32)
	if x >= 118 && x <= 138 {
		y = 32
	}
	if y < 18 {
		y = 18
	}
	if y > 42 {
		y = 42
	}
	return y
}

// treeAt reports whether column x has a natural surface tree and its trunk height (0 if none).
func treeAt(x int) int {
	if x < 4 || x > WorldW-5 {
		return 0
	}
	if x >= 39 && x <= 63 {
		return 0 // lake shore
	}
	if x >= 117 && x <= 139 {
		return 0 // spawn lodge clearing
	}
	if x >= 180 {
		return 0 // rocky peaks
	}
	mod := uint32(7)
	if x < 85 {
		mod = 5 // denser Pinewood forest
	}
	h := hash32(x, 9, WorldSeed+29)
	if h%mod != 0 {
		return 0
	}
	for dx := -3; dx < 0; dx++ {
		if hash32(x+dx, 9, WorldSeed+29)%mod == 0 {
			return 0
		}
	}
	if x < 85 {
		return 5 + int(h>>4)%4 // tall pines
	}
	return 4 + int(h>>4)%3 // meadow oaks
}

// inStarterLodge marks the interior + frame of the welcoming Hearthstead Lodge (x=122..134, y=26..32).
func inStarterLodge(x, y int) bool {
	return x >= 122 && x <= 134 && y >= 26 && y <= 32
}

// genBg returns the natural background wall at (x, y).
func genBg(x, y int) int {
	if !inWorld(x, y) {
		return WallStone
	}
	if x >= 122 && x <= 134 && y >= 27 && y <= 31 {
		return WallTimber
	}
	surf := surfaceY(x)
	if y <= surf {
		return WallNone
	}
	if y-surf <= 4 {
		return WallDirt
	}
	return WallStone
}

// genFg returns the natural foreground tile at (x, y) before player edits.
func genFg(x, y int) int {
	if !inWorld(x, y) || y >= WorldH-3 {
		return TileBedrock
	}
	// Cozy starter Hearthstead Lodge (with real Timber backwalls, glass, doors, bench, furnace, campfire!)
	if inStarterLodge(x, y) {
		if y == 32 {
			return TilePlanks
		}
		if y == 26 {
			return TilePlanks
		}
		if (x == 122 || x == 134) && y >= 27 && y <= 31 {
			if y == 30 || y == 31 {
				return TileDoorOpen
			}
			return TileLog
		}
		if y == 28 && (x == 125 || x == 128 || x == 131) {
			return TileGlass
		}
		if y == 29 && (x == 124 || x == 132) {
			return TileTorch
		}
		if y == 31 && x == 126 {
			return TileWorkbench
		}
		if y == 31 && x == 130 {
			return TileFurnace
		}
		return TileAir
	}
	// Cozy campfire & welcome signpost right outside the lodge
	if x == 136 && y == 31 {
		return TileCampfire
	}
	if x == 120 && y == 31 {
		return TileSign
	}

	surf := surfaceY(x)
	// Lake water in Pinewood
	if x >= 41 && x <= 61 && y >= 33 && y < surf {
		return TileWater
	}
	if y < surf {
		// Natural trees
		if th := treeAt(x); th > 0 && y >= surf-th && y < surf {
			return TileLog
		}
		for tx := x - 2; tx <= x+2; tx++ {
			th := treeAt(tx)
			if th == 0 {
				continue
			}
			ts := surfaceY(tx)
			top := ts - th
			dx := abs(x - tx)
			if tx < 85 {
				// Conical pine tree canopy
				if y == top-2 && dx == 0 {
					return TileLeaves
				}
				if (y == top-1 || y == top) && dx <= 1 {
					return TileLeaves
				}
				if (y == top+1 || y == top+2) && dx <= 2 {
					return TileLeaves
				}
			} else {
				// Rounded oak canopy
				if y == top-2 && dx <= 1 {
					return TileLeaves
				}
				if (y == top-1 || y == top) && dx <= 2 {
					return TileLeaves
				}
			}
		}
		// Surface berry bushes (in meadow & pinewood, away from water & trees)
		if y == surf-1 && x < 170 && !(x >= 39 && x <= 63) && !(x >= 118 && x <= 138) && treeAt(x) == 0 {
			if hash32(x, 21, WorldSeed+41)%19 == 0 {
				return TileBush
			}
		}
		return TileAir
	}

	// Ground top layer
	if y == surf {
		if x >= 39 && x <= 63 && surf >= 32 {
			return TileSand
		}
		if x >= 176 {
			return TileStone
		}
		return TileGrass
	}

	depth := y - surf
	if x < 176 && depth <= 3+int(hash32(x, 3, WorldSeed+43)%2) {
		if x >= 39 && x <= 63 && depth <= 2 {
			return TileSand
		}
		return TileDirt
	}

	// Carve winding natural underground caverns below depth 7
	if depth >= 7 && y < WorldH-5 {
		cx, cy := x>>2, y>>2
		fx, fy := x&3, y&3
		c00 := int(hash32(cx, cy, WorldSeed+59) % 100)
		c10 := int(hash32(cx+1, cy, WorldSeed+59) % 100)
		c01 := int(hash32(cx, cy+1, WorldSeed+59) % 100)
		c11 := int(hash32(cx+1, cy+1, WorldSeed+59) % 100)
		top := (c00*(4-fx) + c10*fx) / 4
		bot := (c01*(4-fx) + c11*fx) / 4
		v := (top*(4-fy) + bot*fy) / 4
		if v > 68 {
			return TileAir
		}
	}

	// Ore distribution by depth & biome (Iron Peaks are richer!)
	rich := 0
	if x >= 171 {
		rich = 18
	}
	h := int(hash32(x, y, WorldSeed+67) % 1000)
	if depth >= 34 && h < 16+rich/2 {
		return TileCrystalOre
	}
	if depth >= 22 && h < 42+rich {
		return TileGoldOre
	}
	if depth >= 10 && h < 98+rich {
		return TileIronOre
	}
	if depth >= 4 && h < 162+rich {
		return TileCoalOre
	}
	if depth >= 28 {
		return TileSlate
	}
	return TileStone
}

func fgAt(x, y int) int {
	if !inWorld(x, y) {
		return TileBedrock
	}
	if k, ok := fgEdits[tileKey(x, y)]; ok {
		return k
	}
	return genFg(x, y)
}

func bgAt(x, y int) int {
	if !inWorld(x, y) {
		return WallStone
	}
	if k, ok := bgEdits[tileKey(x, y)]; ok {
		return k
	}
	return genBg(x, y)
}

func signTextAt(x, y int) string {
	if s, ok := signs[tileKey(x, y)]; ok {
		return s
	}
	if x == 120 && y == 31 && fgAt(x, y) == TileSign {
		return "Welcome to Hearthstead!"
	}
	return ""
}

func setFg(x, y, k int) {
	id := tileKey(x, y)
	if k != TileSign {
		delete(signs, id)
	}
	if k == genFg(x, y) {
		if _, ok := fgEdits[id]; ok {
			delete(fgEdits, id)
			removeOrder(&fgOrder, id)
		}
		return
	}
	if _, ok := fgEdits[id]; !ok {
		if len(fgEdits)+len(bgEdits) >= MaxEdits {
			panic("world edit cap reached")
		}
		fgOrder = append(fgOrder, id)
	}
	fgEdits[id] = k
}

func setBg(x, y, k int) {
	id := tileKey(x, y)
	if k == genBg(x, y) {
		if _, ok := bgEdits[id]; ok {
			delete(bgEdits, id)
			removeOrder(&bgOrder, id)
		}
		return
	}
	if _, ok := bgEdits[id]; !ok {
		if len(fgEdits)+len(bgEdits) >= MaxEdits {
			panic("world edit cap reached")
		}
		bgOrder = append(bgOrder, id)
	}
	bgEdits[id] = k
}

func removeOrder(list *[]int, id int) {
	s := *list
	for i, v := range s {
		if v == id {
			s[i] = s[len(s)-1]
			*list = s[:len(s)-1]
			return
		}
	}
}
