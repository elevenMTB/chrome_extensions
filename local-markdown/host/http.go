package main

import (
	"fmt"
	"io"
	"net"
	"net/http"
	"strings"
)

// RunHTTP 以 HTTP 模式运行，供纯网页版与本地调试使用。
// 只接受扩展来源和同源请求，避免任意网页通过 127.0.0.1 读写本地文件。
func RunHTTP(s *Server, addr, staticDir string) error {
	host, port, err := net.SplitHostPort(addr)
	if err != nil {
		return err
	}
	allowed := map[string]bool{
		"http://" + host + ":" + port: true,
		"http://127.0.0.1:" + port:  true,
		"http://localhost:" + port:  true,
	}

	mux := http.NewServeMux()
	mux.HandleFunc("/api/ping", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		io.WriteString(w, `{"ok":true,"version":"`+Version+`"}`)
	})
	mux.HandleFunc("/api/rpc", func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		okOrigin := origin == "" || allowed[origin] || strings.HasPrefix(origin, "chrome-extension://")
		if origin != "" {
			w.Header().Set("Access-Control-Allow-Origin", origin)
			w.Header().Set("Vary", "Origin")
		}
		if okOrigin {
			w.Header().Set("Access-Control-Allow-Private-Network", "true")
			w.Header().Set("Access-Control-Allow-Headers", "content-type")
			w.Header().Set("Access-Control-Allow-Methods", "POST,OPTIONS")
		}
		if r.Method == http.MethodOptions {
			if !okOrigin {
				w.WriteHeader(http.StatusForbidden)
				return
			}
			w.WriteHeader(http.StatusNoContent)
			return
		}
		if !okOrigin {
			http.Error(w, "forbidden origin", http.StatusForbidden)
			return
		}
		body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 64*1024*1024))
		if err != nil {
			http.Error(w, "bad body", http.StatusBadRequest)
			return
		}
		w.Header().Set("Content-Type", "application/json")
		w.Write(s.Handle(body))
	})

	if staticDir != "" {
		mux.Handle("/", http.FileServer(http.Dir(staticDir)))
	}

	fmt.Printf("local-markdown host listening on http://%s (static: %s)\n", addr, staticDir)
	return http.ListenAndServe(addr, mux)
}
