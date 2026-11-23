#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)

echo "==> 交叉编译远端 agent"
mkdir -p "$ROOT/host/agents"
cd "$ROOT/agent"
for target in linux/amd64 linux/arm64 darwin/arm64 darwin/amd64; do
  os=${target%/*}
  arch=${target#*/}
  out="$ROOT/host/agents/agent-$os-$arch"
  CGO_ENABLED=0 GOOS=$os GOARCH=$arch go build -trimpath -ldflags="-s -w" -o "$out" .
  gzip -9 -f "$out"
  echo "    $target -> $(basename "$out").gz"
done

echo "==> 构建前端"
cd "$ROOT/web"
if [ ! -d node_modules ]; then
  npm install --no-audit --no-fund
fi
npm run build

echo "==> 构建 host"
cd "$ROOT/host"
go build -trimpath -ldflags="-s -w" -o "$ROOT/bin/local-markdown-host" .

echo "完成：$ROOT/bin/local-markdown-host"
