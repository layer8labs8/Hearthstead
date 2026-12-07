package hearthstead

import (
	"encoding/base64"
	"strconv"
	"strings"
	"time"
)

// Render serves both the live JSON API (api/live) and a clean gnoweb portal
// featuring a live SVG side-view cross-section of Hearthstead's shared 2D world.

func Render(path string) string {
	now := time.Now()
	if path == "api/live" {
		return renderAPILive("", now)
	}
	if strings.HasPrefix(path, "api/live/") {
		return renderAPILive(strings.TrimPrefix(path, "api/live/"), now)
	}
	if path == "leaders" {
		return renderLeaders()
	}
	if path == "chat" {
		return renderChat()
	}
	if strings.HasPrefix(path, "v/") {
		return renderPlayer(strings.TrimPrefix(path, "v/"))
	}
	return renderHome(now)
}

func tileHex(k int) string {
	switch k {
	case TileGrass:
		return "#57a639"
	case TileDirt:
		return "#7b4e2b"
	case TileSand:
		return "#e2cb8b"
	case TileStone:
		return "#78808a"
	case TileSlate:
		return "#4e5561"
	case TileLog:
		return "#6b4322"
	case TileLeaves:
		return "#2d7d32"
	case TilePlanks:
		return "#b88248"
	case TileCobble:
		return "#8c939e"
	case TileBrick:
		return "#b24c3d"
	case TileCoalOre:
		return "#383d46"
	case TileIronOre:
		return "#d4ae84"
	case TileGoldOre:
		return "#e8b42c"
	case TileCrystalOre:
		return "#26c6da"
	case TileTorch:
		return "#ffca28"
	case TileCampfire:
		return "#ff7043"
	case TileDoorClosed, TileDoorOpen:
		return "#9c6835"
	case TileGlass:
		return "#b3e5fc"
	case TileLadder:
		return "#a4703c"
	case TileWorkbench:
		return "#c08a50"
	case TileFurnace:
		return "#ff8a65"
	case TileSign:
		return "#d4a060"
	case TileWater:
		return "#3592d4"
	case TileBush:
		return "#388e3c"
	case TileBedrock:
		return "#1c1f26"
	}
	return ""
}

func renderCrossSectionSVG(now time.Time) string {
	const x0, cols = 104, 48
	const y0, rows = 18, 32
	const s = 10
	night := now.Hour() >= 18 || now.Hour() < 6

	var sb strings.Builder
	sb.WriteString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ` + strconv.Itoa(cols*s) + ` ` + strconv.Itoa(rows*s) + `" width="720" shape-rendering="crispEdges">`)
	sky := "#6ec4f8"
	if night {
		sky = "#121b3a"
	}
	sb.WriteString(`<rect width="100%" height="100%" fill="` + sky + `"/>`)
	if night {
		sb.WriteString(`<rect x="380" y="24" width="22" height="22" fill="#fff8d0"/>`)
	} else {
		sb.WriteString(`<rect x="380" y="24" width="24" height="24" fill="#ffeb3b"/>`)
	}

	for dy := 0; dy < rows; dy++ {
		y := y0 + dy
		for dx := 0; dx < cols; dx++ {
			x := x0 + dx
			fg := fgAt(x, y)
			bg := bgAt(x, y)
			if fg == TileAir || fg == TileTorch || fg == TileCampfire || fg == TileGlass || fg == TileDoorOpen || fg == TileWorkbench || fg == TileFurnace {
				if bg == WallTimber {
					sb.WriteString(`<rect x="` + strconv.Itoa(dx*s) + `" y="` + strconv.Itoa(dy*s) + `" width="10" height="10" fill="#4d3118"/>`)
				} else if bg == WallStoneBrick {
					sb.WriteString(`<rect x="` + strconv.Itoa(dx*s) + `" y="` + strconv.Itoa(dy*s) + `" width="10" height="10" fill="#444a54"/>`)
				} else if bg == WallDirt {
					sb.WriteString(`<rect x="` + strconv.Itoa(dx*s) + `" y="` + strconv.Itoa(dy*s) + `" width="10" height="10" fill="#472d18"/>`)
				} else if bg == WallStone {
					sb.WriteString(`<rect x="` + strconv.Itoa(dx*s) + `" y="` + strconv.Itoa(dy*s) + `" width="10" height="10" fill="#2e333c"/>`)
				}
			}
			if col := tileHex(fg); col != "" {
				sb.WriteString(`<rect x="` + strconv.Itoa(dx*s) + `" y="` + strconv.Itoa(dy*s) + `" width="10" height="10" fill="` + col + `"/>`)
			}
		}
	}

	// Render live players inside the viewport
	for _, a := range joinOrder {
		p := players[a]
		if p.X >= x0 && p.X < x0+cols && p.Y >= y0 && p.Y < y0+rows {
			px := (p.X - x0) * s
			py := (p.Y - y0) * s
			sb.WriteString(`<rect x="` + strconv.Itoa(px+2) + `" y="` + strconv.Itoa(py-8) + `" width="6" height="6" fill="#f3c9a0"/>`)
			sb.WriteString(`<rect x="` + strconv.Itoa(px+2) + `" y="` + strconv.Itoa(py-2) + `" width="6" height="10" fill="#3a7bd5"/>`)
		}
	}
	sb.WriteString(`</svg>`)
	return "![Hearthstead live cross-section](data:image/svg+xml;base64," + base64.StdEncoding.EncodeToString([]byte(sb.String())) + ")"
}

func renderHome(now time.Time) string {
	var sb strings.Builder
	sb.WriteString("# Hearthstead — On-Chain 2D Sandbox & Survival\n\n")
	sb.WriteString("[Home](.) · [Leaders](:leaders) · [Chat](:chat) · [Web Client](https://layer8labs8.github.io/Hearthstead/)\n\n")
	sb.WriteString(renderCrossSectionSVG(now) + "\n\n")
	sb.WriteString("**World:** `256×96` (3 Biomes: Pinewood & Lake · Hearthstead Meadow · Iron Peaks) · ")
	sb.WriteString("**Players:** " + strconv.Itoa(len(joinOrder)) + " · ")
	sb.WriteString("**On-chain edits:** " + strconv.Itoa(len(fgEdits)+len(bgEdits)) + " · ")
	sb.WriteString("**HEARTH Supply:** " + strconv.FormatInt(TotalSupply(), 10) + "\n\n")
	sb.WriteString("<gno-form exec=\"Join\">\n  <gno-input name=\"name\" type=\"text\" placeholder=\"Your name (3-16)\" />\n</gno-form>\n")
	return sb.String()
}

func renderLeaders() string {
	var sb strings.Builder
	sb.WriteString("# Leaders\n\n[Home](.) · [Leaders](:leaders) · [Chat](:chat)\n\n")
	sb.WriteString("| # | Player | Rep | Blocks | Slain | HEARTH |\n|---|---|---|---|---|---|\n")
	for i, p := range topPlayers(20) {
		tag := ""
		if p.Agent {
			tag = " 🤖"
		}
		sb.WriteString("| " + strconv.Itoa(i+1) + " | [" + p.Name + "](:v/" + p.Name + ")" + tag + " | " +
			strconv.FormatInt(p.Rep, 10) + " | " + strconv.FormatInt(p.Blocks, 10) + " | " +
			strconv.FormatInt(p.Slain, 10) + " | " + strconv.FormatInt(p.Hearth, 10) + " |\n")
	}
	return sb.String()
}

func renderChat() string {
	var sb strings.Builder
	sb.WriteString("# Town Square\n\n[Home](.) · [Leaders](:leaders) · [Chat](:chat)\n\n")
	for i := len(chatLog) - 1; i >= 0; i-- {
		c := chatLog[i]
		sb.WriteString("- **" + nameOf(c.From) + "**: " + c.Text + "\n")
	}
	sb.WriteString("\n<gno-form exec=\"Say\">\n  <gno-input name=\"text\" type=\"text\" placeholder=\"Say hello!\" />\n</gno-form>\n")
	return sb.String()
}

func renderPlayer(who string) string {
	a, ok := lookupPlayer(who)
	if !ok {
		return "# Not found\n\nNo resident named `" + who + "`."
	}
	p := players[a]
	var sb strings.Builder
	sb.WriteString("# " + p.Name)
	if p.Agent {
		sb.WriteString(" 🤖")
	}
	sb.WriteString("\n\n[Home](.) · [Leaders](:leaders)\n\n")
	sb.WriteString("- **Position:** `" + strconv.Itoa(p.X) + "," + strconv.Itoa(p.Y) + "`\n")
	sb.WriteString("- **HEARTH:** `" + strconv.FormatInt(p.Hearth, 10) + "` · **Rep:** `" + strconv.FormatInt(p.Rep, 10) + "`\n")
	sb.WriteString("- **Blocks:** `" + strconv.FormatInt(p.Blocks, 10) + "` · **Slain:** `" + strconv.FormatInt(p.Slain, 10) + "`\n\n### Inventory\n\n")
	for id := 1; id <= maxItemID; id++ {
		if q := p.Bag[id]; q > 0 {
			sb.WriteString("- " + itemName(id) + ": **" + strconv.FormatInt(q, 10) + "**\n")
		}
	}
	return sb.String()
}
