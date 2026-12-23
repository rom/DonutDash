package server

import (
	"context"
	"crypto/rand"
	"encoding/binary"
	"encoding/json"
	"log/slog"
	"math"
	"net/http"
	"slices"
	"sync"
	"time"

	"github.com/coder/websocket"
)

// Online play. A room is a race or a feast (who eats most) for 2-8 players.
// Every client simulates itself and sends its position; the server relays
// positions, decides who got which food, and keeps the clock and the result.
const (
	feastTime  = 90 * time.Second
	countdown  = 3600 * time.Millisecond
	loadTime   = 25 * time.Second
	raceMax    = 6 * time.Minute
	finishTime = 40 * time.Second // the rest of the field gets this after the first finisher
	tick       = 50 * time.Millisecond
	feastFoods = 46 // same number in web/js/sim/game.js
)

// Hub owns all rooms.
type Hub struct {
	mu       sync.Mutex
	rooms    map[string]*room
	perIP    map[string]int
	maxRooms int
	maxPl    int
	log      *slog.Logger
	closed   bool
	quit     chan struct{}
}

// NewHub returns an empty hub.
func NewHub(maxRooms, maxPlayers int, log *slog.Logger) *Hub {
	return &Hub{rooms: map[string]*room{}, perIP: map[string]int{}, maxRooms: maxRooms, maxPl: maxPlayers, log: log, quit: make(chan struct{})}
}

// Stats returns the number of rooms and players.
func (h *Hub) Stats() (rooms, players int) {
	h.mu.Lock()
	defer h.mu.Unlock()
	for _, r := range h.rooms {
		players += len(r.players)
	}
	return len(h.rooms), players
}

// Close ends all rooms.
func (h *Hub) Close() {
	h.mu.Lock()
	defer h.mu.Unlock()
	if !h.closed {
		h.closed = true
		close(h.quit)
	}
}

type client struct {
	id, name, char string
	send           chan []byte
	room           *room
	loaded, done   bool
	left           bool
	time           float64
	count          int
	place          int
	st             []float64 // x y z a vx vz prog ti lap flags
	eatTokens      float64
	eatAt          time.Time
	lastBonk       time.Time
	lastLaugh      time.Time
	ate            int
}

type room struct {
	code      string
	mode      string // race | feast
	level     int
	host      *client
	players   []*client
	phase     string // lobby | load | play
	seed      uint32
	start     time.Time // of the current phase
	firstDone time.Time
	food      map[int]bool
	nextFood  int
	places    int
	stop      chan struct{}
}

// msg is every message in both directions; unused fields are left out.
type msg struct {
	T       string      `json:"t"`
	Name    string      `json:"name,omitempty"`
	Char    string      `json:"char,omitempty"`
	Code    string      `json:"code,omitempty"`
	Mode    string      `json:"mode,omitempty"`
	Level   int         `json:"level,omitempty"`
	ID      string      `json:"id,omitempty"`
	By      string      `json:"by,omitempty"`
	Food    int         `json:"food,omitempty"`
	New     int         `json:"new,omitempty"`
	S       []float64   `json:"s,omitempty"`
	All     []any       `json:"all,omitempty"`
	Players []playerMsg `json:"players,omitempty"`
	Host    string      `json:"host,omitempty"`
	You     string      `json:"you,omitempty"`
	Seed    uint32      `json:"seed,omitempty"`
	Time    float64     `json:"time,omitempty"`
	Left    float64     `json:"left,omitempty"`
	Err     string      `json:"err,omitempty"`
}
type playerMsg struct {
	ID    string  `json:"id"`
	Name  string  `json:"name"`
	Char  string  `json:"char"`
	Count int     `json:"count"`
	Time  float64 `json:"time,omitempty"`
	Place int     `json:"place,omitempty"`
}

func (s *Server) socket(w http.ResponseWriter, r *http.Request) {
	if !s.cfg.Online {
		fail(w, 404, "offline")
		return
	}
	ip := s.client(r).String()
	if !s.hub.enter(ip, s.cfg.MaxConnsPerIP) {
		fail(w, 429, "slowdown")
		return
	}
	defer s.hub.exit(ip)
	c, err := websocket.Accept(w, r, nil) // checks that Origin matches Host
	if err != nil {
		return
	}
	defer c.CloseNow()
	c.SetReadLimit(1024)
	ctx, cancel := context.WithCancel(context.Background())
	defer cancel()
	cl := &client{send: make(chan []byte, 128)}
	go func() { // writer
		defer cancel()
		ping := time.NewTicker(20 * time.Second)
		defer ping.Stop()
		for {
			var err error
			select {
			case <-ctx.Done():
				return
			case <-s.hub.quit:
				c.Close(websocket.StatusGoingAway, "server stops")
				return
			case b := <-cl.send:
				wc, done := context.WithTimeout(ctx, 5*time.Second)
				err = c.Write(wc, websocket.MessageText, b)
				done()
			case <-ping.C:
				pc, done := context.WithTimeout(ctx, 15*time.Second)
				err = c.Ping(pc)
				done()
			}
			if err != nil {
				return
			}
		}
	}()
	defer s.hub.leave(cl)
	tokens, last := 120.0, time.Now()
	for {
		_, b, err := c.Read(ctx)
		if err != nil {
			return
		}
		now := time.Now()
		tokens = math.Min(120, tokens+now.Sub(last).Seconds()*60)
		last = now
		if tokens--; tokens < 0 {
			c.Close(websocket.StatusPolicyViolation, "too many messages")
			return
		}
		var m msg
		if json.Unmarshal(b, &m) != nil {
			c.Close(websocket.StatusInvalidFramePayloadData, "json")
			return
		}
		s.hub.handle(cl, m, now)
	}
}

func (h *Hub) enter(ip string, maxIP int) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.closed || h.perIP[ip] >= maxIP {
		return false
	}
	h.perIP[ip]++
	return true
}
func (h *Hub) exit(ip string) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.perIP[ip]--; h.perIP[ip] <= 0 {
		delete(h.perIP, ip)
	}
}

func (c *client) tell(m msg) {
	b, _ := json.Marshal(m)
	c.raw(b)
}
func (c *client) raw(b []byte) {
	select {
	case c.send <- b:
	default: // a client that cannot keep up misses messages instead of blocking the room
	}
}
func (r *room) all(m msg) {
	b, _ := json.Marshal(m)
	for _, p := range r.players {
		p.raw(b)
	}
}

func randID(n int) string {
	const abc = "ABCDEFGHJKLMNPQRSTUVWXYZ" // no I and O, they look like digits
	b := make([]byte, n)
	rand.Read(b)
	for i := range b {
		b[i] = abc[int(b[i])%len(abc)]
	}
	return string(b)
}

func cleanChar(s string) string {
	if slices.Contains([]string{"duo", "meg", "bob", "mini", "puffer"}, s) {
		return s
	}
	return "duo"
}

// Levels that make sense for a mode: 3, 9, 14, 19, 24, 29, 34 and 39 are the
// race tracks; a feast takes place on one of the feast levels.
var netLevels = map[string][]int{"race": {3, 9, 14, 19, 24, 29, 34, 39}, "feast": {1, 6, 11, 16, 21, 26, 31, 36}}

func (r *room) setup(mode string, level int) {
	if netLevels[mode] != nil {
		r.mode = mode
	}
	if slices.Contains(netLevels[r.mode], level) {
		r.level = level
	} else if !slices.Contains(netLevels[r.mode], r.level) {
		r.level = netLevels[r.mode][0]
	}
}

func (r *room) lobby() {
	m := msg{T: "room", Code: r.code, Mode: r.mode, Level: r.level, Host: r.host.id, Players: r.list()}
	for _, p := range r.players {
		m.You = p.id
		p.tell(m)
	}
}
func (r *room) list() []playerMsg {
	out := []playerMsg{}
	for _, p := range r.players {
		out = append(out, playerMsg{ID: p.id, Name: p.name, Char: p.char, Count: p.count, Time: p.time, Place: p.place})
	}
	return out
}

func (h *Hub) handle(c *client, m msg, now time.Time) {
	h.mu.Lock()
	defer h.mu.Unlock()
	if c.left {
		return
	}
	r := c.room
	if r == nil {
		switch m.T {
		case "host":
			if len(h.rooms) >= h.maxRooms {
				c.tell(msg{T: "err", Err: "full"})
				return
			}
			code := randID(4)
			for h.rooms[code] != nil {
				code = randID(4)
			}
			r = &room{code: code, phase: "lobby", mode: "race", level: 3, host: c, stop: make(chan struct{})}
			r.setup(m.Mode, m.Level)
			h.rooms[code] = r
			h.log.Info("room opened", "code", code)
		case "join":
			r = h.rooms[m.Code]
			if r == nil {
				c.tell(msg{T: "err", Err: "noroom"})
				return
			}
			if len(r.players) >= h.maxPl {
				c.tell(msg{T: "err", Err: "full"})
				return
			}
			if r.phase != "lobby" {
				c.tell(msg{T: "err", Err: "busy"})
				return
			}
		default:
			return
		}
		c.id, c.name, c.char, c.room = randID(8), CleanName(m.Name), cleanChar(m.Char), r
		r.players = append(r.players, c)
		r.lobby()
		return
	}
	switch m.T {
	case "leave":
		h.drop(c)
	case "char":
		if r.phase == "lobby" {
			c.char = cleanChar(m.Char)
			r.lobby()
		}
	case "setup":
		if c == r.host && r.phase == "lobby" {
			r.setup(m.Mode, m.Level)
			r.lobby()
		}
	case "start":
		if c == r.host && r.phase == "lobby" && len(r.players) >= 2 {
			h.load(r, now)
		}
	case "loaded":
		c.loaded = true
	case "s":
		if len(m.S) == 10 && !slices.ContainsFunc(m.S, func(v float64) bool { return math.Abs(v) > 1e6 }) {
			c.st = m.S
		}
	case "eat":
		r.eat(c, m.Food, now)
	case "bonk":
		r.bonk(c, m.ID, now)
	case "laugh":
		// a laugh needs a full meter, which takes at least a few seconds
		if r.phase == "play" && now.Sub(c.lastLaugh) > 3*time.Second {
			c.lastLaugh = now
			r.all(msg{T: "laugh", By: c.id})
		}
	case "finish":
		if r.phase == "play" && r.mode == "race" && !c.done && now.Sub(r.start) > countdown+20*time.Second {
			c.done, c.time = true, now.Sub(r.start).Seconds()-countdown.Seconds()
			r.places++
			c.place = r.places
			if r.firstDone.IsZero() {
				r.firstDone = now
			}
			r.all(msg{T: "finish", By: c.id, Time: c.time})
		}
	}
}

func (r *room) eat(c *client, id int, now time.Time) {
	if r.phase != "play" || r.mode != "feast" || now.Sub(r.start) < countdown || !r.food[id] {
		return
	}
	// a laugh pulls in many foods at once, so allow bursts but not a steady flood
	c.eatTokens = math.Min(30, c.eatTokens+now.Sub(c.eatAt).Seconds()*8)
	c.eatAt = now
	if c.eatTokens < 1 {
		return
	}
	c.eatTokens--
	delete(r.food, id)
	r.nextFood++
	r.food[r.nextFood] = true
	c.count++
	r.all(msg{T: "eat", Food: id, By: c.id, New: r.nextFood})
}

func (r *room) bonk(c *client, id string, now time.Time) {
	i := slices.IndexFunc(r.players, func(p *client) bool { return p.id == id })
	if r.phase != "play" || i < 0 || r.players[i] == c || now.Sub(c.lastBonk) < 250*time.Millisecond {
		return
	}
	v := r.players[i]
	if len(c.st) == 0 || len(v.st) == 0 || math.Hypot(c.st[0]-v.st[0], c.st[2]-v.st[2]) > 9 {
		return
	}
	c.lastBonk = now
	if r.mode == "feast" && v.count > 0 { // bonking steals a snack
		v.count--
		c.count++
	}
	r.all(msg{T: "bonk", ID: v.id, By: c.id})
}

func (h *Hub) load(r *room, now time.Time) {
	var b [4]byte
	rand.Read(b[:])
	r.seed = binary.BigEndian.Uint32(b[:]) >> 4
	r.phase, r.start, r.firstDone, r.places, r.nextFood = "load", now, time.Time{}, 0, feastFoods
	r.food = map[int]bool{}
	for i := 1; i <= feastFoods; i++ {
		r.food[i] = true
	}
	for _, p := range r.players {
		p.loaded, p.done, p.time, p.count, p.place, p.st, p.eatTokens, p.eatAt = false, false, 0, 0, 0, nil, 10, now
	}
	r.all(msg{T: "load", Seed: r.seed, Mode: r.mode, Level: r.level, Players: r.list()})
	go h.run(r, r.stop)
}

// run is the clock of one round.
func (h *Hub) run(r *room, stop chan struct{}) {
	t := time.NewTicker(tick)
	defer t.Stop()
	for {
		select {
		case <-stop:
			return
		case <-h.quit:
			return
		case now := <-t.C:
			h.mu.Lock()
			over := r.step(now)
			h.mu.Unlock()
			if over {
				return
			}
		}
	}
}

func (r *room) step(now time.Time) bool {
	switch r.phase {
	case "load":
		if now.Sub(r.start) > loadTime || !slices.ContainsFunc(r.players, func(p *client) bool { return !p.loaded }) {
			r.phase, r.start = "play", now
			r.all(msg{T: "go"})
		}
	case "play":
		m, el := msg{T: "s"}, now.Sub(r.start)-countdown
		for _, p := range r.players {
			if p.st != nil {
				m.All = append(m.All, []any{p.id, p.st, p.count})
			}
		}
		over := false
		if r.mode == "feast" {
			m.Left = max(0, (feastTime - el).Seconds())
			over = el >= feastTime
		} else {
			over = el > raceMax || !slices.ContainsFunc(r.players, func(p *client) bool { return !p.done }) || (!r.firstDone.IsZero() && now.Sub(r.firstDone) > finishTime)
		}
		if len(m.All) > 0 {
			r.all(m)
		}
		if over {
			r.finish()
			return true
		}
	default:
		return true
	}
	return false
}

func (r *room) finish() {
	l := slices.Clone(r.players)
	slices.SortStableFunc(l, func(a, b *client) int {
		if r.mode == "feast" {
			return b.count - a.count
		}
		switch {
		case a.done && b.done:
			return a.place - b.place
		case a.done:
			return -1
		case b.done:
			return 1
		case len(a.st) > 6 && len(b.st) > 6 && a.st[6] != b.st[6]:
			if a.st[6] > b.st[6] {
				return -1
			}
			return 1
		}
		return 0
	})
	for i, p := range l {
		p.place = i + 1
	}
	r.phase = "lobby"
	r.all(msg{T: "end", Mode: r.mode, Players: r.list()})
	r.lobby()
}

func (h *Hub) leave(c *client) {
	h.mu.Lock()
	defer h.mu.Unlock()
	h.drop(c)
	c.left = true
}

// drop removes a player; the next one becomes host, an empty room closes.
func (h *Hub) drop(c *client) {
	r := c.room
	if r == nil {
		return
	}
	c.room = nil
	r.players = slices.DeleteFunc(r.players, func(p *client) bool { return p == c })
	if len(r.players) == 0 {
		close(r.stop)
		delete(h.rooms, r.code)
		h.log.Info("room closed", "code", r.code)
		return
	}
	if r.host == c {
		r.host = r.players[0]
	}
	r.all(msg{T: "left", ID: c.id, Host: r.host.id})
	if r.phase == "lobby" {
		r.lobby()
	}
}
