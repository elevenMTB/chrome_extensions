# 权限理由 / Permission justifications

## 中文

### tabs

用于读取标签页的 URL 与标题，匹配用户自定义的分组规则并识别重复标签；同时在用户执行整理、组内关闭时读取与操作相应标签页。没有该权限无法在后台自动分组和去重。

### tabGroups

用于创建、命名、着色、合并标签分组，以及在历史恢复时把标签页放回原分组。

### contextMenus

用于在标签页右键菜单中增加「关闭组内前方 / 后方 / 其他标签页」三个操作。

### storage

用于在本机保存分组规则、功能设置、分组快照、恢复状态和去重操作记录。未使用远程存储。

### 主机权限

不申请任何主机权限。扩展不读取网页内容、不注入脚本、不修改网络请求。

### 远程代码

否。全部 JavaScript 随扩展包分发，不加载远程脚本，不使用 eval 或动态代码。

## English

### tabs

Required to read tab URLs and titles so the extension can match user-defined grouping rules and detect duplicate tabs, and to read or act on the relevant tabs when the user organizes tabs or closes tabs in a group. Without this permission, background auto-grouping and duplicate detection cannot work.

### tabGroups

Required to create, rename, color and merge tab groups, and to place restored tabs back into their group.

### contextMenus

Required to add the three tab context-menu actions that close the other tabs before, after, or around the reference tab within the same group.

### storage

Required to store grouping rules, settings, group snapshots, restore state and duplicate-action history locally on the device. No remote storage is used.

### Host permissions

None requested. The extension does not read page content, inject scripts, or modify network requests.

### Remote code

No. All JavaScript is packaged with the extension. No remote scripts, eval, or dynamically loaded code.
