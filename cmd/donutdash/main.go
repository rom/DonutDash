// Command donutdash serves the game Donut Dash.
package main

import (
	"context"
	"crypto/tls"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io/fs"
	"log/slog"
	"net"
	"net/http"
	"os"
	"os/signal"
	"strconv"
	"syscall"
	"time"

	"github.com/rom/DonutDash/internal/config"
	"github.com/rom/DonutDash/internal/sandbox"
	"github.com/rom/DonutDash/internal/server"
	"github.com/rom/DonutDash/web"
)

var version = "dev" // set by the Makefile

func main() {
	cfg, err := config.Load(os.Args[1:], os.Getenv, os.Stderr)
	switch {
	case errors.Is(err, flag.ErrHelp):
		return
	case err != nil:
		fmt.Fprintln(os.Stderr, "donutdash:", err)
		os.Exit(2)
	case cfg.ShowVersion:
		fmt.Println("donutdash", version)
		return
	case cfg.Print:
		e := json.NewEncoder(os.Stdout)
		e.SetIndent("", "  ")
		e.Encode(cfg)
		return
	case cfg.Check:
		if cfg.TLS {
			if _, err := server.LoadCertificate(cfg.TLSCert, cfg.TLSKey, slog.Default()); err != nil {
				fmt.Fprintln(os.Stderr, "donutdash:", err)
				os.Exit(2)
			}
		}
		fmt.Println("configuration OK")
		return
	case cfg.Healthcheck:
		if err := healthcheck(cfg); err != nil {
			fmt.Fprintln(os.Stderr, "donutdash:", err)
			os.Exit(1)
		}
		return
	}
	if err := run(cfg); err != nil {
		slog.Error("stopped", "err", err)
		os.Exit(1)
	}
}

func healthcheck(cfg config.Config) error {
	host, scheme := cfg.Listen, "http"
	if host == "" || net.ParseIP(host).IsUnspecified() {
		host = "127.0.0.1"
	}
	if cfg.TLS {
		scheme = "https"
	}
	// the certificate names the public host, not this address
	c := http.Client{Timeout: 3 * time.Second, Transport: &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}}}
	r, err := c.Get(scheme + "://" + net.JoinHostPort(host, strconv.Itoa(cfg.Port)) + "/healthz")
	if err != nil {
		return err
	}
	defer r.Body.Close()
	if r.StatusCode != 200 {
		return errors.New(r.Status)
	}
	return nil
}

func run(cfg config.Config) error {
	var level slog.Level
	level.UnmarshalText([]byte(cfg.LogLevel))
	opts := &slog.HandlerOptions{Level: level}
	var h slog.Handler = slog.NewTextHandler(os.Stderr, opts)
	if cfg.LogFormat == "json" {
		h = slog.NewJSONHandler(os.Stderr, opts)
	}
	log := slog.New(h)
	slog.SetDefault(log)

	// Order matters: open everything that needs privileges, then give the
	// privileges away, then read untrusted input.
	ln, err := net.Listen("tcp", cfg.Addr())
	if err != nil {
		return err
	}
	ports := []int{ln.Addr().(*net.TCPAddr).Port}
	var rln net.Listener
	if cfg.RedirectPort != 0 {
		if rln, err = net.Listen("tcp", net.JoinHostPort(cfg.Listen, strconv.Itoa(cfg.RedirectPort))); err != nil {
			return err
		}
		ports = append(ports, cfg.RedirectPort)
	}
	if err := os.MkdirAll(cfg.DataDir, 0o700); err != nil {
		return err
	}
	if cfg.User != "" && os.Geteuid() == 0 {
		if err := sandbox.Chown(cfg.DataDir, cfg.User, cfg.Group); err != nil {
			return err
		}
	}
	if cfg.Sandbox {
		rep, err := sandbox.Apply(sandbox.Options{
			User: cfg.User, Group: cfg.Group, NoNewPrivs: true, Landlock: cfg.Landlock, Seccomp: cfg.Seccomp, DropCaps: cfg.DropCaps,
			ReadOnly: cfg.ReadOnlyPaths(), ReadWrite: cfg.ReadWritePaths(), BindPorts: ports, Strict: cfg.SandboxStrict, Log: log,
		})
		if err != nil {
			return err
		}
		log.Info("sandbox", "landlock_abi", rep.LandlockABI, "seccomp", rep.Seccomp, "capabilities_dropped", rep.CapsDropped, "no_new_privs", rep.NoNewPrivs, "user_switched", rep.UserSwitched)
	}

	var files fs.FS = web.FS
	srv, err := server.New(cfg, version, files, log)
	if err != nil {
		return err
	}
	defer srv.Close()
	hs := &http.Server{Handler: srv.Handler(), ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 15 * time.Second, WriteTimeout: 60 * time.Second, IdleTimeout: 90 * time.Second, MaxHeaderBytes: 16 << 10, ErrorLog: slog.NewLogLogger(h, slog.LevelDebug)}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()
	scheme := "http"
	var cert *server.Certificate
	if cfg.TLS {
		if cert, err = server.LoadCertificate(cfg.TLSCert, cfg.TLSKey, log); err != nil {
			return err
		}
		scheme = "https"
		hs.TLSConfig = cert.TLSConfig()
	}
	hup := make(chan os.Signal, 1)
	signal.Notify(hup, syscall.SIGHUP)
	go func() {
		for range hup {
			if cert != nil {
				log.Info("reloading the certificate", "err", cert.Reload())
			}
		}
	}()
	if rln != nil {
		rs := &http.Server{Handler: server.Redirect(cfg.Port, cfg.ACMEWebroot), ReadTimeout: 5 * time.Second, WriteTimeout: 10 * time.Second, MaxHeaderBytes: 8 << 10}
		go server.Serve(ctx, rs, rln, time.Second)
	}
	log.Info("Donut Dash is open", "version", version, "url", fmt.Sprintf("%s://%s/", scheme, ln.Addr()))
	hs.RegisterOnShutdown(srv.Close)
	err = server.Serve(ctx, hs, ln, time.Duration(cfg.ShutdownGrace))
	log.Info("bye")
	return err
}
