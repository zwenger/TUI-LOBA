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
- [x] **T2** Page: watch or create while watching, and the table seen from outside (S1-S4) · inline · layout tests on 7 screens; the TV opened a room in Chrome, up to 6 phones joined over the local transport, one played a turn, and every state the TV got came without a hand. Crowded tables and the round end were seen with made-up states

## Log

- **L1** (2026-12-23, original request, verbatim): "quiero que la sala tenga un modo espectador. este es el caso de uso: cuando jugamos usualmente vamos a jugar todos con el telefono en el departamento de un amigo y el desde la computadora de escritorio va a entrar en este modo como espectador. - en este modo obviamente no se van a ver las cartas de los jugadores pero si todas las estadisticas que sean publicas como la vida y el numero de cartas restantes - ademas se debe ver mejor y mas grande todos los juegos que estan bajados y a quien le pertenecen. hace de cuenta que esa vista es como una vista de la mesa desde alguien que la espectea de afuera"
- **L2** Three separate Chrome browsers over WebRTC: a spectator joined a game already started, reloaded, came back with the code and followed a turn; no hand reached it and there were no console errors. All of them ran on one machine, so two different networks are still untested.
- **L3** Risk: none. The protocol gains one optional field; the terminal client is unchanged. The drawing of the players' own bars was refactored and checked by eye on a desktop and a phone.
