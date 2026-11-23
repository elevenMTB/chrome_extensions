# Tab Group Helper 组内标签关闭功能设计

## 1. 文档状态

- 状态：已实现
- 目标版本：下一迭代
- 最后更新：2026-07-24
- 实现状态：已完成第一版

## 2. 背景与目标

在现有自动分组能力上，增加以下三个组内标签关闭操作：

1. 关闭组内前方其他标签页。
2. 关闭组内后方其他标签页。
3. 关闭组内其他标签页。

操作入口放在标签页右键菜单中。功能只处理用户右键点击的标签页所属的实际 Chrome 标签组，不改变自动分组规则，也不跨物理分组合并或关闭标签。

Chrome 扩展 API 支持在标签页右键菜单中增加菜单项；点击事件能够取得被右键的标签页。实现需要使用：

- [`chrome.contextMenus`](https://developer.chrome.com/docs/extensions/reference/api/contextMenus)
- [`chrome.tabs`](https://developer.chrome.com/docs/extensions/reference/api/tabs)
- [`chrome.tabGroups`](https://developer.chrome.com/docs/extensions/reference/api/tabGroups)

## 3. 功能定义

右键任意标签页后显示：

```text
Tab Group Helper
├─ 关闭组内前方其他标签页
├─ 关闭组内后方其他标签页
└─ 关闭组内其他标签页
```

以被右键的标签页为基准：

| 操作 | 关闭范围 | 保留范围 |
| --- | --- | --- |
| 关闭组内前方其他标签页 | 同一物理分组内，`index < 当前标签 index` | 当前标签及后方标签 |
| 关闭组内后方其他标签页 | 同一物理分组内，`index > 当前标签 index` | 当前标签及前方标签 |
| 关闭组内其他标签页 | 同一物理分组内，除当前标签外的全部标签 | 当前标签 |

### 3.1 前后方向定义

统一使用 Chrome `Tab.index` 定义标签顺序：

- 小于当前标签 `index` 的标签属于前方。
- 大于当前标签 `index` 的标签属于后方。
- 横向标签栏中对应左方和右方。
- 垂直标签栏中对应上方和下方。

Chrome 扩展 API 没有提供可靠的标签栏方向信息，因此菜单文案固定使用“前方”和“后方”，不根据界面布局动态切换“左/右”或“上/下”。

## 4. 作用域

操作只针对点击执行时，被右键标签页当前所在的物理 `groupId`：

1. 不处理窗口内的其他分组。
2. 不处理其他窗口。
3. `multi-instance` 模式下，不处理其他同名分组。
4. `single-instance` 模式下，也只处理当前实际存在的 `groupId`。
5. 不执行规则匹配、标签迁移或同名组归并。
6. 被右键的基准标签始终保留。

## 5. 右键菜单设计

### 5.1 Manifest

在 `extension/manifest.json` 的 `permissions` 中增加：

```json
"contextMenus"
```

现有的 `tabs` 和 `tabGroups` 权限已满足查询分组标签和关闭标签的需求，不需要增加 host permission。

### 5.2 菜单注册

使用固定菜单 ID：

```text
tgh-group-actions
tgh-close-group-before
tgh-close-group-after
tgh-close-group-others
```

在 `runtime.onInstalled` 中执行：

1. 删除该扩展已有的上下文菜单。
2. 创建父菜单。
3. 创建三个 `contexts: ["tab"]` 的子菜单。

安装和升级时重建菜单，避免菜单结构升级后遗留旧项。不要在 service worker 每次唤醒时重建菜单。

### 5.3 Chrome API 限制

Chrome `contextMenus` 只能按 `tab`、`page`、`link` 等上下文过滤，不能按标签是否属于分组过滤，也没有可按本次目标标签动态控制菜单可见性的 Chrome 事件。

因此第一版行为定义为：

1. 菜单出现在所有标签页的右键菜单中。
2. 未分组标签点击菜单时安全地无操作。
3. 没有符合范围的目标标签时安全地无操作。
4. 不为无操作场景增加通知、弹窗或额外权限。

Chrome 不提供 `tabGroup` 上下文，因此不能把菜单加到分组标题或色块的右键菜单。

## 6. 模块设计

新增文件：

```text
extension/src/background/group-tab-actions.js
```

对外接口：

```js
TGH.GroupTabActions = {
  closeBefore(referenceTabId),
  closeAfter(referenceTabId),
  closeOthers(referenceTabId),
  isBatchClosing(tabId)
};
```

`service_worker.js` 负责：

1. 引入 `group-tab-actions.js`。
2. 注册右键菜单。
3. 监听 `chrome.contextMenus.onClicked`。
4. 将菜单 ID 映射成 `before`、`after` 或 `others` 操作。
5. 捕获并记录执行错误。

`group-tab-actions.js` 负责：

1. 重新读取基准标签。
2. 确认标签当前仍在分组内。
3. 查询并排序组内标签。
4. 计算关闭目标。
5. 控制同组并发和批量关闭状态。
6. 调用 `chrome.tabs.remove()`。
7. 同步更新分组历史快照。

## 7. 执行流程

```text
1. chrome.tabs.get(referenceTabId)
2. 标签不存在：结束
3. groupId === TAB_GROUP_ID_NONE：结束
4. 获取当前 groupId 和 reference index
5. chrome.tabs.query({ groupId })
6. 按 index 升序排列
7. 按动作计算目标标签 ID
8. 排除 referenceTabId 和无效 ID
9. 目标为空：结束
10. 获取 groupId 操作锁
11. 将目标 ID 加入 batchClosing 集合
12. chrome.tabs.remove(targetIds)
13. 用组内剩余标签强制覆盖该组快照
14. 清理 batchClosing 集合和操作锁
```

执行时必须使用 `chrome.tabs.get()` 获取最新状态，不能直接相信菜单点击回调携带的旧 `Tab` 对象。这样可以处理菜单弹出后标签被移动、取消分组或关闭的情况。

同一个 `groupId` 同一时间只允许一个关闭操作。用户快速连续点击时，后续操作应等待前一个操作完成，或者返回 `busy` 并忽略，不能基于中间状态并发计算。

## 8. 历史快照处理

这是本功能必须处理的关键问题。

当前 `historyTabPolicy: "keep"` 会保留已关闭标签的历史快照，并可能在分组后续再次命中时恢复这些标签。如果组内关闭操作只调用 `chrome.tabs.remove()`，用户主动关闭的标签可能再次出现。

第一版明确区分：

- 普通方式关闭标签：继续遵循现有 `historyTabPolicy`。
- 使用本功能的三个组内关闭命令：视为用户明确放弃这些标签，关闭成功后必须用组内剩余标签覆盖历史快照，不受 `historyTabPolicy` 影响。

批量关闭多个标签会产生多个 `tabs.onRemoved` 事件。实现应维护 `batchClosing` 标签 ID 集合：

1. 调用 `tabs.remove()` 前登记全部目标 ID。
2. `tabs.onRemoved` 收到集合内的 ID 时跳过常规快照刷新。
3. `tabs.remove()` 完成后只执行一次目标组快照同步。
4. 无论成功或失败，都在 `finally` 中清理集合。

建议在 `AutoGroupEngine` 或 `HistoryRestoreManager` 增加定向能力：

```js
refreshSnapshotForGroup(groupId)
```

只刷新目标物理组，不调用 `refreshAllSnapshots()`。现有存储更新采用读取整个 state 后整体写回的方式，避免批量关闭过程中产生多个并发全量写入，可以降低后写覆盖先写的风险。

## 9. 异常与边界行为

### 9.1 无目标

- 组首标签执行“关闭前方”：无操作。
- 组尾标签执行“关闭后方”：无操作。
- 单标签分组执行任意命令：无操作。
- 未分组标签执行任意命令：无操作。

### 9.2 标签状态

- 分组折叠时正常执行。
- 基准标签不是活动标签时，仍以被右键的标签为准。
- 多选标签页时，只把被右键标签作为基准和唯一保留锚点；其他高亮标签如果属于关闭范围，照常关闭。
- 冻结、丢弃、静音或正在加载的标签与普通标签使用相同行为。
- 不根据标签 URL 决定是否允许关闭。

### 9.3 竞态

- 基准标签在执行前已关闭：取消操作。
- 基准标签在执行前已取消分组：取消操作。
- 基准标签在执行前移到其他分组：以重新读取后的新分组为准。
- 某个目标标签在实际关闭前已被移走或关闭：记录 API 错误，不扩大关闭范围。
- 同一分组已有关闭操作运行：等待或忽略后续操作。

### 9.4 关闭后的界面

- 基准标签始终保留。
- 插件不主动切换活动标签。
- 插件不主动展开或折叠分组。
- 插件不增加二次确认。
- 关闭记录交给 Chrome 自身的最近关闭能力处理，第一版不实现自定义撤销入口。

### 9.5 共享组和无痕窗口

- 共享标签组沿用 Chrome 对关闭标签的原生处理语义，插件不做跨设备或协作者状态管理。
- 无痕窗口只有在用户允许扩展进入无痕模式时才可使用；操作只影响对应无痕窗口内的实际分组。

## 10. 错误处理

右键菜单没有适合展示执行结果的现有 UI。第一版采用：

1. 预期内无操作不报错。
2. API 异常通过 `console.warn` 记录菜单 ID、基准标签 ID、groupId 和错误信息。
3. 不增加 `notifications` 权限。
4. 不修改 action badge。

如果未来需要可见反馈，可以在 popup 增加最近一次操作结果，但不纳入第一版。

## 11. 验收用例

1. 四标签分组，在第二个标签分别执行三个命令。
2. 组首、组尾、单标签分组。
3. 折叠分组。
4. 非活动标签右键。
5. 未分组标签。
6. 两个窗口中存在同名分组。
7. `single-instance` 和 `multi-instance` 两种配置。
8. `historyTabPolicy` 为 `keep` 时，显式关闭的标签不会再次恢复。
9. `historyTabPolicy` 为 `clear` 时，快照与剩余标签一致。
10. 连续快速点击两个关闭命令。
11. 菜单打开后立即移动、取消分组或关闭基准标签。
12. 批量关闭后检查快照只包含剩余标签。
13. service worker 重启后菜单仍可使用。
14. 扩展升级后菜单不重复、不残留旧菜单项。

## 12. 改动清单

```text
extension/manifest.json
  - 增加 contextMenus 权限

extension/src/background/service_worker.js
  - 引入组内标签操作模块
  - 创建并监听右键菜单
  - 批量关闭期间跳过对应 onRemoved 常规刷新

extension/src/background/group-tab-actions.js
  - 新增关闭范围计算、执行、锁和批处理状态

extension/src/background/auto-group-engine.js
或 extension/src/background/history-restore-manager.js
  - 增加单个物理组的快照刷新能力
```

不需要修改规则模型、设置结构或 `schemaVersion`。

## 13. 实际代码入口

- `extension/src/background/group-tab-actions.js`
  - 关闭范围计算、同组运行锁、批量关闭状态和关闭执行。
- `extension/src/background/service_worker.js`
  - 菜单初始化、菜单点击分发和批量关闭事件过滤。
- `extension/src/background/auto-group-engine.js`
  - 单个物理组的历史快照刷新。
- `extension/tests/group-tab-actions.test.js`
  - 关闭范围和批量关闭流程的核心测试。
