package hearthstead

import (
	"chain"
	"chain/runtime/unsafe"
	"strconv"
	"strings"
	"time"
)

// Players, stackable inventories, popup-free browser session keys, AI agents,
// Town Square chat, and native HEARTH token ledger.

const (
	MaxSessionHours = 168 // 7 days
	MaxChatKeep     = 20
	MaxChatLen      = 120
	MaxDailyKills   = 20
)

type Look struct {
	Skin      int // 0..4
	Hair      int // 0..4
	HairColor int // 0..5
	Shirt     int // 0..7
	Pants     int // 0..7
	Hat       int // 0..5
}

type Player struct {
	Addr     address
	Name     string
	Look     Look
	X, Y     int
	Bag      map[int]int64 // itemID -> stack quantity
	Hearth   int64         // native HEARTH coin balance
	Rep      int64
	Blocks   int64 // blocks placed/dug (leaderboard stat)
	Slain    int64 // monsters defeated
	Agent    bool
	LastSaid string
	SaidAt   time.Time
	KillDay  int64
	DayKills int
}

type Session struct {
	Owner address
	Key   address
	Until time.Time
	Agent bool
}

type ChatMsg struct {
	From address
	Text string
	At   time.Time
}

var (
	players   = map[address]*Player{}
	byName    = map[string]address{}
	joinOrder []address
	sessions  = map[address]*Session{} // owner -> active session
	sessionOf = map[address]address{}  // key -> owner
	chatLog   []ChatMsg
	ugnotIn   int64
)

func dayOf(t time.Time) int64 { return t.Unix() / 86400 }

func lowerStr(s string) string { return strings.ToLower(s) }

func validName(s string) bool {
	if len(s) < 3 || len(s) > 16 {
		return false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		ok := (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z') || (c >= '0' && c <= '9') || c == '_' || c == '-'
		if !ok {
			return false
		}
	}
	return true
}

func sanitizeText(s string, maxLen int) (string, bool) {
	s = strings.TrimSpace(s)
	if len(s) == 0 || len(s) > maxLen {
		return "", false
	}
	for i := 0; i < len(s); i++ {
		c := s[i]
		if c < 32 || c > 126 {
			return "", false
		}
		if c == '<' || c == '>' || c == '"' || c == '\\' || c == '`' || c == '[' || c == ']' || c == '|' {
			return "", false
		}
	}
	return s, true
}

func realCaller() address { return unsafe.PreviousRealm().Address() }

// caller resolves an authorized browser/agent session key to its owner address.
func caller() address {
	a := realCaller()
	if owner, ok := sessionOf[a]; ok {
		if s := sessions[owner]; s != nil && s.Key == a && time.Now().Before(s.Until) {
			return owner
		}
	}
	return a
}

// ownerOnly requires the player's own wallet (never a session key).
func ownerOnly() address {
	a := realCaller()
	if _, ok := sessionOf[a]; ok {
		panic("this action must be signed by your own wallet")
	}
	return a
}

func mustPlayer(a address) *Player {
	p, ok := players[a]
	if !ok {
		panic("join Hearthstead first")
	}
	return p
}

func nameOf(a address) string {
	if p, ok := players[a]; ok {
		return p.Name
	}
	return ""
}

func lookupPlayer(s string) (address, bool) {
	if strings.HasPrefix(s, "g1") {
		a := address(s)
		if _, ok := players[a]; ok && a.IsValid() {
			return a, true
		}
		return "", false
	}
	if !validName(s) {
		return "", false
	}
	a, ok := byName[lowerStr(s)]
	return a, ok
}

func (p *Player) qty(item int) int64 { return p.Bag[item] }

func (p *Player) addItem(item int, n int64) {
	if item <= 0 || n <= 0 {
		return
	}
	p.Bag[item] += n
}

func (p *Player) subItem(item int, n int64) {
	if n <= 0 {
		return
	}
	if p.Bag[item] < n {
		panic("need " + strconv.FormatInt(n, 10) + " " + itemName(item))
	}
	p.Bag[item] -= n
	if p.Bag[item] == 0 {
		delete(p.Bag, item)
	}
}

func (p *Player) bestPickTier() int {
	if p.Bag[ItemGoldPick] > 0 {
		return 4
	}
	if p.Bag[ItemIronPick] > 0 {
		return 3
	}
	if p.Bag[ItemStonePick] > 0 {
		return 2
	}
	if p.Bag[ItemWoodPick] > 0 {
		return 1
	}
	return 0
}

func (p *Player) bestArmorTier() int {
	if p.Bag[ItemGoldArmor] > 0 {
		return 2
	}
	if p.Bag[ItemIronArmor] > 0 {
		return 1
	}
	return 0
}

// Join creates a new Hearthstead resident with a starter survival kit.
func Join(cur realm, name string) {
	a := ownerOnly()
	if _, exists := players[a]; exists {
		panic("you already live in Hearthstead")
	}
	if !validName(name) {
		panic("names are 3-16 letters, digits, _ or -")
	}
	low := lowerStr(name)
	if _, taken := byName[low]; taken {
		panic("that name is taken")
	}
	bag := map[int]int64{
		ItemWoodPick:  1,
		ItemWoodSword: 1,
		TileTorch:     6,
		ItemBerries:   5,
		TilePlanks:    8,
	}
	p := &Player{
		Addr:   a,
		Name:   name,
		X:      SpawnX,
		Y:      SpawnY,
		Bag:    bag,
		Hearth: 10,
	}
	players[a] = p
	byName[low] = a
	joinOrder = append(joinOrder, a)
	chain.Emit("Join", "player", a.String(), "name", name)
}

func clamp(v, hi int) int {
	if v < 0 {
		return 0
	}
	if v > hi {
		return hi
	}
	return v
}

func SetLook(cur realm, skin, hair, hairColor, shirt, pants, hat int) {
	p := mustPlayer(caller())
	p.Look = Look{
		Skin:      clamp(skin, 4),
		Hair:      clamp(hair, 4),
		HairColor: clamp(hairColor, 5),
		Shirt:     clamp(shirt, 7),
		Pants:     clamp(pants, 7),
		Hat:       clamp(hat, 5),
	}
}

func Move(cur realm, x, y int) {
	p := mustPlayer(caller())
	if !inWorld(x, y) {
		panic("outside the world")
	}
	p.X, p.Y = x, y
}

func Say(cur realm, text string) {
	p := mustPlayer(caller())
	clean, ok := sanitizeText(text, MaxChatLen)
	if !ok {
		panic("message must be 1-120 plain ASCII characters")
	}
	now := time.Now()
	p.LastSaid = clean
	p.SaidAt = now
	chatLog = append(chatLog, ChatMsg{From: p.Addr, Text: clean, At: now})
	if len(chatLog) > MaxChatKeep {
		chatLog = chatLog[len(chatLog)-MaxChatKeep:]
	}
	chain.Emit("Say", "player", p.Addr.String(), "text", clean)
}

// ---------------------------------------------------------------- sessions & AI agents

func setSession(owner, key address, hours int, isAgent bool) {
	if !key.IsValid() || key == owner {
		panic("invalid session key address")
	}
	if hours < 1 || hours > MaxSessionHours {
		panic("hours must be between 1 and " + strconv.Itoa(MaxSessionHours))
	}
	if old := sessions[owner]; old != nil {
		delete(sessionOf, old.Key)
	}
	if prevOwner, taken := sessionOf[key]; taken && prevOwner != owner {
		panic("that key is already assigned to another player")
	}
	until := time.Now().Add(time.Duration(hours) * time.Hour)
	sessions[owner] = &Session{Owner: owner, Key: key, Until: until, Agent: isAgent}
	sessionOf[key] = owner
}

func AuthorizeSession(cur realm, key address, hours int) {
	a := ownerOnly()
	mustPlayer(a)
	setSession(a, key, hours, false)
	chain.Emit("AuthorizeSession", "owner", a.String(), "key", key.String())
}

func AuthorizeAgent(cur realm, key address, hours int) {
	a := ownerOnly()
	p := mustPlayer(a)
	p.Agent = true
	setSession(a, key, hours, true)
	chain.Emit("AuthorizeAgent", "owner", a.String(), "key", key.String())
}

func DeclareAgent(cur realm) {
	p := mustPlayer(ownerOnly())
	p.Agent = true
}

func RevokeSession(cur realm) {
	a := caller()
	if s := sessions[a]; s != nil {
		delete(sessionOf, s.Key)
		delete(sessions, a)
		chain.Emit("RevokeSession", "owner", a.String())
	}
}

func SessionOf(owner address) (address, time.Time) {
	if s := sessions[owner]; s != nil {
		return s.Key, s.Until
	}
	return "", time.Time{}
}

func AgentPlaying(owner address) bool {
	s := sessions[owner]
	return s != nil && s.Agent && time.Now().Before(s.Until)
}
