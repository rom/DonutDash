// Package server is the HTTP side of Donut Dash: the embedded client, the
// hall of fame and the online rooms.
package server

import (
	"bytes"
	"compress/gzip"
	"context"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"net/netip"
	"path"
	"strings"
	"sync"
	"time"

	"github.com/rom/DonutDash/internal/config"
)

// Server answers all requests.
type Server struct {
	cfg     config.Config
	version string
	log     *slog.Logger
	proxies []netip.Prefix
	assets  map[string]*asset
	disk    http.Handler
	scores  *Scores
	tickets *Tickets
	limit   *limiter
	hub     *Hub
	mux     *http.ServeMux
	csp     string
}

type asset struct {
	raw, gz []byte
	mime    string
	etag    string
}

// The types are listed here because a sandboxed process cannot read the
// system's MIME database.
var mimes = map[string]string{
	".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8",
	".json": "application/json; charset=utf-8", ".webmanifest": "application/manifest+json", ".woff2": "font/woff2",
	".png": "image/png", ".jpg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".txt": "text/plain; charset=utf-8",
}

// New prepares the server. files is the client, normally the embedded copy.
func New(cfg config.Config, version string, files fs.FS, log *slog.Logger) (*Server, error) {
	s := &Server{cfg: cfg, version: version, log: log, assets: map[string]*asset{}, limit: newLimiter(), mux: http.NewServeMux()}
	var err error
	if s.proxies, err = cfg.Proxies(); err != nil {
		return nil, err
	}
	if s.scores, err = OpenScores(cfg.DataDir); err != nil {
		return nil, err
	}
	if s.tickets, err = OpenTickets(cfg.DataDir); err != nil {
		return nil, err
	}
	if cfg.WebDir != "" {
		s.disk = http.FileServer(http.Dir(cfg.WebDir))
	} else if err := s.loadAssets(files); err != nil {
		return nil, err
	}
	s.hub = NewHub(cfg.MaxRooms, cfg.MaxPlayers, log)
	s.csp = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors " + strings.Join(cfg.FrameAncestors, " ")

	s.mux.HandleFunc("GET /healthz", s.health)
	s.mux.HandleFunc("GET /api/config", s.config)
	s.mux.HandleFunc("POST /api/runs", s.newRun)
	s.mux.HandleFunc("GET /api/scores", s.getScores)
	s.mux.HandleFunc("POST /api/scores", s.postScore)
	s.mux.HandleFunc("GET /ws", s.socket)
	s.mux.HandleFunc("GET /", s.static)
	return s, nil
}

func (s *Server) loadAssets(files fs.FS) error {
	return fs.WalkDir(files, ".", func(name string, d fs.DirEntry, err error) error {
		if err != nil || d.IsDir() {
			return err
		}
		m, ok := mimes[path.Ext(name)]
		if !ok { // licences and the like
			m = mimes[".txt"]
		}
		b, err := fs.ReadFile(files, name)
		if err != nil {
			return err
		}
		h := sha256.Sum256(b)
		a := &asset{raw: b, mime: m, etag: `"` + hex.EncodeToString(h[:10]) + `"`}
		if !strings.HasPrefix(m, "image/") && !strings.HasPrefix(m, "font/") {
			var z bytes.Buffer
			w, _ := gzip.NewWriterLevel(&z, 6)
			w.Write(b)
			w.Close()
			if z.Len() < len(b) {
				a.gz = z.Bytes()
			}
		}
		s.assets["/"+name] = a
		return nil
	})
}

// Handler returns the complete handler with logging and security headers.
func (s *Server) Handler() http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		defer func() {
			if e := recover(); e != nil {
				if e == http.ErrAbortHandler {
					panic(e)
				}
				s.log.Error("panic", "err", e, "path", r.URL.Path)
				http.Error(w, "internal error", http.StatusInternalServerError)
			}
		}()
		h := w.Header()
		h.Set("Content-Security-Policy", s.csp)
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "no-referrer")
		h.Set("Cross-Origin-Opener-Policy", "same-origin")
		h.Set("Cross-Origin-Resource-Policy", "same-origin")
		h.Set("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=(), fullscreen=(self), gamepad=(self), autoplay=(self)")
		if len(s.cfg.FrameAncestors) == 1 && s.cfg.FrameAncestors[0] == "'self'" {
			h.Set("X-Frame-Options", "SAMEORIGIN")
		}
		if s.https(r) {
			h.Set("Strict-Transport-Security", "max-age=31536000")
		}
		s.log.Debug("request", "method", r.Method, "path", r.URL.Path, "client", s.client(r))
		s.mux.ServeHTTP(w, r)
	})
}

// Close disconnects all online players.
func (s *Server) Close() { s.hub.Close() }

func (s *Server) trusted(a netip.Addr) bool {
	for _, p := range s.proxies {
		if p.Contains(a) {
			return true
		}
	}
	return false
}

func peer(r *http.Request) netip.Addr {
	h, _, _ := net.SplitHostPort(r.RemoteAddr)
	a, _ := netip.ParseAddr(h)
	return a.Unmap().WithZone("")
}

// client is the address of the player: the last hop that is not one of our
// own proxies.
func (s *Server) client(r *http.Request) netip.Addr {
	a := peer(r)
	hops := strings.Split(strings.Join(r.Header.Values("X-Forwarded-For"), ","), ",")
	for i := len(hops) - 1; i >= 0 && s.trusted(a); i-- {
		n, err := netip.ParseAddr(strings.TrimSpace(hops[i]))
		if err != nil {
			break
		}
		a = n.Unmap().WithZone("")
	}
	return a
}

func (s *Server) https(r *http.Request) bool {
	return r.TLS != nil || (s.trusted(peer(r)) && r.Header.Get("X-Forwarded-Proto") == "https")
}

func reply(w http.ResponseWriter, code int, v any) {
	w.Header().Set("Content-Type", mimes[".json"])
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(code)
	json.NewEncoder(w).Encode(v)
}
func fail(w http.ResponseWriter, code int, id string) { reply(w, code, map[string]string{"error": id}) }

func (s *Server) health(w http.ResponseWriter, _ *http.Request) {
	rooms, players := s.hub.Stats()
	reply(w, 200, map[string]any{"status": "ok", "version": s.version, "rooms": rooms, "players": players})
}

func (s *Server) config(w http.ResponseWriter, _ *http.Request) {
	reply(w, 200, map[string]any{
		"version": s.version, "language": s.cfg.Language, "difficulty": s.cfg.Difficulty, "demoAfter": time.Duration(s.cfg.DemoAfter).Seconds(),
		"unlockAll": s.cfg.UnlockAll, "online": s.cfg.Online, "maxPlayers": s.cfg.MaxPlayers,
	})
}

func (s *Server) newRun(w http.ResponseWriter, r *http.Request) {
	if !s.sameOrigin(r) {
		fail(w, 403, "origin")
		return
	}
	if !s.limit.allow("run/"+s.client(r).String(), 60) {
		fail(w, 429, "slowdown")
		return
	}
	reply(w, 201, map[string]string{"run": s.tickets.New(time.Now())})
}

func (s *Server) getScores(w http.ResponseWriter, r *http.Request) {
	d := r.URL.Query().Get("difficulty")
	if d == "" {
		d = "all"
	}
	if d != "all" && !validDiff(d) {
		fail(w, 400, "difficulty")
		return
	}
	reply(w, 200, map[string]any{"difficulty": d, "scores": s.scores.Top(d)})
}

// sameOrigin rejects requests that another web site made the browser send.
func (s *Server) sameOrigin(r *http.Request) bool {
	if f := r.Header.Get("Sec-Fetch-Site"); f != "" {
		return f == "same-origin"
	}
	o := r.Header.Get("Origin")
	return o == "" || o == "http://"+r.Host || o == "https://"+r.Host
}

func (s *Server) postScore(w http.ResponseWriter, r *http.Request) {
	if !s.sameOrigin(r) {
		fail(w, 403, "origin")
		return
	}
	if !s.limit.allow("score/"+s.client(r).String(), s.cfg.ScoresPerMinute) {
		fail(w, 429, "slowdown")
		return
	}
	var in struct {
		Run        string `json:"run"`
		Name       string `json:"name"`
		Score      int    `json:"score"`
		Difficulty string `json:"difficulty"`
		Level      int    `json:"level"`
		Mode       string `json:"mode"`
		Players    int    `json:"players"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&in); err != nil {
		fail(w, 400, "json")
		return
	}
	if !validDiff(in.Difficulty) || in.Level < 1 || in.Level > 40 || in.Players < 1 || in.Players > 2 || (in.Mode != "campaign" && in.Mode != "bossrush") {
		fail(w, 400, "fields")
		return
	}
	now := time.Now()
	age, err := s.tickets.Use(in.Run, now)
	if err != nil {
		fail(w, 409, "ticket")
		return
	}
	if !plausible(in.Score, in.Difficulty, age) {
		s.log.Warn("implausible score", "score", in.Score, "age", age.String(), "client", s.client(r))
		fail(w, 422, "implausible")
		return
	}
	e := Score{Name: CleanName(in.Name), Score: in.Score, Difficulty: in.Difficulty, Level: in.Level, Mode: in.Mode, Players: in.Players, Date: now.UTC().Truncate(time.Second)}
	rank, err := s.scores.Add(e)
	if err != nil {
		s.log.Error("scores not saved", "err", err)
		fail(w, 500, "storage")
		return
	}
	reply(w, 201, map[string]any{"rank": rank, "score": e.Score, "name": e.Name})
}

func (s *Server) static(w http.ResponseWriter, r *http.Request) {
	h := w.Header()
	h.Set("Cache-Control", "no-cache") // always ask, answered by 304
	if s.disk != nil {
		if m, ok := mimes[path.Ext(r.URL.Path)]; ok {
			h.Set("Content-Type", m)
		}
		s.disk.ServeHTTP(w, r)
		return
	}
	p := r.URL.Path
	if p == "/" {
		p = "/index.html"
	}
	a := s.assets[p]
	if a == nil {
		http.NotFound(w, r)
		return
	}
	h.Set("Content-Type", a.mime)
	h.Set("Vary", "Accept-Encoding")
	etag, body := a.etag, a.raw
	if a.gz != nil && strings.Contains(r.Header.Get("Accept-Encoding"), "gzip") {
		h.Set("Content-Encoding", "gzip")
		etag, body = a.etag[:len(a.etag)-1]+`-z"`, a.gz
	}
	h.Set("ETag", etag)
	http.ServeContent(w, r, "", time.Time{}, bytes.NewReader(body))
}

// --- rate limits -------------------------------------------------------------

type limiter struct {
	mu   sync.Mutex
	n    map[string]int
	from time.Time
}

func newLimiter() *limiter { return &limiter{n: map[string]int{}} }

// allow counts in windows of one minute.
func (l *limiter) allow(key string, perMinute int) bool {
	l.mu.Lock()
	defer l.mu.Unlock()
	if now := time.Now(); now.Sub(l.from) > time.Minute {
		l.from = now
		clear(l.n)
	}
	l.n[key]++
	return l.n[key] <= perMinute
}

// Serve runs until ctx is done and then lets open requests finish.
func Serve(ctx context.Context, hs *http.Server, ln net.Listener, grace time.Duration) error {
	errc := make(chan error, 1)
	go func() {
		if hs.TLSConfig != nil {
			errc <- hs.ServeTLS(ln, "", "")
		} else {
			errc <- hs.Serve(ln)
		}
	}()
	select {
	case err := <-errc:
		return err
	case <-ctx.Done():
		c, cancel := context.WithTimeout(context.Background(), grace)
		defer cancel()
		return hs.Shutdown(c)
	}
}
