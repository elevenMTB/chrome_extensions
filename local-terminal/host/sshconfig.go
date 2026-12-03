package main

import (
	"bufio"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

type HostInfo struct {
	Alias  string `json:"alias"`
	Target string `json:"target,omitempty"`
}

// sshHostList returns concrete Host aliases from ~/.ssh/config, following
// Include directives. Wildcard and negated patterns are skipped because they
// are not selectable targets.
func sshHostList(allowed []string) []HostInfo {
	home, _ := os.UserHomeDir()
	base := filepath.Join(home, ".ssh")
	entries := make(map[string]string)
	parseSSHFile(filepath.Join(base, "config"), base, entries, make(map[string]bool), 0)

	hosts := make([]HostInfo, 0, len(entries))
	if len(allowed) == 0 {
		for alias, target := range entries {
			hosts = append(hosts, HostInfo{Alias: alias, Target: target})
		}
	} else {
		for _, alias := range allowed {
			hosts = append(hosts, HostInfo{Alias: alias, Target: entries[alias]})
		}
	}

	sort.Slice(hosts, func(i, j int) bool { return hosts[i].Alias < hosts[j].Alias })
	return hosts
}

func parseSSHFile(path, base string, entries map[string]string, visited map[string]bool, depth int) {
	if depth > 5 {
		return
	}
	abs, err := filepath.Abs(path)
	if err != nil || visited[abs] {
		return
	}
	visited[abs] = true

	f, err := os.Open(abs)
	if err != nil {
		return
	}
	defer f.Close()

	var aliases []string
	hostName, user := "", ""
	inMatch := false

	flush := func() {
		target := hostName
		if user != "" && hostName != "" {
			target = user + "@" + hostName
		}
		for _, alias := range aliases {
			if _, exists := entries[alias]; !exists {
				entries[alias] = target
			}
		}
		aliases = nil
		hostName, user = "", ""
	}

	sc := bufio.NewScanner(f)
	for sc.Scan() {
		line := strings.TrimSpace(sc.Text())
		if i := strings.IndexByte(line, '#'); i >= 0 {
			line = strings.TrimSpace(line[:i])
		}
		if line == "" {
			continue
		}
		fields := strings.Fields(line)
		if len(fields) == 0 {
			continue
		}

		switch strings.ToLower(fields[0]) {
		case "host":
			flush()
			inMatch = false
			for _, pattern := range fields[1:] {
				if strings.ContainsAny(pattern, "*?!") {
					continue
				}
				aliases = append(aliases, pattern)
			}
		case "match":
			flush()
			inMatch = true
		case "hostname":
			if !inMatch && len(fields) >= 2 && hostName == "" {
				hostName = fields[1]
			}
		case "user":
			if !inMatch && len(fields) >= 2 && user == "" {
				user = fields[1]
			}
		case "include":
			for _, pattern := range fields[1:] {
				expanded := expandSSHPath(pattern, base)
				matches, _ := filepath.Glob(expanded)
				for _, match := range matches {
					parseSSHFile(match, base, entries, visited, depth+1)
				}
			}
		}
	}
	flush()
}

func expandSSHPath(path, base string) string {
	if strings.HasPrefix(path, "~/") {
		home, _ := os.UserHomeDir()
		return filepath.Join(home, path[2:])
	}
	if filepath.IsAbs(path) {
		return path
	}
	return filepath.Join(base, path)
}
