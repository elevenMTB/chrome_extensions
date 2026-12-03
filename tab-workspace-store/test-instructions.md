# 审核测试说明 / Test instructions

## 商店后台「测试说明」500 字符版本

后台字段有 500 字符限制，优先粘贴下面任一版本；完整版留在本文档下方备查。

### 中文（388 字符）

```text
无需账号，全部本地运行，默认关闭。
1. 安装后引导页三个选项默认未勾选，点「暂不启用」确认不会自动移动/关闭标签。
2. 分组：配置页→分组规则，新增规则 Demo，条件选「域名/包含/example.com」，保存；打开两个 example.com 标签，应进入 Demo 分组。
3. Header：配置页→请求 Header，勾选启用；新增模板，Header 名 X-Review-Test、值 hello；新增规则，条件「域名/包含/httpbin.org」；保存后点「授权站点访问」并允许；打开 https://httpbin.org/headers，应看到 X-Review-Test: hello。
4. 新标签页：常规→新标签页，勾选启用并保存；Ctrl+T 打开应显示常用入口和高频访问；关闭后恢复默认新标签页。
5. 导入导出与中英文切换可在配置页验证。
```

### English (495 characters)

```text
No account; all local, default off.
1. Install; welcome options unchecked; skip confirms no tab moves.
2. Rules: Settings > Rules > New: Demo, Hostname/Contains/example.com, Save. Open two example.com tabs; both join Demo.
3. Header: Settings > Header, enable; template X-Review-Test: hello; rule Hostname/Contains/httpbin.org; Save, Authorize access > Allow. Open httpbin.org/headers; check X-Review-Test.
4. New tab: General > New tab, enable, Save; Ctrl+T shows shortcuts. Disable to restore.
```

## 完整版

无需账号、服务器或额外安装。所有功能在本地运行，且默认全部关闭。

## 中文

1. 安装扩展。安装完成后会自动打开「欢迎使用 Tab Workspace」引导页。页面提供「自动分组」「标签去重」「新标签页快捷入口」三个选项，默认都未勾选。
   如果想先验证默认状态，可先点「暂不启用，先看看」，确认没有任何标签被自动移动或关闭，新标签页也保持浏览器默认页面。
2. 自动分组与去重：
   1. 打开配置页（扩展弹窗 →「打开配置」），在「分组规则」页新增规则：规则名称 `Demo`，分组名称 `Demo Group`，条件选择「域名 / 包含 / example.com」，点击「应用到列表」，再点击右上角「保存配置」。
   2. 在同一个窗口打开两个 `https://example.com` 标签页，两个标签应自动进入名为 `Demo Group` 的分组；扩展弹窗的「分组命中」显示 `Demo → Demo Group`。
   3. 再打开第三个 `https://example.com`：按默认去重策略，会切换到已存在的标签并关闭新标签。配置页「标签去重 → 最近处理记录」出现一条「成功」记录。
   4. 在分组内任意标签上右键，选择「Tab Workspace → 关闭组内其他标签页」，同组只保留当前标签；组外标签不受影响。
3. 请求 Header 注入：
   1. 在配置页切换到「请求 Header」页，勾选「启用 Header 注入」。
   2. 在「模板列表」点击「新增模板」，模板名称填 `Review Test`；Header 列表新增一行，名称 `X-Review-Test`，值 `hello`；点击「应用到列表」。
   3. 在「绑定规则」点击「新增规则」，匹配条件选择「域名 / 包含」，值填 `httpbin.org`；点击「应用到列表」。
   4. 点击右上角「保存配置」，再点击 Header 页顶部的「授权站点访问」，在浏览器弹窗中允许访问站点。
   5. 打开 `https://httpbin.org/headers`，页面返回的 JSON 中应包含 `"X-Review-Test": "hello"`。
   6. 可选：回到配置页取消「启用 Header 注入」并保存，刷新 `https://httpbin.org/headers`，该请求头应消失。
4. 新标签页快捷入口：
   1. 在配置页「常规 → 新标签页」勾选「启用新标签页快捷入口」，点击「保存配置」。
   2. 按 `Ctrl+T` / `Cmd+T` 新建标签页，应显示扩展的新标签页：上方为「常用入口」，下方为「过去 14 天高频访问」。
   3. 在「常用入口」点击「+ 添加入口」，输入名称和网址（如 `https://example.com`），保存后入口卡片出现，点击可打开。
   4. 如果本机没有命中分组规则的历史记录，下方会提示先配置分组规则；可先完成第 2 步并访问几个 `example.com` 页面，再回到新标签页点击「刷新统计」。
   5. 点击分组名或「打开全部」，应打开该组页面并关闭当前新标签页；点击单条记录只打开该页面。
   6. 回到配置页取消「启用新标签页快捷入口」并保存，再新建标签页，应恢复浏览器默认新标签页。
5. 在「常规」页取消「启用标签右键菜单」，保存后再次右键，组内操作菜单应消失；重新勾选并保存后恢复。
6. 在「导入导出」页导出配置文件，再导入同一文件，分组规则、去重设置、Header 模板 / 规则与常用入口保持一致。
7. 在「常规 → 界面语言」切换到 English，保存页面后确认配置页、弹窗和新标签页文案变为英文；再切回中文。
8. 可选：关闭「启用标签去重」「启用自动分组」，确认不再自动处理新标签。

说明：

- 去重默认只检查当前窗口，可在「标签去重 → 作用范围」改为全部窗口。
- Header 注入按请求 URL 匹配，只对命中规则的请求生效；页面命中提示基于当前标签 URL，不代表页面内所有子请求都会注入。
- 新标签页统计只读取本机过去 14 天的浏览记录，不上传。

## English

No account, server, or extra installation is required. Everything runs locally, and all features are off by default.

1. Install the extension. The "Welcome to Tab Workspace" setup page opens automatically. It offers "Auto grouping", "Duplicate tab handling", and "New tab shortcuts"; all are unchecked by default.
   To verify the default state first, click "Skip for now" and confirm that no tab is moved or closed and that new tabs still open the browser's default page.
2. Auto grouping and duplicate handling:
   1. Open the options page (popup → "Open settings") and add a rule on the "Grouping rules" tab: rule name `Demo`, group name `Demo Group`, condition "Hostname / Contains / example.com". Click "Apply to list", then "Save".
   2. Open two `https://example.com` tabs in the same window. Both tabs should move into a group named `Demo Group`. The popup's group match shows `Demo → Demo Group`.
   3. Open a third `https://example.com` tab. With the default strategy, the existing tab is activated and the new tab is closed. A record with status "Success" appears under "Duplicate tabs → Recent actions".
   4. Right-click a tab inside the group, choose "Tab Workspace → Close other tabs in this group". Only the current tab remains in the group; tabs outside the group are untouched.
3. Request header injection:
   1. Open the "Request headers" tab in settings and check "Enable header injection".
   2. Under "Templates", click "New template", set the name to `Review Test`; add a header row with name `X-Review-Test` and value `hello`; click "Apply to list".
   3. Under "Binding rules", click "New rule", choose "Hostname / Contains", enter `httpbin.org`; click "Apply to list".
   4. Click "Save", then click "Authorize site access" at the top of the header tab and allow access in the browser prompt.
   5. Open `https://httpbin.org/headers`. The returned JSON should include `"X-Review-Test": "hello"`.
   6. Optional: uncheck "Enable header injection", save, refresh `https://httpbin.org/headers`, and confirm the header is gone.
4. New tab shortcuts:
   1. In "General → New tab page", check "Enable new tab shortcuts" and click "Save".
   2. Press `Ctrl+T` / `Cmd+T`. The extension's new tab page should appear, with "Shortcuts" at the top and "Frequent pages in the last 14 days" below.
   3. In "Shortcuts", click "+ Add shortcut", enter a name and URL (for example `https://example.com`), and save. The shortcut appears and opens when clicked.
   4. If no grouped history exists, the page prompts you to configure grouping rules first. Complete step 2 and visit a few `example.com` pages, then return to the new tab page and click "Refresh".
   5. Click a group name or "Open all" to open the group's pages and close the current new tab. Click a single row to open only that page.
   6. Return to settings, uncheck "Enable new tab shortcuts", and save. New tabs should return to the browser's default page.
5. On the "General" tab, uncheck "Enable tab context menu actions" and save. The group actions should disappear from the tab context menu. Re-check and save to restore them.
6. On the "Import / Export" tab, export the configuration and import the same file. Grouping rules, duplicate settings, header templates/rules, and shortcuts remain unchanged.
7. On "General → Interface language", switch to English and confirm the options page, popup, and new tab page are in English; switch back to Chinese.
8. Optional: turn off "Enable auto grouping" and "Enable duplicate tab handling" and confirm new tabs are no longer processed automatically.

Notes:

- Duplicate handling checks the current window only by default. Change "Scope" on the "Duplicate tabs" tab to include all windows.
- Header injection matches each request URL; only requests that match a rule are modified. The popup match hint is based on the current tab URL and does not mean every subrequest will be modified.
- New tab statistics read local browsing history from the last 14 days and are never uploaded.
