import {
  DUPLICATE_ACTION_STATUSES,
  DUPLICATE_STRATEGY_OPTIONS,
  MESSAGE_TYPES,
} from "../shared/constants.js";
import { normalizeRuleList } from "../shared/duplicate-url-rules.js";
import {
  applyI18n,
  getLanguage,
  initI18n,
  setLanguage,
  t,
  tf,
} from "../shared/i18n.js";
import { generateId } from "../shared/storage.js";

const $ = (id) => document.getElementById(id);

const STATUS_LABELS = {
  [DUPLICATE_ACTION_STATUSES.SUCCESS]: "成功",
  [DUPLICATE_ACTION_STATUSES.FAILED]: "失败",
  [DUPLICATE_ACTION_STATUSES.SKIPPED]: "跳过",
};

const EXPORT_SCOPE_LABELS = {
  all: "全部功能",
  duplicate: "仅标签去重",
  group: "仅自动分组",
};

const COLOR_LABELS = {
  grey: "灰色",
  blue: "蓝色",
  red: "红色",
  yellow: "黄色",
  green: "绿色",
  pink: "粉色",
  purple: "紫色",
  cyan: "青色",
  orange: "橙色",
};

const TARGET_LABELS = { hostname: "域名", url: "完整 URL", title: "网页标题" };
const OPERATOR_LABELS = {
  contains: "包含",
  startsWith: "前缀",
  endsWith: "后缀",
  equals: "完全相等",
};

let configState = null;
let selectedRuleId = null;
let saveResetTimer = null;

const SAVE_BUTTON_TEXT = "保存配置";

function setStatus(message, isError) {
  $("status").textContent = message ? t(message) : "";
  $("status").style.color = isError ? "#d33f49" : "#677089";
}

function clearSaveResetTimer() {
  if (saveResetTimer) {
    clearTimeout(saveResetTimer);
    saveResetTimer = null;
  }
}

function setSaveState(state, message) {
  clearSaveResetTimer();

  const button = $("saveAll");
  const feedback = $("saveFeedback");

  button.classList.remove("saving", "success", "error");
  feedback.classList.remove("success", "error");
  feedback.textContent = message ? t(message) : "";

  if (state === "saving") {
    button.disabled = true;
    button.classList.add("saving");
    button.textContent = t("保存中…");
    return;
  }

  button.disabled = false;

  if (state === "success") {
    button.classList.add("success");
    button.textContent = t("已保存");
    feedback.classList.add("success");
    saveResetTimer = setTimeout(() => setSaveState("idle"), 1800);
    return;
  }

  if (state === "error") {
    button.classList.add("error");
    button.textContent = t("保存失败");
    feedback.classList.add("error");
    saveResetTimer = setTimeout(() => setSaveState("idle"), 2400);
    return;
  }

  button.textContent = t(SAVE_BUTTON_TEXT);
  feedback.textContent = "";
}

function setDialogStatus(message, isError) {
  $("textDialogStatus").textContent = message ? t(message) : "";
  $("textDialogStatus").style.color = isError ? "#d33f49" : "#677089";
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

function activatePanel(panelName) {
  document.querySelectorAll(".tab").forEach((tab) => {
    const active = tab.dataset.panel === panelName;
    tab.classList.toggle("active", active);
    tab.setAttribute("aria-selected", String(active));
  });
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.classList.toggle("active", panel.id === `panel-${panelName}`);
  });
}

function renderStrategyOptions() {
  const select = $("duplicateStrategy");
  for (const option of DUPLICATE_STRATEGY_OPTIONS) {
    const element = document.createElement("option");
    element.value = option.value;
    element.textContent = t(option.label);
    select.appendChild(element);
  }
}

function applyConfigState(state) {
  configState = state;
  if (!selectedRuleId || !state.group.rules.some((rule) => rule.id === selectedRuleId)) {
    selectedRuleId = state.group.rules.length ? state.group.rules[0].id : null;
  }
  renderGeneral();
  renderDuplicateSettings();
  renderRules();
  renderEditor();
  renderHistory();
}

function renderGeneral() {
  const settings = configState.group.settings;
  $("autoGroupEnabled").checked = settings.autoGroupEnabled;
  $("runOnStartup").checked = settings.runOnStartup;
  $("includePinnedTabs").checked = settings.includePinnedTabs;
  $("contextMenuEnabled").checked = settings.contextMenuEnabled;
  $("sameNameGroupPolicy").value = settings.sameNameGroupPolicy;
  $("historyTabPolicy").value = settings.historyTabPolicy;
  $("manualOrganizeDefaultScope").value = settings.manualOrganizeDefaultScope;
  $("duplicateEnabled").checked = configState.duplicate.settings.enabled;
  $("uiLanguage").value = getLanguage();
}

function renderDuplicateSettings() {
  const settings = configState.duplicate.settings;
  $("duplicateStrategy").value = settings.duplicateStrategy;
  $("maxActionHistory").value = String(settings.maxActionHistory);
  $("duplicateScope").value = settings.scope;
  $("whitelist").value = settings.whitelist.join("\n");
  $("blacklist").value = settings.blacklist.join("\n");
}

function conditionSummary(rule) {
  return rule.conditions
    .map(
      (condition) =>
        `${t(TARGET_LABELS[condition.target] || condition.target)} ${t(
          OPERATOR_LABELS[condition.operator] || condition.operator
        )} ${condition.value}`
    )
    .join(` ${t("或")} `);
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderRules() {
  const list = $("rulesList");
  list.innerHTML = "";

  const rules = [...configState.group.rules].sort((a, b) => a.priority - b.priority);
  for (const [index, rule] of rules.entries()) {
    const item = document.createElement("div");
    item.className = `rule-item${rule.id === selectedRuleId ? " active" : ""}`;
    const enabledLabel = rule.enabled ? t("启用") : t("禁用");
    const colorLabel =
      rule.colorMode === "fixed"
        ? tf("固定颜色 {color}", {
            color: t(COLOR_LABELS[rule.fixedColor] || rule.fixedColor),
          })
        : t("随机颜色");
    item.innerHTML = `
      <strong>${escapeHtml(rule.ruleName)} → ${escapeHtml(rule.groupName)}</strong>
      <span class="rule-meta">${enabledLabel} · ${tf("第 {index} 位", {
        index: index + 1,
      })} · ${tf("优先级 {priority}", { priority: rule.priority })} · ${escapeHtml(
        conditionSummary(rule)
      )}</span>
      <span class="rule-meta">${colorLabel}</span>
      <span class="rule-actions">
        <button type="button" data-action="up">${t("上移")}</button>
        <button type="button" data-action="down">${t("下移")}</button>
        <label class="priority-jump">
          <span>${t("移动到第")}</span>
          <input type="number" data-action="position" min="1" max="${rules.length}" value="${index + 1}">
          <span>${t("位")}</span>
        </label>
        <button type="button" data-action="jump">${t("移动")}</button>
      </span>
    `;
    item.addEventListener("click", () => {
      selectedRuleId = rule.id;
      renderRules();
      renderEditor();
    });
    item.querySelector('[data-action="up"]').addEventListener("click", (event) => {
      event.stopPropagation();
      moveRule(rule.id, -1);
    });
    item.querySelector('[data-action="down"]').addEventListener("click", (event) => {
      event.stopPropagation();
      moveRule(rule.id, 1);
    });
    item.querySelector('[data-action="position"]').addEventListener("click", (event) => {
      event.stopPropagation();
    });
    item.querySelector('[data-action="position"]').addEventListener("keydown", (event) => {
      event.stopPropagation();
      if (event.key === "Enter") {
        event.preventDefault();
        moveRuleToPosition(rule.id, event.currentTarget.value);
      }
    });
    item.querySelector('[data-action="jump"]').addEventListener("click", (event) => {
      event.stopPropagation();
      const positionInput = item.querySelector('[data-action="position"]');
      moveRuleToPosition(rule.id, positionInput.value);
    });
    list.appendChild(item);
  }
}

function createConditionRow(condition) {
  const row = document.createElement("div");
  row.className = "condition-row";
  row.innerHTML = `
    <select data-field="target">
      <option value="hostname">${t("域名")}</option>
      <option value="url">${t("完整 URL")}</option>
      <option value="title">${t("网页标题")}</option>
    </select>
    <select data-field="operator">
      <option value="contains">${t("包含")}</option>
      <option value="startsWith">${t("前缀")}</option>
      <option value="endsWith">${t("后缀")}</option>
      <option value="equals">${t("完全相等")}</option>
    </select>
    <input data-field="value" placeholder="${t("关键字")}">
    <button type="button" data-action="remove">${t("删除")}</button>
  `;
  row.querySelector('[data-field="target"]').value = condition.target || "url";
  row.querySelector('[data-field="operator"]').value = condition.operator || "contains";
  row.querySelector('[data-field="value"]').value = condition.value || "";
  row.querySelector('[data-action="remove"]').addEventListener("click", () => row.remove());
  return row;
}

function selectedRule() {
  return (
    configState.group.rules.find((rule) => rule.id === selectedRuleId) ||
    configState.group.rules[0] ||
    null
  );
}

function renderEditor() {
  const rule = selectedRule();
  if (!rule) {
    $("ruleForm").reset();
    $("conditions").innerHTML = "";
    return;
  }

  selectedRuleId = rule.id;
  $("ruleId").value = rule.id;
  $("ruleName").value = rule.ruleName;
  $("groupName").value = rule.groupName;
  $("enabled").checked = rule.enabled;
  $("colorMode").value = rule.colorMode;
  $("fixedColor").value = rule.fixedColor;
  $("conditions").innerHTML = "";
  rule.conditions.forEach((condition) => $("conditions").appendChild(createConditionRow(condition)));
}

function readGroupSettings() {
  return {
    autoGroupEnabled: $("autoGroupEnabled").checked,
    runOnStartup: $("runOnStartup").checked,
    includePinnedTabs: $("includePinnedTabs").checked,
    contextMenuEnabled: $("contextMenuEnabled").checked,
    sameNameGroupPolicy: $("sameNameGroupPolicy").value,
    historyTabPolicy: $("historyTabPolicy").value,
    manualOrganizeDefaultScope: $("manualOrganizeDefaultScope").value,
  };
}

function normalizePositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

function readDuplicateSettings() {
  const current = configState.duplicate.settings;
  return {
    enabled: $("duplicateEnabled").checked,
    duplicateStrategy: $("duplicateStrategy").value,
    whitelist: normalizeRuleList($("whitelist").value.split(/\r?\n/)),
    blacklist: normalizeRuleList($("blacklist").value.split(/\r?\n/)),
    scope: $("duplicateScope").value,
    maxActionHistory: normalizePositiveInteger(
      $("maxActionHistory").value,
      current.maxActionHistory
    ),
  };
}

function readConditions() {
  return [...$("conditions").querySelectorAll(".condition-row")]
    .map((row, index) => ({
      id: `condition-${index + 1}`,
      target: row.querySelector('[data-field="target"]').value,
      operator: row.querySelector('[data-field="operator"]').value,
      value: row.querySelector('[data-field="value"]').value.trim(),
    }))
    .filter((condition) => condition.value);
}

function readRuleFromForm() {
  const conditions = readConditions();
  if (!conditions.length) {
    throw new Error(t("至少需要一条匹配条件。"));
  }

  const existing = selectedRule() || {};
  return {
    id: $("ruleId").value || generateId("rule"),
    enabled: $("enabled").checked,
    priority: existing.priority || (configState.group.rules.length + 1) * 10,
    ruleName: $("ruleName").value.trim(),
    groupName: $("groupName").value.trim(),
    colorMode: $("colorMode").value,
    fixedColor: $("fixedColor").value,
    matchMode: "OR",
    conditions,
    createdAt: existing.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
}

function applyRuleToList(event) {
  event.preventDefault();
  try {
    const rule = readRuleFromForm();
    if (!rule.ruleName || !rule.groupName) {
      throw new Error(t("规则名称和分组名称不能为空。"));
    }
    const index = configState.group.rules.findIndex((item) => item.id === rule.id);
    if (index >= 0) {
      configState.group.rules[index] = rule;
    } else {
      configState.group.rules.push(rule);
    }
    selectedRuleId = rule.id;
    renderRules();
    renderEditor();
    setStatus("已应用到列表，点击“保存配置”后生效。");
  } catch (error) {
    setStatus(error.message, true);
  }
}

function newRule() {
  const rule = {
    id: generateId("rule"),
    enabled: true,
    priority: (configState.group.rules.length + 1) * 10,
    ruleName: t("新规则"),
    groupName: t("新分组"),
    colorMode: "random",
    fixedColor: "blue",
    matchMode: "OR",
    conditions: [{ id: "condition-1", target: "url", operator: "contains", value: "" }],
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
  configState.group.rules.push(rule);
  selectedRuleId = rule.id;
  renderRules();
  renderEditor();
}

function moveRule(ruleId, direction) {
  const rules = [...configState.group.rules].sort((a, b) => a.priority - b.priority);
  const index = rules.findIndex((rule) => rule.id === ruleId);
  const targetIndex = index + direction;
  if (index < 0 || targetIndex < 0 || targetIndex >= rules.length) {
    return;
  }
  const [rule] = rules.splice(index, 1);
  rules.splice(targetIndex, 0, rule);
  configState.group.rules = rules.map((item, itemIndex) => ({
    ...item,
    priority: (itemIndex + 1) * 10,
  }));
  selectedRuleId = ruleId;
  renderRules();
  renderEditor();
  setStatus("规则优先级已调整，点击“保存配置”后生效。");
}

function moveRuleToPosition(ruleId, positionValue) {
  const rules = [...configState.group.rules].sort((a, b) => a.priority - b.priority);
  const index = rules.findIndex((rule) => rule.id === ruleId);
  if (index < 0) {
    return;
  }

  const targetPosition = Number.parseInt(positionValue, 10);
  if (!Number.isInteger(targetPosition) || targetPosition < 1 || targetPosition > rules.length) {
    setStatus(tf("请输入 1 到 {max} 之间的位置。", { max: rules.length }), true);
    return;
  }

  const targetIndex = targetPosition - 1;
  if (targetIndex === index) {
    setStatus("规则已经在目标位置。");
    return;
  }

  const [rule] = rules.splice(index, 1);
  rules.splice(targetIndex, 0, rule);
  configState.group.rules = rules.map((item, itemIndex) => ({
    ...item,
    priority: (itemIndex + 1) * 10,
  }));
  selectedRuleId = ruleId;
  renderRules();
  renderEditor();
  setStatus(
    tf("已移动到第 {position} 位，点击“保存配置”后生效。", {
      position: targetPosition,
    })
  );
}

function deleteRule() {
  if (!selectedRuleId) {
    return;
  }
  configState.group.rules = configState.group.rules.filter((rule) => rule.id !== selectedRuleId);
  selectedRuleId = configState.group.rules.length ? configState.group.rules[0].id : null;
  renderRules();
  renderEditor();
  setStatus("已从列表删除，点击“保存配置”后生效。");
}

function formatTimestamp(timestamp) {
  if (typeof timestamp !== "number") {
    return t("时间未知");
  }
  return new Date(timestamp).toLocaleString();
}

function formatStrategy(strategy) {
  const option = DUPLICATE_STRATEGY_OPTIONS.find((item) => item.value === strategy);
  return option ? t(option.label) : strategy || t("未知策略");
}

function renderHistory() {
  const list = $("historyList");
  const history = configState.duplicate.actionHistory;
  list.innerHTML = "";

  if (!history.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = t("暂无处理记录。");
    list.appendChild(empty);
    return;
  }

  for (const record of history) {
    const item = document.createElement("div");
    item.className = "history-item";

    const header = document.createElement("div");
    header.className = "history-item-header";

    const title = document.createElement("strong");
    title.textContent = formatStrategy(record.strategy);

    const pill = document.createElement("span");
    pill.className = `pill ${record.status}`;
    pill.textContent = t(STATUS_LABELS[record.status] || record.status);

    header.append(title, pill);

    const meta = document.createElement("div");
    meta.className = "history-item-meta";
    meta.textContent = formatTimestamp(record.timestamp);

    const closedUrl = document.createElement("div");
    closedUrl.className = "history-item-url";
    closedUrl.textContent = record.closedTabUrl
      ? tf("关闭的标签页：{url}", { url: record.closedTabUrl })
      : t("未关闭标签页。");

    const currentUrl = document.createElement("div");
    currentUrl.className = "history-item-url";
    currentUrl.textContent = record.currentTabUrl
      ? tf("触发标签页：{url}", { url: record.currentTabUrl })
      : t("触发地址不可用。");

    item.append(header, meta, closedUrl, currentUrl);
    list.appendChild(item);
  }
}

async function refreshHistory() {
  const state = await sendMessage(MESSAGE_TYPES.GET_CONFIG_STATE);
  configState.duplicate.actionHistory = state.duplicate.actionHistory;
  renderHistory();
}

async function saveAll() {
  if ($("saveAll").disabled) {
    return;
  }

  const rules = configState.group.rules.map((rule, index) => ({
    ...rule,
    priority: (index + 1) * 10,
  }));

  setSaveState("saving", "正在保存…");

  try {
    const state = await sendMessage(MESSAGE_TYPES.SAVE_OPTIONS, {
      rules,
      settings: readGroupSettings(),
      duplicateSettings: readDuplicateSettings(),
    });
    applyConfigState(state);
    setStatus("配置已保存。");
    setSaveState("success", "配置已保存");
  } catch (error) {
    setStatus(error.message, true);
    setSaveState("error", error.message);
  }
}

function readExportScope() {
  const select = $("exportScope");
  return select ? select.value : "all";
}

async function exportConfigData() {
  return sendMessage(MESSAGE_TYPES.EXPORT_CONFIG, { scope: readExportScope() });
}

async function exportFile() {
  const scope = readExportScope();
  const data = await exportConfigData();
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `tab-workspace-config-${scope}-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  setStatus(
    tf("配置文件已导出（{scope}）。", {
      scope: t(EXPORT_SCOPE_LABELS[scope] || scope),
    })
  );
}

async function importContent(content) {
  const result = await sendMessage(MESSAGE_TYPES.IMPORT_CONFIG, { content });
  applyConfigState(result.state);

  const parts = [];
  if (result.summary.rulesImported) {
    parts.push(tf("{count} 条分组规则", { count: result.summary.ruleCount }));
  }
  if (result.summary.groupSettingsImported) {
    parts.push(t("分组设置"));
  }
  if (result.summary.duplicateImported) {
    parts.push(t("去重配置"));
  }
  setStatus(
    tf("已导入：{parts}。", {
      parts: parts.join(t("、")) || t("配置"),
    })
  );
}

async function importFile(event) {
  const file = event.target.files[0];
  if (!file) {
    return;
  }
  try {
    await importContent(await file.text());
  } catch (error) {
    setStatus(error.message, true);
  } finally {
    event.target.value = "";
  }
}

async function openExportText() {
  const scope = readExportScope();
  $("textDialogTitle").textContent = t("配置文本");
  $("textDialogHint").textContent = tf(
    "导出范围：{scope}。可复制以下 JSON 文本保存或分享。",
    { scope: t(EXPORT_SCOPE_LABELS[scope] || scope) }
  );
  $("textDialogCopy").hidden = false;
  $("textDialogImport").hidden = true;
  setDialogStatus("");
  try {
    const data = await exportConfigData();
    $("textDialogInput").value = JSON.stringify(data, null, 2);
    $("textDialog").showModal();
  } catch (error) {
    setStatus(error.message, true);
  }
}

function openImportText() {
  $("textDialogTitle").textContent = t("粘贴配置文本");
  $("textDialogHint").textContent = t("粘贴 JSON 文本后点击“解析并导入”，导入会覆盖对应配置。");
  $("textDialogCopy").hidden = true;
  $("textDialogImport").hidden = false;
  $("textDialogInput").value = "";
  setDialogStatus("");
  $("textDialog").showModal();
  $("textDialogInput").focus();
}

async function copyDialogText() {
  try {
    await navigator.clipboard.writeText($("textDialogInput").value);
    setDialogStatus("已复制到剪贴板。");
  } catch {
    $("textDialogInput").select();
    setDialogStatus("已选中文本，请按 ⌘C / Ctrl+C 复制。", true);
  }
}

async function importDialogText() {
  try {
    await importContent($("textDialogInput").value);
    $("textDialog").close();
  } catch (error) {
    setDialogStatus(error.message, true);
  }
}

function bindEvents() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => activatePanel(tab.dataset.panel));
  });

  $("saveAll").addEventListener("click", () => {
    void saveAll();
  });

  $("ruleForm").addEventListener("submit", applyRuleToList);
  $("newRule").addEventListener("click", newRule);
  $("deleteRule").addEventListener("click", deleteRule);
  $("addCondition").addEventListener("click", () => {
    $("conditions").appendChild(
      createConditionRow({ target: "url", operator: "contains", value: "" })
    );
  });

  $("uiLanguage").addEventListener("change", async () => {
    await setLanguage($("uiLanguage").value);
    window.location.reload();
  });

  $("refreshHistory").addEventListener("click", () => {
    refreshHistory().catch((error) => setStatus(error.message, true));
  });

  $("importFile").addEventListener("change", importFile);
  $("exportFile").addEventListener("click", () => {
    exportFile().catch((error) => setStatus(error.message, true));
  });
  $("openExportText").addEventListener("click", () => {
    openExportText().catch((error) => setStatus(error.message, true));
  });
  $("openImportText").addEventListener("click", openImportText);
  $("textDialogCopy").addEventListener("click", copyDialogText);
  $("textDialogImport").addEventListener("click", importDialogText);
}

async function init() {
  await initI18n();
  applyI18n(document);
  renderStrategyOptions();
  bindEvents();
  applyConfigState(await sendMessage(MESSAGE_TYPES.GET_CONFIG_STATE));
}

init().catch((error) => setStatus(error.message, true));
