package main

import (
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"strings"
)

type agentResp struct {
	OK      bool    `json:"ok"`
	Error   string  `json:"error"`
	Type    string  `json:"type"`
	Size    int64   `json:"size"`
	MtimeMs int64   `json:"mtimeMs"`
	Data    string  `json:"data"`
	EOF     bool    `json:"eof"`
	Hash    string  `json:"hash"`
	Entries []Entry `json:"entries"`
}

type prepareResult struct {
	Version   string `json:"version"`
	Home      string `json:"home"`
	Platform  string `json:"platform"`
	AgentPath string `json:"agentPath"`
	FirstTime bool   `json:"firstTime"`
}

// prepare 确保远端已经放好对应平台的 agent，返回远端环境信息。
func (s *Server) prepare(target string) (prepareResult, error) {
	if target == "" || target == "local" {
		return prepareResult{Version: Version, Platform: "local"}, nil
	}
	alias, err := sshAlias(target)
	if err != nil {
		return prepareResult{}, err
	}

	s.mu.Lock()
	if s.prepared[alias] {
		home := s.homes[alias]
		s.mu.Unlock()
		return prepareResult{Version: Version, Home: home, Platform: s.platforms[alias], AgentPath: agentPathFor(home, s.platforms[alias])}, nil
	}
	s.mu.Unlock()

	out, err := runSSHRaw(alias, nil, `echo "$HOME"; uname -s; uname -m`)
	if err != nil {
		return prepareResult{}, err
	}
	lines := strings.Split(strings.TrimSpace(string(out)), "\n")
	if len(lines) < 3 {
		return prepareResult{}, fmt.Errorf("unexpected remote output: %q", strings.TrimSpace(string(out)))
	}
	home := strings.TrimSpace(lines[0])
	sys := strings.TrimSpace(lines[1])
	machine := strings.TrimSpace(lines[2])
	goos, goarch := mapPlatform(sys, machine)
	if goos == "" {
		return prepareResult{}, fmt.Errorf("unsupported platform: %s/%s", sys, machine)
	}
	platform := goos + "/" + goarch
	ap := agentPathFor(home, platform)

	check, err := runSSHRaw(alias, nil, fmt.Sprintf(`if [ -x %s ]; then %s version; else echo __MISSING__; fi`, shq(ap), shq(ap)))
	if err != nil {
		return prepareResult{}, err
	}
	first := strings.Contains(string(check), "__MISSING__")

	if first {
		bin, err := agentBinary(goos, goarch)
		if err != nil {
			return prepareResult{}, fmt.Errorf("no agent for %s: %w", platform, err)
		}
		script := fmt.Sprintf(`set -e; mkdir -p %s; cat > %s; chmod +x %s; mv -f %s %s; %s version`,
			shq(home+"/.cache/local-markdown"),
			shq(ap+".tmp"),
			shq(ap+".tmp"),
			shq(ap+".tmp"),
			shq(ap),
			shq(ap))
		if _, err := runSSHRaw(alias, bin, script); err != nil {
			return prepareResult{}, fmt.Errorf("upload agent: %w", err)
		}
	}

	s.mu.Lock()
	s.homes[alias] = home
	s.platforms[alias] = platform
	s.prepared[alias] = true
	s.mu.Unlock()

	return prepareResult{Version: Version, Home: home, Platform: platform, AgentPath: ap, FirstTime: first}, nil
}

func (s *Server) sshOp(alias, method, abs string, p Params) (any, error) {
	s.mu.Lock()
	ready := s.prepared[alias]
	ap := agentPathFor(s.homes[alias], s.platforms[alias])
	s.mu.Unlock()
	if !ready {
		if _, err := s.prepare("ssh:" + alias); err != nil {
			return nil, err
		}
		s.mu.Lock()
		ap = agentPathFor(s.homes[alias], s.platforms[alias])
		s.mu.Unlock()
	}

	var args []string
	var stdin []byte
	switch method {
	case "stat":
		args = []string{ap, "stat", abs}
	case "list":
		args = []string{ap, "list", abs}
	case "read":
		limit := p.Limit
		if limit <= 0 || limit > defaultChunk {
			limit = defaultChunk
		}
		args = []string{ap, "read", abs, fmt.Sprint(p.Offset), fmt.Sprint(limit)}
	case "write":
		data, err := base64.StdEncoding.DecodeString(p.Data)
		if err != nil {
			return nil, errors.New("bad data")
		}
		args = []string{ap, "write", abs, p.BaseHash}
		stdin = data
	}

	raw, err := runSSH(alias, stdin, args...)
	if err != nil {
		return nil, err
	}
	var ar agentResp
	if err := json.Unmarshal(raw, &ar); err != nil {
		return nil, fmt.Errorf("bad agent output: %s", truncate(string(raw), 200))
	}
	if !ar.OK {
		if ar.Error == "conflict" {
			return WriteResult{Hash: ar.Hash, Size: ar.Size, MtimeMs: ar.MtimeMs}, errConflict
		}
		return nil, errors.New(ar.Error)
	}

	switch method {
	case "stat":
		return StatResult{Type: ar.Type, Size: ar.Size, MtimeMs: ar.MtimeMs}, nil
	case "list":
		if ar.Entries == nil {
			ar.Entries = []Entry{}
		}
		return ar.Entries, nil
	case "read":
		return ReadResult{Data: ar.Data, EOF: ar.EOF, Size: ar.Size, MtimeMs: ar.MtimeMs}, nil
	case "write":
		return WriteResult{Hash: ar.Hash, Size: ar.Size, MtimeMs: ar.MtimeMs}, nil
	}
	return nil, errors.New("unhandled")
}

func runSSHRaw(alias string, stdin []byte, script string) ([]byte, error) {
	return runSSH(alias, stdin, "sh", "-c", script)
}

func agentPathFor(home, platform string) string {
	if home == "" || platform == "" || platform == "local" {
		return ""
	}
	parts := strings.Split(platform, "/")
	return home + "/.cache/local-markdown/agent-" + Version + "-" + parts[0] + "-" + parts[1]
}

func mapPlatform(sys, machine string) (string, string) {
	switch sys {
	case "Darwin":
		switch machine {
		case "arm64":
			return "darwin", "arm64"
		case "x86_64":
			return "darwin", "amd64"
		}
	case "Linux":
		switch machine {
		case "x86_64", "amd64":
			return "linux", "amd64"
		case "aarch64", "arm64":
			return "linux", "arm64"
		}
	}
	return "", ""
}

func truncate(s string, n int) string {
	if len(s) <= n {
		return s
	}
	return s[:n] + "..."
}
