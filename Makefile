BINARY   := loba
MODULE   := github.com/zwenger/TUI-LOBA
VERSION  ?= $(shell git describe --tags --always --dirty 2>/dev/null || echo "dev")
LDFLAGS  := -s -w

.PHONY: all build web web-serve web-test darwin-arm64 darwin-amd64 linux-amd64 windows-amd64 test vet lint vulncheck check clean

## Default: build for the current platform.
build:
	go build -ldflags "$(LDFLAGS)" -o $(BINARY) .

## Build the web version into web/ (a static site; see README).
web:
	GOOS=js GOARCH=wasm go build -trimpath -ldflags "$(LDFLAGS)" -o web/loba.wasm ./cmd/lobaweb
	install -m 644 "$$(go env GOROOT)/lib/wasm/wasm_exec.js" web/wasm_exec.js

## Build and serve the web version at http://localhost:8080.
web-serve: web
	go run ./tools/serve web

## Run the web tests (needs Node 22 or newer; no packages to install).
web-test: web
	@for file in web/src/*.js web/src/*/*.js; do node --check $$file || exit 1; done
	node --test --test-timeout=60000 web/tests/*.test.js

## Run all tests (with the race detector, as CI does).
test:
	go test -race ./...

## Run go vet.
vet:
	go vet ./...

## Run golangci-lint (install: https://golangci-lint.run/welcome/install/).
lint:
	golangci-lint run ./...

## Scan dependencies for known vulnerabilities.
vulncheck:
	go run golang.org/x/vuln/cmd/govulncheck@latest ./...

## Run everything CI runs: vet, lint, vulncheck, and tests.
check: vet lint vulncheck test

## Cross-compile all targets.
all: darwin-arm64 darwin-amd64 linux-amd64 windows-amd64

darwin-arm64:
	GOOS=darwin  GOARCH=arm64 go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-darwin-arm64 .

darwin-amd64:
	GOOS=darwin  GOARCH=amd64 go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-darwin-amd64 .

linux-amd64:
	GOOS=linux   GOARCH=amd64 go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-linux-amd64 .

windows-amd64:
	GOOS=windows GOARCH=amd64 go build -ldflags "$(LDFLAGS)" -o dist/$(BINARY)-windows-amd64.exe .

clean:
	rm -f $(BINARY) web/loba.wasm web/wasm_exec.js
	rm -rf dist/
