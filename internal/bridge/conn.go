package bridge

import (
	"bytes"
	"io"
	"net"
	"os"
	"sync"
	"time"
)

// maxQueued caps the bytes a peer may have waiting to be read by the server. A
// peer that floods the host past this limit is disconnected.
const maxQueued = 256 * 1024

// conn is an in-memory net.Conn whose far end is a pair of callbacks. Unlike
// net.Pipe it never blocks the caller that delivers inbound data, which matters
// in WebAssembly: a blocked JavaScript callback would freeze the whole page.
type conn struct {
	mu     sync.Mutex
	ready  *sync.Cond
	in     bytes.Buffer
	closed bool

	peer    string
	send    func(data []byte)
	onClose func()
}

func newConn(peer string, send func([]byte), onClose func()) *conn {
	c := &conn{peer: peer, send: send, onClose: onClose}
	c.ready = sync.NewCond(&c.mu)
	return c
}

// deliver queues inbound bytes for the server. It reports false when the
// connection is closed or the peer exceeded maxQueued.
func (c *conn) deliver(data []byte) bool {
	c.mu.Lock()
	defer c.mu.Unlock()
	if c.closed || c.in.Len()+len(data) > maxQueued {
		return false
	}
	c.in.Write(data)
	c.ready.Signal()
	return true
}

// Read blocks until data arrives or the connection closes.
func (c *conn) Read(p []byte) (int, error) {
	c.mu.Lock()
	defer c.mu.Unlock()
	for c.in.Len() == 0 {
		if c.closed {
			return 0, io.EOF
		}
		c.ready.Wait()
	}
	return c.in.Read(p)
}

// Write hands outbound bytes to the send callback.
func (c *conn) Write(p []byte) (int, error) {
	c.mu.Lock()
	closed := c.closed
	c.mu.Unlock()
	if closed {
		return 0, net.ErrClosed
	}
	c.send(bytes.Clone(p))
	return len(p), nil
}

// Close wakes any pending Read and runs onClose exactly once.
func (c *conn) Close() error {
	c.mu.Lock()
	if c.closed {
		c.mu.Unlock()
		return nil
	}
	c.closed = true
	c.ready.Broadcast()
	c.mu.Unlock()
	c.onClose()
	return nil
}

func (c *conn) LocalAddr() net.Addr  { return addr("host") }
func (c *conn) RemoteAddr() net.Addr { return addr(c.peer) }

// Deadlines are not supported: the transport reports lost peers explicitly.
func (c *conn) SetDeadline(time.Time) error      { return os.ErrNoDeadline }
func (c *conn) SetReadDeadline(time.Time) error  { return os.ErrNoDeadline }
func (c *conn) SetWriteDeadline(time.Time) error { return os.ErrNoDeadline }

type addr string

func (a addr) Network() string { return "bridge" }
func (a addr) String() string  { return string(a) }
