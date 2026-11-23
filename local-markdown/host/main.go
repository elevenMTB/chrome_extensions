package main

import (
	"flag"
	"fmt"
	"os"
	"path/filepath"
)

func main() {
	httpAddr := flag.String("http", "", "以 HTTP 模式监听该地址，例如 127.0.0.1:8787")
	staticDir := flag.String("static", "", "HTTP 模式下同时托管的前端目录")
	flag.Parse()

	srv := NewServer()

	if *httpAddr != "" {
		dir := *staticDir
		if dir == "" {
			exe, _ := os.Executable()
			dir = filepath.Join(filepath.Dir(exe), "..", "extension", "app")
		}
		if err := RunHTTP(srv, *httpAddr, dir); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(1)
		}
		return
	}

	RunNative(srv)
}
