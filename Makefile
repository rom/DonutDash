VERSION ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo dev)
GOFLAGS_ = -trimpath -buildvcs=false -ldflags "-s -w -X main.version=$(VERSION)"
BIN = bin/donutdash

.PHONY: build run test test-go test-js test-e2e check clean install

# CGO_ENABLED=0: one static file, and the sandbox can reach every thread
build:
	CGO_ENABLED=0 go build $(GOFLAGS_) -o $(BIN) ./cmd/donutdash

run: build
	./$(BIN)

test: test-go test-js

test-go:
	CGO_ENABLED=0 go vet ./...
	CGO_ENABLED=0 go test ./...

# needs Node 20 or newer; ALL_DIFFS=1 plays every difficulty
test-js:
	node --test tests/*.test.mjs

# needs Node and Playwright with Chromium
test-e2e: build
	node tests/e2e/run.cjs

check: build
	./$(BIN) -check-config -config deploy/config.sample.json

install: build
	scripts/install.sh

clean:
	rm -rf bin
