#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="${1:-$ROOT/host/bin/term-agent}"

mkdir -p "$(dirname "$OUT")"
cd "$ROOT/host"
CGO_ENABLED=0 go build -trimpath -ldflags "-s -w" -o "$OUT" .
echo "built: $OUT"
