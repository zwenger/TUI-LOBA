package server

import (
	"bufio"
	"fmt"
	"log"
	"net"

	"github.com/zwenger/TUI-LOBA/internal/protocol"
)

// maxSpectators keeps strangers with the code from piling up connections.
const maxSpectators = 6

// handleSpectator serves a connection that watches without a seat, before or
// during the game. It receives what everyone at the table can see. The only thing
// it may do is start the game, and only if it opened the room.
func (s *Server) handleSpectator(conn net.Conn, r *bufio.Reader) {
	s.mu.Lock()
	if len(s.spectators) >= maxSpectators {
		s.mu.Unlock()
		_ = protocol.SendError(conn, fmt.Sprintf("ya hay %d espectadores en la sala", maxSpectators))
		return
	}
	s.lastSpectator++
	id := fmt.Sprintf("w%d", s.lastSpectator)
	cl := &client{id: id, conn: conn, send: make(chan []byte, 64), connected: true}
	s.spectators[id] = cl
	if s.hostID == "" && !s.started {
		s.hostID = id
	}
	go cl.writePump()
	if s.game != nil {
		s.sendStateLocked(cl, "")
	} else {
		s.broadcastLobbyLocked()
	}
	s.mu.Unlock()
	defer s.removeSpectator(id)
	log.Printf("[server] %s is watching as %s", conn.RemoteAddr(), id)

	for {
		var cmd protocol.Command
		if err := protocol.ReadJSON(r, &cmd); err != nil {
			return
		}
		s.handleSpectatorCommand(id, cmd)
	}
}

func (s *Server) handleSpectatorCommand(id string, cmd protocol.Command) {
	s.mu.Lock()
	defer s.mu.Unlock()
	if cmd.Type == protocol.CmdStart {
		s.handleStart(id)
		return
	}
	s.sendErrorTo(id, "estás como espectador: se juega desde otro dispositivo")
}

func (s *Server) removeSpectator(id string) {
	s.mu.Lock()
	defer s.mu.Unlock()
	cl, ok := s.spectators[id]
	if !ok {
		return
	}
	delete(s.spectators, id)
	close(cl.send)
	if id == s.hostID && !s.started {
		s.promoteNextHostLocked()
		s.broadcastLobbyLocked()
	}
}
