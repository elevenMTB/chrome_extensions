# Tab Workspace 商店提交资料

本目录只放商店后台填写和审核需要的文件，**不进入扩展 ZIP**。
扩展包目录是同级目录 `../tab-workspace-google/`，只包含 `manifest.json`、`_locales/`、`icons/`、`src/`。

当前已上架 Chrome Web Store，线上版本为 `1.1.0`（2026-12 通过审核）：<https://chromewebstore.google.com/detail/tab-workspace/oeofnngchcicnpghhocnlllldbnknoik>。`1.1.0` 新增请求 Header 注入与新标签页快捷入口（默认关闭）。

## 文件用途

| 文件 | 用途 |
| --- | --- |
| `listing-zh.md` | 中文商品名称、简短说明、详细说明、单一用途说明、截图顺序 |
| `listing-en.md` | 英文商品详情与单一用途说明 |
| `permission-justifications.md` | 七项权限与可选主机权限的理由（中英） |
| `test-instructions.md` | 审核测试步骤（中英），含 Header 注入与新标签页 |
| 独立仓库 [elevenMTB/legal](https://github.com/elevenMTB/legal) | 隐私政策源码与部署说明（不在本仓库） |
| `screenshots/` | 1280×800 截图 5 张、440×280 宣传图 1 张 |

## 联系信息

- 开发者：ElevenMTB
- 联系邮箱：w237.bd@gmail.com
- 隐私政策最后更新：2026-11-25

## 打包

从 `../tab-workspace-google/` 生成 ZIP，根目录必须是 `manifest.json`，不要包含本目录：

```bash
cd ../tab-workspace-google
zip -r ../tab-workspace-1.1.0.zip manifest.json _locales icons src \
  -x '*.DS_Store' -x '*/__MACOSX/*'
```

## 隐私政策托管

隐私政策在独立仓库维护：[elevenMTB/legal](https://github.com/elevenMTB/legal)。

当前已部署地址：

- 政策目录页：`https://elevenmtb.github.io/legal/`
- Tab Workspace 隐私政策：`https://elevenmtb.github.io/legal/privacy/tab-workspace/`

部署与新增产品的步骤见该仓库的 README。商店后台只接受公网 HTTPS URL，不能内嵌在扩展里代替；两个地址均已验证可直接访问。

隐私政策需要说明本次新增的本地数据：Header 模板 / 规则 / 变量、常用入口，以及新标签页使用本机过去 14 天浏览记录做统计。建议同步更新隐私政策中的「本地存储的数据类型」和「权限用途」。

## 后台上传对应关系

| 后台字段 | 填写内容 |
| --- | --- |
| 商品名称 | `Tab Workspace` |
| 简短说明 | 见 `listing-zh.md` / `listing-en.md` 的「简短说明」 |
| 详细说明 | 见 `listing-zh.md` 的「详细说明」 |
| 类别 | 生产力工具（Productivity） |
| 语言 | 中文（简体）；可同时提供英语 |
| 图标 | `../tab-workspace-google/icons/icon128.png`（128×128） |
| 截图 | `screenshots/screenshot-1..5.png`（1280×800） |
| 小宣传图 | `screenshots/promo-440x280.png`（440×280） |
| 单一用途说明 | 见 `listing-zh.md` / `listing-en.md` 的「单一用途」 |
| 权限理由 | 见 `permission-justifications.md` |
| 远程代码 | 否（全部代码随包分发） |
| 数据使用 | 勾选「网站活动 → 网络历史记录（Web history）」；若用户在 Header 模板中自行填写凭据，这些值也只保存在本机、不上传 |
| 测试说明 | 见 `test-instructions.md` |
| 隐私政策 | `https://elevenmtb.github.io/legal/privacy/tab-workspace/` |

## 默认行为

- 自动分组：默认关闭。
- 标签去重：默认关闭；启用后默认只检查当前窗口。
- 启动时整理已打开标签：默认关闭。
- 历史标签恢复：默认清空，不自动重新打开旧标签。
- 组内右键菜单：默认开启，但只在用户主动右键时执行，不会自动动作。
- 请求 Header 注入：默认关闭；启用并保存后仍需用户手动授权站点访问才会注入。
- 新标签页快捷入口：默认关闭；可在首次安装引导页或配置页「常规 → 新标签页」开启。
- 首次安装会打开引导页，由用户勾选要启用的功能；弹窗和配置页都可单独开关。
- 界面语言默认跟随浏览器，可在配置页「界面语言」或引导页手动切换中英文。

## 后续更新

1. 递增 `manifest.json` 版本号，重新打包 ZIP，在后台「上传新版本」。
2. 验收项：引导页开关（含新标签页）、规则命中分组、重复标签处理、组内批量关闭、Header 注入（授权后）、新标签页统计与打开全部、配置导入导出、浏览器重启后的恢复、中英文切换。
3. 建议关闭「审核通过后立即发布」，改为手动发布。
4. 商店详情保持与默认行为一致：所有自动功能默认关闭，由用户在引导页或配置页开启；Header 注入和新标签页都需要用户主动开启。
