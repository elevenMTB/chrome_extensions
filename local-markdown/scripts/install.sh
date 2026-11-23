#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT=$(pwd)

./scripts/build.sh

APP_DIR="$HOME/Library/Application Support/LocalMarkdown"
mkdir -p "$APP_DIR"
cp "$ROOT/bin/local-markdown-host" "$APP_DIR/local-markdown-host"
chmod +x "$APP_DIR/local-markdown-host"

EXT_ID=$(python3 - "$ROOT/extension/manifest.json" <<'PY'
import base64, hashlib, json, sys
m = json.load(open(sys.argv[1]))
digest = hashlib.sha256(base64.b64decode(m['key'])).hexdigest()[:32]
print(''.join(chr(ord('a') + int(c, 16)) for c in digest))
PY
)

write_manifest () {
  local dir="$1"
  [ -d "$(dirname "$dir")" ] || return 0
  mkdir -p "$dir"
  cat > "$dir/com.localmarkdown.host.json" <<EOF
{
  "name": "com.localmarkdown.host",
  "description": "Local Markdown host",
  "path": "$APP_DIR/local-markdown-host",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$EXT_ID/"]
}
EOF
  echo "    $dir"
}

echo "==> 注册 Native Messaging host"
write_manifest "$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"
write_manifest "$HOME/Library/Application Support/Chromium/NativeMessagingHosts"
write_manifest "$HOME/Library/Application Support/BraveSoftware/Brave-Browser/NativeMessagingHosts"
write_manifest "$HOME/Library/Application Support/Microsoft Edge/NativeMessagingHosts"

cat <<EOF

安装完成。

扩展 ID：$EXT_ID
host 路径：$APP_DIR/local-markdown-host

下一步：
  1. 打开 chrome://extensions，开启右上角「开发者模式」
  2. 「加载已解压的扩展程序」选择：$ROOT/extension
  3. 点击工具栏图标打开编辑器

只用本地目录而不装扩展也可以：
  $APP_DIR/local-markdown-host --http 127.0.0.1:8787 --static "$ROOT/extension/app"
  然后浏览器打开 http://127.0.0.1:8787
EOF
