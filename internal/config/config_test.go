package config

import (
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func load(t *testing.T, env map[string]string, args ...string) (Config, error) {
	t.Helper()
	return Load(args, func(k string) string { return env[k] }, io.Discard)
}

func TestPrecedence(t *testing.T) {
	f := filepath.Join(t.TempDir(), "c.json")
	os.WriteFile(f, []byte(`{"port": 1000, "maxRooms": 5, "demoAfter": "2m", "language": "sv"}`), 0o600)
	c, err := load(t, map[string]string{"DONUTDASH_PORT": "2000", "DONUTDASH_MAX_ROOMS": "6"}, "-config", f, "--port=3000")
	if err != nil {
		t.Fatal(err)
	}
	if c.Port != 3000 || c.MaxRooms != 6 || time.Duration(c.DemoAfter) != 2*time.Minute || c.Language != "sv" || c.Difficulty != "normal" {
		t.Fatalf("%+v", c)
	}
}

func TestLauncherArguments(t *testing.T) {
	c, err := load(t, nil, "-listen", "127.0.0.1", "-port", "19100", "-data-dir", "/x", "-trusted-proxies", "127.0.0.1/32,::1/128")
	if err != nil {
		t.Fatal(err)
	}
	if p, _ := c.Proxies(); len(p) != 2 || c.Addr() != "127.0.0.1:19100" {
		t.Fatalf("%+v", c)
	}
}

func TestMistakes(t *testing.T) {
	for _, a := range [][]string{{"-port", "70000"}, {"-tls"}, {"-difficulty", "impossible"}, {"-listen", "nope"}, {"-trusted-proxies", "x"}, {"-frame-ancestors", "https://a;script-src *"}, {"extra"}, {"-config", "/does/not/exist"}} {
		if _, err := load(t, nil, a...); err == nil {
			t.Errorf("%v: no error", a)
		}
	}
	f := filepath.Join(t.TempDir(), "c.json")
	os.WriteFile(f, []byte(`{"prot": 1}`), 0o600)
	if _, err := load(t, nil, "-config", f); err == nil || !strings.Contains(err.Error(), "prot") {
		t.Errorf("unknown field: %v", err)
	}
}

func TestSampleConfig(t *testing.T) {
	c, err := load(t, nil, "-config", "../../deploy/config.sample.json")
	if err != nil {
		t.Fatal(err)
	}
	if d := Default(); c.MaxRooms != d.MaxRooms || c.Difficulty != d.Difficulty {
		t.Errorf("sample and defaults differ")
	}
}
