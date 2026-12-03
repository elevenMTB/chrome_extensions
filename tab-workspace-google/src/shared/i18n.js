import { STORAGE_KEYS } from "./constants.js";

const EN = {
  "Tab Workspace 设置": "Tab Workspace Settings",
  "把标签页整理成工作区：自动分组与去重。": "Turn tabs into workspaces with auto grouping and deduplication.",
  "保存配置": "Save",

  "常规": "General",
  "标签去重": "Duplicate tabs",
  "分组规则": "Grouping rules",
  "导入导出": "Import / Export",

  "功能开关": "Features",
  "自动功能默认关闭，可在此单独启用。": "Automatic features are off by default. Enable them individually here.",
  "启用标签去重": "Enable duplicate tab handling",
  "启用自动分组": "Enable auto grouping",
  "启动时整理已打开标签": "Organize open tabs on startup",
  "处理固定标签页": "Include pinned tabs",
  "启用标签右键菜单": "Enable tab context menu actions",
  "分组行为": "Grouping behavior",
  "同名分组策略": "Same-name group policy",
  "全局只保留一个同名组": "One group instance globally",
  "允许多窗口实例": "One instance per window",
  "历史标签策略": "History tab policy",
  "保留，分组再次命中时恢复": "Keep and restore when the group is matched again",
  "清空，不恢复历史标签": "Clear and never restore",
  "选择「保留」后，仅在该分组再次命中时恢复；自动分组关闭时，需要手动整理才会触发。": "When set to Keep, tabs are restored only when the group is matched again. If auto grouping is off, run manual organize to trigger it.",
  "手动整理默认范围": "Default manual organize scope",
  "当前窗口": "Current window",
  "全部窗口": "All windows",
  "界面语言": "Interface language",
  "语言": "Language",
  "功能配置": "Feature settings",

  "去重策略": "Duplicate strategy",
  "默认行为": "Default behavior",
  "最多保留记录": "Max history records",
  "作用范围": "Scope",
  "站点规则": "Site rules",
  "白名单规则": "Allowlist rules",
  "黑名单规则": "Blocklist rules",
  "每行一个域名规则，支持 example.com、*.example.com、localhost、127.0.0.1；白名单优先于黑名单。": "One domain rule per line. Supports example.com, *.example.com, localhost, and 127.0.0.1. Allowlist takes priority over blocklist.",
  "最近处理记录": "Recent actions",
  "刷新": "Refresh",
  "记录最近处理的重复标签，按时间倒序排列。": "Shows recently handled duplicate tabs, newest first.",

  "规则列表": "Rules",
  "新增规则": "New rule",
  "规则编辑": "Rule editor",
  "规则名称": "Rule name",
  "分组名称": "Group name",
  "启用规则": "Enable rule",
  "颜色模式": "Color mode",
  "随机": "Random",
  "固定": "Fixed",
  "固定颜色": "Fixed color",
  "匹配条件": "Match conditions",
  "增加条件": "Add condition",
  "域名": "Hostname",
  "完整 URL": "Full URL",
  "网页标题": "Page title",
  "包含": "Contains",
  "前缀": "Starts with",
  "后缀": "Ends with",
  "完全相等": "Equals",
  "关键字": "Keyword",
  "编辑": "Edit",
  "删除": "Delete",
  "上移": "Move up",
  "下移": "Move down",
  "移动到第": "Move to",
  "位": "position",
  "移动": "Move",
  "应用到列表": "Apply to list",
  "删除规则": "Delete rule",

  "文件导入导出": "File import / export",
  "导出范围": "Export scope",
  "全部功能": "All features",
  "仅标签去重": "Duplicate settings only",
  "仅自动分组": "Grouping rules only",
  "导出文件": "Export file",
  "导出内容按上方范围生成；导入兼容本插件格式和旧版 Tab Group Helper 的规则 JSON，只覆盖 JSON 中实际包含的功能。": "Exports follow the scope selected above. Imports accept this extension's format and the legacy Tab Group Helper rule JSON, and only overwrite sections present in the file.",
  "文本导入导出": "Text import / export",
  "查看并复制配置文本": "View and copy config text",
  "粘贴文本导入": "Paste text to import",
  "文本导出使用上方选择的导出范围；文本导入会按 JSON 中实际包含的功能覆盖，不会影响未包含的配置。": "Text export uses the scope selected above. Text import overwrites only the sections present in the JSON and leaves other settings unchanged.",
  "配置文本": "Config text",
  "复制到剪贴板": "Copy to clipboard",
  "解析并导入": "Parse and import",
  "关闭": "Close",
  "粘贴配置文本": "Paste config text",
  "粘贴 JSON 文本后点击“解析并导入”，导入会覆盖对应配置。": "Paste JSON text, then click “Parse and import”. The corresponding settings will be overwritten.",

  "灰色": "Grey",
  "蓝色": "Blue",
  "红色": "Red",
  "黄色": "Yellow",
  "绿色": "Green",
  "粉色": "Pink",
  "紫色": "Purple",
  "青色": "Cyan",
  "橙色": "Orange",

  "分组命中": "Group match",
  "加载中...": "Loading...",
  "当前标签未命中规则": "No rule matched for this tab",
  "整理当前窗口": "Organize current window",
  "整理全部窗口": "Organize all windows",
  "打开配置": "Open settings",
  "整理中...": "Organizing...",
  "标签去重已开启。": "Duplicate tab handling enabled.",
  "标签去重已关闭。": "Duplicate tab handling disabled.",
  "自动分组已开启。": "Auto grouping enabled.",
  "自动分组已关闭。": "Auto grouping disabled.",
  "操作失败": "Operation failed",

  "启用": "Enabled",
  "禁用": "Disabled",
  "随机颜色": "Random color",
  "固定颜色 {color}": "Fixed color: {color}",
  "第 {index} 位": "Position {index}",
  "优先级 {priority}": "Priority {priority}",
  "或": "or",
  "、": ", ",
  "；": "; ",
  "，": ", ",
  "暂无模板": "No templates",
  "新规则": "New rule",
  "新分组": "New group",
  "至少需要一条匹配条件。": "At least one match condition is required.",
  "规则名称和分组名称不能为空。": "Rule name and group name are required.",
  "已应用到列表，点击“保存配置”后生效。": "Applied to the list. Click “Save” to take effect.",
  "规则优先级已调整，点击“保存配置”后生效。": "Rule priority updated. Click “Save” to take effect.",
  "已移动到第 {position} 位，点击“保存配置”后生效。": "Moved to position {position}. Click “Save” to take effect.",
  "规则已经在目标位置。": "The rule is already at that position.",
  "请输入 1 到 {max} 之间的位置。": "Enter a position between 1 and {max}.",
  "已从列表删除，点击“保存配置”后生效。": "Removed from the list. Click “Save” to take effect.",
  "保存中…": "Saving…",
  "正在保存…": "Saving…",
  "已保存": "Saved",
  "保存失败": "Save failed",
  "配置已保存。": "Settings saved.",
  "配置已保存": "Settings saved",
  "暂无处理记录。": "No actions yet.",
  "成功": "Success",
  "失败": "Failed",
  "跳过": "Skipped",
  "时间未知": "Unknown time",
  "未知策略": "Unknown strategy",
  "关闭的标签页：{url}": "Closed tab: {url}",
  "触发标签页：{url}": "Triggered by: {url}",
  "未关闭标签页。": "No tab was closed.",
  "触发地址不可用。": "Trigger URL unavailable.",
  "导出范围：{scope}。可复制以下 JSON 文本保存或分享。": "Export scope: {scope}. Copy the JSON below to save or share.",
  "配置文件已导出（{scope}）。": "Config file exported ({scope}).",
  "{count} 条分组规则": "{count} grouping rules",
  "分组设置": "group settings",
  "去重配置": "duplicate settings",
  "配置": "settings",
  "已导入：{parts}。": "Imported: {parts}.",
  "已复制到剪贴板。": "Copied to clipboard.",
  "已选中文本，请按 ⌘C / Ctrl+C 复制。": "Text selected. Press ⌘C / Ctrl+C to copy.",
  "完成：处理 {processed}，跳过 {skipped}，失败 {failed}。": "Done: {processed} processed, {skipped} skipped, {failed} failed.",
  "未知的消息类型：{type}": "Unknown message type: {type}",
  "JSON 解析失败，请检查文本格式。": "Failed to parse JSON. Check the text format.",
  "导入内容必须是 JSON 对象。": "Import content must be a JSON object.",
  "导入内容中没有可识别的配置。": "No recognizable settings found in the imported content.",

  "切换到已存在的标签页，关闭新标签页": "Activate the existing tab and close the new one",
  "关闭旧标签页，保留新标签页": "Close the old tab and keep the new one",
  "两个标签页都保留": "Keep both tabs",

  "关闭组内前方其他标签页": "Close other tabs before in this group",
  "关闭组内后方其他标签页": "Close other tabs after in this group",
  "关闭组内其他标签页": "Close other tabs in this group",

  "欢迎使用 Tab Workspace": "Welcome to Tab Workspace",
  "先选择要启用的功能，之后可随时在配置页修改。": "Choose the features you want to enable. You can change this later in settings.",
  "选择功能": "Choose features",
  "自动分组": "Auto grouping",
  "新标签页命中规则时，自动加入对应分组。": "When a new tab matches a rule, add it to the matching group automatically.",
  "发现重复 URL 时，按配置的策略处理；默认只作用于当前窗口。": "Handle duplicate URLs with the configured strategy. Only the current window is checked by default.",
  "默认全部关闭，安装后不会主动关闭或移动任何标签页。所有规则和记录只保存在本机。": "Everything is off by default. Nothing will be closed or moved after installing. All rules and records stay on this device.",
  "本扩展没有远程服务器，不上传浏览数据。": "This extension has no remote server and never uploads your browsing data.",
  "启用所选功能": "Enable selected features",
  "暂不启用，先看看": "Skip for now",
  "设置已保存，正在打开配置页…": "Settings saved. Opening the options page…",

  "请求 Header": "Request headers",
  "仅请求 Header": "Request headers only",
  "新标签页": "New tab page",
  "启用新标签页快捷入口": "Enable new tab shortcuts",
  "开启后，新建标签页会显示常用入口和过去 14 天按分组统计的高频访问页面，方便直接打开历史工作组。默认关闭，可随时在此关闭。": "When enabled, new tabs show your shortcuts and the most-visited pages from the last 14 days, grouped by workspace, so you can reopen a past workspace directly. Off by default and can be turned off here at any time.",
  "预览新标签页": "Preview new tab page",
  "Header 注入": "Header injection",
  "启用 Header 注入": "Enable header injection",
  "授权站点访问": "Authorize site access",
  "按域名或完整 URL 匹配请求并注入自定义请求头，用于访问需要测试 Header 的测试页面。匹配条件支持「域名 / 完整 URL」与「包含 / 前缀 / 后缀 / 完全相等」，多个条件之间为“或”。": "Match requests by hostname or full URL and inject custom request headers, useful for opening test pages that require test headers. Conditions support hostname / full URL with contains / starts with / ends with / equals, combined with OR.",
  "模板中的 Header 值支持 {变量名} 占位，由绑定规则提供具体值；同一 URL 命中多条规则时，列表靠前的优先。Header 在请求阶段注入，暂不支持网页标题条件。": "Header values in a template can contain {variable} placeholders filled in by the bound rule. When multiple rules match a URL, the rule higher in the list wins. Headers are injected at request time; page-title conditions are not supported.",
  "保存配置后点击“授权站点访问”（申请全部 http/https 站点权限），授权后才会注入。命中提示基于当前页面 URL；实际注入按每个请求自身的 URL 匹配。": "After saving, click “Authorize site access” (requests access to all http/https sites). Injection starts only after authorization. Match hints are based on the current page URL; actual injection matches each request URL.",
  "模板列表": "Templates",
  "新增模板": "New template",
  "模板编辑": "Edit template",
  "模板名称": "Template name",
  "Header 列表": "Header list",
  "增加 Header": "Add header",
  "删除模板": "Delete template",
  "绑定规则": "Binding rules",
  "使用模板": "Template",
  "变量值": "Variables",
  "增加变量": "Add variable",
  "Header 名称，如 Authorization": "Header name, e.g. Authorization",
  "值，支持 {变量名}": "Value, supports {variable}",
  "暂无模板，点击“新增模板”开始配置。": "No templates yet. Click “New template” to start.",
  "暂无 Header": "No headers",
  "模板 {index}": "Template {index}",
  "暂无绑定规则，点击“新增规则”开始配置。": "No binding rules yet. Click “New rule” to start.",
  "未配置变量": "No variables",
  "变量名，如 token": "Variable name, e.g. token",
  "模板不存在": "Template not found",
  "至少需要配置一个 Header。": "Configure at least one header.",
  "Header 名称不合法：{name}": "Invalid header name: {name}",
  "模板名称不能为空。": "Template name is required.",
  "模板已应用到列表，点击“保存配置”后生效。": "Template applied to the list. Click “Save” to take effect.",
  "模板及其关联规则已删除，点击“保存配置”后生效。": "Template and its binding rules deleted. Click “Save” to take effect.",
  "请先创建并选择模板。": "Create and select a template first.",
  "Header 规则已应用到列表，点击“保存配置”后生效。": "Header rule applied to the list. Click “Save” to take effect.",
  "Header 规则已删除，点击“保存配置”后生效。": "Header rule deleted. Click “Save” to take effect.",
  "当前没有需要授权的规则，请先配置启用中的 Header 规则。": "There are no active rules to authorize. Configure an enabled header rule first.",
  "未授予域名访问权限，Header 不会注入。": "Site access was not granted, so headers will not be injected.",
  "已授权站点访问权限，Header 规则已生效。": "Site access granted. Header rules are now active.",
  "已授权，但 Header 规则同步失败：{error}": "Authorization granted, but syncing header rules failed: {error}",
  "授权失败：{error}": "Authorization failed: {error}",
  "配置已保存，但尚未授权站点访问，Header 不会注入。请点击“请求 Header”页的“授权站点访问”。": "Settings saved, but site access has not been granted, so headers will not be injected. Open the “Request headers” tab and click “Authorize site access”.",
  "配置已保存，但 Header 注入规则同步失败：{error}": "Settings saved, but syncing header injection rules failed: {error}",
  "Header 模板 {templates} 个、规则 {rules} 条": "{templates} header templates and {rules} rules",
  "{count} 个常用入口": "{count} shortcuts",
  "已导入，但尚未授权站点访问，Header 不会注入。请点击“请求 Header”页的“授权站点访问”。": "Imported, but site access has not been granted, so headers will not be injected. Open the “Request headers” tab and click “Authorize site access”.",
  "已导入，但 Header 注入规则同步失败：{error}": "Imported, but syncing header injection rules failed: {error}",
  "保存变量": "Save variables",
  "Header 注入已关闭": "Header injection is off",
  "打开开关后按规则注入。": "Turn on the switch to inject headers by rule.",
  "当前标签未命中 Header 规则": "No header rule matches this tab",
  "命中 {count} 条规则": "{count} matching rules",
  "未授权站点访问，暂不注入。请到配置页点击“授权站点访问”。": "Site access is not authorized, so headers are not injected. Open settings and click “Authorize site access”.",
  "规则尚未同步到浏览器，请到配置页保存配置或重新授权。": "Rules are not synced to the browser yet. Save settings or authorize again.",
  "仅对请求 URL 满足条件的请求注入。": "Headers are injected only into requests whose URL matches the rule.",
  "模板没有可注入的 Header": "The template has no injectable headers",
  "变量已保存，但尚未授权站点访问，Header 不会注入。": "Variables saved, but site access has not been granted, so headers will not be injected.",
  "变量已保存，但规则同步失败：{error}": "Variables saved, but syncing rules failed: {error}",
  "变量已更新，Header 规则已生效。": "Variables updated. Header rules are active.",
  "Header 注入已开启。": "Header injection enabled.",
  "Header 注入已关闭。": "Header injection disabled.",
  "Header 注入状态已保存，但规则同步失败：{error}": "Header injection setting saved, but syncing rules failed: {error}",
  "新标签页快捷入口": "New tab shortcuts",
  "新建标签页时显示常用入口和最近 14 天的高频工作组，方便直接打开历史页面。默认关闭。": "Show shortcuts and the most-visited pages from the last 14 days on new tabs, so you can reopen a past workspace directly. Off by default.",

  "常用入口与高频访问": "Shortcuts and frequent pages",
  "常用入口": "Shortcuts",
  "把每天要打开的页面放在这里。": "Keep the pages you open every day here.",
  "+ 添加入口": "+ Add shortcut",
  "过去 14 天高频访问": "Frequent pages in the last 14 days",
  "按分组统计，每组最多展示 10 个页面；点 + 可加入常用入口。": "Grouped by workspace, up to 10 pages each. Click + to add a shortcut.",
  "数据只来自本机浏览记录 ·": "Data comes only from local browsing history ·",
  "添加入口": "Add shortcut",
  "编辑入口": "Edit shortcut",
  "名称": "Name",
  "网址": "URL",
  "可留空，默认使用域名": "Optional; the domain is used by default",
  "取消": "Cancel",
  "保存": "Save",
  "编辑 {title}": "Edit {title}",
  "删除 {title}": "Delete {title}",
  "删除「{title}」？": "Delete “{title}”?",
  "入口已删除": "Shortcut deleted",
  "正在统计本机最近 14 天的浏览记录…": "Reading local browsing history from the last 14 days…",
  "正在统计分组访问…": "Counting visits by workspace…",
  "统计失败": "Statistics failed",
  "需要历史记录权限": "History permission required",
  "请重新加载扩展以启用 history 权限，然后刷新统计。": "Reload the extension to enable the history permission, then refresh.",
  "刷新统计": "Refresh",
  "无法读取浏览记录": "Unable to read browsing history",
  "请检查扩展权限后重试。": "Check the extension permissions and try again.",
  "过去 14 天没有分组访问记录。": "No grouped visits in the last 14 days.",
  "还没有高频访问记录": "No frequent pages yet",
  "过去 14 天没有命中分组规则的浏览记录。先配置分组规则，访问一段时间后再回来看看。": "No browsing history matched your grouping rules in the last 14 days. Configure rules, browse for a while, then come back.",
  "去配置分组规则": "Configure grouping rules",
  "按分组统计，每组最多 10 个页面 · 点 + 加入常用 · 更新于 {time}": "Grouped by workspace, up to 10 pages each · click + to add a shortcut · updated at {time}",
  "打开该组全部页面": "Open all pages in this workspace",
  "Top {top} · 累计 {visits} 次": "Top {top} · {visits} visits",
  "打开全部": "Open all",
  "+ 常用": "+ Shortcut",
  "✓ 已加": "✓ Added",
  "已在常用入口": "Already in shortcuts",
  "加入常用入口": "Add to shortcuts",
  "加入常用入口：{title}": "Add to shortcuts: {title}",
  "已加入常用入口": "Added to shortcuts",
  "加入常用入口失败": "Failed to add shortcut",
  "打开失败：{error}": "Open failed: {error}",
  "入口已更新": "Shortcut updated",
  "入口已添加": "Shortcut added",
  "保存失败。": "Save failed.",
  "{visits} 次": "{visits} visits",
  "请输入网址。": "Enter a URL.",
  "网址格式不正确。": "Invalid URL.",
  "只支持 http / https 网址。": "Only http / https URLs are supported.",
  "常用入口最多 {count} 个。": "You can add up to {count} shortcuts.",
  "这个网址已经在常用入口里了。": "This URL is already in shortcuts.",
};

let currentLanguage = "zh";

function detectLanguage(stored) {
  if (stored === "en" || stored === "zh") {
    return stored;
  }
  const browserLanguage = String(navigator.language || "").toLowerCase();
  return browserLanguage.startsWith("zh") ? "zh" : "en";
}

export async function initI18n() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.UI_LANGUAGE);
  currentLanguage = detectLanguage(data[STORAGE_KEYS.UI_LANGUAGE]);
  return currentLanguage;
}

export function getLanguage() {
  return currentLanguage;
}

export function t(text) {
  if (currentLanguage !== "en") {
    return text;
  }
  return EN[text] || text;
}

export function tf(template, params) {
  let output = t(template);
  for (const [key, value] of Object.entries(params || {})) {
    output = output.split(`{${key}}`).join(String(value));
  }
  return output;
}

export async function setLanguage(language) {
  currentLanguage = language === "en" ? "en" : "zh";
  await chrome.storage.local.set({ [STORAGE_KEYS.UI_LANGUAGE]: currentLanguage });
  return currentLanguage;
}

export function applyI18n(root = document) {
  if (currentLanguage !== "en") {
    return;
  }

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) {
    textNodes.push(walker.currentNode);
  }
  for (const node of textNodes) {
    const raw = node.nodeValue;
    const trimmed = raw.trim();
    if (!trimmed || !EN[trimmed]) {
      continue;
    }
    node.nodeValue = raw.replace(trimmed, EN[trimmed]);
  }

  for (const element of root.querySelectorAll("*")) {
    for (const attribute of ["placeholder", "title", "aria-label"]) {
      const value = element.getAttribute(attribute);
      if (!value) {
        continue;
      }
      const trimmed = value.trim();
      if (EN[trimmed]) {
        element.setAttribute(attribute, EN[trimmed]);
      }
    }
  }
}
