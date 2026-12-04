package hearthstead

import (
	"chain"
	"strconv"
	"time"
)

// Real interactive farming: villagers plant seeds on open grass or meadow
// tiles, water their own or neighbours' crops, watch them sprout through
// 3 animated growth stages on the live SVG map, and harvest individually or
// in a single low-fee HarvestAll transaction.

const (
	CropTurnip = iota
	CropWheat
	CropPumpkin
	CropSunberry
	numCrops
)

type CropSpec struct {
	ID       int
	Name     string
	Emoji    string
	SeedRes  int
	SeedCost int64
	GrowTime time.Duration
	YieldRes int
	BaseOut  int64
	BonusRes int   // optional secondary yield (e.g. Sunberry food, Autumn Pumpkin gold)
	BonusOut int64 // secondary base amount
	Rep      int64
}

var crops = [numCrops]CropSpec{
	{ID: CropTurnip, Name: "turnip", Emoji: "🥕", SeedRes: Food, SeedCost: 3, GrowTime: 10 * time.Minute, YieldRes: Food, BaseOut: 12, BonusRes: -1, Rep: 2},
	{ID: CropWheat, Name: "wheat", Emoji: "🌾", SeedRes: Food, SeedCost: 5, GrowTime: 1 * time.Hour, YieldRes: Food, BaseOut: 26, BonusRes: -1, Rep: 4},
	{ID: CropPumpkin, Name: "pumpkin", Emoji: "🎃", SeedRes: Food, SeedCost: 8, GrowTime: 3 * time.Hour, YieldRes: Food, BaseOut: 50, BonusRes: Gold, BonusOut: 3, Rep: 8},
	{ID: CropSunberry, Name: "sunberry", Emoji: "🍒", SeedRes: Gold, SeedCost: 5, GrowTime: 6 * time.Hour, YieldRes: Gold, BaseOut: 14, BonusRes: Food, BonusOut: 20, Rep: 15},
}

func cropByName(s string) (CropSpec, bool) {
	for _, c := range crops {
		if equalFold(c.Name, s) {
			return c, true
		}
	}
	return CropSpec{}, false
}

const (
	MaxOwnPlots         = 6
	MaxPlots            = 400
	MaxNeighborWaters   = 4 // rewarded neighbour waterings per UTC day (prevents alt-looping)
	NeighborWaterGold   = int64(2)
	NeighborWaterRep    = int64(8)
	PlotExpireAfter     = 72 * time.Hour // ripe plots left unharvested >72h can be cleared by anyone
	WellIrrigationRange = 4
)

type Plot struct {
	ID         int
	Crop       int
	X, Y       int
	Owner      address
	Planted    time.Time
	ReadyAt    time.Time
	Watered    bool
	WaterBy    address
	Fertilized bool
}

var (
	plots      []*Plot
	chunkPlots = map[int][]*Plot{}
	plotAt     = map[int]*Plot{}
	nextPlot   = 1
)

func indexPlot(p *Plot) {
	plots = append(plots, p)
	plotAt[key(p.X, p.Y)] = p
	c := chunkOf(p.X, p.Y)
	chunkPlots[c] = append(chunkPlots[c], p)
}

func removePlot(p *Plot) {
	delete(plotAt, key(p.X, p.Y))
	for i, x := range plots {
		if x.ID == p.ID {
			plots[i] = plots[len(plots)-1]
			plots = plots[:len(plots)-1]
			break
		}
	}
	c := chunkOf(p.X, p.Y)
	list := chunkPlots[c]
	for i, x := range list {
		if x.ID == p.ID {
			list[i] = list[len(list)-1]
			if len(list) == 1 {
				delete(chunkPlots, c)
			} else {
				chunkPlots[c] = list[:len(list)-1]
			}
			break
		}
	}
}

func ownPlotCount(a address) int {
	n := 0
	for _, p := range plots {
		if p.Owner == a {
			n++
		}
	}
	return n
}

// plotStage returns 0 (sprout), 1 (growing), or 2 (ripe & ready to harvest).
func plotStage(p *Plot, now time.Time) int {
	if !now.Before(p.ReadyAt) {
		return 2
	}
	total := p.ReadyAt.Sub(p.Planted)
	if total <= 0 {
		return 2
	}
	elapsed := now.Sub(p.Planted)
	if elapsed*2 >= total {
		return 1
	}
	return 0
}

// Plant sows a crop ("turnip", "wheat", "pumpkin", or "sunberry") on an open
// grass or meadow tile within BuildReach of where you stand.
func Plant(cur realm, crop string, x, y int) int {
	v := mustVillager(caller())
	now := time.Now()
	rollDay(now)
	sweep(now)
	if v.walking(now) {
		panic("you are still walking: you arrive in " + dur(v.ArriveAt.Sub(now)))
	}
	c, ok := cropByName(crop)
	if !ok {
		panic("unknown crop: choose turnip, wheat, pumpkin or sunberry")
	}
	if !inWorld(x, y) {
		panic("that is outside the world")
	}
	if dist(v.X, v.Y, x, y) > BuildReach {
		panic("you can only plant within " + strconv.Itoa(BuildReach) + " tiles of where you stand (" + coordName(v.X, v.Y) + ")")
	}
	t := terrainAt(x, y)
	if t != TGrass && t != TFlowers {
		panic("crops only grow on grass or meadow, not " + terrainNames[t])
	}
	if _, ok := builtAt[key(x, y)]; ok {
		panic(coordName(x, y) + " is already built on")
	}
	if _, ok := siteAt[key(x, y)]; ok {
		panic(coordName(x, y) + " is a construction site")
	}
	if _, ok := plotAt[key(x, y)]; ok {
		panic("a crop is already planted at " + coordName(x, y))
	}
	if ownPlotCount(v.Addr) >= v.maxPlots() {
		panic("you already tend " + strconv.Itoa(v.maxPlots()) + " plots; harvest one or ExpandFarm")
	}
	if len(plots) >= MaxPlots {
		panic("the fields are full across the world; harvest ripe crops first")
	}
	if v.Res[c.SeedRes] < c.SeedCost {
		panic("planting " + c.Name + " costs " + i64(c.SeedCost) + " " + resNames[c.SeedRes])
	}
	v.Res[c.SeedRes] -= c.SeedCost

	grow := c.GrowTime
	if seasonAt(now) == Winter {
		grow = grow * 3 / 2
	}
	if countNear(Well, x, y, WellIrrigationRange) > 0 {
		grow = grow * 80 / 100
	}
	watered := weatherFor(now) == Rain
	if watered {
		grow = grow * 60 / 100
	}
	p := &Plot{
		ID:      nextPlot,
		Crop:    c.ID,
		X:       x,
		Y:       y,
		Owner:   v.Addr,
		Planted: now,
		ReadyAt: now.Add(grow),
		Watered: watered,
	}
	nextPlot++
	indexPlot(p)
	chain.Emit("Plant", "villager", v.Addr.String(), "crop", c.Name, "x", strconv.Itoa(x), "y", strconv.Itoa(y))
	return p.ID
}

// Water irrigates a growing crop within BuildReach, cutting remaining grow time
// by 40% and adding +25% harvest yield. Watering a neighbour's crop earns
// bonus gold and reputation (up to MaxNeighborWaters per day).
func Water(cur realm, x, y int) {
	v := mustVillager(caller())
	now := time.Now()
	rollDay(now)
	if v.walking(now) {
		panic("you are still walking: you arrive in " + dur(v.ArriveAt.Sub(now)))
	}
	p, ok := plotAt[key(x, y)]
	if !ok {
		panic("there is no crop planted at " + coordName(x, y))
	}
	if dist(v.X, v.Y, x, y) > BuildReach {
		panic("stand within " + strconv.Itoa(BuildReach) + " tiles to water")
	}
	if p.Watered {
		panic("this crop is already watered")
	}
	if !now.Before(p.ReadyAt) {
		panic("this crop is already ripe and ready to harvest")
	}
	rem := p.ReadyAt.Sub(now)
	p.ReadyAt = now.Add(rem * 60 / 100)
	p.Watered = true
	p.WaterBy = v.Addr
	if p.Owner != v.Addr {
		today := dayOf(now)
		if v.WaterDay != today {
			v.WaterDay = today
			v.WaterRewarded = 0
		}
		if v.WaterRewarded < MaxNeighborWaters {
			v.WaterRewarded++
			v.Res[Gold] += NeighborWaterGold
			addRep(v, NeighborWaterRep)
		}
	}
	chain.Emit("Water", "villager", v.Addr.String(), "x", strconv.Itoa(x), "y", strconv.Itoa(y))
}

func harvestPlot(v *Villager, p *Plot, now time.Time) (int64, int64) {
	c := crops[p.Crop]
	_, _, lm := scan3x3(p.X, p.Y)
	bp := boostPctWithLM(Farming, p.X, p.Y, lm) + toolBoostPct(v.Tools[ToolHoe])
	if p.Watered {
		bp += 25
	}
	if p.Fertilized {
		bp += 35
	}
	out := c.BaseOut * (100 + bp) / 100
	s := seasonAt(now)
	if s == Summer {
		out = out * 125 / 100
	} else if s == Winter {
		out = out * 70 / 100
	}
	if festivalActive(now) {
		out = out * 125 / 100
	}
	if isHungry(now) {
		out = out * 80 / 100
	}
	if out < 1 {
		out = 1
	}
	v.Res[c.YieldRes] += out

	var bonus int64
	if c.BonusRes >= 0 {
		if c.ID == CropPumpkin {
			// Pumpkins drop bonus gold during Autumn harvest!
			if s == Autumn {
				bonus = c.BonusOut
			}
		} else {
			bonus = c.BonusOut * (100 + bp) / 100
		}
		if bonus > 0 {
			v.Res[c.BonusRes] += bonus
		}
	}
	addRep(v, c.Rep)
	v.Harvests++
	removePlot(p)
	return out, bonus
}

// Harvest reaps a ripe crop at (x, y). Only the owner may harvest unless the
// crop has been left ripe for more than PlotExpireAfter (72h).
func Harvest(cur realm, x, y int) int64 {
	v := mustVillager(caller())
	now := time.Now()
	rollDay(now)
	if v.walking(now) {
		panic("you are still walking: you arrive in " + dur(v.ArriveAt.Sub(now)))
	}
	p, ok := plotAt[key(x, y)]
	if !ok {
		panic("there is no crop at " + coordName(x, y))
	}
	if dist(v.X, v.Y, x, y) > BuildReach {
		panic("stand within " + strconv.Itoa(BuildReach) + " tiles to harvest")
	}
	if now.Before(p.ReadyAt) {
		panic("not ripe yet: ready in " + dur(p.ReadyAt.Sub(now)))
	}
	if p.Owner != v.Addr && now.Sub(p.ReadyAt) < PlotExpireAfter {
		panic("that crop belongs to another villager")
	}
	c := crops[p.Crop]
	out, _ := harvestPlot(v, p, now)
	chain.Emit("Harvest", "villager", v.Addr.String(), "crop", c.Name, "amount", i64(out))
	return out
}

// HarvestAll reaps all of your own ripe plots across the world in ONE single
// low-fee transaction.
func HarvestAll(cur realm) int {
	v := mustVillager(caller())
	now := time.Now()
	rollDay(now)
	var ripe []*Plot
	for _, p := range plots {
		if p.Owner == v.Addr && !now.Before(p.ReadyAt) {
			ripe = append(ripe, p)
		}
	}
	if len(ripe) == 0 {
		panic("none of your planted crops are ripe yet")
	}
	for _, p := range ripe {
		harvestPlot(v, p, now)
	}
	chain.Emit("HarvestAll", "villager", v.Addr.String(), "count", strconv.Itoa(len(ripe)))
	return len(ripe)
}
