package main

import (
	"bufio"
	"encoding/base64"
	"encoding/binary"
	"encoding/json"
	"fmt"
	"io"
	"os"
	"sync"
	"time"
)

// Chrome 对 host→扩展 的单条消息限制为 1MB，超出部分在这里拆帧。
const maxFrame = 700 * 1024

func RunNative(s *Server) {
	in := bufio.NewReaderSize(os.Stdin, 1<<20)
	out := os.Stdout
	var mu sync.Mutex

	for {
		var l uint32
		if err := binary.Read(in, binary.LittleEndian, &l); err != nil {
			return
		}
		if l == 0 || l > 64*1024*1024 {
			return
		}
		buf := make([]byte, l)
		if _, err := io.ReadFull(in, buf); err != nil {
			return
		}
		go func(msg []byte) {
			payload := s.Handle(msg)
			mu.Lock()
			defer mu.Unlock()
			if err := writeFrames(out, payload); err != nil {
				os.Exit(0)
			}
		}(buf)
	}
}

func writeFrames(w io.Writer, payload []byte) error {
	if len(payload) <= maxFrame {
		return writeOne(w, payload)
	}
	enc := base64.StdEncoding.EncodeToString(payload)
	total := (len(enc) + maxFrame - 1) / maxFrame
	id := fmt.Sprintf("%x", time.Now().UnixNano())
	for i := 0; i < total; i++ {
		end := (i + 1) * maxFrame
		if end > len(enc) {
			end = len(enc)
		}
		frame, _ := json.Marshal(map[string]any{
			"__chunk": map[string]any{"id": id, "seq": i, "total": total},
			"d":       enc[i*maxFrame : end],
		})
		if err := writeOne(w, frame); err != nil {
			return err
		}
	}
	return nil
}

func writeOne(w io.Writer, b []byte) error {
	var hdr [4]byte
	binary.LittleEndian.PutUint32(hdr[:], uint32(len(b)))
	if _, err := w.Write(hdr[:]); err != nil {
		return err
	}
	_, err := w.Write(b)
	return err
}
