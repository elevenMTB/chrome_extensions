package main

import (
	"crypto/rand"
	"encoding/base64"
	"encoding/hex"
	"os"
	"os/exec"
	"sync"
	"syscall"
	"time"

	"github.com/creack/pty"
)

const (
	ringCap      = 256 << 10
	ackHighWater = 1 << 20
	chunkSize    = 32 << 10
)

// Session owns one PTY (and therefore one shell or one ssh client). It keeps
// running when the browser tab or the native messaging bridge disappears.
type Session struct {
	sid     string
	kind    string
	title   string
	created int64
	ptmx    *os.File
	cmd     *exec.Cmd

	mu       sync.Mutex
	cond     *sync.Cond
	attached *Client
	ring     []byte
	unacked  int64
	closed   bool

	onClose   func(string)
	closeOnce sync.Once
}

func newSession(kind, title string, ptmx *os.File, cmd *exec.Cmd, onClose func(string)) *Session {
	s := &Session{
		sid:     newID(),
		kind:    kind,
		title:   title,
		created: time.Now().UnixNano(),
		ptmx:    ptmx,
		cmd:     cmd,
		onClose: onClose,
	}
	s.cond = sync.NewCond(&s.mu)
	return s
}

func (s *Session) start() {
	go s.readLoop()
	go s.waitLoop()
}

func newID() string {
	var b [8]byte
	if _, err := rand.Read(b[:]); err != nil {
		return time.Now().Format("150405.000000")
	}
	return hex.EncodeToString(b[:])
}

func (s *Session) info() SessionInfo {
	s.mu.Lock()
	defer s.mu.Unlock()
	return SessionInfo{SID: s.sid, Kind: s.kind, Title: s.title, Alive: !s.closed}
}

func (s *Session) attach(c *Client, replay bool) {
	s.mu.Lock()
	defer s.mu.Unlock()

	if s.closed {
		return
	}
	s.attached = c
	s.unacked = 0

	if replay && len(s.ring) > 0 {
		data := make([]byte, len(s.ring))
		copy(data, s.ring)
		for len(data) > 0 {
			n := len(data)
			if n > chunkSize {
				n = chunkSize
			}
			c.send(Message{Type: "data", SID: s.sid, B64: base64.StdEncoding.EncodeToString(data[:n])})
			data = data[n:]
		}
	}
	s.cond.Broadcast()
}

func (s *Session) detach(c *Client) {
	s.mu.Lock()
	if s.attached == c {
		s.attached = nil
		s.unacked = 0
		s.cond.Broadcast()
	}
	s.mu.Unlock()
}

func (s *Session) readLoop() {
	buf := make([]byte, chunkSize)
	for {
		s.mu.Lock()
		for !s.closed && s.attached != nil && s.unacked > ackHighWater {
			s.cond.Wait()
		}
		closed := s.closed
		s.mu.Unlock()
		if closed {
			return
		}

		n, err := s.ptmx.Read(buf)
		if n > 0 {
			s.mu.Lock()
			s.ring = appendRing(s.ring, buf[:n])
			if s.attached != nil {
				s.attached.send(Message{
					Type: "data",
					SID:  s.sid,
					B64:  base64.StdEncoding.EncodeToString(buf[:n]),
				})
				s.unacked += int64(n)
			}
			s.mu.Unlock()
		}
		if err != nil {
			return
		}
	}
}

func appendRing(ring, data []byte) []byte {
	ring = append(ring, data...)
	if len(ring) > ringCap {
		trimmed := make([]byte, ringCap)
		copy(trimmed, ring[len(ring)-ringCap:])
		ring = trimmed
	}
	return ring
}

func (s *Session) writeInput(b64 string) {
	body, err := base64.StdEncoding.DecodeString(b64)
	if err != nil || len(body) == 0 {
		return
	}
	s.mu.Lock()
	closed := s.closed
	s.mu.Unlock()
	if closed {
		return
	}
	_, _ = s.ptmx.Write(body)
}

func (s *Session) resize(cols, rows uint16) {
	if cols == 0 || rows == 0 {
		return
	}
	_ = pty.Setsize(s.ptmx, &pty.Winsize{Cols: cols, Rows: rows})
}

func (s *Session) ack(n int64) {
	if n <= 0 {
		return
	}
	s.mu.Lock()
	s.unacked -= n
	if s.unacked < 0 {
		s.unacked = 0
	}
	s.cond.Broadcast()
	s.mu.Unlock()
}

func (s *Session) kill() {
	s.closeOnce.Do(func() {
		s.mu.Lock()
		if s.closed {
			s.mu.Unlock()
			return
		}
		s.closed = true
		s.cond.Broadcast()
		s.mu.Unlock()

		if s.cmd.Process == nil {
			return
		}
		pid := s.cmd.Process.Pid
		_ = syscall.Kill(-pid, syscall.SIGHUP)
		_ = s.ptmx.Close()
		go func() {
			time.Sleep(500 * time.Millisecond)
			_ = syscall.Kill(-pid, syscall.SIGKILL)
		}()
	})
}

func (s *Session) waitLoop() {
	err := s.cmd.Wait()
	code := 0
	if exitErr, ok := err.(*exec.ExitError); ok {
		code = exitErr.ExitCode()
	} else if err != nil {
		code = -1
	}

	s.mu.Lock()
	s.closed = true
	attached := s.attached
	s.cond.Broadcast()
	s.mu.Unlock()

	if attached != nil {
		attached.send(Message{Type: "exit", SID: s.sid, Code: code})
	}
	_ = s.ptmx.Close()
	if s.onClose != nil {
		s.onClose(s.sid)
	}
}
