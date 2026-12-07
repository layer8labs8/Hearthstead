package hearthstead

// Unified Item, Foreground Tile, Background Wall, Tool Tier, and Crafting/Smelting
// Registry for Hearthstead's 2D side-view on-chain sandbox & survival world.
// Pure Gno 0.9 (stdlib only).

// Foreground block tile IDs (0..26) — tiles 1..25 also double as their own Item IDs
// except natural drop remappings (e.g. Grass -> Dirt, Stone -> Cobble, Ores -> Ore items).
const (
	TileAir = iota
	TileGrass
	TileDirt
	TileSand
	TileStone
	TileSlate
	TileLog
	TileLeaves
	TilePlanks
	TileCobble
	TileBrick
	TileCoalOre
	TileIronOre
	TileGoldOre
	TileCrystalOre
	TileTorch
	TileCampfire
	TileDoorClosed
	TileDoorOpen
	TileGlass
	TileLadder
	TileWorkbench
	TileFurnace
	TileSign
	TileWater
	TileBush
	TileBedrock
	numTiles
)

// Background wall IDs (0..4) — placed on the bg layer so player cabins & castles
// have real enclosed interiors and warm indoor lighting anywhere in the world.
const (
	WallNone = iota
	WallDirt
	WallStone
	WallTimber
	WallStoneBrick
	numWalls
)

// Non-tile Item IDs (30..54).
const (
	ItemWallTimber = 30
	ItemWallStone  = 31
	ItemStick      = 32
	ItemCoal       = 33
	ItemIronOre    = 34
	ItemIronIngot  = 35
	ItemGoldOre    = 36
	ItemGoldIngot  = 37
	ItemCrystal    = 38
	ItemBerries    = 39
	ItemStew       = 40

	ItemWoodPick  = 41
	ItemStonePick = 42
	ItemIronPick  = 43
	ItemGoldPick  = 44

	ItemWoodAxe  = 45
	ItemStoneAxe = 46
	ItemIronAxe  = 47
	ItemGoldAxe  = 48

	ItemWoodSword  = 49
	ItemStoneSword = 50
	ItemIronSword  = 51
	ItemGoldSword  = 52

	ItemIronArmor = 53
	ItemGoldArmor = 54
	maxItemID     = 54
)

// TileSpec defines the on-chain mining rules for each foreground tile.
type TileSpec struct {
	Name      string
	Solid     bool
	MinTier   int // minimum pickaxe tier required to harvest (0=hand, 1=wood, 2=stone, 3=iron)
	DropItem  int // item ID granted into inventory when broken (0 = nothing)
	DropQty   int64
	Light     int  // light level 0..15 emitted by tile
	Placeable bool // true if item ID == tile ID can be placed directly
}

var tileSpecs = [numTiles]TileSpec{
	TileAir:        {Name: "air"},
	TileGrass:      {Name: "grass", Solid: true, DropItem: TileDirt, DropQty: 1},
	TileDirt:       {Name: "dirt", Solid: true, DropItem: TileDirt, DropQty: 1, Placeable: true},
	TileSand:       {Name: "sand", Solid: true, DropItem: TileSand, DropQty: 1, Placeable: true},
	TileStone:      {Name: "stone", Solid: true, MinTier: 1, DropItem: TileCobble, DropQty: 1},
	TileSlate:      {Name: "deep slate", Solid: true, MinTier: 2, DropItem: TileCobble, DropQty: 1},
	TileLog:        {Name: "timber", Solid: true, DropItem: TileLog, DropQty: 1, Placeable: true},
	TileLeaves:     {Name: "leaves", DropItem: ItemBerries, DropQty: 0},
	TilePlanks:     {Name: "planks", Solid: true, DropItem: TilePlanks, DropQty: 1, Placeable: true},
	TileCobble:     {Name: "cobble", Solid: true, MinTier: 1, DropItem: TileCobble, DropQty: 1, Placeable: true},
	TileBrick:      {Name: "brick", Solid: true, MinTier: 1, DropItem: TileBrick, DropQty: 1, Placeable: true},
	TileCoalOre:    {Name: "coal ore", Solid: true, MinTier: 1, DropItem: ItemCoal, DropQty: 2},
	TileIronOre:    {Name: "iron ore", Solid: true, MinTier: 2, DropItem: ItemIronOre, DropQty: 1},
	TileGoldOre:    {Name: "gold ore", Solid: true, MinTier: 3, DropItem: ItemGoldOre, DropQty: 1},
	TileCrystalOre: {Name: "hearthstone", Solid: true, MinTier: 3, DropItem: ItemCrystal, DropQty: 1, Light: 13},
	TileTorch:      {Name: "torch", DropItem: TileTorch, DropQty: 1, Light: 14, Placeable: true},
	TileCampfire:   {Name: "campfire", DropItem: TileCampfire, DropQty: 1, Light: 15, Placeable: true},
	TileDoorClosed: {Name: "door", Solid: true, DropItem: TileDoorClosed, DropQty: 1, Placeable: true},
	TileDoorOpen:   {Name: "door", DropItem: TileDoorClosed, DropQty: 1},
	TileGlass:      {Name: "glass", Solid: true, DropItem: TileGlass, DropQty: 1, Placeable: true},
	TileLadder:     {Name: "ladder", DropItem: TileLadder, DropQty: 1, Placeable: true},
	TileWorkbench:  {Name: "workbench", DropItem: TileWorkbench, DropQty: 1, Placeable: true},
	TileFurnace:    {Name: "furnace", DropItem: TileFurnace, DropQty: 1, Light: 10, Placeable: true},
	TileSign:       {Name: "sign", DropItem: TileSign, DropQty: 1},
	TileWater:      {Name: "water"},
	TileBush:       {Name: "berry bush", DropItem: ItemBerries, DropQty: 2},
	TileBedrock:    {Name: "bedrock", Solid: true, MinTier: 99},
}

// Wall -> Item mapping for background walls.
func wallItem(w int) int {
	switch w {
	case WallTimber:
		return ItemWallTimber
	case WallStoneBrick:
		return ItemWallStone
	case WallDirt:
		return TileDirt
	case WallStone:
		return TileCobble
	}
	return 0
}

func wallPlaceable(w int) bool {
	return w == WallTimber || w == WallStoneBrick
}

// Station types for recipes.
const (
	StationHand      = 0
	StationWorkbench = 1
	StationFurnace   = 2
)

type Recipe struct {
	OutItem int
	OutQty  int64
	Station int
	In1     int
	Qty1    int64
	In2     int
	Qty2    int64
	Rep     int64
}

var recipes = []Recipe{
	// Hand crafting (0..6)
	{OutItem: TilePlanks, OutQty: 4, Station: StationHand, In1: TileLog, Qty1: 1, Rep: 1},
	{OutItem: ItemStick, OutQty: 4, Station: StationHand, In1: TilePlanks, Qty1: 2, Rep: 1},
	{OutItem: TileTorch, OutQty: 4, Station: StationHand, In1: ItemStick, Qty1: 1, In2: ItemCoal, Qty2: 1, Rep: 2},
	{OutItem: TileWorkbench, OutQty: 1, Station: StationHand, In1: TilePlanks, Qty1: 4, Rep: 3},
	{OutItem: ItemWallTimber, OutQty: 4, Station: StationHand, In1: TilePlanks, Qty1: 1, Rep: 1},
	{OutItem: ItemWallStone, OutQty: 4, Station: StationHand, In1: TileCobble, Qty1: 1, Rep: 1},
	{OutItem: TileLadder, OutQty: 3, Station: StationHand, In1: ItemStick, Qty1: 3, Rep: 1},

	// Workbench crafting (7..23)
	{OutItem: ItemWoodPick, OutQty: 1, Station: StationWorkbench, In1: TilePlanks, Qty1: 3, In2: ItemStick, Qty2: 2, Rep: 4},
	{OutItem: ItemWoodAxe, OutQty: 1, Station: StationWorkbench, In1: TilePlanks, Qty1: 3, In2: ItemStick, Qty2: 2, Rep: 4},
	{OutItem: ItemWoodSword, OutQty: 1, Station: StationWorkbench, In1: TilePlanks, Qty1: 2, In2: ItemStick, Qty2: 1, Rep: 4},
	{OutItem: ItemStonePick, OutQty: 1, Station: StationWorkbench, In1: TileCobble, Qty1: 3, In2: ItemStick, Qty2: 2, Rep: 8},
	{OutItem: ItemStoneAxe, OutQty: 1, Station: StationWorkbench, In1: TileCobble, Qty1: 3, In2: ItemStick, Qty2: 2, Rep: 8},
	{OutItem: ItemStoneSword, OutQty: 1, Station: StationWorkbench, In1: TileCobble, Qty1: 2, In2: ItemStick, Qty2: 1, Rep: 8},
	{OutItem: ItemIronPick, OutQty: 1, Station: StationWorkbench, In1: ItemIronIngot, Qty1: 3, In2: ItemStick, Qty2: 2, Rep: 16},
	{OutItem: ItemIronAxe, OutQty: 1, Station: StationWorkbench, In1: ItemIronIngot, Qty1: 3, In2: ItemStick, Qty2: 2, Rep: 16},
	{OutItem: ItemIronSword, OutQty: 1, Station: StationWorkbench, In1: ItemIronIngot, Qty1: 2, In2: ItemStick, Qty2: 1, Rep: 16},
	{OutItem: ItemGoldPick, OutQty: 1, Station: StationWorkbench, In1: ItemGoldIngot, Qty1: 3, In2: ItemStick, Qty2: 2, Rep: 30},
	{OutItem: ItemGoldAxe, OutQty: 1, Station: StationWorkbench, In1: ItemGoldIngot, Qty1: 3, In2: ItemStick, Qty2: 2, Rep: 30},
	{OutItem: ItemGoldSword, OutQty: 1, Station: StationWorkbench, In1: ItemGoldIngot, Qty1: 2, In2: ItemStick, Qty2: 1, Rep: 30},
	{OutItem: ItemIronArmor, OutQty: 1, Station: StationWorkbench, In1: ItemIronIngot, Qty1: 5, Rep: 20},
	{OutItem: ItemGoldArmor, OutQty: 1, Station: StationWorkbench, In1: ItemGoldIngot, Qty1: 5, In2: ItemCrystal, Qty2: 1, Rep: 40},
	{OutItem: TileFurnace, OutQty: 1, Station: StationWorkbench, In1: TileCobble, Qty1: 8, Rep: 6},
	{OutItem: TileDoorClosed, OutQty: 1, Station: StationWorkbench, In1: TilePlanks, Qty1: 4, Rep: 3},
	{OutItem: TileBrick, OutQty: 2, Station: StationWorkbench, In1: TileCobble, Qty1: 2, Rep: 2},
	{OutItem: TileCampfire, OutQty: 1, Station: StationWorkbench, In1: TileLog, Qty1: 3, In2: TileCobble, Qty2: 3, Rep: 5},
	{OutItem: TileSign, OutQty: 1, Station: StationWorkbench, In1: TilePlanks, Qty1: 2, In2: ItemStick, Qty2: 1, Rep: 2},

	// Furnace smelting & cooking (26..29)
	{OutItem: ItemIronIngot, OutQty: 1, Station: StationFurnace, In1: ItemIronOre, Qty1: 1, In2: ItemCoal, Qty2: 1, Rep: 5},
	{OutItem: ItemGoldIngot, OutQty: 1, Station: StationFurnace, In1: ItemGoldOre, Qty1: 1, In2: ItemCoal, Qty2: 1, Rep: 10},
	{OutItem: TileGlass, OutQty: 2, Station: StationFurnace, In1: TileSand, Qty1: 2, In2: ItemCoal, Qty2: 1, Rep: 3},
	{OutItem: ItemStew, OutQty: 1, Station: StationFurnace, In1: ItemBerries, Qty1: 3, In2: ItemCoal, Qty2: 1, Rep: 3},
}

// Sellable ore/craft prices in HEARTH coins (Trade endpoint).
var tradePrices = map[int]int64{
	ItemCoal:      2,
	ItemIronIngot: 8,
	ItemGoldIngot: 18,
	ItemCrystal:   35,
	ItemStew:      5,
}

func isFood(item int) bool { return item == ItemBerries || item == ItemStew }

func itemName(id int) string {
	if id >= 0 && id < numTiles {
		return tileSpecs[id].Name
	}
	switch id {
	case ItemWallTimber:
		return "timber wall"
	case ItemWallStone:
		return "stone wall"
	case ItemStick:
		return "stick"
	case ItemCoal:
		return "coal"
	case ItemIronOre:
		return "iron ore"
	case ItemIronIngot:
		return "iron ingot"
	case ItemGoldOre:
		return "gold ore"
	case ItemGoldIngot:
		return "gold ingot"
	case ItemCrystal:
		return "hearthstone"
	case ItemBerries:
		return "berries"
	case ItemStew:
		return "hearth stew"
	case ItemWoodPick:
		return "wooden pickaxe"
	case ItemStonePick:
		return "stone pickaxe"
	case ItemIronPick:
		return "iron pickaxe"
	case ItemGoldPick:
		return "golden pickaxe"
	case ItemWoodAxe:
		return "wooden axe"
	case ItemStoneAxe:
		return "stone axe"
	case ItemIronAxe:
		return "iron axe"
	case ItemGoldAxe:
		return "golden axe"
	case ItemWoodSword:
		return "wooden sword"
	case ItemStoneSword:
		return "stone sword"
	case ItemIronSword:
		return "iron sword"
	case ItemGoldSword:
		return "golden sword"
	case ItemIronArmor:
		return "iron armor"
	case ItemGoldArmor:
		return "golden armor"
	}
	return "item"
}
