import { DEFAULT_HEADER_SETTINGS, STORAGE_KEYS } from "./constants.js";
import { generateId } from "./storage.js";

export const HEADER_NAME_RE = /^[A-Za-z0-9!#$%&'*+\-.^_`|~]+$/;

const HEADER_OPERATORS = ["contains", "startsWith", "endsWith", "equals"];

export function isValidHeaderName(name) {
  return HEADER_NAME_RE.test(String(name || "").trim());
}

export function normalizeHeaderTemplates(templates) {
  if (!Array.isArray(templates)) {
    return [];
  }

  return templates.map((template, index) => ({
    id: template.id || generateId("template"),
    name: String(template.name || `模板 ${index + 1}`).trim(),
    headers: (Array.isArray(template.headers) ? template.headers : [])
      .map((header) => ({
        name: String(header && header.name ? header.name : "").trim(),
        value: String(header && header.value !== undefined && header.value !== null ? header.value : ""),
      }))
      .filter((header) => header.name),
  }));
}

function normalizeHeaderCondition(condition, index) {
  if (!condition || condition.target === "title") {
    return null;
  }

  return {
    id: condition.id || `header-condition-${index + 1}`,
    target: condition.target === "url" ? "url" : "hostname",
    operator: HEADER_OPERATORS.includes(condition.operator) ? condition.operator : "contains",
    value: String(
      condition.value === undefined || condition.value === null ? "" : condition.value
    ).trim(),
  };
}

function normalizeHeaderConditions(rule) {
  if (Array.isArray(rule.conditions)) {
    return rule.conditions
      .map((condition, index) => normalizeHeaderCondition(condition, index))
      .filter((condition) => condition && condition.value);
  }

  if (typeof rule.hostname === "string" && rule.hostname.trim()) {
    const hostname = rule.hostname.trim().toLowerCase();
    if (hostname.includes("://") || hostname.includes("/")) {
      return [];
    }
    if (hostname.startsWith("*.")) {
      return [
        {
          id: "header-condition-1",
          target: "hostname",
          operator: "endsWith",
          value: hostname.slice(1),
        },
      ];
    }
    return [
      {
        id: "header-condition-1",
        target: "hostname",
        operator: "equals",
        value: hostname,
      },
    ];
  }

  return [];
}

export function normalizeHeaderRules(rules) {
  if (!Array.isArray(rules)) {
    return [];
  }

  return rules
    .map((rule, index) => ({
      id: rule.id || generateId("header-rule"),
      enabled: rule.enabled !== false,
      priority: Number.isFinite(Number(rule.priority)) ? Number(rule.priority) : (index + 1) * 10,
      conditions: normalizeHeaderConditions(rule),
      templateId: String(rule.templateId || ""),
      variables: (Array.isArray(rule.variables) ? rule.variables : [])
        .map((variable) => ({
          name: String(variable && variable.name ? variable.name : "").trim(),
          value: String(
            variable && variable.value !== undefined && variable.value !== null
              ? variable.value
              : ""
          ),
        }))
        .filter((variable) => variable.name),
    }))
    .filter((rule) => rule.conditions.length);
}

export function normalizeHeaderSettings(settings) {
  const next = { ...DEFAULT_HEADER_SETTINGS, ...(settings || {}) };
  next.enabled = next.enabled !== false;
  return next;
}

export async function loadHeaderState() {
  const data = await chrome.storage.local.get([
    STORAGE_KEYS.HEADER_SETTINGS,
    STORAGE_KEYS.HEADER_TEMPLATES,
    STORAGE_KEYS.HEADER_RULES,
  ]);

  return {
    settings: normalizeHeaderSettings(data[STORAGE_KEYS.HEADER_SETTINGS]),
    templates: normalizeHeaderTemplates(data[STORAGE_KEYS.HEADER_TEMPLATES] || []),
    rules: normalizeHeaderRules(data[STORAGE_KEYS.HEADER_RULES] || []),
  };
}

export async function saveHeaderState(state) {
  await chrome.storage.local.set({
    [STORAGE_KEYS.HEADER_SETTINGS]: normalizeHeaderSettings(state.settings),
    [STORAGE_KEYS.HEADER_TEMPLATES]: normalizeHeaderTemplates(state.templates || []),
    [STORAGE_KEYS.HEADER_RULES]: normalizeHeaderRules(state.rules || []),
  });
}

export async function saveHeaderOptions({ settings, templates, rules }) {
  const current = await loadHeaderState();
  const next = {
    settings: normalizeHeaderSettings(settings === undefined ? current.settings : settings),
    templates: normalizeHeaderTemplates(templates === undefined ? current.templates : templates),
    rules: normalizeHeaderRules(rules === undefined ? current.rules : rules),
  };
  await saveHeaderState(next);
  return next;
}

export async function updateHeaderRuleVariables(updates) {
  if (!Array.isArray(updates) || !updates.length) {
    return loadHeaderState();
  }

  const variablesByRuleId = new Map(
    updates.map((update) => [update.ruleId, update.variables])
  );
  const state = await loadHeaderState();
  state.rules = state.rules.map((rule) => {
    if (!variablesByRuleId.has(rule.id)) {
      return rule;
    }
    return { ...rule, variables: variablesByRuleId.get(rule.id) };
  });
  await saveHeaderState(state);
  return loadHeaderState();
}
