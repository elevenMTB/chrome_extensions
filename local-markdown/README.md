# Local Markdown

浏览器里的轻量 Markdown 阅读器：看本地目录和 SSH 开发机上的 `.md`，双击某一块就能改。

不是网页版 Typora。没有 WYSIWYG、没有实时推送、没有全文索引、没有协同，这些在这个场景里都是负收益，取舍见下文。

## 架构

```
扩展页面 (CM6 + markdown-it)
   │  Native Messaging（无监听端口）
   ▼
local-markdown-host      被浏览器拉起，随页面关闭退出，无状态
   ├── 本地目录：直接读写文件
   └── SSH：ssh <alias> ~/.cache/local-markdown/agent-<ver>-<os>-<arch> <cmd>
                                  │
                                  ▼
                          远端 agent（单文件静态二进制，四个方法）
```

- **每次请求一个进程**，不维持长连接。配合 `ControlMaster` 复用底层连接，单次开销十几到几十毫秒；失败就是这一次失败，没有连接状态机。
- **文件语义只有一份**，在 agent 里。host 只是管道，扩展不关心目标是本地还是远程。
- **首连才上传**：探测 `uname`，检查缓存路径，缺了才把 gzip 后的 agent 传上去（约 850 KB），之后每次只是 exec。

## 安装

依赖：Go 1.22+、Node 18+、macOS 或 Linux。

```bash
cd local-markdown
./scripts/install.sh
```

然后：

1. 打开 `chrome://extensions`，开启「开发者模式」
2. 「加载已解压的扩展程序」选择 `local-markdown/extension`
3. 点击工具栏图标

扩展 ID 固定为 `ncoifdbpnbbnoemjjabdpmcmdfegcelk`，由 `extension/manifest.json` 的 `key` 决定，`allowed_origins` 必须与之一致。

不装扩展也能用（HTTP 模式，只监听 127.0.0.1）：

```bash
./bin/local-markdown-host --http 127.0.0.1:8787 --static extension/app
```

## 使用

- 顶部选择目标（本地 / `~/.ssh/config` 里的 Host 别名），根目录点「浏览」可在弹窗里逐级选择，也可以直接输入路径
- 左侧「+ 新建」在根目录建文件；鼠标移到任意子目录上点「+」，就在该目录下建。支持带路径（`plans/2026-11-20.md`），目录会自动创建
- 空文档会自动进入源码模式，写完 `Esc` 回预览
- 左侧点击 `.md` 打开；双击正文里任意一块进入源码编辑
  - `Esc` / `Cmd/Ctrl + Enter` / 点击别处，都会提交并退出，不丢改动
  - 文档末尾的 `+` 按钮（或双击下方空白处）在文末续写
  - 块内连按两次 `Cmd/Ctrl + A` 会升级为整篇全选（用于清空或整体替换），`Esc` 回到预览
- 顶部「源码」切换整篇源码模式，`Esc` 返回
- 自动保存：提交后 600ms 防抖写回，写入是临时文件 + rename 的原子替换
- 外部修改：空闲 10s 轮询，检测到变化切到 1s，稳定 3 次退回 10s。有未保存修改时只提示不覆盖

远端使用前确认 `ssh <alias>` 可免密登录（`BatchMode=yes`）。首次连接会在远端写入 `~/.cache/local-markdown/agent-1-<os>-<arch>`。

## 为什么这么设计

| 决定 | 原因 |
| --- | --- |
| 按块编辑，不做 contenteditable | 全文档 contenteditable 超过约 1 万节点就掉帧；IME、回车语义、撤销栈都要自己补 |
| 轮询而不是 watch 推送 | 推送要长连接、多路复用和断线补偿，且漏事件后仍需轮询兜底，复杂度是叠加不是替换 |
| 远端跑 agent，而不是 SFTP | SFTP 每次操作一到多个 RTT，1MB 文件按 32KB 分片要读 32 次 |
| 每次请求一个进程 | 5–30 秒级别的轮询下，长连接的收益为零，故障处理却复杂一个量级 |
| 只替换源码中对应区间 | 不做序列化往返，没改过的段落字节不变 |

## 协议

host 与 agent 之间是一行一个 JSON；host 与页面之间是 Native Messaging（4 字节小端长度 + JSON）。

```
stat  <path>                         -> {ok, type, size, mtimeMs}
read  <path> <offset> <limit>        -> {ok, data(base64), eof, size, mtimeMs}
write <path> <baseHash>  (stdin=内容) -> {ok, hash, size, mtimeMs} | {ok:false, error:"conflict"}
list  <dir>                          -> {ok, entries[]}
```

`baseHash` 为 `missing` 表示文件应不存在，为空表示强制覆盖。写入前对比当前文件 sha256，不一致返回 `conflict`，页面提示而不覆盖。

## 已知限制

- 相对图片走 host 读字节转 `blob:`，缓存按 `path + mtime + size`；大图首次加载会慢
- Mermaid 懒加载（`web/public/vendor/mermaid.min.js`，3.4 MB），只对出现的图表付代价
- `html: false`，正文里的原始 HTML 会被转义
- 列表、表格整体作为一块编辑，不支持按列表项拆分
- 目录树过滤 `.git`、`node_modules` 和隐藏文件
- 路径校验只做 `Clean` + 前缀检查，不防符号链接逃逸（个人本机工具，可接受）
