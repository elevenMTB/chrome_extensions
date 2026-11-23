package main

import (
	"encoding/json"
	"os"
	"path/filepath"
)

func supportDir() string {
	home, err := os.UserHomeDir()
	if err != nil || home == "" {
		home = os.Getenv("HOME")
	}
	return filepath.Join(home, "Library", "Application Support", "TermAgent")
}

func socketPath() string {
	return filepath.Join(supportDir(), "agent.sock")
}

func logPath() string {
	return filepath.Join(supportDir(), "daemon.log")
}

type Config struct {
	// SSHHosts is an optional allowlist of ~/.ssh/config aliases.
	// An empty list allows any alias that only contains [A-Za-z0-9._-].
	SSHHosts []string `json:"sshHosts"`
}

func loadConfig() Config {
	b, err := os.ReadFile(filepath.Join(supportDir(), "config.json"))
	if err != nil {
		return Config{}
	}
	var c Config
	if err := json.Unmarshal(b, &c); err != nil {
		return Config{}
	}
	return c
}

func (c Config) sshAllowed(alias string) bool {
	if len(c.SSHHosts) == 0 {
		return true
	}
	for _, h := range c.SSHHosts {
		if h == alias {
			return true
		}
	}
	return false
}
