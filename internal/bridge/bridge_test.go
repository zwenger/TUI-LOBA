package bridge

import (
	"encoding/json"
	"strings"
	"testing"
	"time"

	"github.com/zwenger/TUI-LOBA/internal/protocol"
)

// room records everything a Host sends, per peer.
type room struct {
	*Host
	lines  map[string]chan protocol.Envelope
	closed chan string
}

func newRoom(peers ...string) *room {
	r := &room{lines: map[string]chan protocol.Envelope{}, closed: make(chan string, 16)}
	for _, p := range peers {
		r.lines[p] = make(chan protocol.Envelope, 256)
	}
	r.Host = NewHost(Events{
		Send: func(peer, line string) {
			var env protocol.Envelope
			if err := json.Unmarshal([]byte(line), &env); err != nil {
				panic(err)
			}
			r.lines[peer] <- env
		},
		Closed: func(peer string) { r.closed <- peer },
	})
	return r
}

func (r *room) command(t *testing.T, peer string, cmd protocol.Command) {
	t.Helper()
	data, err := json.Marshal(cmd)
	if err != nil {
		t.Fatal(err)
	}
	r.Receive(peer, string(data))
}

func (r *room) join(t *testing.T, peer, name string) {
	t.Helper()
	r.Open(peer)
	r.command(t, peer, protocol.Command{Type: protocol.CmdJoin, Name: name})
	r.await(t, peer, "lobby")
}

// await returns the payload of the next envelope of the given type.
func (r *room) await(t *testing.T, peer, kind string) json.RawMessage {
	t.Helper()
	timeout := time.After(3 * time.Second)
	for {
		select {
		case env := <-r.lines[peer]:
			if env.Type == kind {
				return env.Payload
			}
		case <-timeout:
			t.Fatalf("%s never received %q", peer, kind)
		}
	}
}

func (r *room) awaitClosed(t *testing.T, want string) {
	t.Helper()
	select {
	case got := <-r.closed:
		if got != want {
			t.Fatalf("closed %q, want %q", got, want)
		}
	case <-time.After(3 * time.Second):
		t.Fatalf("%s was never closed", want)
	}
}

func (r *room) state(t *testing.T, peer string) protocol.StateSnapshot {
	t.Helper()
	var snap protocol.StateSnapshot
	if err := json.Unmarshal(r.await(t, peer, protocol.EvtState), &snap); err != nil {
		t.Fatal(err)
	}
	return snap
}

func TestTwoPeersPlayATurn(t *testing.T) {
	r := newRoom("a", "b")
	r.join(t, "a", "ana")
	r.join(t, "b", "beto")
	r.command(t, "a", protocol.Command{Type: protocol.CmdStart})

	first := r.state(t, "a")
	r.state(t, "b")
	peer := "b"
	if first.Players[0].IsSelf && first.Players[0].IsActive {
		peer = "a"
	}
	r.command(t, peer, protocol.Command{Type: protocol.CmdDrawStock})
	drawn := r.state(t, peer)
	if len(drawn.Hand) != 10 || drawn.Phase != "meld" {
		t.Fatalf("after drawing: %d cards in phase %q, want 10 in meld", len(drawn.Hand), drawn.Phase)
	}
}

func TestRejectedPeerIsClosedAfterItsError(t *testing.T) {
	r := newRoom("a", "b")
	r.join(t, "a", "ana")
	r.Open("b")
	r.command(t, "b", protocol.Command{Type: protocol.CmdJoin, Name: "ANA"})

	if msg := string(r.await(t, "b", protocol.EvtError)); !strings.Contains(msg, "ya está en uso") {
		t.Errorf("error = %s", msg)
	}
	r.awaitClosed(t, "b")
}

func TestPeerCanReclaimItsSeat(t *testing.T) {
	r := newRoom("a", "b", "b2")
	r.join(t, "a", "ana")
	r.join(t, "b", "beto")
	r.command(t, "a", protocol.Command{Type: protocol.CmdStart})
	hand := r.state(t, "b").Hand

	r.Close("b")
	for {
		snap := r.state(t, "a")
		if !snap.Players[1].Connected {
			break
		}
	}
	r.Open("b2")
	r.command(t, "b2", protocol.Command{Type: protocol.CmdJoin, Name: "beto"})
	var offer protocol.SeatsOffer
	if err := json.Unmarshal(r.await(t, "b2", protocol.EvtSeats), &offer); err != nil {
		t.Fatal(err)
	}
	if len(offer.Seats) != 1 || offer.Seats[0].Name != "beto" {
		t.Fatalf("seats = %+v, want beto's", offer.Seats)
	}
	r.command(t, "b2", protocol.Command{Type: protocol.CmdClaimSeat, SeatID: offer.Seats[0].ID})
	if got := r.state(t, "b2").Hand; len(got) != len(hand) {
		t.Errorf("reclaimed hand has %d cards, want %d", len(got), len(hand))
	}
	select {
	case p := <-r.closed:
		t.Errorf("Closed raised for %q, which left on its own", p)
	default:
	}
}

func TestReopenReplacesConnection(t *testing.T) {
	r := newRoom("a")
	r.join(t, "a", "ana")
	r.Open("a")
	select {
	case p := <-r.closed:
		t.Errorf("Closed raised for %q after a reopen", p)
	case <-time.After(50 * time.Millisecond):
	}
	r.command(t, "a", protocol.Command{Type: protocol.CmdJoin, Name: "ana2"})
	r.await(t, "a", "lobby")
}

func TestFloodingPeerIsDropped(t *testing.T) {
	r := newRoom("a", "b")
	r.join(t, "a", "ana")
	r.join(t, "b", "beto")
	r.Receive("b", strings.Repeat("x", maxQueued))
	r.awaitClosed(t, "b")

	r.command(t, "a", protocol.Command{Type: protocol.CmdChat, Text: "hola"})
	r.await(t, "a", protocol.EvtMessage)
}

func TestUnknownPeerIsIgnored(t *testing.T) {
	r := newRoom("a")
	r.Receive("ghost", "{}")
	r.Close("ghost")
}
