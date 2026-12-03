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
