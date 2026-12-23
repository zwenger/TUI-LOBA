# Contributing to Loba

Thanks for your interest in improving Loba! This guide covers everything you
need to get a change merged.

## Prerequisites

- **Go** (the version pinned in [`go.mod`](go.mod)) and **Git**.
- Optional but recommended: [`golangci-lint`](https://golangci-lint.run/welcome/install/)
  to run the linter locally before pushing.

## Development workflow

```sh
git clone https://github.com/zwenger/TUI-LOBA
cd TUI-LOBA

make build      # build the binary for your platform
make test       # run the test suite with the race detector
make check      # run everything CI runs: vet, lint, vulncheck, test
```

To run the game locally while developing, use the dev launcher — it rebuilds
from your working tree on every run:

```sh
./play.sh host --name You                 # host a game
./play.sh join localhost:7777 --name Two  # join from another terminal
```

### Web version

`web/` is a static site: plain ES modules, a canvas, and the Go server compiled to
WebAssembly (`cmd/lobaweb`, over `internal/bridge`). It has no npm packages and no build
step besides the WebAssembly file.

```sh
make web-serve   # http://localhost:8080; add ?net=local to play between tabs
make web-test    # needs Node 22 or newer
```

| Path | What it does |
|---|---|
| `web/src/net/` | Rooms: codes, sessions, and the two transports (WebRTC and local tabs) |
| `web/src/table/` | The table: what changed, where things go, the show, and input |
| `web/src/art/` | The cast, the cards, the backdrop and the lettering |
| `web/assets/` | Generated images; its README explains sizes and how to add more |
| `web/src/audio/` | Songs as text, and the synthesizer that plays them |
| `web/vendor/` | Trystero, the only third-party code. See its README to update it |

Pushing to `main` publishes the site through `.github/workflows/pages.yml`.

## Before you open a pull request

Run `make check` and make sure it passes. CI runs the same steps on every PR:

- `go vet ./...`
- `golangci-lint run ./...`
- `govulncheck ./...`
- `go test -race ./...`
- `make web-test`
- `go mod tidy` must leave `go.mod`/`go.sum` unchanged.

A PR cannot be merged until all checks are green.

## Commit messages

This project uses [Conventional Commits](https://www.conventionalcommits.org/).
The release changelog is generated from them, so the prefix matters:

- `feat:` a new feature
- `fix:` a bug fix
- `docs:` documentation only
- `ci:` / `chore:` tooling, dependencies, build

Example: `feat: add spectator mode to the lobby`

## Code conventions

- Keep the server **authoritative**: all game rules live in `internal/game`;
  clients only render state and send commands. Never trust client input.
- Match the style of the surrounding code; comments explain *why*, not *what*.
- Add tests for new behavior. The game engine and protocol especially should
  stay well covered.

## Reporting bugs and requesting features

Open an issue using the provided templates. For anything security-sensitive,
follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
