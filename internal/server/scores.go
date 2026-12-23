package server

import (
	"crypto/hmac"
	"crypto/rand"
	"crypto/sha256"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"path/filepath"
	"slices"
	"strings"
	"sync"
	"time"
	"unicode"

	"github.com/rom/DonutDash/internal/config"
)

// TopN is the length of a published list, keepN how many are stored.
const (
	TopN  = 10
	keepN = 50
)

// Score is one entry of the hall of fame.
type Score struct {
	Name       string    `json:"name"`
	Score      int       `json:"score"`
	Difficulty string    `json:"difficulty"`
	Level      int       `json:"level"`
	Mode       string    `json:"mode"`
	Players    int       `json:"players"`
	Date       time.Time `json:"date"`
}

// Scores is the persistent hall of fame, one list per difficulty.
type Scores struct {
	mu    sync.Mutex
	file  string
	lists map[string][]Score
}

// OpenScores reads the list. A damaged file is set aside, not deleted.
func OpenScores(dir string) (*Scores, error) {
	s := &Scores{file: filepath.Join(dir, "scores.json"), lists: map[string][]Score{}}
	b, err := os.ReadFile(s.file)
	if errors.Is(err, os.ErrNotExist) {
		return s, nil
	}
	if err != nil {
		return nil, err
	}
	if err := json.Unmarshal(b, &s.lists); err != nil {
		s.lists = map[string][]Score{}
		aside := fmt.Sprintf("%s.damaged-%d", s.file, time.Now().Unix())
		if err2 := os.Rename(s.file, aside); err2 != nil {
			return nil, errors.Join(err, err2)
		}
	}
	return s, nil
}

func sortScores(l []Score) {
	slices.SortStableFunc(l, func(a, b Score) int {
		if a.Score != b.Score {
			return b.Score - a.Score
		}
		return a.Date.Compare(b.Date)
	})
}

// Top returns the best scores for a difficulty, or of all for "all".
func (s *Scores) Top(diff string) []Score {
	s.mu.Lock()
	defer s.mu.Unlock()
	out := []Score{}
	for d, l := range s.lists {
		if diff == "all" || d == diff {
			out = append(out, l...)
		}
	}
	sortScores(out)
	return out[:min(len(out), TopN)]
}

// Add stores a score and returns its rank on its difficulty's list (1 is
// best, 0 means that it did not make the top 10).
func (s *Scores) Add(e Score) (int, error) {
	s.mu.Lock()
	defer s.mu.Unlock()
	old := s.lists[e.Difficulty]
	l := append(slices.Clone(old), e)
	sortScores(l)
	l = l[:min(len(l), keepN)]
	rank := slices.Index(l, e) + 1
	s.lists[e.Difficulty] = l
	if err := s.save(); err != nil {
		s.lists[e.Difficulty] = old
		return 0, err
	}
	if rank > TopN {
		rank = 0
	}
	return rank, nil
}

func (s *Scores) save() error {
	b, err := json.MarshalIndent(s.lists, "", " ")
	if err != nil {
		return err
	}
	return writeAtomic(s.file, b)
}

// writeAtomic replaces a file so that a crash leaves the old or the new one.
func writeAtomic(name string, b []byte) error {
	tmp := name + ".new"
	f, err := os.OpenFile(tmp, os.O_WRONLY|os.O_CREATE|os.O_TRUNC, 0o600)
	if err != nil {
		return err
	}
	_, err = f.Write(b)
	err = errors.Join(err, f.Sync(), f.Close())
	if err != nil {
		os.Remove(tmp)
		return err
	}
	return os.Rename(tmp, name)
}

// --- run tickets -------------------------------------------------------------

// Tickets hands out signed tickets when a run starts. A score needs a ticket,
// and may not be higher than what is possible in the time since. That does
// not stop a determined cheater, but it stops curl.
type Tickets struct {
	key  []byte
	mu   sync.Mutex
	used map[string]time.Time
}

const ticketLife = 24 * time.Hour

// OpenTickets loads or creates the signing key, so that a run survives a
// restart of the server.
func OpenTickets(dir string) (*Tickets, error) {
	f := filepath.Join(dir, "ticket.key")
	k, err := os.ReadFile(f)
	if err != nil || len(k) != 32 {
		if err != nil && !errors.Is(err, os.ErrNotExist) {
			return nil, err
		}
		k = make([]byte, 32)
		rand.Read(k)
		if err := writeAtomic(f, k); err != nil {
			return nil, err
		}
	}
	return &Tickets{key: k, used: map[string]time.Time{}}, nil
}

func (t *Tickets) sign(b []byte) []byte {
	m := hmac.New(sha256.New, t.key)
	m.Write(b)
	return m.Sum(nil)[:16]
}

// New returns a ticket for a run that starts now.
func (t *Tickets) New(now time.Time) string {
	b := make([]byte, 16, 32)
	binary.BigEndian.PutUint64(b, uint64(now.UnixMilli()))
	rand.Read(b[8:])
	return base64.RawURLEncoding.EncodeToString(append(b, t.sign(b)...))
}

var errTicket = errors.New("ticket")

// Use checks a ticket, marks it as used and returns the age of the run.
func (t *Tickets) Use(s string, now time.Time) (time.Duration, error) {
	b, err := base64.RawURLEncoding.DecodeString(s)
	if err != nil || len(b) != 32 || !hmac.Equal(b[16:], t.sign(b[:16])) {
		return 0, errTicket
	}
	age := now.Sub(time.UnixMilli(int64(binary.BigEndian.Uint64(b))))
	if age < 0 || age > ticketLife {
		return 0, errTicket
	}
	t.mu.Lock()
	defer t.mu.Unlock()
	for k, v := range t.used {
		if now.Sub(v) > ticketLife {
			delete(t.used, k)
		}
	}
	id := string(b[:16])
	if _, dup := t.used[id]; dup {
		return 0, errTicket
	}
	t.used[id] = now
	return age, nil
}

// --- checks ------------------------------------------------------------------

var scoreFactor = map[string]float64{"supereasy": 0.5, "easy": 0.75, "normal": 1, "hard": 1.5, "superhard": 2, "insane": 3}

// plausible: tests/levels.test.mjs checks that the test bot's runs stay
// below half of this on every level.
func plausible(score int, diff string, age time.Duration) bool {
	return score >= 0 && float64(score) <= (30000+age.Seconds()*1500)*scoreFactor[diff]
}

// CleanName makes a name safe and short.
func CleanName(s string) string {
	s = strings.Map(func(r rune) rune {
		if unicode.IsControl(r) || unicode.Is(unicode.Cf, r) || unicode.Is(unicode.Zl, r) || unicode.Is(unicode.Zp, r) || r == unicode.ReplacementChar {
			return -1
		}
		if unicode.IsSpace(r) {
			return ' '
		}
		return r
	}, s)
	r := []rune(strings.Join(strings.Fields(s), " "))
	s = strings.TrimSpace(string(r[:min(len(r), 16)]))
	if s == "" {
		return "Bob"
	}
	return s
}

func validDiff(d string) bool { return slices.Contains(config.Difficulties, d) }
