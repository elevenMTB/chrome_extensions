# 权限理由 / Permission justifications

## 中文

### tabs

用于读取标签页的 URL 与标题，匹配用户自定义的分组规则并识别重复标签；同时在用户执行整理、组内关闭、弹窗查看命中情况和 Header 命中提示时读取相应标签页。没有该权限无法在后台自动分组和去重。

### tabGroups

用于创建、命名、着色、合并标签分组，以及在历史恢复时把标签页放回原分组。

### contextMenus

用于在标签页右键菜单中增加「关闭组内前方 / 后方 / 其他标签页」三个操作。

### storage

用于在本机保存分组规则、功能设置、分组快照、恢复状态、去重操作记录、Header 模板 / 规则 / 变量，以及新标签页常用入口。未使用远程存储。

### declarativeNetRequest

用于按用户配置的规则，向匹配的请求注入自定义请求头，例如测试环境需要的 `Authorization` 或 `X-Debug-User`。扩展只执行 `modifyHeaders`，不拦截、不重定向、不屏蔽请求，也不修改响应；功能默认关闭，且需要用户单独授权站点访问后才会生效。

### history

用于新标签页的「高频访问」区域：读取本机过去 14 天的浏览记录，按用户配置的分组规则统计每组访问次数最高的页面。统计只在本机完成，不上传浏览记录；新标签页功能默认关闭。

### favicon

用于在新标签页的常用入口和高频访问列表中显示站点图标，数据来自 Chrome 本机 favicon 服务，不访问网页内容。

### 主机权限（可选）

扩展不在安装时申请任何主机权限。只有用户配置了启用中的 Header 规则，并主动点击「授权站点访问」时，才会申请全部 http/https 站点权限（`<all_urls>`）。原因是 Header 规则可以匹配任意测试站点，无法在安装时预先确定范围。未授权时 Header 不会注入；授权只用于按规则修改请求头，扩展不读取页面 DOM、表单或网页内容。

### 远程代码

否。全部 JavaScript 随扩展包分发，不加载远程脚本，不使用 eval 或动态代码。

## English

### tabs

Required to read tab URLs and titles so the extension can match user-defined grouping rules and detect duplicate tabs, and to read the relevant tab when the user organizes tabs, closes tabs in a group, checks the popup match status, or views header match hints. Without this permission, background auto-grouping and duplicate detection cannot work.

### tabGroups

Required to create, rename, color and merge tab groups, and to place restored tabs back into their group.

### contextMenus

Required to add the three tab context-menu actions that close the other tabs before, after, or around the reference tab within the same group.

### storage

Required to store grouping rules, settings, group snapshots, restore state, duplicate-action history, header templates/rules/variables, and new tab shortcuts locally on the device. No remote storage is used.

### declarativeNetRequest

Required to inject user-configured request headers into matching requests, such as `Authorization` or `X-Debug-User` for test environments. The extension only uses the `modifyHeaders` action. It does not block, redirect, or filter requests, and does not modify responses. The feature is off by default and works only after the user grants optional site access.

### history

Required for the "frequent pages" section on the new tab page: it reads local browsing history from the last 14 days and counts the most-visited pages per user-defined group. Statistics are computed locally and browsing history is never uploaded. The new tab feature is off by default.

### favicon

Required to show site icons in the shortcut and frequent-page lists on the new tab page. Icons come from Chrome's local favicon service; page content is not accessed.

### Host permissions (optional)

The extension requests no host permissions at install time. It requests access to all http/https sites (`<all_urls>`) only after the user has configured an enabled header rule and clicks "Authorize site access". This is necessary because header rules can target any test site, so the exact origins cannot be known at install time. Without authorization, no headers are injected. The permission is used only to modify request headers according to user rules; the extension does not read page DOM, forms, or page content.

### Remote code

No. All JavaScript is packaged with the extension. No remote scripts, eval, or dynamically loaded code.
