// Package config reads the server configuration. Later sources win:
// built-in defaults, configuration file (JSON), environment variables
// (DONUTDASH_*), command line flags.
package config

import (
	"bytes"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"net"
	"net/netip"
	"os"
	"path/filepath"
	"slices"
	"strconv"
	"strings"
	"time"
)

// Difficulties, easiest first. The same ids are used in web/js/sim/data.js.
var Difficulties = []string{"supereasy", "easy", "normal", "hard", "superhard", "insane"}

// Languages the client is translated to (web/i18n/*.json).
var Languages = []string{"en", "sv"}

// Duration is a time.Duration that is written as "30s" or "5m" in JSON.
type Duration time.Duration

func (d Duration) MarshalJSON() ([]byte, error) { return json.Marshal(time.Duration(d).String()) }
func (d *Duration) UnmarshalJSON(b []byte) error {
	var s string
	if err := json.Unmarshal(b, &s); err != nil {
		return errors.New(`durations are strings such as "30s" or "5m"`)
	}
	return d.Set(s)
}
func (d *Duration) Set(s string) error {
	v, err := time.ParseDuration(s)
	*d = Duration(v)
	return err
}
func (d *Duration) String() string { return time.Duration(*d).String() }

// List is a list of strings, comma separated in flags and variables.
type List []string

func (l *List) Set(s string) error {
	*l = nil
	for _, p := range strings.Split(s, ",") {
		if p = strings.TrimSpace(p); p != "" {
			*l = append(*l, p)
		}
	}
	return nil
}
func (l *List) String() string { return strings.Join(*l, ",") }

// Config is the complete server configuration.
type Config struct {
	Listen          string   `json:"listen"`
	Port            int      `json:"port"`
	DataDir         string   `json:"dataDir"`
	TrustedProxies  List     `json:"trustedProxies"`
	FrameAncestors  List     `json:"frameAncestors"`
	TLS             bool     `json:"tls"`
	TLSCert         string   `json:"tlsCert"`
	TLSKey          string   `json:"tlsKey"`
	RedirectPort    int      `json:"redirectHttpPort"`
	ACMEWebroot     string   `json:"acmeWebroot"`
	User            string   `json:"user"`
	Group           string   `json:"group"`
	Sandbox         bool     `json:"sandbox"`
	SandboxStrict   bool     `json:"sandboxStrict"`
	Landlock        bool     `json:"landlock"`
	Seccomp         bool     `json:"seccomp"`
	DropCaps        bool     `json:"dropCapabilities"`
	Language        string   `json:"language"`
	Difficulty      string   `json:"difficulty"`
	DemoAfter       Duration `json:"demoAfter"`
	UnlockAll       bool     `json:"unlockAll"`
	Online          bool     `json:"online"`
	MaxRooms        int      `json:"maxRooms"`
	MaxPlayers      int      `json:"maxPlayersPerRoom"`
	MaxConnsPerIP   int      `json:"maxConnectionsPerIP"`
	ScoresPerMinute int      `json:"scoresPerMinute"`
	LogLevel        string   `json:"logLevel"`
	LogFormat       string   `json:"logFormat"`
	ShutdownGrace   Duration `json:"shutdownGrace"`
	WebDir          string   `json:"webDir"`

	// set by the command line only
	File        string `json:"-"`
	Check       bool   `json:"-"`
	Print       bool   `json:"-"`
	ShowVersion bool   `json:"-"`
	Healthcheck bool   `json:"-"`
}

// Default returns the built-in settings.
func Default() Config {
	return Config{
		Listen: "127.0.0.1", Port: 8080, DataDir: "./data", FrameAncestors: List{"'self'"},
		Sandbox: true, Landlock: true, Seccomp: true, DropCaps: true,
		Difficulty: "normal", DemoAfter: Duration(60 * time.Second), Online: true, MaxRooms: 200, MaxPlayers: 8,
		MaxConnsPerIP: 40, ScoresPerMinute: 12, LogLevel: "info", LogFormat: "text", ShutdownGrace: Duration(5 * time.Second),
	}
}

func (c *Config) flags(fs *flag.FlagSet) {
	fs.StringVar(&c.Listen, "listen", c.Listen, "address to listen on (0.0.0.0 or :: for every interface)")
	fs.IntVar(&c.Port, "port", c.Port, "TCP port")
	fs.StringVar(&c.DataDir, "data-dir", c.DataDir, "directory for the top 10 list")
	fs.Var(&c.TrustedProxies, "trusted-proxies", "comma separated networks whose X-Forwarded-* headers are believed")
	fs.Var(&c.FrameAncestors, "frame-ancestors", "comma separated origins that may show the game in a frame")
	fs.BoolVar(&c.TLS, "tls", c.TLS, "serve HTTPS")
	fs.StringVar(&c.TLSCert, "tls-cert", c.TLSCert, "certificate chain (PEM)")
	fs.StringVar(&c.TLSKey, "tls-key", c.TLSKey, "private key (PEM)")
	fs.IntVar(&c.RedirectPort, "redirect-http-port", c.RedirectPort, "with -tls: port that redirects http to https (0 = off)")
	fs.StringVar(&c.ACMEWebroot, "acme-webroot", c.ACMEWebroot, "directory with Let's Encrypt http-01 challenges, served on the redirect port")
	fs.StringVar(&c.User, "user", c.User, "user to switch to when started as root")
	fs.StringVar(&c.Group, "group", c.Group, "group to switch to when started as root")
	fs.BoolVar(&c.Sandbox, "sandbox", c.Sandbox, "confine the process after start (Linux)")
	fs.BoolVar(&c.SandboxStrict, "sandbox-strict", c.SandboxStrict, "refuse to start when a sandbox mechanism is missing")
	fs.BoolVar(&c.Landlock, "landlock", c.Landlock, "part of the sandbox: file and port access")
	fs.BoolVar(&c.Seccomp, "seccomp", c.Seccomp, "part of the sandbox: system call filter")
	fs.BoolVar(&c.DropCaps, "drop-capabilities", c.DropCaps, "part of the sandbox: give up all capabilities")
	fs.StringVar(&c.Language, "language", c.Language, "language for browsers that prefer neither English nor Swedish: en, sv, or empty for English")
	fs.StringVar(&c.Difficulty, "difficulty", c.Difficulty, "difficulty for new players: "+strings.Join(Difficulties, ", "))
	fs.Var(&c.DemoAfter, "demo-after", "start the demo after this long without input on the title screen (0s = never)")
	fs.BoolVar(&c.UnlockAll, "unlock-all", c.UnlockAll, "let players start on any level")
	fs.BoolVar(&c.Online, "online", c.Online, "allow online rooms")
	fs.IntVar(&c.MaxRooms, "max-rooms", c.MaxRooms, "online rooms at the same time")
	fs.IntVar(&c.MaxPlayers, "max-players", c.MaxPlayers, "players per online room (2-8)")
	fs.IntVar(&c.MaxConnsPerIP, "max-connections-per-ip", c.MaxConnsPerIP, "online connections per client address")
	fs.IntVar(&c.ScoresPerMinute, "scores-per-minute", c.ScoresPerMinute, "scores accepted per client address and minute")
	fs.StringVar(&c.LogLevel, "log-level", c.LogLevel, "debug, info, warn or error")
	fs.StringVar(&c.LogFormat, "log-format", c.LogFormat, "text or json")
	fs.Var(&c.ShutdownGrace, "shutdown-grace", "time that open requests get when the server stops")
	fs.StringVar(&c.WebDir, "web-dir", c.WebDir, "serve the client from this directory instead of the built-in copy (development)")
}

// Load combines all sources. args excludes the program name.
func Load(args []string, getenv func(string) string, out io.Writer) (Config, error) {
	c := Default()
	file := getenv("DONUTDASH_CONFIG")
	for i, a := range args { // the file has to be known before the flags are read
		n := strings.TrimLeft(a, "-")
		if len(n) == len(a) {
			continue
		}
		if v, ok := strings.CutPrefix(n, "config="); ok {
			file = v
		} else if n == "config" && i+1 < len(args) {
			file = args[i+1]
		}
	}
	if file != "" {
		b, err := os.ReadFile(file)
		if err != nil {
			return c, err
		}
		d := json.NewDecoder(bytes.NewReader(b))
		d.DisallowUnknownFields()
		if err := d.Decode(&c); err != nil {
			return c, fmt.Errorf("%s: %w", file, err)
		}
	}
	fs := flag.NewFlagSet("donutdash", flag.ContinueOnError)
	fs.SetOutput(out)
	c.flags(fs)
	var envErr error
	fs.VisitAll(func(f *flag.Flag) {
		k := "DONUTDASH_" + strings.ToUpper(strings.ReplaceAll(f.Name, "-", "_"))
		if v := getenv(k); v != "" && envErr == nil {
			if err := f.Value.Set(v); err != nil {
				envErr = fmt.Errorf("%s: %w", k, err)
			}
		}
	})
	if envErr != nil {
		return c, envErr
	}
	fs.StringVar(&c.File, "config", file, "configuration file (JSON)")
	fs.BoolVar(&c.Check, "check-config", false, "check the configuration and exit")
	fs.BoolVar(&c.Print, "print-config", false, "print the resulting configuration as JSON and exit")
	fs.BoolVar(&c.ShowVersion, "version", false, "print the version and exit")
	fs.BoolVar(&c.Healthcheck, "healthcheck", false, "ask a running server whether it is healthy and exit")
	fs.Usage = func() {
		fmt.Fprintf(out, "Donut Dash - a very silly 3D game for the browser\n\nUsage: donutdash [flags]\n\nEvery flag can also be set in the file given with -config or as an environment\nvariable: -max-rooms is DONUTDASH_MAX_ROOMS.\n\n")
		fs.PrintDefaults()
	}
	if err := fs.Parse(args); err != nil {
		return c, err
	}
	if fs.NArg() > 0 {
		return c, fmt.Errorf("unexpected argument %q", fs.Arg(0))
	}
	return c, c.Validate()
}

// Validate reports every mistake at once.
func (c *Config) Validate() error {
	var errs []error
	bad := func(ok bool, f string, a ...any) {
		if !ok {
			errs = append(errs, fmt.Errorf(f, a...))
		}
	}
	bad(c.Listen == "" || c.Listen == "localhost" || net.ParseIP(c.Listen) != nil, "listen: %q is not an IP address", c.Listen)
	bad(c.Port >= 0 && c.Port <= 65535, "port: %d is not between 0 and 65535", c.Port)
	bad(c.RedirectPort >= 0 && c.RedirectPort <= 65535, "redirectHttpPort: %d is not between 0 and 65535", c.RedirectPort)
	bad(c.DataDir != "", "dataDir: must be set")
	_, err := c.Proxies()
	bad(err == nil, "trustedProxies: %v", err)
	for _, a := range c.FrameAncestors {
		bad(a == "'self'" || a == "'none'" || strings.HasPrefix(a, "https://") || strings.HasPrefix(a, "http://"), "frameAncestors: %q is not an origin", a)
		bad(!strings.ContainsAny(a, "; \t\r\n"), "frameAncestors: %q contains forbidden characters", a)
	}
	bad(!c.TLS || (c.TLSCert != "" && c.TLSKey != ""), "tls: tlsCert and tlsKey are required")
	bad(c.RedirectPort == 0 || c.TLS, "redirectHttpPort: only makes sense with tls")
	bad(c.Language == "" || slices.Contains(Languages, c.Language), "language: %q is not one of %s", c.Language, strings.Join(Languages, ", "))
	bad(slices.Contains(Difficulties, c.Difficulty), "difficulty: %q is not one of %s", c.Difficulty, strings.Join(Difficulties, ", "))
	bad(c.DemoAfter >= 0, "demoAfter: must not be negative")
	bad(c.MaxRooms >= 1 && c.MaxRooms <= 10000, "maxRooms: must be between 1 and 10000")
	bad(c.MaxPlayers >= 2 && c.MaxPlayers <= 8, "maxPlayersPerRoom: must be between 2 and 8")
	bad(c.MaxConnsPerIP >= 1, "maxConnectionsPerIP: must be at least 1")
	bad(c.ScoresPerMinute >= 1, "scoresPerMinute: must be at least 1")
	bad(slices.Contains([]string{"debug", "info", "warn", "error"}, c.LogLevel), "logLevel: %q is not debug, info, warn or error", c.LogLevel)
	bad(c.LogFormat == "text" || c.LogFormat == "json", "logFormat: %q is not text or json", c.LogFormat)
	return errors.Join(errs...)
}

// Proxies returns the trusted proxy networks. Single addresses are accepted.
func (c *Config) Proxies() ([]netip.Prefix, error) {
	var out []netip.Prefix
	for _, s := range c.TrustedProxies {
		if p, err := netip.ParsePrefix(s); err == nil {
			out = append(out, p.Masked())
		} else if a, err2 := netip.ParseAddr(s); err2 == nil {
			out = append(out, netip.PrefixFrom(a, a.BitLen()))
		} else {
			return nil, err
		}
	}
	return out, nil
}

// Addr is the address to listen on.
func (c *Config) Addr() string { return net.JoinHostPort(c.Listen, strconv.Itoa(c.Port)) }

// ReadOnlyPaths and ReadWritePaths are what the sandbox leaves open. The
// certificate directories are included, not only the files, because renewals
// replace the files.
func (c *Config) ReadOnlyPaths() []string {
	var p []string
	if c.TLS {
		p = append(p, filepath.Dir(c.TLSCert), filepath.Dir(c.TLSKey))
	}
	if c.ACMEWebroot != "" {
		p = append(p, c.ACMEWebroot)
	}
	if c.WebDir != "" {
		p = append(p, c.WebDir)
	}
	return p
}
func (c *Config) ReadWritePaths() []string { return []string{c.DataDir} }
