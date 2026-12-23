// Command serve publishes a directory on localhost, for trying the web version.
package main

import (
	"flag"
	"log"
	"net/http"
	"time"
)

func main() {
	addr := flag.String("addr", "localhost:8080", "address to listen on")
	flag.Parse()
	dir := flag.Arg(0)
	if dir == "" {
		log.Fatal("usage: serve [-addr host:port] <directory>")
	}

	files := http.FileServer(http.Dir(dir))
	srv := &http.Server{
		Addr:              *addr,
		ReadHeaderTimeout: 5 * time.Second,
		Handler: http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			w.Header().Set("Cache-Control", "no-store") // always show the latest edit
			files.ServeHTTP(w, r)
		}),
	}
	log.Printf("http://%s", *addr)
	log.Fatal(srv.ListenAndServe())
}
