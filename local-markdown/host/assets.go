package main

import (
	"bytes"
	"compress/gzip"
	"embed"
	"io"
)

// agent 二进制由 scripts/build.sh 交叉编译并 gzip 后放进 agents/ 再嵌入。
//
//go:embed agents/*.gz
var agentFS embed.FS

func agentBinary(goos, goarch string) ([]byte, error) {
	raw, err := agentFS.ReadFile("agents/agent-" + goos + "-" + goarch + ".gz")
	if err != nil {
		return nil, err
	}
	zr, err := gzip.NewReader(bytes.NewReader(raw))
	if err != nil {
		return nil, err
	}
	defer zr.Close()
	return io.ReadAll(zr)
}
