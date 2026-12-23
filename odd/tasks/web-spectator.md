# Loba web: spectator mode

Objective: a big-screen view of the table for someone who watches while everybody plays on their phones.
Branch: `feat/web-spectator` · Delivery strategy: `ask-on-risk` · Tests: `go test -race ./...` and `make web-test`

## Specs

- **S1** "quiero que la sala tenga un modo espectador". Use case: "cuando jugamos usualmente vamos a jugar todos con el telefono en el departamento de un amigo y el desde la computadora de escritorio va a entrar en este modo como espectador."
- **S2** "en este modo obviamente no se van a ver las cartas de los jugadores pero si todas las estadisticas que sean publicas como la vida y el numero de cartas restantes".
- **S3** "ademas se debe ver mejor y mas grande todos los juegos que estan bajados y a quien le pertenecen."
- **S4** "hace de cuenta que esa vista es como una vista de la mesa desde alguien que la espectea de afuera".

Assumptions (not stated by the user):
- Hidden cards are never sent to a spectator; hiding them only on the page would not be enough.
- A spectator takes no seat, needs no name, and can arrive before or during the game.
- The computer may also create the room as a spectator, and then it can start the game. The creator's browser runs the server, and a phone that locks its screen would end the game for everyone.
- Players start the next round from their phones.
- The screen is kept awake while watching, because nobody touches that computer.

## Tasks

- [x] **T1** Server: spectators join, receive only public state, and cannot play (S1, S2) · inline · tests written with the code; they fail when the server is changed to leak a hand; `go test -race ./...`
- [ ] **T2** Page: watch or create while watching, and the table seen from outside (S1-S4) · inline

## Log

- **L1** (2026-12-23, original request, verbatim): "quiero que la sala tenga un modo espectador. este es el caso de uso: cuando jugamos usualmente vamos a jugar todos con el telefono en el departamento de un amigo y el desde la computadora de escritorio va a entrar en este modo como espectador. - en este modo obviamente no se van a ver las cartas de los jugadores pero si todas las estadisticas que sean publicas como la vida y el numero de cartas restantes - ademas se debe ver mejor y mas grande todos los juegos que estan bajados y a quien le pertenecen. hace de cuenta que esa vista es como una vista de la mesa desde alguien que la espectea de afuera"
