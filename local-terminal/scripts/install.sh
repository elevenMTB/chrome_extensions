#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SUPPORT="$HOME/Library/Application Support/TermAgent"
HOST_NAME="com.bytedance.term_agent"
EXT_ID="hoolhjfkahllhfipolljajfcldpcgdlo"

"$ROOT/scripts/build.sh" "$SUPPORT/term-agent"
chmod 755 "$SUPPORT/term-agent"

if [ ! -f "$SUPPORT/config.json" ]; then
  cat > "$SUPPORT/config.json" <<'EOF'
{
  "sshHosts": []
}
EOF
  chmod 600 "$SUPPORT/config.json"
fi

# Stop the previous daemon so the next connection uses the new binary.
pkill -f "$SUPPORT/term-agent daemon" >/dev/null 2>&1 || true
sleep 0.3
rm -f "$SUPPORT/agent.sock"

write_manifest() {
  local dir="$1"
  mkdir -p "$dir"
  cat > "$dir/$HOST_NAME.json" <<EOF
{
  "name": "$HOST_NAME",
  "description": "Local Terminal native host",
  "path": "$SUPPORT/term-agent",
  "type": "stdio",
  "allowed_origins": ["chrome-extension://$EXT_ID/"]
}
EOF
  chmod 644 "$dir/$HOST_NAME.json"
  echo "installed manifest: $dir/$HOST_NAME.json"
}

write_manifest "$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts"

if [ -d "$HOME/Library/Application Support/Chromium" ]; then
  write_manifest "$HOME/Library/Application Support/Chromium/NativeMessagingHosts"
fi

if [ -d "$HOME/Library/Application Support/Microsoft Edge" ]; then
  write_manifest "$HOME/Library/Application Support/Microsoft Edge/NativeMessagingHosts"
fi

if [ -d "$HOME/Library/Application Support/BraveSoftware/Brave-Browser" ]; then
  write_manifest "$HOME/Library/Application Support/BraveSoftware/Brave-Browser/NativeMessagingHosts"
fi

cat <<EOF

安装完成。

接下来：
  1. 打开 chrome://extensions
  2. 开启右上角「开发者模式」
  3. 「加载已解压的扩展程序」选择：
     $ROOT/extension
  4. 点击工具栏里的 Local Terminal 图标

扩展 ID（必须匹配）: $EXT_ID
运行目录: $SUPPORT
日志文件: $SUPPORT/daemon.log
EOF
