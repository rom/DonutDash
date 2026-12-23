package server

import (
	"crypto/tls"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strconv"
	"strings"
	"sync"
	"time"
)

// Certificate serves a key pair and picks up renewed files by itself.
type Certificate struct {
	certFile, keyFile string
	log               *slog.Logger
	mu                sync.Mutex
	cert              *tls.Certificate
	mod               time.Time
	checked           time.Time
}

// LoadCertificate reads the files once, so that mistakes show up at start.
func LoadCertificate(certFile, keyFile string, log *slog.Logger) (*Certificate, error) {
	c := &Certificate{certFile: certFile, keyFile: keyFile, log: log}
	return c, c.Reload()
}

// Reload reads the files again. The old certificate stays when that fails.
func (c *Certificate) Reload() error {
	c.mu.Lock()
	defer c.mu.Unlock()
	return c.reload()
}
func (c *Certificate) reload() error {
	k, err := tls.LoadX509KeyPair(c.certFile, c.keyFile)
	if err != nil {
		return err
	}
	if st, err := os.Stat(c.certFile); err == nil {
		c.mod = st.ModTime()
	}
	c.cert = &k
	return nil
}
func (c *Certificate) get(*tls.ClientHelloInfo) (*tls.Certificate, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	if time.Since(c.checked) > time.Minute {
		c.checked = time.Now()
		if st, err := os.Stat(c.certFile); err == nil && !st.ModTime().Equal(c.mod) {
			if err := c.reload(); err != nil {
				c.log.Error("certificate not reloaded", "err", err)
			} else {
				c.log.Info("certificate reloaded")
			}
		}
	}
	return c.cert, nil
}

// TLSConfig allows TLS 1.2 with modern ciphers and TLS 1.3.
func (c *Certificate) TLSConfig() *tls.Config {
	return &tls.Config{MinVersion: tls.VersionTLS12, GetCertificate: c.get, NextProtos: []string{"h2", "http/1.1"},
		CipherSuites: []uint16{tls.TLS_ECDHE_ECDSA_WITH_AES_128_GCM_SHA256, tls.TLS_ECDHE_RSA_WITH_AES_128_GCM_SHA256, tls.TLS_ECDHE_ECDSA_WITH_AES_256_GCM_SHA384, tls.TLS_ECDHE_RSA_WITH_AES_256_GCM_SHA384, tls.TLS_ECDHE_ECDSA_WITH_CHACHA20_POLY1305, tls.TLS_ECDHE_RSA_WITH_CHACHA20_POLY1305}}
}

var (
	challenge = regexp.MustCompile(`^[A-Za-z0-9_-]{1,128}$`)
	hostName  = regexp.MustCompile(`^(\[[0-9A-Fa-f:.]+\]|[A-Za-z0-9.-]+)(:\d+)?$`)
)

// Redirect sends http visitors to https and answers Let's Encrypt.
func Redirect(httpsPort int, webroot string) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if tok, ok := strings.CutPrefix(r.URL.Path, "/.well-known/acme-challenge/"); ok && webroot != "" && challenge.MatchString(tok) {
			b, err := os.ReadFile(filepath.Join(webroot, ".well-known", "acme-challenge", tok))
			if err != nil {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Type", "text/plain")
			w.Write(b)
			return
		}
		m := hostName.FindStringSubmatch(r.Host)
		if m == nil {
			http.Error(w, "bad host", http.StatusBadRequest)
			return
		}
		u := url.URL{Scheme: "https", Host: m[1], Path: "/"}
		if httpsPort != 443 {
			u.Host += ":" + strconv.Itoa(httpsPort)
		}
		http.Redirect(w, r, u.String(), http.StatusPermanentRedirect)
	})
}
