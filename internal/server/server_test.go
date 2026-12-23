package server

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log/slog"
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
	"time"

	"github.com/coder/websocket"

	"github.com/rom/DonutDash/internal/config"
)

var quiet = slog.New(slog.NewTextHandler(io.Discard, nil))

func start(t *testing.T, change func(*config.Config)) (*Server, *httptest.Server) {
	t.Helper()
	c := config.Default()
	c.DataDir = t.TempDir()
	if change != nil {
		change(&c)
	}
	files := fstest.MapFS{"index.html": {Data: []byte("<!doctype html>" + strings.Repeat("donut ", 200))}, "js/main.js": {Data: []byte("1")}}
	s, err := New(c, "test", files, quiet)
	if err != nil {
		t.Fatal(err)
	}
	ts := httptest.NewServer(s.Handler())
	t.Cleanup(func() { s.Close(); ts.Close() })
	return s, ts
}

func post(t *testing.T, url string, body any, hdr ...string) (int, map[string]any) {
	t.Helper()
	b, _ := json.Marshal(body)
	r, _ := http.NewRequest("POST", url, bytes.NewReader(b))
	for i := 0; i+1 < len(hdr); i += 2 {
		r.Header.Set(hdr[i], hdr[i+1])
	}
	res, err := http.DefaultClient.Do(r)
	if err != nil {
		t.Fatal(err)
	}
	defer res.Body.Close()
	out := map[string]any{}
	json.NewDecoder(res.Body).Decode(&out)
	return res.StatusCode, out
}

func TestStaticAndHeaders(t *testing.T) {
	_, ts := start(t, nil)
	for p, want := range map[string]int{"/": 200, "/js/main.js": 200, "/nope": 404, "/healthz": 200, "/api/config": 200, "/../go.mod": 404} {
		r, err := http.Get(ts.URL + p)
		if err != nil {
			t.Fatal(err)
		}
		r.Body.Close()
		if r.StatusCode != want {
			t.Errorf("%s: %d", p, r.StatusCode)
		}
		csp := r.Header.Get("Content-Security-Policy")
		if !strings.Contains(csp, "default-src 'none'") || strings.Contains(csp, "unsafe") || r.Header.Get("X-Content-Type-Options") != "nosniff" {
			t.Errorf("%s: headers %v", p, r.Header)
		}
	}
	r, _ := http.Get(ts.URL + "/js/main.js")
	q, _ := http.NewRequest("GET", ts.URL+"/js/main.js", nil)
	q.Header.Set("If-None-Match", r.Header.Get("ETag"))
	if r2, _ := http.DefaultClient.Do(q); r2.StatusCode != 304 || r.Header.Get("Content-Type") != "text/javascript; charset=utf-8" {
		t.Errorf("etag: %d", r2.StatusCode)
	}
}

func TestScores(t *testing.T) {
	s, ts := start(t, func(c *config.Config) { c.ScoresPerMinute = 100 })
	run := func() string { _, m := post(t, ts.URL+"/api/runs", nil); return m["run"].(string) }
	sc := func(run, name string, n int, diff string) (int, map[string]any) {
		return post(t, ts.URL+"/api/scores", map[string]any{"run": run, "name": name, "score": n, "difficulty": diff, "level": 3, "mode": "campaign", "players": 1})
	}
	for i := 1; i <= 12; i++ {
		if c, m := sc(run(), "Meg\u202e\n ", i*1000, "normal"); c != 201 || m["rank"] != 1.0 || m["name"] != "Meg" {
			t.Fatal(c, m)
		}
	}
	if c, m := sc(run(), "low", 5, "normal"); c != 201 || m["rank"] != 0.0 {
		t.Error("low score", c, m)
	}
	k := run()
	sc(k, "a", 9000, "hard")
	if c, _ := sc(k, "a", 9000, "hard"); c != 409 {
		t.Error("ticket used twice", c)
	}
	if c, _ := sc("x", "a", 9, "hard"); c != 409 {
		t.Error("forged ticket", c)
	}
	if c, _ := sc(run(), "a", 9999999, "hard"); c != 422 {
		t.Error("implausible", c)
	}
	if c, _ := sc(run(), "a", 9, "silly"); c != 400 {
		t.Error("difficulty", c)
	}
	if c, _ := post(t, ts.URL+"/api/runs", nil, "Origin", "https://evil.example"); c != 403 {
		t.Error("origin", c)
	}
	if l := s.scores.Top("normal"); len(l) != 10 || l[0].Score != 12000 {
		t.Error(l)
	}
	if l := s.scores.Top("all"); len(l) != 10 || l[4].Score != 9000 {
		t.Error(l)
	}
	again, err := OpenScores(s.cfg.DataDir)
	if err != nil || len(again.Top("normal")) != 10 {
		t.Error("not persistent", err)
	}
}

func TestScoreRateLimitAndRestart(t *testing.T) {
	s, ts := start(t, func(c *config.Config) { c.ScoresPerMinute = 2 })
	k := s.tickets.New(time.Now().Add(-time.Minute))
	other, _ := OpenTickets(s.cfg.DataDir)
	if _, err := other.Use(k, time.Now()); err != nil {
		t.Error("tickets must survive a restart")
	}
	if _, err := other.Use(s.tickets.New(time.Now().Add(-25*time.Hour)), time.Now()); err == nil {
		t.Error("old ticket")
	}
	for i, want := range []int{409, 409, 429} {
		if c, _ := post(t, ts.URL+"/api/scores", map[string]any{"run": "x", "difficulty": "normal", "level": 1, "mode": "campaign", "players": 1}); c != want {
			t.Error(i, c)
		}
	}
}

func TestDamagedScoresAreKept(t *testing.T) {
	d := t.TempDir()
	os.WriteFile(filepath.Join(d, "scores.json"), []byte("{oops"), 0o600)
	if s, err := OpenScores(d); err != nil || len(s.Top("all")) != 0 {
		t.Fatal(err)
	}
	if m, _ := filepath.Glob(filepath.Join(d, "scores.json.damaged-*")); len(m) != 1 {
		t.Error("damaged file is gone")
	}
}

func TestClientAddress(t *testing.T) {
	s, _ := start(t, func(c *config.Config) { c.TrustedProxies = config.List{"127.0.0.1/32", "10.0.0.0/8"} })
	for _, c := range [][3]string{
		{"127.0.0.1:1", "1.2.3.4", "1.2.3.4"}, {"127.0.0.1:1", "6.6.6.6, 1.2.3.4, 10.1.1.1", "1.2.3.4"},
		{"9.9.9.9:1", "1.2.3.4", "9.9.9.9"}, {"127.0.0.1:1", "junk", "127.0.0.1"},
	} {
		r := httptest.NewRequest("GET", "/", nil)
		r.RemoteAddr = c[0]
		r.Header.Set("X-Forwarded-For", c[1])
		if got := s.client(r).String(); got != c[2] {
			t.Errorf("%v: %s", c, got)
		}
	}
}

type pl struct {
	t *testing.T
	c *websocket.Conn
}

func dial(t *testing.T, ts *httptest.Server) *pl {
	c, _, err := websocket.Dial(context.Background(), "ws"+ts.URL[4:]+"/ws", nil)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { c.CloseNow() })
	return &pl{t, c}
}
func (p *pl) say(m msg) {
	b, _ := json.Marshal(m)
	if err := p.c.Write(context.Background(), websocket.MessageText, b); err != nil {
		p.t.Fatal(err)
	}
}
func (p *pl) wait(kind string) msg {
	p.t.Helper()
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()
	for {
		_, b, err := p.c.Read(ctx)
		if err != nil {
			p.t.Fatal("waiting for ", kind, ": ", err)
		}
		var m msg
		json.Unmarshal(b, &m)
		if m.T == kind {
			return m
		}
	}
}

func TestRoom(t *testing.T) {
	s, ts := start(t, func(c *config.Config) { c.MaxPlayers = 2 })
	a, b, c := dial(t, ts), dial(t, ts), dial(t, ts)
	a.say(msg{T: "host", Name: "Ann", Mode: "feast", Level: 6})
	r := a.wait("room")
	if r.Mode != "feast" || r.Level != 6 || len(r.Code) != 4 {
		t.Fatal(r)
	}
	c.say(msg{T: "join", Code: "????"})
	if c.wait("err").Err != "noroom" {
		t.Error("unknown room")
	}
	b.say(msg{T: "join", Code: r.Code, Name: "Bo", Char: "bob"})
	rb := b.wait("room")
	if len(rb.Players) != 2 || rb.Host == rb.You {
		t.Fatal(rb)
	}
	c.say(msg{T: "join", Code: r.Code})
	if c.wait("err").Err != "full" {
		t.Error("room for two")
	}
	b.say(msg{T: "start"}) // only the host may
	a.say(msg{T: "start"})
	if a.wait("load").Seed != b.wait("load").Seed {
		t.Error("different worlds")
	}
	a.say(msg{T: "loaded"})
	b.say(msg{T: "loaded"})
	a.wait("go")
	s.hub.mu.Lock() // skip the countdown
	s.hub.rooms[r.Code].start = time.Now().Add(-countdown - time.Second)
	s.hub.mu.Unlock()
	a.say(msg{T: "eat", Food: 7})
	if m := b.wait("eat"); m.Food != 7 || m.New != feastFoods+1 {
		t.Error(m)
	}
	b.say(msg{T: "eat", Food: 7}) // too late
	b.say(msg{T: "eat", Food: 8})
	if m := a.wait("eat"); m.Food != 7 {
		t.Error(m)
	}
	if m := a.wait("eat"); m.Food != 8 {
		t.Error("eaten twice", m)
	}
	a.say(msg{T: "s", S: []float64{0, 0, 0, 0, 0, 0, 0, 0, 0, 0}})
	b.say(msg{T: "s", S: []float64{1, 0, 0, 0, 0, 0, 0, 0, 0, 0}})
	time.Sleep(120 * time.Millisecond)
	a.say(msg{T: "bonk", ID: rb.You})
	if b.wait("bonk").By != r.You {
		t.Error("bonk")
	}
	s.hub.mu.Lock()
	s.hub.rooms[r.Code].start = time.Now().Add(-10 * time.Minute)
	s.hub.mu.Unlock()
	for _, p := range b.wait("end").Players {
		if want := map[string]int{"Ann": 2, "Bo": 0}[p.Name]; p.Count != want {
			t.Error(p)
		}
	}
	a.c.CloseNow()
	if m := b.wait("left"); m.Host != rb.You {
		t.Error("the next player becomes host", m)
	}
	b.say(msg{T: "leave"})
	time.Sleep(50 * time.Millisecond)
	if n, _ := s.hub.Stats(); n != 0 {
		t.Error("empty room stays open")
	}
}

func TestSocketChecks(t *testing.T) {
	_, ts := start(t, func(c *config.Config) { c.MaxConnsPerIP = 1 })
	_, res, err := websocket.Dial(context.Background(), "ws"+ts.URL[4:]+"/ws", &websocket.DialOptions{HTTPHeader: http.Header{"Origin": {"https://evil.example"}}})
	if err == nil || res.StatusCode != 403 {
		t.Error("foreign origin accepted")
	}
	dial(t, ts)
	if _, res, err = websocket.Dial(context.Background(), "ws"+ts.URL[4:]+"/ws", nil); err == nil || res.StatusCode != 429 {
		t.Error("connection limit")
	}
}

func TestRedirect(t *testing.T) {
	d := t.TempDir()
	os.MkdirAll(filepath.Join(d, ".well-known/acme-challenge"), 0o700)
	os.WriteFile(filepath.Join(d, ".well-known/acme-challenge/tok"), []byte("yes"), 0o600)
	h := Redirect(8443, d)
	for _, c := range []struct {
		host, path string
		code       int
		loc        string
	}{{"game.example", "/x", 308, "https://game.example:8443/"}, {"[::1]:80", "/", 308, "https://[::1]:8443/"}, {"a/b", "/", 400, ""}, {"x", "/.well-known/acme-challenge/tok", 200, ""}, {"x", "/.well-known/acme-challenge/no", 404, ""}} {
		r := httptest.NewRequest("GET", c.path, nil)
		r.Host = c.host
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != c.code || w.Header().Get("Location") != c.loc {
			t.Errorf("%v: %d %s", c, w.Code, w.Header().Get("Location"))
		}
	}
}
