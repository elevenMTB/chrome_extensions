# Local Terminal

浏览器里的本地终端：扩展通过 **Native Messaging** 拉起本地 host，host 只做 `stdio ↔ Unix socket` 转发，真正持有 PTY 与 SSH 会话的是一个常驻 daemon。

- **没有监听端口**：其他设备不存在可扫描的入口
- **刷新/关闭页面不杀 shell**：daemon 持有会话，重开页面可恢复
- **远程开发机零改动**：daemon 直接跑 `ssh -tt <alias>`，开发机不开端口、不装 agent
- **私钥不出本机**：浏览器只传 alias，密钥始终在本机 ssh-agent
- **xterm.js + WebGL 渲染**：WebGL 不可用时自动回退到 DOM renderer

## 架构

```
扩展页面 (xterm.js)
   │  chrome.runtime.connectNative  (stdio, 4 字节长度 + JSON)
   ▼
term-agent host       被浏览器拉起，随端口关闭而退出，无状态
   │  Unix socket  ~/Library/Application Support/TermAgent/agent.sock (0600)
   ▼
term-agent daemon     常驻，持有 PTY / SSH 会话
   ├── $SHELL -l
   └── ssh -tt <alias>
```

每个标签页对应一个 host bridge 进程；daemon 只有一个。页面关闭后会话仍在，重新打开页面会自动 `list` 并 `attach`。

## 安装

依赖：Go 1.23+、macOS、Chrome。

```bash
cd local-terminal
./scripts/install.sh
```

然后：

1. 打开 `chrome://extensions`
2. 开启「开发者模式」
3. 「加载已解压的扩展程序」选择 `local-terminal/extension`
4. 点击工具栏图标

扩展 ID 固定为 `hoolhjfkahllhfipolljajfcldpcgdlo`，由 `extension/manifest.json` 里的 `key` 决定；`allowed_origins` 必须与它一致。

## 使用

- **+ 本地终端**：启动 `$SHELL -l`
- **+ SSH**：从 `~/.ssh/config` 的 Host 列表里选择；列表为空或需要临时目标时，也可以在输入框手动填别名
- **切换会话**：点击左侧列表；首次切换会回放最近 256KB 输出
- **关闭会话**：悬停会话项，点右侧 `×`
- 进程退出后会话项保留为 `exit` 状态，再点 `×` 移除

Host 列表由 daemon 解析 `~/.ssh/config` 得到，支持 `Include`；`Host *`、通配符和否定模式会被跳过，因为它们不是可选目标。

### SSH 白名单

编辑 `~/Library/Application Support/TermAgent/config.json`：

```json
{
  "sshHosts": ["devbox", "staging"]
}
```

数组为空表示允许任意合法别名（以字母、数字或下划线开头，仅含 `[A-Za-z0-9._-]`）。白名单只限制目标，不改变 SSH 自身的认证方式。

## 开发

```bash
./scripts/build.sh                 # 产物 host/bin/term-agent
./scripts/install.sh               # 构建 + 安装清单 + 重启 daemon
```

- 改扩展：`chrome://extensions` 里点刷新
- 改 host：重新执行 `install.sh`（会重启 daemon，现有会话会丢失）
- 日志：`~/Library/Application Support/TermAgent/daemon.log`

## 协议

Native Messaging 帧：4 字节小端长度 + UTF-8 JSON。host → 浏览器单条上限 1MB，因此 PTY 输出按 32KB 分片并用 base64 承载原始字节。

扩展 → host：

| type | 字段 | 说明 |
| --- | --- | --- |
| `list` | | 列出会话 |
| `hosts` | | 列出 `~/.ssh/config` 中可选的 Host |
| `create` | `kind`, `alias`, `cols`, `rows` | 新建 local / ssh 会话 |
| `attach` | `sid`, `replay` | 订阅输出，`replay` 回放环形缓冲 |
| `detach` | `sid` | 取消订阅 |
| `input` | `sid`, `b64` | 写入 PTY |
| `resize` | `sid`, `cols`, `rows` | 调整窗口大小 |
| `ack` | `sid`, `bytes` | 流控确认 |
| `close` | `sid` | 结束进程并删除会话 |

host → 扩展：`sessions`、`hosts`、`created`、`data`（`b64`）、`exit`、`error`。

流控：daemon 跟踪每个会话的未确认字节数，超过 1MB 暂停读取 PTY；扩展在 xterm 解析完成后每 64KB 回一次 `ack`。

## 安全边界

- 没有 TCP 监听，其他设备无法连接
- Unix socket `0600`，darwin 下额外用 `LOCAL_PEERCRED` 校验对端 UID
- Native Messaging 清单里 `allowed_origins` 精确到扩展 ID
- 协议只接受 `local` / `ssh` + 白名单 alias，不接受任意命令字符串
- 扩展页面 CSP 禁止远程脚本；`nativeMessaging` 权限意味着页面 XSS 等价于 shell，不要引入第三方脚本
- 本机同用户的进程本来就有等价权限，不在防护范围内

## 常见问题

**`Specified native messaging host not found`**
清单不在当前浏览器的目录里，或文件名/`name` 字段不匹配。Chrome 的用户级目录是 `~/Library/Application Support/Google/Chrome/NativeMessagingHosts/`。

**`Access to the specified native messaging host is forbidden`**
扩展 ID 与 `allowed_origins` 不一致。检查 `chrome://extensions` 里的 ID，必要时重新加载扩展。

**`Failed to start native messaging host`**
`path` 不可执行，或二进制被 Gatekeeper 拦。执行 `chmod 755`，分发包需要签名与公证。

**连接成功但没有提示符**
看 `daemon.log`：确认 `$SHELL` 存在；登录 shell 启动失败时 daemon 会记录错误。

**Firefox**
协议一致，但清单目录是 `~/Library/Application Support/Mozilla/NativeMessagingHosts/`，且使用 `allowed_extensions`（add-on ID）而不是 `allowed_origins`。本脚本暂不安装 Firefox 清单。

## 卸载

```bash
./scripts/uninstall.sh
```

然后到 `chrome://extensions` 手动移除扩展。
