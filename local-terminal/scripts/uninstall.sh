#!/usr/bin/env bash
set -euo pipefail

SUPPORT="$HOME/Library/Application Support/TermAgent"
HOST_NAME="com.bytedance.term_agent"

for dir in \
  "$HOME/Library/Application Support/Google/Chrome/NativeMessagingHosts" \
  "$HOME/Library/Application Support/Chromium/NativeMessagingHosts" \
  "$HOME/Library/Application Support/Microsoft Edge/NativeMessagingHosts" \
  "$HOME/Library/Application Support/BraveSoftware/Brave-Browser/NativeMessagingHosts"; do
  rm -f "$dir/$HOST_NAME.json"
done

pkill -f "$SUPPORT/term-agent daemon" >/dev/null 2>&1 || true
sleep 0.3
rm -rf "$SUPPORT"

echo "已移除 Native Messaging 清单与 $SUPPORT"
echo "扩展本身请在 chrome://extensions 里手动移除。"
