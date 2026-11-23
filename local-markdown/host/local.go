package main

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"errors"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strings"
)

var skipNames = map[string]bool{
	".git":         true,
	"node_modules": true,
	".DS_Store":    true,
}

func localStat(abs string) (StatResult, error) {
	fi, err := os.Stat(abs)
	if err != nil {
		return StatResult{}, err
	}
	t := "file"
	if fi.IsDir() {
		t = "dir"
	}
	return StatResult{Type: t, Size: fi.Size(), MtimeMs: fi.ModTime().UnixMilli()}, nil
}

func localList(abs string) ([]Entry, error) {
	items, err := os.ReadDir(abs)
	if err != nil {
		return nil, err
	}
	out := make([]Entry, 0, len(items))
	for _, it := range items {
		if skipNames[it.Name()] || strings.HasPrefix(it.Name(), ".") {
			continue
		}
		info, err := it.Info()
		if err != nil {
			continue
		}
		t := "file"
		if it.IsDir() {
			t = "dir"
		}
		out = append(out, Entry{Name: it.Name(), Type: t, Size: info.Size(), MtimeMs: info.ModTime().UnixMilli()})
	}
	sort.Slice(out, func(i, j int) bool {
		if out[i].Type != out[j].Type {
			return out[i].Type == "dir"
		}
		return strings.ToLower(out[i].Name) < strings.ToLower(out[j].Name)
	})
	return out, nil
}

func localRead(abs string, offset int64, limit int) (ReadResult, error) {
	if limit <= 0 || limit > defaultChunk {
		limit = defaultChunk
	}
	f, err := os.Open(abs)
	if err != nil {
		return ReadResult{}, err
	}
	defer f.Close()
	fi, err := f.Stat()
	if err != nil {
		return ReadResult{}, err
	}
	if offset < 0 {
		offset = 0
	}
	if offset > fi.Size() {
		offset = fi.Size()
	}
	if _, err := f.Seek(offset, io.SeekStart); err != nil {
		return ReadResult{}, err
	}
	buf := make([]byte, limit)
	n, err := io.ReadFull(f, buf)
	if err != nil && !errors.Is(err, io.ErrUnexpectedEOF) && !errors.Is(err, io.EOF) {
		return ReadResult{}, err
	}
	buf = buf[:n]
	return ReadResult{
		Data:    base64.StdEncoding.EncodeToString(buf),
		EOF:     offset+int64(n) >= fi.Size(),
		Size:    fi.Size(),
		MtimeMs: fi.ModTime().UnixMilli(),
	}, nil
}

func localWrite(abs string, data []byte, baseHash string) (WriteResult, error) {
	if baseHash != "" {
		cur, err := os.ReadFile(abs)
		if err == nil {
			sum := sha256.Sum256(cur)
			if hex.EncodeToString(sum[:]) != baseHash {
				return WriteResult{Hash: hex.EncodeToString(sum[:])}, errConflict
			}
		} else if !os.IsNotExist(err) {
			return WriteResult{}, err
		} else if baseHash != "missing" {
			return WriteResult{Hash: ""}, errConflict
		}
	}
	if err := os.MkdirAll(filepath.Dir(abs), 0o755); err != nil {
		return WriteResult{}, err
	}
	tmp := abs + ".lmd-tmp"
	f, err := os.OpenFile(tmp, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o644)
	if err != nil {
		return WriteResult{}, err
	}
	if _, err := f.Write(data); err != nil {
		f.Close()
		os.Remove(tmp)
		return WriteResult{}, err
	}
	if err := f.Sync(); err != nil {
		f.Close()
		os.Remove(tmp)
		return WriteResult{}, err
	}
	f.Close()
	if err := os.Rename(tmp, abs); err != nil {
		os.Remove(tmp)
		return WriteResult{}, err
	}
	fi, err := os.Stat(abs)
	if err != nil {
		return WriteResult{}, err
	}
	sum := sha256.Sum256(data)
	return WriteResult{
		Hash:    hex.EncodeToString(sum[:]),
		Size:    int64(len(data)),
		MtimeMs: fi.ModTime().UnixMilli(),
	}, nil
}
