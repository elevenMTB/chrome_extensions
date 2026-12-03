import {
  DUPLICATE_STRATEGY_OPTIONS,
  MESSAGE_TYPES,
  UNDO_STATUSES,
} from "../shared/constants.js";
import { normalizeRuleList } from "../shared/duplicate-url-rules.js";
import { collectHeaderOrigins } from "../shared/header-origins.js";
import { isValidHeaderName } from "../shared/header-store.js";
import { generateId } from "../shared/storage.js";

const $ = (id) => document.getElementById(id);

const UNDO_LABELS = {
  [UNDO_STATUSES.PENDING]: "可撤销",
  [UNDO_STATUSES.EXPIRED]: "已过期",
  [UNDO_STATUSES.DONE]: "已撤销",
  [UNDO_STATUSES.NOT_SUPPORTED]: "不支持撤销",
  [UNDO_STATUSES.FAILED]: "撤销失败",
};

const EXPORT_SCOPE_LABELS = {
  all: "全部功能",
  duplicate: "仅标签去重",
  group: "仅自动分组",
  header: "仅请求 Header",
};

let configState = null;
let selectedRuleId = null;
let selectedTemplateId = null;
let selectedHeaderRuleId = null;
let saveResetTimer = null;

const SAVE_BUTTON_TEXT = "保存配置";

function setStatus(message, isError) {
  $("status").textContent = message || "";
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
  feedback.textContent = message || "";

  if (state === "saving") {
    button.disabled = true;
    button.classList.add("saving");
    button.textContent = "保存中…";
    return;
  }

  button.disabled = false;

  if (state === "success") {
    button.classList.add("success");
    button.textContent = "已保存";
    feedback.classList.add("success");
    saveResetTimer = setTimeout(() => setSaveState("idle"), 1800);
    return;
  }

  if (state === "error") {
    button.classList.add("error");
    button.textContent = "保存失败";
    feedback.classList.add("error");
    saveResetTimer = setTimeout(() => setSaveState("idle"), 2400);
    return;
  }

  button.textContent = SAVE_BUTTON_TEXT;
  feedback.textContent = "";
}

function setDialogStatus(message, isError) {
  $("textDialogStatus").textContent = message || "";
  $("textDialogStatus").style.color = isError ? "#d33f49" : "#677089";
}

function sendMessage(type, payload) {
  return chrome.runtime.sendMessage({ type, payload }).then((response) => {
    if (!response || !response.ok) {
      throw new Error(response && response.error ? response.error.message : "操作失败");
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
    element.textContent = option.label;
    select.appendChild(element);
  }
}

function applyConfigState(state) {
  configState = state;
  if (!selectedRuleId || !state.group.rules.some((rule) => rule.id === selectedRuleId)) {
    selectedRuleId = state.group.rules.length ? state.group.rules[0].id : null;
  }
  if (
    !selectedTemplateId ||
    !state.header.templates.some((template) => template.id === selectedTemplateId)
  ) {
    selectedTemplateId = state.header.templates.length ? state.header.templates[0].id : null;
  }
  if (
    !selectedHeaderRuleId ||
    !state.header.rules.some((rule) => rule.id === selectedHeaderRuleId)
  ) {
    selectedHeaderRuleId = state.header.rules.length ? state.header.rules[0].id : null;
  }
  renderGeneral();
  renderDuplicateSettings();
  renderRules();
  renderEditor();
  renderHistory();
  renderHeaderSettings();
  renderTemplates();
  renderTemplateEditor();
  renderHeaderRules();
  renderHeaderRuleEditor();
}

function renderGeneral() {
  const settings = configState.group.settings;
  $("autoGroupEnabled").checked = settings.autoGroupEnabled;
  $("runOnStartup").checked = settings.runOnStartup;
  $("includePinnedTabs").checked = settings.includePinnedTabs;
  $("newTabEnabled").checked = settings.newTabEnabled !== false;
  $("sameNameGroupPolicy").value = settings.sameNameGroupPolicy;
  $("historyTabPolicy").value = settings.historyTabPolicy;
  $("manualOrganizeDefaultScope").value = settings.manualOrganizeDefaultScope;
  $("duplicateEnabled").checked = configState.duplicate.settings.enabled;
}

function renderDuplicateSettings() {
  const settings = configState.duplicate.settings;
  $("duplicateStrategy").value = settings.duplicateStrategy;
  $("undoWindowSeconds").value = String(settings.undoWindowSeconds);
  $("maxActionHistory").value = String(settings.maxActionHistory);
  $("whitelist").value = settings.whitelist.join("\n");
  $("blacklist").value = settings.blacklist.join("\n");
}

function conditionSummary(rule) {
  return rule.conditions
    .map((condition) => `${condition.target} ${condition.operator} ${condition.value}`)
    .join(" 或 ");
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
    item.innerHTML = `
      <strong>${escapeHtml(rule.ruleName)} → ${escapeHtml(rule.groupName)}</strong>
      <span class="rule-meta">${rule.enabled ? "启用" : "禁用"} · 第 ${index + 1} 位 · 优先级 ${rule.priority} · ${escapeHtml(conditionSummary(rule))}</span>
      <span class="rule-meta">${rule.colorMode === "fixed" ? `固定颜色 ${rule.fixedColor}` : "随机颜色"}</span>
      <span class="rule-actions">
        <button type="button" data-action="up">上移</button>
        <button type="button" data-action="down">下移</button>
        <label class="priority-jump">
          <span>移动到第</span>
          <input type="number" data-action="position" min="1" max="${rules.length}" value="${index + 1}">
          <span>位</span>
        </label>
        <button type="button" data-action="jump">移动</button>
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
      <option value="hostname">域名</option>
      <option value="url">完整 URL</option>
      <option value="title">网页标题</option>
    </select>
    <select data-field="operator">
      <option value="contains">包含</option>
      <option value="startsWith">前缀</option>
      <option value="endsWith">后缀</option>
      <option value="equals">完全相等</option>
    </select>
    <input data-field="value" placeholder="关键字">
    <button type="button" data-action="remove">删除</button>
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
    newTabEnabled: $("newTabEnabled").checked,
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
    scope: current.scope || "all_windows",
    undoWindowSeconds: normalizePositiveInteger(
      $("undoWindowSeconds").value,
      current.undoWindowSeconds
    ),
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
    throw new Error("至少需要一条匹配条件。");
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
      throw new Error("规则名称和分组名称不能为空。");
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
    ruleName: "新规则",
    groupName: "新分组",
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
    setStatus(`请输入 1 到 ${rules.length} 之间的位置。`, true);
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
  setStatus(`已移动到第 ${targetPosition} 位，点击“保存配置”后生效。`);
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

function selectedTemplate() {
  return (
    configState.header.templates.find((template) => template.id === selectedTemplateId) ||
    configState.header.templates[0] ||
    null
  );
}

function selectedHeaderRule() {
  return (
    configState.header.rules.find((rule) => rule.id === selectedHeaderRuleId) ||
    configState.header.rules[0] ||
    null
  );
}

function renderHeaderSettings() {
  $("headerEnabled").checked = configState.header.settings.enabled;
}

function createHeaderRow(header) {
  const row = document.createElement("div");
  row.className = "header-row";
  row.innerHTML = `
    <input data-field="name" placeholder="Header 名称，如 Authorization">
    <input data-field="value" placeholder="值，支持 {变量名}">
    <button type="button" data-action="remove">删除</button>
  `;
  row.querySelector('[data-field="name"]').value = header.name || "";
  row.querySelector('[data-field="value"]').value = header.value || "";
  row.querySelector('[data-action="remove"]').addEventListener("click", () => row.remove());
  return row;
}

function renderTemplates() {
  const list = $("templateList");
  list.innerHTML = "";
  const templates = configState.header.templates;

  if (!templates.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "暂无模板，点击“新增模板”开始配置。";
    list.appendChild(empty);
    return;
  }

  for (const template of templates) {
    const summary =
      template.headers.map((header) => `${header.name}: ${header.value}`).join("；") ||
      "暂无 Header";
    const item = document.createElement("div");
    item.className = `rule-item${template.id === selectedTemplateId ? " active" : ""}`;
    item.innerHTML = `
      <strong>${escapeHtml(template.name)}</strong>
      <span class="rule-meta">${escapeHtml(summary)}</span>
    `;
    item.addEventListener("click", () => {
      selectedTemplateId = template.id;
      renderTemplates();
      renderTemplateEditor();
    });
    list.appendChild(item);
  }
}

function renderTemplateEditor() {
  const template = selectedTemplate();
  if (!template) {
    $("templateForm").reset();
    $("templateHeaders").innerHTML = "";
    return;
  }

  selectedTemplateId = template.id;
  $("templateId").value = template.id;
  $("templateName").value = template.name;
  $("templateHeaders").innerHTML = "";
  template.headers.forEach((header) => $("templateHeaders").appendChild(createHeaderRow(header)));
}

function readTemplateHeaders() {
  return [...$("templateHeaders").querySelectorAll(".header-row")]
    .map((row) => ({
      name: row.querySelector('[data-field="name"]').value.trim(),
      value: row.querySelector('[data-field="value"]').value,
    }))
    .filter((header) => header.name);
}

function readTemplateFromForm() {
  const headers = readTemplateHeaders();
  if (!headers.length) {
    throw new Error("至少需要配置一个 Header。");
  }
  const invalidHeader = headers.find((header) => !isValidHeaderName(header.name));
  if (invalidHeader) {
    throw new Error(`Header 名称不合法：${invalidHeader.name}`);
  }

  return {
    id: $("templateId").value || generateId("template"),
    name: $("templateName").value.trim(),
    headers,
  };
}

function applyTemplateToList(event) {
  event.preventDefault();
  try {
    const template = readTemplateFromForm();
    if (!template.name) {
      throw new Error("模板名称不能为空。");
    }
    const index = configState.header.templates.findIndex((item) => item.id === template.id);
    if (index >= 0) {
      configState.header.templates[index] = template;
    } else {
      configState.header.templates.push(template);
    }
    selectedTemplateId = template.id;
    renderTemplates();
    renderTemplateEditor();
    renderHeaderRules();
    renderHeaderRuleEditor();
    setStatus("模板已应用到列表，点击“保存配置”后生效。");
  } catch (error) {
    setStatus(error.message, true);
  }
}

function newTemplate() {
  const template = {
    id: generateId("template"),
    name: `模板 ${configState.header.templates.length + 1}`,
    headers: [{ name: "", value: "" }],
  };
  configState.header.templates.push(template);
  selectedTemplateId = template.id;
  renderTemplates();
  renderTemplateEditor();
  renderHeaderRules();
  renderHeaderRuleEditor();
}

function deleteTemplate() {
  if (!selectedTemplateId) {
    return;
  }
  configState.header.templates = configState.header.templates.filter(
    (template) => template.id !== selectedTemplateId
  );
  configState.header.rules = configState.header.rules.filter(
    (rule) => rule.templateId !== selectedTemplateId
  );
  selectedTemplateId = configState.header.templates.length
    ? configState.header.templates[0].id
    : null;
  if (!configState.header.rules.some((rule) => rule.id === selectedHeaderRuleId)) {
    selectedHeaderRuleId = configState.header.rules.length
      ? configState.header.rules[0].id
      : null;
  }
  renderTemplates();
  renderTemplateEditor();
  renderHeaderRules();
  renderHeaderRuleEditor();
  setStatus("模板及其关联规则已删除，点击“保存配置”后生效。");
}

function createVariableRow(variable) {
  const row = document.createElement("div");
  row.className = "variable-row";
  row.innerHTML = `
    <input data-field="name" placeholder="变量名，如 token">
    <input data-field="value" placeholder="变量值">
    <button type="button" data-action="remove">删除</button>
  `;
  row.querySelector('[data-field="name"]').value = variable.name || "";
  row.querySelector('[data-field="value"]').value = variable.value || "";
  row.querySelector('[data-action="remove"]').addEventListener("click", () => row.remove());
  return row;
}

function extractTemplateVariableKeys(template) {
  if (!template) {
    return [];
  }

  const keys = [];
  const seen = new Set();

  for (const header of template.headers) {
    for (const match of String(header.value || "").matchAll(/\{([^{}]+)\}/g)) {
      const key = match[1].trim();
      if (!key || seen.has(key)) {
        continue;
      }
      seen.add(key);
      keys.push(key);
    }
  }

  return keys;
}

function syncTemplateVariableRows() {
  const templateId = $("headerRuleTemplate").value;
  const template = configState.header.templates.find((item) => item.id === templateId);
  if (!template) {
    return;
  }

  const existingNames = new Set(
    [...$("headerVariables").querySelectorAll(".variable-row")]
      .map((row) => row.querySelector('[data-field="name"]').value.trim())
      .filter(Boolean)
  );

  for (const key of extractTemplateVariableKeys(template)) {
    if (existingNames.has(key)) {
      continue;
    }
    existingNames.add(key);
    $("headerVariables").appendChild(createVariableRow({ name: key, value: "" }));
  }
}

function templateNameById(templateId) {
  const template = configState.header.templates.find((item) => item.id === templateId);
  return template ? template.name : "模板不存在";
}

const HEADER_TARGET_LABELS = { hostname: "域名", url: "URL" };
const HEADER_OPERATOR_LABELS = {
  contains: "包含",
  startsWith: "前缀",
  endsWith: "后缀",
  equals: "等于",
};

function headerConditionSummary(rule) {
  return rule.conditions
    .map(
      (condition) =>
        `${HEADER_TARGET_LABELS[condition.target] || condition.target} ${
          HEADER_OPERATOR_LABELS[condition.operator] || condition.operator
        } ${condition.value}`
    )
    .join(" 或 ");
}

function createHeaderConditionRow(condition) {
  const row = document.createElement("div");
  row.className = "condition-row";
  row.innerHTML = `
    <select data-field="target">
      <option value="hostname">域名</option>
      <option value="url">完整 URL</option>
    </select>
    <select data-field="operator">
      <option value="contains">包含</option>
      <option value="startsWith">前缀</option>
      <option value="endsWith">后缀</option>
      <option value="equals">完全相等</option>
    </select>
    <input data-field="value" placeholder="关键字">
    <button type="button" data-action="remove">删除</button>
  `;
  row.querySelector('[data-field="target"]').value = condition.target || "hostname";
  row.querySelector('[data-field="operator"]').value = condition.operator || "contains";
  row.querySelector('[data-field="value"]').value = condition.value || "";
  row.querySelector('[data-action="remove"]').addEventListener("click", () => row.remove());
  return row;
}

function renderHeaderRules() {
  const list = $("headerRuleList");
  list.innerHTML = "";
  const rules = configState.header.rules;

  if (!rules.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "暂无绑定规则，点击“新增规则”开始配置。";
    list.appendChild(empty);
    return;
  }

  for (const rule of rules) {
    const variables =
      rule.variables.map((variable) => `${variable.name}=${variable.value}`).join("，") ||
      "未配置变量";
    const item = document.createElement("div");
    item.className = `rule-item${rule.id === selectedHeaderRuleId ? " active" : ""}`;
    item.innerHTML = `
      <strong>${escapeHtml(templateNameById(rule.templateId))}</strong>
      <span class="rule-meta">${rule.enabled ? "启用" : "禁用"} · ${escapeHtml(headerConditionSummary(rule))}</span>
      <span class="rule-meta">${escapeHtml(variables)}</span>
    `;
    item.addEventListener("click", () => {
      selectedHeaderRuleId = rule.id;
      renderHeaderRules();
      renderHeaderRuleEditor();
    });
    list.appendChild(item);
  }
}

function renderHeaderRuleEditor() {
  const select = $("headerRuleTemplate");
  select.innerHTML = "";

  if (!configState.header.templates.length) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "暂无模板";
    select.appendChild(option);
  } else {
    for (const template of configState.header.templates) {
      const option = document.createElement("option");
      option.value = template.id;
      option.textContent = template.name;
      select.appendChild(option);
    }
  }

  const rule = selectedHeaderRule();
  if (!rule) {
    $("headerRuleForm").reset();
    $("headerConditions").innerHTML = "";
    $("headerVariables").innerHTML = "";
    select.value = "";
    return;
  }

  selectedHeaderRuleId = rule.id;
  $("headerRuleId").value = rule.id;
  select.value = rule.templateId;
  if (select.value !== rule.templateId) {
    select.value = configState.header.templates.length
      ? configState.header.templates[0].id
      : "";
  }
  $("headerRuleEnabled").checked = rule.enabled;
  $("headerConditions").innerHTML = "";
  rule.conditions.forEach((condition) =>
    $("headerConditions").appendChild(createHeaderConditionRow(condition))
  );
  $("headerVariables").innerHTML = "";
  rule.variables.forEach((variable) =>
    $("headerVariables").appendChild(createVariableRow(variable))
  );
}

function readHeaderVariables() {
  return [...$("headerVariables").querySelectorAll(".variable-row")]
    .map((row) => ({
      name: row.querySelector('[data-field="name"]').value.trim(),
      value: row.querySelector('[data-field="value"]').value,
    }))
    .filter((variable) => variable.name);
}

function readHeaderConditions() {
  return [...$("headerConditions").querySelectorAll(".condition-row")]
    .map((row, index) => ({
      id: `header-condition-${index + 1}`,
      target: row.querySelector('[data-field="target"]').value,
      operator: row.querySelector('[data-field="operator"]').value,
      value: row.querySelector('[data-field="value"]').value.trim(),
    }))
    .filter((condition) => condition.value);
}

function readHeaderRuleFromForm() {
  const conditions = readHeaderConditions();
  if (!conditions.length) {
    throw new Error("至少需要一条匹配条件。");
  }

  const templateId = $("headerRuleTemplate").value;
  if (!templateId) {
    throw new Error("请先创建并选择模板。");
  }

  const existing = selectedHeaderRule() || {};
  return {
    id: $("headerRuleId").value || generateId("header-rule"),
    enabled: $("headerRuleEnabled").checked,
    priority: existing.priority || (configState.header.rules.length + 1) * 10,
    conditions,
    templateId,
    variables: readHeaderVariables(),
  };
}

function applyHeaderRuleToList(event) {
  event.preventDefault();
  try {
    const rule = readHeaderRuleFromForm();
    const index = configState.header.rules.findIndex((item) => item.id === rule.id);
    if (index >= 0) {
      configState.header.rules[index] = rule;
    } else {
      configState.header.rules.push(rule);
    }
    selectedHeaderRuleId = rule.id;
    renderHeaderRules();
    renderHeaderRuleEditor();
    setStatus("Header 规则已应用到列表，点击“保存配置”后生效。");
  } catch (error) {
    setStatus(error.message, true);
  }
}

function newHeaderRule() {
  const rule = {
    id: generateId("header-rule"),
    enabled: true,
    priority: (configState.header.rules.length + 1) * 10,
    conditions: [
      { id: "header-condition-1", target: "hostname", operator: "contains", value: "" },
    ],
    templateId: configState.header.templates.length ? configState.header.templates[0].id : "",
    variables: [],
  };
  configState.header.rules.push(rule);
  selectedHeaderRuleId = rule.id;
  renderHeaderRules();
  renderHeaderRuleEditor();
  syncTemplateVariableRows();
}

function deleteHeaderRule() {
  if (!selectedHeaderRuleId) {
    return;
  }
  configState.header.rules = configState.header.rules.filter(
    (rule) => rule.id !== selectedHeaderRuleId
  );
  selectedHeaderRuleId = configState.header.rules.length
    ? configState.header.rules[0].id
    : null;
  renderHeaderRules();
  renderHeaderRuleEditor();
  setStatus("Header 规则已删除，点击“保存配置”后生效。");
}

function readHeaderSettings() {
  return { enabled: $("headerEnabled").checked };
}

function setHeaderFeedback(message, isError) {
  const feedback = $("headerFeedback");
  feedback.textContent = message || "";
  feedback.classList.remove("success", "error");
  if (message) {
    feedback.classList.add(isError ? "error" : "success");
  }
}

async function authorizeHeaderPermissions() {
  const headerState = {
    settings: readHeaderSettings(),
    templates: configState.header.templates,
    rules: configState.header.rules,
  };
  const origins = collectHeaderOrigins(headerState);
  if (!origins.length) {
    setHeaderFeedback("当前没有需要授权的规则，请先配置启用中的 Header 规则。", true);
    return;
  }

  try {
    const granted = await chrome.permissions.request({ origins });
    if (!granted) {
      setHeaderFeedback("未授予域名访问权限，Header 不会注入。", true);
      return;
    }

    const sync = await sendMessage(MESSAGE_TYPES.SYNC_HEADER_RULES);
    if (sync.ok) {
      setHeaderFeedback("已授权站点访问权限，Header 规则已生效。");
    } else {
      setHeaderFeedback(`已授权，但 Header 规则同步失败：${sync.error}`, true);
    }
  } catch (error) {
    setHeaderFeedback(`授权失败：${error.message}`, true);
  }
}

function getUndoState(record) {
  if (
    record.undoStatus === UNDO_STATUSES.PENDING &&
    typeof record.undoableUntil === "number" &&
    Date.now() > record.undoableUntil
  ) {
    return UNDO_STATUSES.EXPIRED;
  }
  return record.undoStatus;
}

function formatTimestamp(timestamp) {
  if (typeof timestamp !== "number") {
    return "时间未知";
  }
  return new Date(timestamp).toLocaleString();
}

function formatStrategy(strategy) {
  const option = DUPLICATE_STRATEGY_OPTIONS.find((item) => item.value === strategy);
  return option ? option.label : strategy || "未知策略";
}

function renderHistory() {
  const list = $("historyList");
  const history = configState.duplicate.actionHistory;
  list.innerHTML = "";

  if (!history.length) {
    const empty = document.createElement("p");
    empty.className = "empty-state";
    empty.textContent = "暂无处理记录。";
    list.appendChild(empty);
    $("undoLatest").disabled = true;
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
    pill.className = "pill";
    pill.textContent = UNDO_LABELS[getUndoState(record)] || record.undoStatus;

    header.append(title, pill);

    const meta = document.createElement("div");
    meta.className = "history-item-meta";
    meta.textContent = formatTimestamp(record.timestamp);

    const closedUrl = document.createElement("div");
    closedUrl.className = "history-item-url";
    closedUrl.textContent = record.closedTabUrl
      ? `关闭的标签页：${record.closedTabUrl}`
      : "未关闭标签页。";

    const currentUrl = document.createElement("div");
    currentUrl.className = "history-item-url";
    currentUrl.textContent = record.currentTabUrl
      ? `触发标签页：${record.currentTabUrl}`
      : "触发地址不可用。";

    item.append(header, meta, closedUrl, currentUrl);
    list.appendChild(item);
  }

  $("undoLatest").disabled = !history.some(
    (record) => record.undoable && getUndoState(record) === UNDO_STATUSES.PENDING
  );
}

async function refreshHistory() {
  const state = await sendMessage(MESSAGE_TYPES.GET_CONFIG_STATE);
  configState.duplicate.actionHistory = state.duplicate.actionHistory;
  renderHistory();
}

function flushTemplateEditor() {
  const templateId = $("templateId").value;
  if (!templateId) {
    return;
  }

  const index = configState.header.templates.findIndex((item) => item.id === templateId);
  if (index < 0) {
    return;
  }

  const current = configState.header.templates[index];
  const formName = $("templateName").value.trim();
  const formHeaders = readTemplateHeaders();
  const unchanged =
    formName === current.name &&
    JSON.stringify(formHeaders) === JSON.stringify(current.headers);

  if (unchanged) {
    return;
  }

  configState.header.templates[index] = readTemplateFromForm();
  renderTemplates();
  renderHeaderRules();
}

async function saveAll() {
  if ($("saveAll").disabled) {
    return;
  }

  try {
    flushTemplateEditor();
  } catch (error) {
    setStatus(error.message, true);
    setSaveState("error", "模板未应用到列表");
    return;
  }

  const headerState = {
    settings: readHeaderSettings(),
    templates: configState.header.templates,
    rules: configState.header.rules,
  };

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
      headerSettings: headerState.settings,
      headerTemplates: headerState.templates,
      headerRules: headerState.rules,
    });
    applyConfigState(state);

    const headerSync = state.headerSync;
    if (headerSync && headerSync.missingOrigins && headerSync.missingOrigins.length) {
      setStatus(
        "配置已保存，但尚未授权站点访问，Header 不会注入。请点击“请求 Header”页的“授权站点访问”。",
        true
      );
      setSaveState("error", "尚未授权站点访问");
      return;
    }
    if (headerSync && headerSync.ok === false) {
      setStatus(`配置已保存，但 Header 注入规则同步失败：${headerSync.error}`, true);
      setSaveState("error", "Header 规则同步失败");
      return;
    }

    setStatus("配置已保存。");
    setSaveState("success", "配置已保存");
  } catch (error) {
    setStatus(error.message, true);
    setSaveState("error", error.message);
  }
}

async function undoLatest() {
  setStatus("");
  try {
    await sendMessage(MESSAGE_TYPES.UNDO_LATEST_ACTION);
    setStatus("已撤销最近一次去重操作。");
  } catch (error) {
    setStatus(error.message, true);
  }
  await refreshHistory();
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
  link.download = `tab-smart-helper-config-${scope}-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
  setStatus(`配置文件已导出（${EXPORT_SCOPE_LABELS[scope] || scope}）。`);
}

async function importContent(content) {
  const result = await sendMessage(MESSAGE_TYPES.IMPORT_CONFIG, { content });
  applyConfigState(result.state);

  const parts = [];
  if (result.summary.rulesImported) {
    parts.push(`${result.summary.ruleCount} 条分组规则`);
  }
  if (result.summary.groupSettingsImported) {
    parts.push("分组设置");
  }
  if (result.summary.duplicateImported) {
    parts.push("去重配置");
  }
  if (result.summary.headerImported) {
    parts.push(
      `Header 模板 ${result.summary.headerTemplateCount} 个、规则 ${result.summary.headerRuleCount} 条`
    );
  }
  if (result.summary.quickLinksImported) {
    parts.push(`${result.summary.quickLinkCount} 个常用入口`);
  }
  setStatus(`已导入：${parts.join("、") || "配置"}。`);

  if (
    result.headerSync &&
    result.headerSync.missingOrigins &&
    result.headerSync.missingOrigins.length
  ) {
    setStatus(
      "已导入，但尚未授权站点访问，Header 不会注入。请点击“请求 Header”页的“授权站点访问”。",
      true
    );
  } else if (result.headerSync && result.headerSync.ok === false) {
    setStatus(`已导入，但 Header 注入规则同步失败：${result.headerSync.error}`, true);
  }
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
  $("textDialogTitle").textContent = "配置文本";
  $("textDialogHint").textContent = `导出范围：${EXPORT_SCOPE_LABELS[scope] || scope}。可复制以下 JSON 文本保存或分享。`;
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
  $("textDialogTitle").textContent = "粘贴配置文本";
  $("textDialogHint").textContent = "粘贴 JSON 文本后点击“解析并导入”，导入会覆盖对应配置。";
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
    setDialogStatus("复制失败，请手动选择文本复制。", true);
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

  $("templateForm").addEventListener("submit", applyTemplateToList);
  $("newTemplate").addEventListener("click", newTemplate);
  $("deleteTemplate").addEventListener("click", deleteTemplate);
  $("addTemplateHeader").addEventListener("click", () => {
    $("templateHeaders").appendChild(createHeaderRow({ name: "", value: "" }));
  });

  $("headerRuleForm").addEventListener("submit", applyHeaderRuleToList);
  $("newHeaderRule").addEventListener("click", newHeaderRule);
  $("deleteHeaderRule").addEventListener("click", deleteHeaderRule);
  $("headerRuleTemplate").addEventListener("change", syncTemplateVariableRows);
  $("addHeaderCondition").addEventListener("click", () => {
    $("headerConditions").appendChild(
      createHeaderConditionRow({ target: "hostname", operator: "contains", value: "" })
    );
  });
  $("addHeaderVariable").addEventListener("click", () => {
    $("headerVariables").appendChild(createVariableRow({ name: "", value: "" }));
  });
  $("authorizeHeader").addEventListener("click", () => {
    void authorizeHeaderPermissions();
  });

  $("refreshHistory").addEventListener("click", () => {
    refreshHistory().catch((error) => setStatus(error.message, true));
  });
  $("undoLatest").addEventListener("click", () => {
    undoLatest().catch((error) => setStatus(error.message, true));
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
  renderStrategyOptions();
  bindEvents();
  applyConfigState(await sendMessage(MESSAGE_TYPES.GET_CONFIG_STATE));
}

init().catch((error) => setStatus(error.message, true));
