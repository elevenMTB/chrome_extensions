// local-markdown agent：跑在目标机器上的极简文件读写器。
// 每次调用一个进程，结果以一行 JSON 输出，不常驻、不开端口。
package main

import (
	"crypto/sha256"
	"encoding/base64"
	"encoding/hex"
	"encoding/json"
	"errors"
	"io"
	"os"
	"path/filepath"
	"sort"
	"strconv"
	"strings"
)

const Version = "1"

type Entry struct {
	Name    string `json:"name"`
	Type    string `json:"type"`
	Size    int64  `json:"size"`
	MtimeMs int64  `json:"mtimeMs"`
}

var skipNames = map[string]bool{
	".git":         true,
	"node_modules": true,
	".DS_Store":    true,
}

func main() {
	if len(os.Args) < 2 {
		emit(map[string]any{"ok": false, "error": "usage"})
		return
	}
	switch os.Args[1] {
	case "version":
		emit(map[string]any{"ok": true, "version": Version})
	case "stat":
		doStat(arg(2))
	case "read":
		off, _ := strconv.ParseInt(arg(3), 10, 64)
		limit, _ := strconv.Atoi(arg(4))
		doRead(arg(2), off, limit)
	case "write":
		doWrite(arg(2), arg(3))
	case "list":
		doList(arg(2))
	default:
		emit(map[string]any{"ok": false, "error": "unknown command"})
	}
}

func arg(i int) string {
	if i < len(os.Args) {
		return os.Args[i]
	}
	return ""
}

func emit(v any) {
	b, err := json.Marshal(v)
	if err != nil {
		os.Stdout.WriteString(`{"ok":false,"error":"marshal"}`)
		return
	}
	os.Stdout.Write(b)
	os.Stdout.WriteString("\n")
}

func doStat(p string) {
	fi, err := os.Stat(p)
	if err != nil {
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	t := "file"
	if fi.IsDir() {
		t = "dir"
	}
	emit(map[string]any{"ok": true, "type": t, "size": fi.Size(), "mtimeMs": fi.ModTime().UnixMilli()})
}

func doList(dir string) {
	items, err := os.ReadDir(dir)
	if err != nil {
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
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
	emit(map[string]any{"ok": true, "entries": out})
}

func doRead(p string, offset int64, limit int) {
	if limit <= 0 || limit > 256*1024 {
		limit = 256 * 1024
	}
	f, err := os.Open(p)
	if err != nil {
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	defer f.Close()
	fi, err := f.Stat()
	if err != nil {
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	if offset < 0 {
		offset = 0
	}
	if offset > fi.Size() {
		offset = fi.Size()
	}
	if _, err := f.Seek(offset, io.SeekStart); err != nil {
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	buf := make([]byte, limit)
	n, err := io.ReadFull(f, buf)
	if err != nil && !errors.Is(err, io.ErrUnexpectedEOF) && !errors.Is(err, io.EOF) {
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	buf = buf[:n]
	emit(map[string]any{
		"ok":      true,
		"data":    base64.StdEncoding.EncodeToString(buf),
		"eof":     offset+int64(n) >= fi.Size(),
		"size":    fi.Size(),
		"mtimeMs": fi.ModTime().UnixMilli(),
	})
}

func doWrite(p, baseHash string) {
	data, err := io.ReadAll(os.Stdin)
	if err != nil {
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	if baseHash != "" {
		cur, err := os.ReadFile(p)
		if err == nil {
			sum := sha256.Sum256(cur)
			if hex.EncodeToString(sum[:]) != baseHash {
				emit(map[string]any{"ok": false, "error": "conflict", "hash": hex.EncodeToString(sum[:])})
				return
			}
		} else if !os.IsNotExist(err) {
			emit(map[string]any{"ok": false, "error": err.Error()})
			return
		} else if baseHash != "missing" {
			emit(map[string]any{"ok": false, "error": "conflict", "hash": ""})
			return
		}
	}
	if err := os.MkdirAll(filepath.Dir(p), 0o755); err != nil {
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	tmp := p + ".lmd-tmp"
	f, err := os.OpenFile(tmp, os.O_CREATE|os.O_TRUNC|os.O_WRONLY, 0o644)
	if err != nil {
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	if _, err := f.Write(data); err != nil {
		f.Close()
		os.Remove(tmp)
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	if err := f.Sync(); err != nil {
		f.Close()
		os.Remove(tmp)
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	f.Close()
	if err := os.Rename(tmp, p); err != nil {
		os.Remove(tmp)
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	fi, err := os.Stat(p)
	if err != nil {
		emit(map[string]any{"ok": false, "error": err.Error()})
		return
	}
	sum := sha256.Sum256(data)
	emit(map[string]any{
		"ok":      true,
		"hash":    hex.EncodeToString(sum[:]),
		"size":    len(data),
		"mtimeMs": fi.ModTime().UnixMilli(),
	})
}
