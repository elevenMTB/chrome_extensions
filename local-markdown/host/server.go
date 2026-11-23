package main

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"os/exec"
	"path/filepath"
	"sort"
	"strings"
	"sync"
)

const Version = "1"

const defaultChunk = 256 * 1024

var errConflict = errors.New("conflict")

type Request struct {
	ID     int             `json:"id"`
	Method string          `json:"method"`
	Params json.RawMessage `json:"params"`
}

type Response struct {
	ID     int    `json:"id"`
	OK     bool   `json:"ok"`
	Result any    `json:"result,omitempty"`
	Error  string `json:"error,omitempty"`
}

type Params struct {
	Target   string `json:"target"`
	Root     string `json:"root"`
	Path     string `json:"path"`
	Offset   int64  `json:"offset"`
	Limit    int    `json:"limit"`
	BaseHash string `json:"baseHash"`
	Data     string `json:"data"`
}

type StatResult struct {
	Type    string `json:"type"`
	Size    int64  `json:"size"`
	MtimeMs int64  `json:"mtimeMs"`
}

type Entry struct {
	Name    string `json:"name"`
	Type    string `json:"type"`
	Size    int64  `json:"size"`
	MtimeMs int64  `json:"mtimeMs"`
}

type ReadResult struct {
	Data    string `json:"data"`
	EOF     bool   `json:"eof"`
	Size    int64  `json:"size"`
	MtimeMs int64  `json:"mtimeMs"`
}

type WriteResult struct {
	Hash    string `json:"hash"`
	Size    int64  `json:"size"`
	MtimeMs int64  `json:"mtimeMs"`
}

type Server struct {
	mu        sync.Mutex
	homes     map[string]string // ssh alias -> 远端 HOME
	platforms map[string]string // ssh alias -> goos/goarch
	prepared  map[string]bool
}

func NewServer() *Server {
	return &Server{
		homes:     map[string]string{},
		platforms: map[string]string{},
		prepared:  map[string]bool{},
	}
}

func (s *Server) Handle(raw []byte) []byte {
	var req Request
	if err := json.Unmarshal(raw, &req); err != nil {
		return mustJSON(Response{OK: false, Error: "bad request: " + err.Error()})
	}
	resp := Response{ID: req.ID}
	result, err := s.dispatch(req)
	if err != nil {
		resp.OK = false
		resp.Error = err.Error()
		if result != nil {
			resp.Result = result
		}
	} else {
		resp.OK = true
		resp.Result = result
	}
	return mustJSON(resp)
}

func (s *Server) dispatch(req Request) (any, error) {
	var p Params
	if len(req.Params) > 0 {
		if err := json.Unmarshal(req.Params, &p); err != nil {
			return nil, fmt.Errorf("bad params: %w", err)
		}
	}

	switch req.Method {
	case "ping":
		return map[string]any{"version": Version, "platform": "host"}, nil
	case "sshHosts":
		return sshHosts(), nil
	case "browse":
		return s.browse(p.Target, p.Path)
	case "prepare":
		return s.prepare(p.Target)
	}

	if p.Target == "" {
		return nil, errors.New("missing target")
	}

	if req.Method == "list" || req.Method == "stat" || req.Method == "read" || req.Method == "write" {
		if p.Target == "local" {
			home, _ := os.UserHomeDir()
			abs, err := resolve(p.Root, p.Path, home)
			if err != nil {
				return nil, err
			}
			switch req.Method {
			case "list":
				return localList(abs)
			case "stat":
				return localStat(abs)
			case "read":
				return localRead(abs, p.Offset, p.Limit)
			case "write":
				data, err := base64.StdEncoding.DecodeString(p.Data)
				if err != nil {
					return nil, errors.New("bad data")
				}
				return localWrite(abs, data, p.BaseHash)
			}
		}
		alias, err := sshAlias(p.Target)
		if err != nil {
			return nil, err
		}
		s.mu.Lock()
		ready := s.prepared[alias]
		home := s.homes[alias]
		s.mu.Unlock()
		if !ready {
			if _, err := s.prepare(p.Target); err != nil {
				return nil, err
			}
			s.mu.Lock()
			home = s.homes[alias]
			s.mu.Unlock()
		}
		abs, err := resolve(p.Root, p.Path, home)
		if err != nil {
			return nil, err
		}
		return s.sshOp(alias, req.Method, abs, p)
	}

	return nil, fmt.Errorf("unknown method: %s", req.Method)
}

func resolve(root, rel, home string) (string, error) {
	if root == "" {
		return "", errors.New("missing root")
	}
	root = expandTilde(root, home)
	rel = strings.TrimPrefix(rel, "/")
	full := filepath.Join(root, filepath.Clean("/"+rel))
	rootClean := filepath.Clean(root)
	if rootClean == string(os.PathSeparator) {
		return full, nil
	}
	if full != rootClean && !strings.HasPrefix(full, rootClean+string(os.PathSeparator)) {
		return "", errors.New("path escapes root")
	}
	return full, nil
}

func expandTilde(p, home string) string {
	if home == "" {
		return p
	}
	if p == "~" {
		return home
	}
	if strings.HasPrefix(p, "~/") {
		return home + p[1:]
	}
	return p
}

// browse 供目录选择器使用：不做根目录约束，但只返回子目录。
func (s *Server) browse(target, path string) (any, error) {
	if target == "" || target == "local" {
		home, _ := os.UserHomeDir()
		abs := expandTilde(path, home)
		if abs == "" {
			abs = home
		}
		entries, err := localList(abs)
		if err != nil {
			return nil, err
		}
		return map[string]any{
			"path":    abs,
			"home":    home,
			"parent":  filepath.Dir(abs),
			"entries": dirsOnly(entries),
		}, nil
	}

	alias, err := sshAlias(target)
	if err != nil {
		return nil, err
	}
	s.mu.Lock()
	ready := s.prepared[alias]
	home := s.homes[alias]
	s.mu.Unlock()
	if !ready {
		if _, err := s.prepare(target); err != nil {
			return nil, err
		}
		s.mu.Lock()
		home = s.homes[alias]
		s.mu.Unlock()
	}
	abs := expandTilde(path, home)
	if abs == "" {
		abs = home
	}
	if !strings.HasPrefix(abs, "/") {
		return nil, errors.New("browse 只接受绝对路径")
	}
	entries, err := s.sshOp(alias, "list", abs, Params{})
	if err != nil {
		return nil, err
	}
	list, _ := entries.([]Entry)
	parent := abs
	if i := strings.LastIndex(strings.TrimSuffix(abs, "/"), "/"); i > 0 {
		parent = abs[:i]
	}
	return map[string]any{
		"path":    abs,
		"home":    home,
		"parent":  parent,
		"entries": dirsOnly(list),
	}, nil
}

func dirsOnly(in []Entry) []Entry {
	out := make([]Entry, 0, len(in))
	for _, e := range in {
		if e.Type == "dir" {
			out = append(out, e)
		}
	}
	return out
}

func sshAlias(target string) (string, error) {
	if !strings.HasPrefix(target, "ssh:") {
		return "", fmt.Errorf("bad target: %s", target)
	}
	alias := strings.TrimPrefix(target, "ssh:")
	if alias == "" || strings.ContainsAny(alias, " \t\n") {
		return "", errors.New("bad ssh alias")
	}
	return alias, nil
}

func mustJSON(v any) []byte {
	b, err := json.Marshal(v)
	if err != nil {
		return []byte(`{"ok":false,"error":"marshal"}`)
	}
	return b
}

// sshHosts 解析 ~/.ssh/config 中的 Host 别名，用于前端下拉选择。
func sshHosts() []string {
	home, err := os.UserHomeDir()
	if err != nil {
		return []string{}
	}
	b, err := os.ReadFile(filepath.Join(home, ".ssh", "config"))
	if err != nil {
		return []string{}
	}
	seen := map[string]bool{}
	var out []string
	for _, line := range strings.Split(string(b), "\n") {
		line = strings.TrimSpace(line)
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		fields := strings.Fields(line)
		if len(fields) < 2 || !strings.EqualFold(fields[0], "host") {
			continue
		}
		for _, h := range fields[1:] {
			if strings.ContainsAny(h, "*?!") || seen[h] {
				continue
			}
			seen[h] = true
			out = append(out, h)
		}
	}
	sort.Strings(out)
	return out
}

// runSSH 执行一条远端命令，args 会逐个做 shell 转义。
func runSSH(alias string, stdin []byte, args ...string) ([]byte, error) {
	home, _ := os.UserHomeDir()
	sock := filepath.Join(home, ".ssh", fmt.Sprintf("lmd-%x", fnv1a(alias)))
	sshArgs := []string{
		"-o", "BatchMode=yes",
		"-o", "ConnectTimeout=15",
		"-o", "ControlMaster=auto",
		"-o", "ControlPath=" + sock,
		"-o", "ControlPersist=300",
		"-o", "ServerAliveInterval=30",
		alias,
	}
	quoted := make([]string, 0, len(args))
	for _, a := range args {
		quoted = append(quoted, shq(a))
	}
	sshArgs = append(sshArgs, strings.Join(quoted, " "))

	cmd := exec.Command("ssh", sshArgs...)
	if stdin != nil {
		cmd.Stdin = strings.NewReader(string(stdin))
	}
	var stderr strings.Builder
	cmd.Stderr = &stderr
	out, err := cmd.Output()
	if err != nil {
		msg := strings.TrimSpace(stderr.String())
		if msg == "" {
			msg = err.Error()
		}
		return nil, fmt.Errorf("ssh %s: %s", alias, msg)
	}
	return out, nil
}

func shq(s string) string {
	return "'" + strings.ReplaceAll(s, "'", `'\''`) + "'"
}

func fnv1a(s string) uint32 {
	var h uint32 = 2166136261
	for i := 0; i < len(s); i++ {
		h ^= uint32(s[i])
		h *= 16777619
	}
	return h
}
