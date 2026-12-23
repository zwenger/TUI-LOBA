# Loba web (80s look, rooms by code)

Objective: play the existing Loba game in the browser from GitHub Pages, reusing the Go engine and server.
Branch: `feat/web-retro` · Delivery strategy: `ask-on-risk` · Tests: `go test ./...` and `node --test web/tests/*.test.js`

## Specs

- **S1** One engine, several interfaces: "separar el engine de este juego y usarlo con diferentes interfaces". The terminal game keeps working unchanged.
- **S2** Deployable on GitHub: "que se pueda deployar en github asi como este https://github.com/Gentleman-Programming/mate-o-muerte" (static site, GitHub Pages).
- **S3** "el mismo juego de loba pero con estetica y musica de los 80". Rules are those of `REGLAS.md`, enforced by the Go engine.
- **S4** "que se puedan crear salas con codigo y unirse a las salas".
- **S5** "Vamos a crear los assets 2d y webaudio, sin dependencias", clarified by L12: the 2D art comes from an image model, "para que no esten pintados con codigo", and ships as files of this repo. Music stays synthesized.
- **S6** "evitar mas servicios": no service of our own. Rooms use WebRTC, introduced through public relays.
- **S7** "acepto trystero como unica excepcion": Trystero is the only third-party runtime code, vendored in the repo.
- **S8** "los assets , la musica y todo el estilo en general tiene que ser ochentero, asi como el juego del mate que te pase", with the look of an arcade fighting game: "tiene que tener un aire a street fighter, no hace falta que sea una pelea porque cuando haya varios players no va a tener sentido". Original characters, stage, interface and music; nothing copied from an existing game.
- **S9** "acordate que la loba se juega de a mucha gente". Every player is on stage at once (the engine allows 2 to 6). No duel layout.
- **S10** "las cartas restantes de mis contrintantes tienen que ser mas visibles, apenas se las ve debajo de la vida y es un dato muy importante durante cada ronda."
- **S11** "quiero que te fijes porque veo muy poco espacio en la mesa, que pasaria si hay muchas jugadas en mesa? entran todas y son visibles ?"
- **S12** "al avatar de la loba se le corta la cabeza con la barra superior": heads and the turn arrow stay clear of the top bar.
- **S13** "las cartas son mejorables, fijate algo mas como lo hace balatro. va por buen camino pero a las cartas les falta mas trabajo." Its principles (clear index, framed art, cards that move), not its drawings.
- **S14** "dame controles del sonido para bajar el volumen. y al volumen actual bajalo un 30%". Later: "a la musica ponela al 15% por defecto". Effects stay at 70%.
- **S15** "el boton de copiar invitacion funciona raro, porque no copia el codigo, es el flow mas comun". Copying gives the code; the direct link stays as a second choice; a pasted link works in the code field.
- **S16** An escalera takes only cards of its suit, also in the place of its joker (`REGLAS.md`).
- **S17** "si te queda un comodín y la carta que robaste, y el comodín no entra en ninguna jugada, podés descartarlo" (proposed to the user, accepted in L27). Applied also with more than one joker, which gets stuck in the same way.

Assumptions (not stated by the user):
- The room creator's browser runs the server, as the host does today. Closing that tab ends the game.
- UI copy is Spanish, matching the existing game.
- No TURN server, so some networks cannot connect directly.

## Tasks

- [x] **T1** Server: lobby IDs stay unique after someone leaves (S4) · inline · `5338b9a` · RED: the third player never got a state; GREEN: `go test -race ./...`
- [x] **T2** Go bridge plus WASM entry point (S1, S6) · inline · `0b3e3ed` · 20 runs with the race detector
- [x] **T3** Rooms: transport interface, Trystero and local transports, sessions (S4, S6, S7) · inline · `aaeb795` · two isolated Chrome browsers met through public relays in under 1 s
- [x] **T4** 80s art, arcade font, characters, stage and table (S3, S5, S8, S9) · inline · `dae3afb`, `8dda1c1` · 33 web tests; full rounds in Chrome with 3 and 6 players on desktop, 4 on a phone, plus the start of a game with 6 on a phone upright and sideways
- [x] **T8** Players choose a character: optional `avatar` in the protocol (S8) · inline · `e3543ac` · `TestAvatarsReachEveryone`
- [x] **T5** Original music and effects with WebAudio (S3, S5, S8) · inline · `21b1228` · rendered offline: every song peaks between 0.78 and 0.87, no broken samples
- [x] **T6** Screens and full game flow (S3, S4, S8, S9) · inline · `8c10db6` · three isolated browsers through public relays: join, chat, reload and reclaim a seat, leave, host gone
- [x] **T7** Pages workflow, CI and docs (S2) · inline · high-risk item 5 · tested locally under a subfolder; native review of `8c10db6..abc52b2` approved with no findings. The first real deployment waits for the user's push and Pages setting
- [x] **T9** Replace the code-drawn art with generated images (S5, S8) · inline · `c61bed6` · full rounds in Chrome with 3 players, starts with 2, 4 and 6, desktop and phone, and from a subfolder, no console errors
- [x] **T10** Crowded tables stay readable; cards left are the largest thing on each bar (S10, S11) · inline · `84b3233` · RED: 49 px where 50 was asked, characters never stepped back; GREEN: 37 web tests, plus a table of 6 players and 18 melds seen on 1280×720, 1920×1080 and a phone upright and sideways
- [x] **T12** Redraw the deck and animate the hand (S13) · inline · `2a395f2` · seen at every size, 2, 3, 4 and 6 players, desktop and phone; hover and drag driven with a real mouse
- [x] **T13** Room above the characters (S12) · inline · `cba1c1f` · RED: no room above the heads; GREEN on every screen size and player count tested
- [x] **T14** Volume sliders, 30% lower by default (S14) · inline · `e176a28` · 5 tests RED then GREEN; rendered offline, music RMS goes from 0.1479 to 0.1035 (70%)
- [x] **T15** Copy the code, accept pasted invitations (S15) · inline · `a8868f3` · RED then GREEN; clipboard read back in Chrome, and a guest joined by pasting the full link
- [x] **T16** Suit of the card that displaces a joker (S16) · inline · branch `fix/joker-rules` · RED: 4♣ accepted among hearts; GREEN
- [x] **T17** Discard a stuck joker (S17) · inline · branch `fix/joker-rules` · RED then GREEN; whole games by bots: 5 of 400 endless with the rule alone, 0 of 400 once the test starts over after a stuck round
- [x] **T18** Music at 15% by default (S14) · inline · branch `fix/joker-rules` · RED then GREEN
- [ ] **T11** Purpose-made card back, logo and title screen images · waiting for the user's Cursor quota; the current ones work without them

## Log

- **L1** (2026-12-23, original request, verbatim): "hay chances de separar el engine de este juego y usarlo con diferentes interfaces ? la idea es hacer este mismo juego de loba pero para que se pueda deployar en github asi como este https://github.com/Gentleman-Programming/mate-o-muerte la idea es hacer el mismo juego de loba pero con estetica y musica de los 80 tambien que se puedan crear salas con codigo y unirse a las salas. Vamos a crear los assets 2d y webaudio, sin dependencias. que tan factible es ?"
- **L2** (2026-12-23, verbatim): "y estaria bueno evitar mas servicios. que alternativas tenemos ?"
- **L3** (2026-12-23, verbatim): "dale, acepto trystero como unica excepcion"
- **L4** Spike: `internal/server` compiled to WASM unchanged and played a turn in Node (1.1 MB gzip).
- **L5** Finding: `registerPlayer` builds IDs from `len(lobby)+1`, so an ID can repeat after a lobby member leaves. Browser guests refresh often, so T1 fixes it first.
- **L6** Forecast: well above 400 authored lines. Slices are the task commits; chain strategy is asked only when publishing.
- **L7** (2026-12-23, verbatim): "escucha los assets , la musica y todo el estilo en general tiene que ser ochentero, asi como el juego del mate que te pase. La partida tiene que dar la sensacion de estar en una pelea de streefighter pero jugando a la loba / si tenes que revisar algo con la review nativa, hacelo. no voy a estar atento en la pc por 1 hora asi Que no te detengas por preguntas simples"
- **L8** Mapping chosen for S8: points up to 101 are the health bar (over 101 is a K.O.), a pierna is a kick, an escalera is a rising punch, plays in one turn are a combo, and the stock count is the clock. Added S8 and T8; T4 to T6 widened.
- **L9** (2026-12-23, verbatim): "acordate que la loba se juega de a mucha gente. todo lo que veo es un 1vs1. ademas tiene que tener un aire a street fighter, no hace falta que sea una pelea porque cuando haya varios players no va a tener sentido". Rewrote S8, added S9, replaced the two-fighter ring with a line-up of all players. Games with 4 and 6 players are the reference for checks.
- **L10** (2026-12-23, verbatim): "tambien mira bien los assets del repo que te pase… ese pixel art esta mucho mas pulido que el tuyo". Its 108 images were generated with an image model through Codex CLI (`docs/arte.md` there); that tool is not available here, and S5 asks for art made by code. Answer: `web/src/art/sculpt.js` shades vector shapes per material, with folds, cast shadows and a neon rim; characters, cards, city and logo were redrawn on top of it. Nothing was copied.
- **L11** Independent verification: S1 to S7 and S9 hold. One blocker, a guest posing as the host to newcomers: reproduced with a failing test and fixed (a newcomer who sees two hosts joins neither; settled guests ignore the second one). The native review refused the whole branch for size; only the publication slice will be reviewed.
- **L12** (2026-12-23, verbatim): "che te limaste con eso de los assets propios... busquemos alguna forma de generarlos como en el repo que te pase o algo para que no esten pintados con codigo.. tengo varios tipos de llm aqui en orca con cursor tambien o no podes generar imagenes vos u otro modelo de antrhopic ?" Claude models cannot produce images (Anthropic's vision docs). Cursor's agent can, with Nano Banana Pro (Cursor 2.4 changelog).
- **L13** (2026-12-23, verbatim): "dale, usá cursor y generá las dos imágenes de prueba". Cursor's agent generates images from its terminal client. The first she-wolf copied the stiffness of the code-drawn reference; describing her in words alone gave a far better one.
- **L14** (2026-12-23, verbatim): "el fondo poternio esta god, pero al personaje le falta algo mas pixel art... o como el contra antiguo o como el repo que te pase. Al personaje se lo ve como "demasiado pulido" fijate bien". The reference repository shrinks its sprites to about 80 pixels with hard edges; ours now stand 84 pixels tall with 20 flat colors.
- **L15** (2026-12-23, verbatim): "me cierra ese nivel si, para los avatars de la seleccion de personaje: - hay que generar unas imagenes de avatar como en los juegos de pelea que se ve grande la cara y apenas parte del busto. llevemos las cartas al mismo estilo asi quede todo en sync. durante la partida quiero que chequees 2 cosas: - las cartas restantes de mis contrintantes tienen que ser mas visibles, apenas se las ve debajo de la vida y es un dato muy importante durante cada ronda. - quiero que te fijes porque veo muy poco espacio en la mesa, que pasaria si hay muchas jugadas en mesa? entran todas y son visibles ?" Added S10, S11, T10 and T11.
- **L16** Cursor's usage limit was reached after the six character sheets, the she-wolf's portrait and the suits. The other five portraits are cut from their sheets; the title screen reuses the avenue, the card back uses her portrait, and the logo stays drawn by code.
- **L17** Finding for S11: every meld always fitted, but with 6 players and 18 melds of 5 the cards were 36 px wide on a laptop and 20 px on a phone. Now 56 and 35: melds show only the top of each card and the characters step back as the table fills.
- **L18** Native review of `abc52b2..b58fc5e` (resilience, reliability): approved and acknowledged, two warnings. Both fixed afterwards: the points stay on a bar with few cards left, and each image is asked for up to three times, 15 s each, before the page gives up (RED then GREEN in `web/tests/images.test.js`).
- **L19** (2026-12-23, verbatim, with a screenshot of a table for two): "al avatar de la loba se le corta la cabeza con la barra superior - las cartas son mejorables, fijate algo mas como lo hace balatro. va por buen camino pero a las cartas les falta mas trabajo. - dame controles del sonido para bajar el volumen. y al volumen actual bajalo un 30% - el boton de copiar invitacion funciona raro, porque no copia el codigo, es el flow mas comun. fijate la ux de eso... esta bueno que te copie todo el link directo a la sala pero me paso de estar listo para unirme y pensar que habia copiado el codigo solamente... entonces al tratar de pegarlo en el input vi que era una url." Added S12 to S15 and T12 to T15.
- **L20** The screenshot also showed a black notch over a rival's bar: the outline of the raised card bled into the sheet cell above. Cells are now 110 pixels tall.
- **L21** The volume had to go after the compressor: before it, lowering the music by 30% would have been partly undone. With both volumes raised to 100 and a K.O. over the fastest song, peaks can pass full scale, about as before; at the default they do not.
- **L22** Slice `b58fc5e..a8868f3` assessed medium, `review_due: false`. 45 web tests and the Go suite pass. Risk: none.
- **L23** (2026-12-23, verbatim): "en el reverso de carta que usas para el mazo apenas se ve a la loba, se ve su pelo blanco y solo media cabeza. arregla eso y lo demas esta bien". The medallion is larger and holds the small portrait, whole head included. The rest of the deck is approved (S13). Risk: none.
- **L24** (2026-12-23, verbatim): "dale, subí la rama y abrí el PR". One pull request, #10. CI: build, lint and web pass; `vulncheck` failed on the Go 1.26.4 standard library, as it already does on `main`.
- **L25** (2026-12-23, verbatim): "dale, subí Go a 1.26.12 en este PR ya active eso del source de pages". `govulncheck` now reports nothing; vet, lint, race tests, web tests and the build pass. Risk: item 5 (the toolchain that also builds the terminal game).
- **L26** Pull request #10 merged and published at https://zwenger.github.io/TUI-LOBA/. The first run of the Pages workflow failed: "three bots finish a whole game" ran into a round that never ended (2 of 40 runs here). A second run published. Checked on the live site: every file, a room over WebRTC between two browsers on one machine, and a turn.
- **L27** (2026-12-23, verbatim): "dale, arreglá los dos con esa regla en un PR nuevo y tambien a la musica ponela al 15% por defecto". Added S16, S17 and T16 to T18.
- **L28** Correction: S17 does not end every stuck round. With one card each and every meld on the table full, nobody can play either. Seen once in 400 games by bots. It needs another rule, which is the user's decision. Risk: none beyond the requested rule change, which the terminal game shares. Assessed medium, `review_due: false`.
