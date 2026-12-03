import { MESSAGE_TYPES } from "../shared/constants.js";
import { applyI18n, initI18n, t, tf } from "../shared/i18n.js";

const $ = (id) => document.getElementById(id);

const CONDITION_TARGET_LABELS = { hostname: "域名", url: "完整 URL" };
const CONDITION_OPERATOR_LABELS = {
  contains: "包含",
  startsWith: "前缀",
  endsWith: "后缀",
  equals: "完全相等",
};

let headerMatches = [];
let headerAuthorized = true;
let headerEnabled = false;

function setStatus(message, isError) {
  $("status").textContent = message ? t(message) : "";
  $("status").style.color = isError ? "#d33f49" : "#677089";
}

function sendMessage(type, payload) {
  return chrome.runtime.sendMessage({ type, payload }).then((response) => {
    if (!response || !response.ok) {
      throw new Error(
        response && response.error ? response.error.message : t("操作失败")
      );
    }
    return response.data;
  });
}

function formatConditions(conditions) {
  return conditions
    .map(
      (condition) =>
        `${t(CONDITION_TARGET_LABELS[condition.target] || condition.target)} ${t(
          CONDITION_OPERATOR_LABELS[condition.operator] || condition.operator
        )} ${condition.value}`
    )
    .join(` ${t("或")} `);
}

function renderHeaderMatches(matches, authorized, dynamicRuleCount, enabled) {
  headerMatches = Array.isArray(matches) ? matches : [];
  headerAuthorized = authorized !== false;
  headerEnabled = enabled === true;
  const list = $("headerMatchList");
  const note = $("headerMatchNote");
  list.innerHTML = "";

  if (!headerEnabled) {
    $("headerMatchInfo").textContent = t("Header 注入已关闭");
    $("headerMatchInfo").style.color = "";
    note.textContent = t("打开开关后按规则注入。");
    note.style.color = "#677089";
    $("saveHeaderVariables").classList.add("hidden");
    return;
  }

  if (!headerMatches.length) {
    $("headerMatchInfo").textContent = t("当前标签未命中 Header 规则");
    $("headerMatchInfo").style.color = "";
    note.textContent = "";
    $("saveHeaderVariables").classList.add("hidden");
    return;
  }

  $("headerMatchInfo").textContent = tf("命中 {count} 条规则", {
    count: headerMatches.length,
  });
  $("headerMatchInfo").style.color = "";

  if (!headerAuthorized) {
    note.textContent = t("未授权站点访问，暂不注入。请到配置页点击“授权站点访问”。");
    note.style.color = "#d33f49";
  } else if (typeof dynamicRuleCount === "number" && dynamicRuleCount === 0) {
    note.textContent = t("规则尚未同步到浏览器，请到配置页保存配置或重新授权。");
    note.style.color = "#d33f49";
  } else {
    note.textContent = t("仅对请求 URL 满足条件的请求注入。");
    note.style.color = "#677089";
  }

  for (const match of headerMatches) {
    const item = document.createElement("div");
    item.className = "header-match-item";

    const title = document.createElement("div");
    title.className = "header-match-title";
    title.textContent = match.templateName;

    const meta = document.createElement("div");
    meta.className = "header-match-meta";
    meta.textContent = formatConditions(match.conditions);

    const headers = document.createElement("div");
    headers.className = "header-match-headers";
    headers.textContent = match.headers.length
      ? match.headers.map((header) => `${header.name}: ${header.value}`).join("\n")
      : t("模板没有可注入的 Header");

    item.append(title, meta, headers);

    for (const variable of match.variables) {
      const row = document.createElement("div");
      row.className = "variable-row";

      const label = document.createElement("label");
      label.textContent = variable.name;

      const input = document.createElement("input");
      input.value = variable.value;
      input.dataset.ruleId = match.ruleId;
      input.dataset.variableName = variable.name;

      row.append(label, input);
      item.appendChild(row);
    }

    list.appendChild(item);
  }

  $("saveHeaderVariables").classList.toggle(
    "hidden",
    !headerMatches.some((match) => match.variables.length)
  );
}

async function loadHeaderMatch() {
  const data = await sendMessage(MESSAGE_TYPES.GET_HEADER_TAB_MATCH);
  renderHeaderMatches(data.matches, data.authorized, data.dynamicRuleCount, data.enabled);
}

async function load() {
  const state = await sendMessage(MESSAGE_TYPES.GET_CONFIG_STATE);
  $("duplicateEnabled").checked = state.duplicate.settings.enabled;
  $("autoGroupEnabled").checked = state.group.settings.autoGroupEnabled;
  headerEnabled = state.header.settings.enabled === true;
  $("headerEnabled").checked = headerEnabled;

  const match = await sendMessage(MESSAGE_TYPES.GET_CURRENT_TAB_MATCH);
  if (match.rule) {
    $("matchInfo").textContent = `${match.rule.ruleName} → ${match.targetGroupName}`;
  } else {
    $("matchInfo").textContent = t("当前标签未命中规则");
  }

  await loadHeaderMatch();
}

async function saveHeaderVariables() {
  const updates = new Map();
  document.querySelectorAll("#headerMatchList input[data-rule-id]").forEach((input) => {
    const ruleId = input.dataset.ruleId;
    if (!updates.has(ruleId)) {
      updates.set(ruleId, []);
    }
    updates.get(ruleId).push({ name: input.dataset.variableName, value: input.value });
  });

  if (!updates.size) {
    return;
  }

  const result = await sendMessage(MESSAGE_TYPES.UPDATE_HEADER_VARIABLES, {
    updates: [...updates.entries()].map(([ruleId, variables]) => ({ ruleId, variables })),
  });
  renderHeaderMatches(
    result.matches,
    result.authorized,
    result.dynamicRuleCount,
    result.enabled
  );

  if (
    result.headerSync &&
    result.headerSync.missingOrigins &&
    result.headerSync.missingOrigins.length
  ) {
    setStatus("变量已保存，但尚未授权站点访问，Header 不会注入。", true);
  } else if (result.headerSync && result.headerSync.ok === false) {
    setStatus(
      tf("变量已保存，但规则同步失败：{error}", { error: result.headerSync.error }),
      true
    );
  } else {
    setStatus("变量已更新，Header 规则已生效。");
  }
}

async function setDuplicateEnabled() {
  const enabled = $("duplicateEnabled").checked;
  await sendMessage(MESSAGE_TYPES.SET_DUPLICATE_ENABLED, { enabled });
  setStatus(enabled ? "标签去重已开启。" : "标签去重已关闭。");
}

async function setAutoGroupEnabled() {
  const enabled = $("autoGroupEnabled").checked;
  await sendMessage(MESSAGE_TYPES.SET_AUTO_GROUP_ENABLED, { enabled });
  setStatus(enabled ? "自动分组已开启。" : "自动分组已关闭。");
}

async function setHeaderEnabled() {
  const enabled = $("headerEnabled").checked;
  headerEnabled = enabled;
  const result = await sendMessage(MESSAGE_TYPES.SET_HEADER_ENABLED, { enabled });
  if (result.headerSync && result.headerSync.ok === false) {
    setStatus(
      tf("Header 注入状态已保存，但规则同步失败：{error}", {
        error: result.headerSync.error,
      }),
      true
    );
  } else {
    setStatus(enabled ? "Header 注入已开启。" : "Header 注入已关闭。");
  }
  await loadHeaderMatch();
}

async function organize(scope) {
  setStatus("整理中...");
  const result = await sendMessage(MESSAGE_TYPES.ORGANIZE_TABS, { scope });
  setStatus(
    tf("完成：处理 {processed}，跳过 {skipped}，失败 {failed}。", {
      processed: result.processed,
      skipped: result.skipped,
      failed: result.failed,
    }),
    result.failed > 0
  );
}

function bindEvents() {
  $("duplicateEnabled").addEventListener("change", () => {
    setDuplicateEnabled().catch((error) => setStatus(error.message, true));
  });
  $("autoGroupEnabled").addEventListener("change", () => {
    setAutoGroupEnabled().catch((error) => setStatus(error.message, true));
  });
  $("headerEnabled").addEventListener("change", () => {
    setHeaderEnabled().catch((error) => setStatus(error.message, true));
  });
  $("organizeCurrent").addEventListener("click", () => {
    organize("current-window").catch((error) => setStatus(error.message, true));
  });
  $("organizeAll").addEventListener("click", () => {
    organize("all-windows").catch((error) => setStatus(error.message, true));
  });
  $("saveHeaderVariables").addEventListener("click", () => {
    saveHeaderVariables().catch((error) => setStatus(error.message, true));
  });
  $("openOptions").addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });

  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName !== "local") {
      return;
    }
    if (changes.headerTemplates || changes.headerRules || changes.headerSettings) {
      loadHeaderMatch().catch(() => {});
    }
  });
}

async function init() {
  await initI18n();
  applyI18n(document);
  bindEvents();
  await load();
}

init().catch((error) => setStatus(error.message, true));
