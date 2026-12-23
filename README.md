# Loba

<p align="center">
  <img src="assets/tui-loba.jpg" alt="TUI-LOBA — Argentine rummy in your terminal" width="800">
</p>

<p align="center">
  <a href="https://github.com/zwenger/TUI-LOBA/actions/workflows/ci.yml"><img src="https://github.com/zwenger/TUI-LOBA/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://github.com/zwenger/TUI-LOBA/releases/latest"><img src="https://img.shields.io/github/v/release/zwenger/TUI-LOBA" alt="Latest release"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/zwenger/TUI-LOBA" alt="License"></a>
  <a href="go.mod"><img src="https://img.shields.io/github/go-mod/go-version/zwenger/TUI-LOBA" alt="Go version"></a>
  <a href="https://goreportcard.com/report/github.com/zwenger/TUI-LOBA"><img src="https://goreportcard.com/badge/github.com/zwenger/TUI-LOBA" alt="Go Report Card"></a>
</p>

A multiplayer Argentine rummy card game playable over TCP in your terminal.
One player hosts; everyone else joins. No servers to configure, no accounts —
just build and play.

It also runs in the browser, with an 80s arcade look: see
[Play in the browser](#play-in-the-browser).

```
▄▀ L O B A ▀▄  ◈  Argentine Rummy
```

---

## Rules

### Deck
108 cards: two standard French 52-card decks plus 4 jokers.

### Deal
Each player receives **9 cards**. One card is flipped face-up to start the
discard pile; the rest form the stock.

### Turn structure
1. **Draw** — take the top card from the stock, OR take the top card from the
   discard pile *(see Discard-pickup rule below)*.
2. **Meld / Lay off** (optional) — place valid melds from your hand onto the
   table, and/or lay off single cards onto any meld already on the table.
3. **Discard** — place exactly one card onto the discard pile to end your turn.

### Discard-pickup rule
You may only take the top discard card if you can **immediately use it this turn** —
either by forming a new meld that includes it, or by laying it off onto an
existing table meld. Taking it to speculate for future turns is not allowed.

Once you pick up the discard:
- **You must play that card** (meld or lay-off) before you can discard to end
  your turn.
- **You may not discard the picked-up card** itself.
- The card is highlighted in orange in your hand as a reminder.
- Other players see a log entry naming the card (it was public knowledge on the
  pile).

### Melds

**Pierna** (three of a kind)
- Exactly 3 cards of the same rank with **three different suits** to create it.
- After creation, additional cards of the same rank may be added regardless of suit.
- Jokers are **not** allowed in a pierna.

**Escalera** (run)
- 3 or more consecutive cards of the **same suit**.
- Ace may be low (A-2-3) or high (Q-K-A). No wrap-around (K-A-2 is illegal).
- Extendable on either end.
- At most **1 joker** per escalera. The joker is fixed once placed (it
  represents a specific card in the sequence).

### Lay-off
A player may lay off cards onto **any** meld on the table — their own or
anyone else's — but only after they have successfully melded at least once
themselves in the current round.

### Round end
A round ends when a player empties their hand (the final card may be a
discard). If the stock runs out, the discard pile (minus its top card) is
reshuffled into a new stock.

### Scoring
Penalty points for cards remaining in hand at round end:

| Card | Points |
|------|--------|
| Joker | 25 |
| Ace | 15 |
| K, Q, J | 10 |
| 2–10 | Face value |

Scores accumulate across rounds. When **any** player's cumulative total exceeds
**101**, the game ends and the player with the **lowest** total wins.

---

## Install (stable)

### One-liner (macOS / Linux)

```sh
curl -sL https://raw.githubusercontent.com/zwenger/TUI-LOBA/main/install.sh | sh
```

Downloads the latest tagged release, verifies the SHA-256 checksum, and
installs `loba` to `/usr/local/bin` (or `~/.local/bin` if not writable).
No Go installation required.

### One-liner (Windows, PowerShell)

```powershell
irm https://raw.githubusercontent.com/zwenger/TUI-LOBA/main/install.ps1 | iex
```

Downloads the latest tagged release, verifies the SHA-256 checksum, installs
`loba.exe` to `%LOCALAPPDATA%\Programs\loba`, and adds it to your user `PATH`
(open a new terminal afterwards). No admin rights or Go installation required.

Alternatively, download the `.zip` archive from the
[releases page](https://github.com/zwenger/TUI-LOBA/releases) and place the
binary somewhere on your `PATH` yourself, or use the dev channel below.

### go install (requires Go 1.21+)

```sh
go install github.com/zwenger/TUI-LOBA@latest
```

---

## Run from source (dev channel — auto-updates)

Clone the repo once — `play.sh` / `play.ps1` keep it up to date on every run:

```sh
git clone https://github.com/zwenger/TUI-LOBA
cd TUI-LOBA
./play.sh host --name Alvaro                    # host a game
./play.sh join 192.168.1.42:7777 --name Pablo   # join a game
```

`play.sh` runs `git pull --ff-only`, rebuilds the binary, then launches it.
If the pull fails (offline or diverged), it prints a warning and continues
with the current build. If the build fails it aborts with a clear message.

Requires **Go 1.21+** and **Git** installed.

**Windows users** — use `play.ps1` from PowerShell:

```powershell
.\play.ps1 host --name Alvaro
.\play.ps1 join <host:port> --name Pablo
```

Git Bash users can also run `./play.sh` exactly as on Linux/macOS.

---

## Build manually

```sh
git clone https://github.com/zwenger/TUI-LOBA
cd TUI-LOBA
go build -o loba .
```

Or use the Makefile targets below.

---

## Play

### Host a game

```sh
./play.sh host --port 7777 --name Alvaro
# or: ./loba host --port 7777 --name Alvaro
```

- Starts a TCP server on port 7777 and joins as the first player.
- Share your IP (or hostname) and port with friends.
- Once everyone has joined, press **S** or **Enter** in the lobby to start.

### Join a game

```sh
./play.sh join 192.168.1.42:7777 --name Pablo
# or: ./loba join 192.168.1.42:7777 --name Pablo
```

### Remote friends (LAN or port-forward)

For players on different networks, the host can either:
- Forward port 7777 on their router, or
- Use **Tailscale** (`tailscale up` on both machines, then join using the
  Tailscale IP shown by `tailscale ip -4`), or
- Use `--public` (see below) for a zero-config internet tunnel.

---

## Play in the browser

**<https://zwenger.github.io/TUI-LOBA/>** — nothing to install, on a computer or a phone.

1. Pick a character, write your name and press **Crear sala**.
2. Share the five-character code, or the invitation link.
3. Your friends open the page, enter the code and press **Unirse**. From 2 to 6 can play.

**Everyone in the same room?** Open the page on a computer or a TV, choose **Espectador**
and create the room there (or join one with its code). That screen shows the table from
outside: large melds grouped by owner, health, points and cards left, but never anyone's
hand. It takes no seat, and everybody plays on their phones. Creating the room on the
computer is the safer choice, because a phone that locks its screen would end the game.

It is the same Go engine, compiled to WebAssembly. There is no game server: the
browser of whoever creates the room runs it, and the others connect to it directly
over WebRTC. [Trystero](https://github.com/dmotz/trystero) introduces them through
public Nostr relays; the game itself does not go through the relays.

Good to know:

- The room lives in its creator's tab. Closing it ends the game for everyone.
- A guest who reloads can come back with the same code and pick their seat.
- Some networks (offices, a few mobile carriers) block direct connections. If you
  can't get in, try another network.
- The creator's browser holds every hand, so someone with the technical know-how could
  peek. Play with people you trust, and share the code only with them. If two
  people claim to have created the room, newcomers are warned and kept out.
- Web rooms and terminal games (`loba host`) are separate: a browser can't join a
  terminal game, nor the other way around.

To run it locally, with Go and Node 22 or newer:

```sh
make web-serve   # build it and open http://localhost:8080
make web-test    # build it and run its tests
```

Add `?net=local` to the address to play between tabs of one browser, without any network.

---

## Public rooms (bore.pub tunnel)

Play with anyone on the internet — no port forwarding, no router config,
no account, no token. Nothing to install or configure.

### Host a public room

```sh
./loba host --public --name Alvaro
```

That's it. While the tunnel is opening you'll see a status line. Once it's up:
- A **ready-to-send share block** is printed to stdout before the TUI starts
  (stays in scrollback — copy it and send it to friends).
- The block contains one-liner install + join commands for Linux/macOS and Windows.
- The lobby screen shows a banner with the address and a reminder to scroll up for the full block.

The port number is assigned randomly each session — share the full address with your friends each time.

### Friends join

```sh
./loba join bore.pub:XXXXX --name Pablo
```

Exactly the same command as a LAN join — friends need nothing beyond the `loba` binary.

### Notes

- `bore.pub` is a free community service run by the bore project (<https://github.com/ekzhang/bore>).
  It requires no account and imposes no rate limits, but it is not an SLA-backed service.
- The assigned port changes every session. Share the address shown in the lobby each time you host.
- If bore.pub is unreachable, `--public` degrades gracefully: you'll see an error message and the
  game continues in **LAN-only mode** — local and Tailscale connections still work normally.

---

## Controls (game table)

| Key | Action |
|-----|--------|
| `←` / `h` | Move card cursor left |
| `→` / `l` | Move card cursor right |
| `Space` | Toggle card selection |
| `D` | Draw from stock |
| `T` | Take top of discard *(only if usable in a meld/lay-off)* |
| `M` | Meld selected cards as **pierna** |
| `E` | Meld selected cards as **escalera** |
| `0`–`9` | Lay off selected card(s) onto meld #N |
| `X` | Discard cursor card (ends turn) |
| `S` | Cycle hand sort mode: dealt → by rank → by suit |
| `Esc` | Clear selection |
| `Q` / `Ctrl+C` | Quit |

### Hand sorting
Press `S` to cycle through three display modes for your own hand:
- **sort:dealt** — cards in the order you received them (server order).
- **sort:rank** — sorted by rank (Ace through King), then by suit.
- **sort:suit** — sorted by suit (♠ ♥ ♦ ♣), then by rank.

Sorting is display-only: the active sort mode is shown in the help bar, and
the cursor follows the same logical card when you switch modes. All card
commands (meld, lay-off, discard) always reference the correct server-side
index regardless of display order.

---

## Disconnection handling

### Auto-play for disconnected players

If a player loses their connection mid-game, the server automatically plays
their turns while they are offline: it draws from the stock and immediately
discards the drawn card (after a ~1 s delay so other players can see the
flow). This happens every time the turn reaches them, not just once. If
consecutive players are all disconnected their turns chain automatically.
The event log shows a Spanish notice for each auto-played turn.

### Seat-picker reconnection

When a player disconnects and rejoins, a **seat selection screen** appears
instead of jumping straight back to the table. The screen lists every
disconnected seat (player name, cards in hand, accumulated score) and the
player picks their own seat with the arrow keys:

```sh
./play.sh join <host:port>
# or: ./loba join <host:port>   (--name is ignored for reconnection)
```

1. The server detects that the game has already started.
2. It sends the list of available (disconnected) seats.
3. The TUI shows "Elegí tu lugar para volver a la partida".
4. The player moves with `↑ ↓` (or `k j`) and confirms with `Enter`.
5. The server reattaches the connection to that seat — hand and score are
   fully preserved — and broadcasts "X se reconectó." to all players.

**Race handling:** if two clients claim the same seat simultaneously the
first one wins atomically. The loser receives an error and a refreshed seat
list (or a no-seats error if none remain).

**Errors:**

| Situation | Server response |
|-----------|-----------------|
| No disconnected seats (everyone is connected) | "la partida ya comenzó y no hay lugares libres" |
| Claimed seat was taken by someone else | error + refreshed seat list |

---

## Makefile

```sh
make          # build for current platform
make all      # cross-compile all four targets
make darwin-arm64
make darwin-amd64
make linux-amd64
make windows-amd64
make web         # build the web version into web/
make web-serve   # build it and serve it at http://localhost:8080
make web-test    # build it and run its tests
```
