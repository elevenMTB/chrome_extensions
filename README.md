# Chrome Extensions

![Tab Workspace](./tab-workspace-store/screenshots/promo-440x280.png)

ElevenMTB 的浏览器扩展仓库。当前主力产品是 **Tab Workspace**，已上架 Chrome Web Store。

## Tab Workspace（谷歌版）

**商店地址：** <https://chromewebstore.google.com/detail/tab-workspace/oeofnngchcicnpghhocnlllldbnknoik>

按 URL / 域名 / 标题规则把标签页整理成工作区：自动分组、重复标签处理、组内批量关闭、处理记录、配置导入导出。自动功能默认关闭，首次安装由用户选择启用；支持中英文界面。

### 功能演示

以下为真实浏览器（Chromium）环境录制，已加载未打包扩展。

**首次安装引导**：勾选要启用的功能，点击「启用所选功能」。

![首次安装引导](./assets/demos/google-onboarding.gif)

**自动分组**：新标签命中规则后自动加入对应分组。

![自动分组](./assets/demos/google-auto-group.gif)

**标签去重**：发现重复 URL 后按策略切换到已有标签页，并关闭重复标签。

![标签去重](./assets/demos/google-duplicate.gif)

**组内批量关闭**：关闭组内其他标签页，仅保留当前标签。

![组内批量关闭](./assets/demos/google-group-close.gif)

**中英文切换**：配置页「常规 → 界面语言」即时切换。

![中英文界面切换](./assets/demos/google-language.gif)

### 安装与使用

1. 打开上面的商店链接安装。
2. 安装后会自动打开引导页。勾选要启用的功能（自动分组 / 标签去重），点击「启用所选功能」。
3. 打开扩展弹窗 →「打开配置」：
   - **分组规则**：新增规则，设置域名 / 完整 URL / 网页标题条件，指定分组名称和颜色。
   - **标签去重**：选择策略（切换到已有并关闭新标签 / 关闭旧标签 / 保留两者）、作用范围、黑白名单。
   - **常规**：启动时整理、固定标签、组内右键菜单、界面语言。
4. 组内批量关闭：在分组内标签上右键 → Tab Workspace → 关闭组内前方 / 后方 / 其他标签页。
5. 处理记录：配置页「标签去重 → 最近处理记录」查看成功 / 跳过 / 失败。谷歌版不提供撤销，只保留记录。
6. 界面语言：常规 → 界面语言，切换中文 / English。

### 默认行为

- 自动分组、标签去重、启动整理默认关闭。
- 去重默认只检查当前窗口。
- 历史标签恢复默认「清空」；改为「保留」后，只在该分组再次命中时恢复，自动分组关闭时需要手动整理触发。
- 组内右键菜单默认开启，但只在用户主动右键时执行。

## 本地整合版 Tab Smart Helper（含请求头 / 新标签页）

源码：[tab-smart-helper/](./tab-smart-helper/)

这是早期整合版，**不在商店分发，也不会自动更新**。它包含谷歌版没有的 HTTP 请求头注入、新标签页快捷入口（常用入口 + 分组高频访问），以及早期的撤销入口，适合本地开发、调试或需要改请求头的场景。

### 安装

1. 打开 `chrome://extensions`，开启「开发者模式」。
2. 点击「加载已解压的扩展程序」，选择 `tab-smart-helper/` 目录（`manifest.json` 所在目录）。
3. 如果同时安装了商店版，请只启用其中一个。两个扩展同时运行会重复整理和关闭同一批标签。

### 使用说明

1. 打开扩展配置页。
2. **分组与去重**：用法与商店版类似。注意本地版默认开启自动分组、自动去重、启动整理，去重作用范围为全部窗口，建议先按需调整。
3. **请求头**：
   - 打开「请求 Header」页，新增模板，填写 Header 名称和值；值支持 `{变量名}` 占位。
   - 新增绑定规则，选择模板，设置域名 / URL 匹配条件，填写变量值。
   - 保存配置后点击「授权站点访问」，授予 http/https 站点权限。未授权时不会注入。
   - 弹窗的「Header 注入」区域可以查看当前标签命中的规则，并保存变量值；右上角开关可快速开启 / 关闭注入。
4. **新标签页**：本地版会把 Chrome 新标签页替换为快捷入口页。上方可添加常用入口；下方按分组展示过去 14 天访问频率最高的页面（每组最多 10 个）。点组名打开该组页面，点单条只打开一个，点每条右侧的「+ 常用」可直接加入常用入口；打开全部后会关闭当前新标签页。可在「常规 → 新标签页」关闭，关闭后恢复 Chrome 默认新标签页。
5. 请求头按每个请求自身的 URL 匹配；页面命中不代表该页所有请求都会注入。
6. 模板和变量值保存在本机，导出配置会包含这些值；不要分享含真实 token 的导出文件。
7. 本地版保留了早期撤销功能，可能与去重逻辑冲突，不建议依赖；需要恢复页面时直接重新打开 URL。

### 请求头演示

![请求头注入演示](./assets/demos/local-header.gif)

真实流程：填写 Header 模板与绑定规则 → 点击「授权站点访问」并允许 → 本地测试页显示服务端实际收到的请求头。演示中的测试页由本地 `127.0.0.1:8765` 提供。

### 额外权限

本地版比谷歌版多申请：

- `declarativeNetRequest`：注入请求头。
- `optional_host_permissions: <all_urls>`：点击「授权站点访问」后才申请，用于让配置的请求头生效。
- `clipboardWrite`：复制配置文本。
- `history`：读取本机过去 14 天浏览记录，用于新标签页高频访问统计。
- `favicon`：读取页面图标，用于常用入口和高频访问列表。

## 版本对比

| 项目 | 谷歌版 Tab Workspace | 本地整合版 Tab Smart Helper |
| --- | --- | --- |
| 获取方式 | Chrome Web Store | 源码加载 |
| 版本 | 1.0.1 | 1.1.0 |
| 标签分组 / 去重 / 组内操作 / 处理记录 | 支持 | 支持 |
| 请求头注入 | 不支持 | 支持 |
| 新标签页常用入口 / 高频访问 | 不支持 | 支持，可在配置中关闭 |
| 撤销 | 已移除，仅保留记录 | 保留早期实现，可能与去重冲突 |
| 默认自动行为 | 全部关闭 | 自动分组、去重、启动整理默认开启 |
| 中英文界面 | 支持 | 仅中文 |
| 首次安装引导 | 有 | 无 |
| 更新方式 | 商店自动更新 | 手动重新加载 |

## 隐私与数据

- 两个版本都没有远程服务器，不上传浏览记录、规则或配置。
- 规则、设置、分组快照、处理记录、请求头数据和常用入口都保存在本机 `chrome.storage.local`。
- 本地版的新标签页高频访问只读取本机过去 14 天浏览记录（`history`），统计结果最多缓存 5 分钟，不会上传。
- 卸载扩展会清除本地数据。
- 谷歌版隐私政策：<https://elevenmtb.github.io/legal/privacy/tab-workspace/>
- 隐私政策源码（含其他扩展）：<https://github.com/elevenMTB/legal>
- 商店隐私政策针对谷歌版；本地整合版包含请求头数据，仍只在本机处理，导出配置时请自行脱敏。

## 仓库结构

| 目录 | 说明 |
| --- | --- |
| [`tab-workspace-google/`](./tab-workspace-google/) | 谷歌版发布包，只包含可打包文件 |
| [`tab-workspace-store/`](./tab-workspace-store/README.md) | 商店文案、权限理由、审核测试说明、截图 |
| [`tab-smart-helper/`](./tab-smart-helper/) | 本地整合版源码（含请求头与新标签页），不发布 |
| [`chrome-proxy-manager/`](./chrome-proxy-manager/README.md) | Chrome 代理配置扩展 |
| [`local-terminal/`](./local-terminal/README.md) | Native Messaging 本机 PTY / SSH |
| [`local-markdown/`](./local-markdown/README.md) | 本地 / SSH Markdown 阅读器 |
| [`assets/demos/`](./assets/demos/) | README 功能演示动图 |
| [`docs/`](./docs/) | 内部方案文档 |

### 留档说明

- `tab-group-helper`、`duplicate-tab-resolver` 已合并进 Tab Workspace，并从工作区移除；旧代码可从 git 历史查看。
- 谷歌版按单一用途只做标签管理；请求头功能保留在本地整合版。
- 谷歌版后续更新沿用同一商品 ID，发布包仍从 `tab-workspace-google/` 打包。

## 打包（谷歌版）

```bash
cd tab-workspace-google
zip -r ../tab-workspace-1.0.1.zip manifest.json _locales icons src \
  -x '*.DS_Store' -x '*/__MACOSX/*'
```

`tab-workspace-store/` 和 ZIP 本身不进入扩展包。
