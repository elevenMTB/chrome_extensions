package main

import (
	"bufio"
	"encoding/binary"
	"fmt"
	"io"
	"net"
	"os"
	"os/exec"
	"syscall"
	"time"
)

const maxNMMessage = 1 << 20

// runHost is the native messaging host process. It is started by the browser,
// speaks the 4-byte little-endian length + JSON protocol on stdin/stdout, and
// forwards everything to the long-lived daemon over a unix socket.
func runHost() {
	conn, err := ensureDaemon()
	if err != nil {
		fmt.Fprintln(os.Stderr, "term-agent host:", err)
		os.Exit(1)
	}
	defer conn.Close()

	// daemon -> browser
	go func() {
		r := bufio.NewReaderSize(conn, 1<<20)
		for {
			line, err := r.ReadBytes('\n')
			if len(line) > 0 {
				body := line
				if body[len(body)-1] == '\n' {
					body = body[:len(body)-1]
				}
				if len(body) > 0 {
					if werr := writeNM(os.Stdout, body); werr != nil {
						os.Exit(0)
					}
				}
			}
			if err != nil {
				os.Exit(0)
			}
		}
	}()

	// browser -> daemon
	r := bufio.NewReaderSize(os.Stdin, 1<<20)
	for {
		body, err := readNM(r)
		if err != nil {
			return
		}
		if _, err := conn.Write(append(body, '\n')); err != nil {
			return
		}
	}
}

func readNM(r io.Reader) ([]byte, error) {
	var hdr [4]byte
	if _, err := io.ReadFull(r, hdr[:]); err != nil {
		return nil, err
	}
	n := binary.LittleEndian.Uint32(hdr[:])
	if n == 0 || n > maxNMMessage {
		return nil, fmt.Errorf("invalid native message size %d", n)
	}
	body := make([]byte, n)
	if _, err := io.ReadFull(r, body); err != nil {
		return nil, err
	}
	return body, nil
}

func writeNM(w io.Writer, body []byte) error {
	if len(body) > maxNMMessage {
		return fmt.Errorf("native message too large: %d", len(body))
	}
	var hdr [4]byte
	binary.LittleEndian.PutUint32(hdr[:], uint32(len(body)))
	if _, err := w.Write(hdr[:]); err != nil {
		return err
	}
	_, err := w.Write(body)
	return err
}

func ensureDaemon() (net.Conn, error) {
	sock := socketPath()
	if c, err := net.Dial("unix", sock); err == nil {
		return c, nil
	}

	if err := os.MkdirAll(supportDir(), 0o700); err != nil {
		return nil, err
	}

	exe, err := os.Executable()
	if err != nil {
		return nil, err
	}

	logFile, err := os.OpenFile(logPath(), os.O_CREATE|os.O_APPEND|os.O_WRONLY, 0o600)
	if err != nil {
		return nil, err
	}
	defer logFile.Close()

	cmd := exec.Command(exe, "daemon")
	cmd.Stdout = logFile
	cmd.Stderr = logFile
	cmd.Env = daemonEnv()
	cmd.SysProcAttr = &syscall.SysProcAttr{Setsid: true}

	if err := cmd.Start(); err != nil {
		return nil, err
	}
	_ = cmd.Process.Release()

	for i := 0; i < 50; i++ {
		time.Sleep(100 * time.Millisecond)
		if c, err := net.Dial("unix", sock); err == nil {
			return c, nil
		}
	}
	return nil, fmt.Errorf("daemon did not start, see %s", logPath())
}

func daemonEnv() []string {
	env := os.Environ()
	if os.Getenv("HOME") == "" {
		if home, err := os.UserHomeDir(); err == nil {
			env = append(env, "HOME="+home)
		}
	}
	if os.Getenv("PATH") == "" {
		env = append(env, "PATH=/usr/bin:/bin:/usr/sbin:/sbin:/usr/local/bin:/opt/homebrew/bin")
	}
	return env
}
