package hearthstead

import (
	"strconv"
	"strings"
	"time"
)

// api/live and api/live/<nameOrAddr> return the full shared 2D world deltas,
// signs, live players, chat, leaderboard, and personal inventory in one JSON doc.

func ms(t time.Time) string {
	if t.IsZero() {
		return "0"
	}
	return strconv.FormatInt(t.UnixNano()/1000000, 10)
}

func jBool(b bool) string {
	if b {
		return "true"
	}
	return "false"
}

func topPlayers(n int) []*Player {
	all := make([]*Player, 0, len(joinOrder))
	for _, a := range joinOrder {
		all = append(all, players[a])
	}
	for i := 1; i < len(all); i++ {
		for j := i; j > 0 && all[j].Rep > all[j-1].Rep; j-- {
			all[j], all[j-1] = all[j-1], all[j]
		}
	}
	if len(all) > n {
		all = all[:n]
	}
	return all
}

func renderAPILive(who string, now time.Time) string {
	var sb strings.Builder
	sb.WriteString(`{"v":4,"now":` + ms(now) + `,"w":` + strconv.Itoa(WorldW) + `,"h":` + strconv.Itoa(WorldH) + `,"seed":` + strconv.Itoa(WorldSeed))

	// Foreground edits
	sb.WriteString(`,"fg":[`)
	for i, id := range fgOrder {
		if i > 0 {
			sb.WriteString(",")
		}
		sb.WriteString("[" + strconv.Itoa(id%WorldW) + "," + strconv.Itoa(id/WorldW) + "," + strconv.Itoa(fgEdits[id]) + "]")
	}
	// Background wall edits
	sb.WriteString(`],"bg":[`)
	for i, id := range bgOrder {
		if i > 0 {
			sb.WriteString(",")
		}
		sb.WriteString("[" + strconv.Itoa(id%WorldW) + "," + strconv.Itoa(id/WorldW) + "," + strconv.Itoa(bgEdits[id]) + "]")
	}
	// Signs
	sb.WriteString(`],"signs":[`)
	first := true
	for id, txt := range signs {
		if !first {
			sb.WriteString(",")
		}
		first = false
		sb.WriteString("[" + strconv.Itoa(id%WorldW) + "," + strconv.Itoa(id/WorldW) + "," + strconv.Quote(txt) + "]")
	}

	// Players & AI agents
	sb.WriteString(`],"players":[`)
	for i, a := range joinOrder {
		p := players[a]
		if i > 0 {
			sb.WriteString(",")
		}
		say := ""
		if !p.SaidAt.IsZero() && now.Sub(p.SaidAt) < 10*time.Minute {
			say = p.LastSaid
		}
		l := p.Look
		sb.WriteString(`{"name":` + strconv.Quote(p.Name) + `,"x":` + strconv.Itoa(p.X) + `,"y":` + strconv.Itoa(p.Y) +
			`,"look":[` + strconv.Itoa(l.Skin) + `,` + strconv.Itoa(l.Hair) + `,` + strconv.Itoa(l.HairColor) + `,` +
			strconv.Itoa(l.Shirt) + `,` + strconv.Itoa(l.Pants) + `,` + strconv.Itoa(l.Hat) + `]` +
			`,"pick":` + strconv.Itoa(p.bestPickTier()) + `,"armor":` + strconv.Itoa(p.bestArmorTier()) +
			`,"say":` + strconv.Quote(say) + `,"ai":` + jBool(p.Agent) + `}`)
	}

	// Town Square chat
	sb.WriteString(`],"chat":[`)
	for i, c := range chatLog {
		if i > 0 {
			sb.WriteString(",")
		}
		sb.WriteString("[" + strconv.Quote(nameOf(c.From)) + "," + strconv.Quote(c.Text) + "," + ms(c.At) + "]")
	}

	// Leaderboard & Humans vs AI
	sb.WriteString(`],"leaders":[`)
	for i, p := range topPlayers(12) {
		if i > 0 {
			sb.WriteString(",")
		}
		sb.WriteString(`{"name":` + strconv.Quote(p.Name) + `,"rep":` + strconv.FormatInt(p.Rep, 10) +
			`,"blocks":` + strconv.FormatInt(p.Blocks, 10) + `,"slain":` + strconv.FormatInt(p.Slain, 10) +
			`,"ai":` + jBool(p.Agent) + `}`)
	}
	var hN, hRep, aN, aRep int64
	for _, a := range joinOrder {
		p := players[a]
		if p.Agent {
			aN++
			aRep += p.Rep
		} else {
			hN++
			hRep += p.Rep
		}
	}
	sb.WriteString(`],"teams":{"humans":[` + strconv.FormatInt(hN, 10) + `,` + strconv.FormatInt(hRep, 10) +
		`],"ai":[` + strconv.FormatInt(aN, 10) + `,` + strconv.FormatInt(aRep, 10) + `]}`)

	// Personal state
	if a, ok := lookupPlayer(who); ok {
		p := players[a]
		sess, until := SessionOf(a)
		kills := 0
		if p.KillDay == dayOf(now) {
			kills = p.DayKills
		}
		sb.WriteString(`,"me":{"name":` + strconv.Quote(p.Name) + `,"addr":"` + a.String() + `","x":` + strconv.Itoa(p.X) + `,"y":` + strconv.Itoa(p.Y) +
			`,"hearth":` + strconv.FormatInt(p.Hearth, 10) + `,"rep":` + strconv.FormatInt(p.Rep, 10) +
			`,"blocks":` + strconv.FormatInt(p.Blocks, 10) + `,"slain":` + strconv.FormatInt(p.Slain, 10) +
			`,"dayKills":` + strconv.Itoa(kills) + `,"ai":` + jBool(p.Agent) + `,"agentLive":` + jBool(AgentPlaying(a)) +
			`,"session":"` + sess.String() + `","sessionUntil":` + ms(until) + `,"bag":{`)
		firstItem := true
		for id := 1; id <= maxItemID; id++ {
			if q := p.Bag[id]; q > 0 {
				if !firstItem {
					sb.WriteString(",")
				}
				firstItem = false
				sb.WriteString(`"` + strconv.Itoa(id) + `":` + strconv.FormatInt(q, 10))
			}
		}
		sb.WriteString(`}}`)
	}

	sb.WriteString(`}`)
	return sb.String()
}
