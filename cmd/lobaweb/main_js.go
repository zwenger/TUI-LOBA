// Command lobaweb exposes the Loba server to JavaScript as WebAssembly.
//
// It installs one global function:
//
//	lobaCreateRoom({send(peer, line), closed(peer)}) → {open(peer), receive(peer, line), close(peer)}
package main

import (
	"io"
	"log"
	"syscall/js"

	"github.com/zwenger/TUI-LOBA/internal/bridge"
)

func main() {
	log.SetOutput(io.Discard) // the page reports what players need to know

	js.Global().Set("lobaCreateRoom", js.FuncOf(func(_ js.Value, args []js.Value) any {
		events := args[0]
		host := bridge.NewHost(bridge.Events{
			Send:   func(peer, line string) { events.Call("send", peer, line) },
			Closed: func(peer string) { events.Call("closed", peer) },
		})
		return map[string]any{
			"open": js.FuncOf(func(_ js.Value, a []js.Value) any {
				host.Open(a[0].String())
				return nil
			}),
			"receive": js.FuncOf(func(_ js.Value, a []js.Value) any {
				host.Receive(a[0].String(), a[1].String())
				return nil
			}),
			"close": js.FuncOf(func(_ js.Value, a []js.Value) any {
				host.Close(a[0].String())
				return nil
			}),
		}
	}))
	select {} // keep the program alive for the page's callbacks
}
