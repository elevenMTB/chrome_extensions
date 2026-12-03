package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"net"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"runtime"
	"sort"
	"strings"
	"sync"

	"github.com/creack/pty"
)

const maxLine = 4 << 20

type Daemon struct {
	mu       sync.Mutex
	sessions map[string]*Session
}

func runDaemon() {
	dir := supportDir()
	if err := os.MkdirAll(dir, 0o700); err != nil {
		fatal(err)
	}
	_ = os.Chmod(dir, 0o700)

	sock := socketPath()
	if _, err := os.Stat(sock); err == nil {
		if c, err := net.Dial("unix", sock); err == nil {
			// Another daemon is already serving this user.
			c.Close()
			return
		}
		_ = os.Remove(sock)
	}

	ln, err := net.Listen("unix", sock)
	if err != nil {
		fatal(err)
	}
	_ = os.Chmod(sock, 0o600)

	d := &Daemon{sessions: make(map[string]*Session)}
	for {
		conn, err := ln.Accept()
		if err != nil {
			continue
		}
		go d.serve(conn)
	}
}

func fatal(err error) {
	fmt.Fprintln(os.Stderr, "term-agent daemon:", err)
	os.Exit(1)
}

func (d *Daemon) serve(conn net.Conn) {
	if !sameUser(conn) {
		conn.Close()
		return
	}

	cl := newClient(conn)
	go cl.writeLoop()
	defer func() {
		d.detachClient(cl)
		cl.close()
	}()

	sc := bufio.NewScanner(conn)
	sc.Buffer(make([]byte, 0, 64<<10), maxLine)
	for sc.Scan() {
		var m Message
		if err := json.Unmarshal(sc.Bytes(), &m); err != nil {
			continue
		}
		d.handle(cl, m)
	}
}

func (d *Daemon) handle(c *Client, m Message) {
	switch m.Type {
	case "list":
		d.mu.Lock()
		infos := make([]SessionInfo, 0, len(d.sessions))
		ordered := make([]*Session, 0, len(d.sessions))
		for _, s := range d.sessions {
			ordered = append(ordered, s)
		}
		d.mu.Unlock()
		sort.Slice(ordered, func(i, j int) bool { return ordered[i].created < ordered[j].created })
		for _, s := range ordered {
			infos = append(infos, s.info())
		}
		c.send(Message{Type: "sessions", Sessions: infos})

	case "hosts":
		c.send(Message{Type: "hosts", Hosts: sshHostList(loadConfig().SSHHosts)})

	case "create":
		s, err := d.create(m)
		if err != nil {
			c.send(Message{Type: "error", Error: err.Error()})
			return
		}
		c.send(Message{Type: "created", SID: s.sid, Kind: s.kind, Title: s.title})

	case "attach":
		if s := d.get(m.SID); s != nil {
			s.attach(c, m.Replay)
		}

	case "detach":
		if s := d.get(m.SID); s != nil {
			s.detach(c)
		}

	case "input":
		if s := d.get(m.SID); s != nil {
			s.writeInput(m.B64)
		}

	case "resize":
		if s := d.get(m.SID); s != nil {
			s.resize(m.Cols, m.Rows)
		}

	case "ack":
		if s := d.get(m.SID); s != nil {
			s.ack(m.Bytes)
		}

	case "close":
		if s := d.get(m.SID); s != nil {
			s.kill()
		}
	}
}

func (d *Daemon) get(sid string) *Session {
	d.mu.Lock()
	defer d.mu.Unlock()
	return d.sessions[sid]
}

func (d *Daemon) detachClient(c *Client) {
	d.mu.Lock()
	sessions := make([]*Session, 0, len(d.sessions))
	for _, s := range d.sessions {
		sessions = append(sessions, s)
	}
	d.mu.Unlock()

	for _, s := range sessions {
		s.detach(c)
	}
}

func (d *Daemon) create(m Message) (*Session, error) {
	cols, rows := m.Cols, m.Rows
	if cols == 0 {
		cols = 120
	}
	if rows == 0 {
		rows = 30
	}

	var cmd *exec.Cmd
	var kind, title string

	switch m.Kind {
	case "", "local":
		kind = "local"
		shell := loginShell()
		title = "本地 · " + filepath.Base(shell)
		cmd = exec.Command(shell, "-l")

	case "ssh":
		kind = "ssh"
		alias := strings.TrimSpace(m.Alias)
		if !validAlias(alias) {
			return nil, fmt.Errorf("非法的 SSH 别名")
		}
		if !loadConfig().sshAllowed(alias) {
			return nil, fmt.Errorf("SSH 主机 %q 不在白名单中", alias)
		}
		title = "SSH · " + alias
		cmd = exec.Command(sshBinary(), "-tt", alias)

	default:
		return nil, fmt.Errorf("未知的会话类型 %q", m.Kind)
	}

	home := os.Getenv("HOME")
	if home == "" {
		home = "/"
	}
	cmd.Dir = home
	cmd.Env = append(os.Environ(), "TERM=xterm-256color")

	ptmx, err := pty.StartWithSize(cmd, &pty.Winsize{Cols: cols, Rows: rows})
	if err != nil {
		return nil, err
	}

	s := newSession(kind, title, ptmx, cmd, func(sid string) {
		d.mu.Lock()
		delete(d.sessions, sid)
		d.mu.Unlock()
	})

	d.mu.Lock()
	d.sessions[s.sid] = s
	d.mu.Unlock()

	s.start()
	return s, nil
}

var aliasRe = regexp.MustCompile(`^[A-Za-z0-9_][A-Za-z0-9._-]{0,63}$`)

func validAlias(alias string) bool {
	return aliasRe.MatchString(alias)
}

func loginShell() string {
	sh := os.Getenv("SHELL")
	if sh != "" {
		if _, err := os.Stat(sh); err == nil {
			return sh
		}
	}
	if runtime.GOOS == "darwin" {
		return "/bin/zsh"
	}
	return "/bin/bash"
}

func sshBinary() string {
	if p, err := exec.LookPath("ssh"); err == nil {
		return p
	}
	return "/usr/bin/ssh"
}
