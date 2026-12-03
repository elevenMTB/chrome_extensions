# 审核测试说明 / Test instructions

无需账号、服务器或额外安装。所有功能在本地运行，且默认全部关闭。

## 中文

1. 安装扩展。安装完成后会自动打开「欢迎使用 Tab Workspace」引导页。勾选「自动分组」和「标签去重」，点击「启用所选功能」。
   如果想先验证默认状态，可先点「暂不启用，先看看」，确认没有任何标签被自动移动或关闭。
2. 打开配置页（扩展弹窗 →「打开配置」），在「分组规则」页新增规则：规则名称 `Demo`，分组名称 `Demo Group`，条件选择「域名 / 包含 / example.com」，点击「应用到列表」，再点击右上角「保存配置」。
3. 在同一个窗口打开两个 `https://example.com` 标签页，两个标签应自动进入名为 `Demo Group` 的分组；扩展弹窗的「分组命中」显示 `Demo → Demo Group`。
4. 再打开第三个 `https://example.com`：按默认去重策略，会切换到已存在的标签并关闭新标签。配置页「标签去重 → 最近处理记录」出现一条「成功」记录，包含触发的 URL 和被关闭的 URL。
5. 在分组内任意标签上右键，选择「Tab Workspace → 关闭组内其他标签页」，同组只保留当前标签；组外标签不受影响。
6. 在「常规」页取消「启用标签右键菜单」，保存后再次右键，组内操作菜单应消失；重新勾选并保存后恢复。
7. 在「导入导出」页导出配置文件，再导入同一文件，分组规则与去重设置保持一致。
8. 在「常规 → 界面语言」切换到 English，保存页面后确认配置页和弹窗文案变为英文；再切回中文。
9. 可选：关闭「启用标签去重」「启用自动分组」，确认不再自动处理新标签。

说明：去重默认只检查当前窗口，可在「标签去重 → 作用范围」改为全部窗口。

## English

No account, server, or extra installation is required. Everything runs locally, and all automatic features are off by default.

1. Install the extension. The "Welcome to Tab Workspace" setup page opens automatically. Check "Auto grouping" and "Duplicate tab handling", then click "Enable selected features".
   To verify the default state first, click "Skip for now" and confirm that no tab is moved or closed automatically.
2. Open the options page (popup → "Open settings") and add a rule on the "Grouping rules" tab: rule name `Demo`, group name `Demo Group`, condition "Hostname / Contains / example.com". Click "Apply to list", then "Save".
3. Open two `https://example.com` tabs in the same window. Both tabs should move into a group named `Demo Group`. The popup's group match shows `Demo → Demo Group`.
4. Open a third `https://example.com` tab. With the default strategy, the existing tab is activated and the new tab is closed. A record with status "Success" appears under "Duplicate tabs → Recent actions", including the trigger URL and the closed URL.
5. Right-click a tab inside the group, choose "Tab Workspace → Close other tabs in this group". Only the current tab remains in the group; tabs outside the group are untouched.
6. On the "General" tab, uncheck "Enable tab context menu actions" and save. The group actions should disappear from the tab context menu. Re-check and save to restore them.
7. On the "Import / Export" tab, export the configuration and import the same file. Grouping rules and duplicate settings remain unchanged.
8. On "General → Interface language", switch to English and confirm the options page and popup are in English; switch back to Chinese.
9. Optional: turn off "Enable auto grouping" and "Enable duplicate tab handling" and confirm new tabs are no longer processed automatically.

Note: duplicate handling checks the current window only by default. Change "Scope" on the "Duplicate tabs" tab to include all windows.
