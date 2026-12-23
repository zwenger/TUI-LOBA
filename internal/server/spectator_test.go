package server

import (
	"bufio"
	"encoding/json"
	"net"
	"strings"
	"testing"

	"github.com/zwenger/TUI-LOBA/internal/game"
	"github.com/zwenger/TUI-LOBA/internal/protocol"
)

// dialAndWatch joins as a spectator.
func dialAndWatch(t *testing.T, addr string) (net.Conn, *bufio.Reader) {
	t.Helper()
	conn, err := net.Dial("tcp", addr)
	if err != nil {
		t.Fatalf("dial: %v", err)
	}
	t.Cleanup(func() { conn.Close() })
	command(t, conn, protocol.Command{Type: protocol.CmdJoin, Spectate: true})
	return conn, bufio.NewReader(conn)
}

func command(t *testing.T, conn net.Conn, cmd protocol.Command) {
	t.Helper()
	if err := protocol.WriteJSON(conn, cmd); err != nil {
		t.Fatalf("write %s: %v", cmd.Type, err)
	}
}

func assertPublicOnly(t *testing.T, snap protocol.StateSnapshot, players int) {
	t.Helper()
	if len(snap.Hand) != 0 || snap.PickedUpDiscard != nil || snap.RoundReveal != nil {
		t.Errorf("a spectator received hidden cards: %+v", snap)
	}
	if len(snap.Players) != players {
		t.Fatalf("got %d players, want %d", len(snap.Players), players)
	}
	for _, p := range snap.Players {
		if p.IsSelf || p.CardCount != 9 {
			t.Errorf("unexpected player view: %+v", p)
		}
	}
}

func TestSpectatorTakesNoSeatAndSeesOnlyPublicState(t *testing.T) {
	_, addr := startServer(t)
	host, hostR := dialAndJoin(t, addr, "Ana")
	waitLobby(t, hostR, 1)
	tv, tvR := dialAndWatch(t, addr)
	waitLobby(t, tvR, 1)
	_, betoR := dialAndJoin(t, addr, "Beto")
	waitLobby(t, betoR, 2)
	waitLobby(t, tvR, 2)

	command(t, host, protocol.Command{Type: protocol.CmdStart})
	assertPublicOnly(t, drainUntilState(t, tvR), 2)

	// Chat reaches the screen too.
	command(t, host, protocol.Command{Type: protocol.CmdChat, Text: "hola"})
	for {
		env := readEnvelope(t, tvR)
		if env.Type == protocol.EvtMessage {
			if !strings.Contains(string(env.Payload), "[Ana] hola") {
				t.Errorf("unexpected chat: %s", env.Payload)
			}
			break
		}
	}

	// Leaving does not disturb anybody's seat.
	tv.Close()
	command(t, host, protocol.Command{Type: protocol.CmdDrawStock})
	for _, p := range drainUntilState(t, betoR).Players {
		if !p.Connected {
			t.Errorf("%s lost their seat when the spectator left", p.Name)
		}
	}
}

func TestSpectatorCanArriveAfterTheStart(t *testing.T) {
	_, addr := startServer(t)
	host, hostR := dialAndJoin(t, addr, "Ana")
	waitLobby(t, hostR, 1)
	_, betoR := dialAndJoin(t, addr, "Beto")
	waitLobby(t, hostR, 2)
	command(t, host, protocol.Command{Type: protocol.CmdStart})
	drainUntilState(t, betoR)

	_, tvR := dialAndWatch(t, addr)
	assertPublicOnly(t, drainUntilState(t, tvR), 2)
}

func TestSpectatorCannotPlay(t *testing.T) {
	srv, addr := startServer(t)
	host, hostR := dialAndJoin(t, addr, "Ana")
	waitLobby(t, hostR, 1)
	tv, tvR := dialAndWatch(t, addr)
	dialAndJoin(t, addr, "Beto")
	waitLobby(t, hostR, 2)

	command(t, tv, protocol.Command{Type: protocol.CmdStart})
	if msg := drainUntilError(t, tvR); !strings.Contains(msg, "solo el anfitrión") {
		t.Errorf("start: %q", msg)
	}
	command(t, host, protocol.Command{Type: protocol.CmdStart})
	drainUntilState(t, tvR)

	for _, kind := range []string{
		protocol.CmdDrawStock, protocol.CmdDrawDiscard, protocol.CmdMeld, protocol.CmdLayOff,
		protocol.CmdDiscard, protocol.CmdNextRound, protocol.CmdChat, protocol.CmdClaimSeat,
	} {
		command(t, tv, protocol.Command{Type: kind, Text: "x", SeatID: "p1"})
		if msg := drainUntilError(t, tvR); !strings.Contains(msg, "espectador") {
			t.Errorf("%s: %q", kind, msg)
		}
	}
	srv.mu.Lock()
	defer srv.mu.Unlock()
	if srv.game.Phase != game.PhaseDrawing || srv.game.ActiveIndex != 0 {
		t.Errorf("a spectator changed the game: phase %v, active %d", srv.game.Phase, srv.game.ActiveIndex)
	}
}

// The big screen may open the room, so that no phone has to run the game.
func TestSpectatorWhoOpensTheRoomStartsTheGame(t *testing.T) {
	_, addr := startServer(t)
	tv, tvR := dialAndWatch(t, addr)
	env := readEnvelope(t, tvR)
	if env.Type != "lobby" || !strings.Contains(string(env.Payload), `"players":[]`) {
		t.Fatalf("empty lobby: got %s %s", env.Type, env.Payload)
	}
	_, anaR := dialAndJoin(t, addr, "Ana")
	waitLobby(t, tvR, 1)
	command(t, tv, protocol.Command{Type: protocol.CmdStart})
	if msg := drainUntilError(t, tvR); !strings.Contains(msg, "al menos 2") {
		t.Errorf("start with one player: %q", msg)
	}
	beto, _ := dialAndJoin(t, addr, "Beto")
	waitLobby(t, tvR, 2)
	command(t, beto, protocol.Command{Type: protocol.CmdStart})
	command(t, tv, protocol.Command{Type: protocol.CmdStart})
	assertPublicOnly(t, drainUntilState(t, tvR), 2)
	drainUntilState(t, anaR)
}

func TestLobbyPassesToAPlayerWhenItsSpectatorLeaves(t *testing.T) {
	_, addr := startServer(t)
	tv, tvR := dialAndWatch(t, addr)
	readEnvelope(t, tvR)
	_, anaR := dialAndJoin(t, addr, "Ana")
	waitLobby(t, anaR, 1)
	tv.Close()
	for {
		var lobby protocol.LobbyState
		if err := json.Unmarshal(readEnvelope(t, anaR).Payload, &lobby); err != nil {
			t.Fatal(err)
		}
		if lobby.HostID == "p1" {
			return
		}
	}
}

func TestSpectatorsAreLimited(t *testing.T) {
	_, addr := startServer(t)
	for range maxSpectators {
		_, r := dialAndWatch(t, addr)
		readEnvelope(t, r)
	}
	_, r := dialAndWatch(t, addr)
	if msg := drainUntilError(t, r); !strings.Contains(msg, "espectadores") {
		t.Errorf("got %q", msg)
	}
}
