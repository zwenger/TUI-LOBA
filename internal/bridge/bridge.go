// Package bridge runs the Loba server on top of any message transport.
//
// The terminal game feeds the server TCP connections. Other front ends (the
// browser, for instance) only have callbacks that deliver text from a peer. Host
// turns those callbacks into the net.Conn the server already understands, so
// every interface shares the same engine, server and protocol.
package bridge

import (
	"bytes"
	"sync"

	"github.com/zwenger/TUI-LOBA/internal/server"
)

// Events are the callbacks a transport provides. They may be called from any
// goroutine and must not call back into Host synchronously.
type Events struct {
	// Send delivers one protocol line (without the newline) to a peer.
	Send func(peer, line string)
	// Closed reports that the server ended a peer's connection.
	Closed func(peer string)
}

// Host is one game room.
type Host struct {
	srv    *server.Server
	events Events

	mu    sync.Mutex
	peers map[string]*conn
}

// NewHost creates an empty room. The first peer to join it is its host player.
func NewHost(events Events) *Host {
	return &Host{
		srv:    server.New("", ""),
		events: events,
		peers:  make(map[string]*conn),
	}
}

// Open connects a peer. If that peer was already connected, the old connection
// is dropped silently and replaced.
func (h *Host) Open(peer string) {
	var c *conn
	c = newConn(peer,
		func(data []byte) {
			if h.current(peer, c) {
				h.events.Send(peer, string(bytes.TrimRight(data, "\n")))
			}
		},
		func() {
			if h.forget(peer, c) {
				h.events.Closed(peer)
			}
		},
	)

	h.mu.Lock()
	old := h.peers[peer]
	h.peers[peer] = c
	h.mu.Unlock()
	if old != nil {
		_ = old.Close()
	}
	go h.srv.HandleConn(c)
}

// Receive delivers one protocol line sent by a peer. Lines from unknown peers
// are ignored, and a peer that floods the room is disconnected.
func (h *Host) Receive(peer, line string) {
	h.mu.Lock()
	c := h.peers[peer]
	h.mu.Unlock()
	if c != nil && !c.deliver([]byte(line+"\n")) {
		_ = c.Close()
	}
}

// Close drops a peer that left. The Closed event is not raised for it.
func (h *Host) Close(peer string) {
	h.mu.Lock()
	c := h.peers[peer]
	delete(h.peers, peer)
	h.mu.Unlock()
	if c != nil {
		_ = c.Close()
	}
}

func (h *Host) current(peer string, c *conn) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	return h.peers[peer] == c
}

// forget removes c if it is still the peer's current connection.
func (h *Host) forget(peer string, c *conn) bool {
	h.mu.Lock()
	defer h.mu.Unlock()
	if h.peers[peer] != c {
		return false
	}
	delete(h.peers, peer)
	return true
}
