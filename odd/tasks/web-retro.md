# Loba web (80s look, rooms by code)

Objective: play the existing Loba game in the browser from GitHub Pages, reusing the Go engine and server.
Branch: `feat/web-retro` · Delivery strategy: `ask-on-risk` · Tests: `go test ./...` and `node --test web/tests/*.test.js`

## Specs

- **S1** One engine, several interfaces: "separar el engine de este juego y usarlo con diferentes interfaces". The terminal game keeps working unchanged.
- **S2** Deployable on GitHub: "que se pueda deployar en github asi como este https://github.com/Gentleman-Programming/mate-o-muerte" (static site, GitHub Pages).
- **S3** "el mismo juego de loba pero con estetica y musica de los 80". Rules are those of `REGLAS.md`, enforced by the Go engine.
- **S4** "que se puedan crear salas con codigo y unirse a las salas".
- **S5** "Vamos a crear los assets 2d y webaudio, sin dependencias". Art and music are original and produced by code in this repo.
- **S6** "evitar mas servicios": no service of our own. Rooms use WebRTC, introduced through public relays.
- **S7** "acepto trystero como unica excepcion": Trystero is the only third-party runtime code, vendored in the repo.

Assumptions (not stated by the user):
- The room creator's browser runs the server, as the host does today. Closing that tab ends the game.
- UI copy is Spanish, matching the existing game.
- No TURN server, so some networks cannot connect directly.

## Tasks

- [ ] **T1** Server: lobby IDs stay unique after someone leaves (S4) · inline
- [ ] **T2** Go bridge plus WASM entry point (S1, S6) · inline
- [ ] **T3** Rooms: transport interface, Trystero and local transports, sessions (S4, S6, S7) · inline
- [ ] **T4** 80s art and table rendering (S3, S5) · inline
- [ ] **T5** Original music and effects with WebAudio (S3, S5) · inline
- [ ] **T6** Screens and full game flow (S3, S4) · inline
- [ ] **T7** Pages workflow, CI and docs (S2) · inline · high-risk item 5

## Log

- **L1** (2026-12-23, original request, verbatim): "hay chances de separar el engine de este juego y usarlo con diferentes interfaces ? la idea es hacer este mismo juego de loba pero para que se pueda deployar en github asi como este https://github.com/Gentleman-Programming/mate-o-muerte la idea es hacer el mismo juego de loba pero con estetica y musica de los 80 tambien que se puedan crear salas con codigo y unirse a las salas. Vamos a crear los assets 2d y webaudio, sin dependencias. que tan factible es ?"
- **L2** (2026-12-23, verbatim): "y estaria bueno evitar mas servicios. que alternativas tenemos ?"
- **L3** (2026-12-23, verbatim): "dale, acepto trystero como unica excepcion"
- **L4** Spike: `internal/server` compiled to WASM unchanged and played a turn in Node (1.1 MB gzip).
- **L5** Finding: `registerPlayer` builds IDs from `len(lobby)+1`, so an ID can repeat after a lobby member leaves. Browser guests refresh often, so T1 fixes it first.
- **L6** Forecast: well above 400 authored lines. Slices are the task commits; chain strategy is asked only when publishing.
