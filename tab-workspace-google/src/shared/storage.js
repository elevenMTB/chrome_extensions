import {
  CURRENT_SCHEMA_VERSION,
  DEFAULT_GROUP_SETTINGS,
  GROUP_COLORS,
  STORAGE_KEYS,
} from "./constants.js";

export function generateId(prefix) {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function storageGet(keys) {
  return chrome.storage.local.get(keys);
}

function storageSet(value) {
  return chrome.storage.local.set(value);
}

function normalizeOperator(method) {
  const map = {
    includes: "contains",
    contains: "contains",
    startsWith: "startsWith",
    endsWith: "endsWith",
    equals: "equals",
  };
  return map[method] || "contains";
}

function normalizeTarget(target) {
  const map = {
    href: "url",
    url: "url",
    hostname: "hostname",
    title: "title",
  };
  return map[target] || "url";
}

function normalizeCondition(condition, index) {
  return {
    id: condition.id || generateId(`condition-${index + 1}`),
    target: normalizeTarget(condition.target),
    operator: normalizeOperator(condition.operator || condition.method),
    value: String(condition.value || ""),
  };
}

function normalizeRule(rule, index) {
  const conditions = Array.isArray(rule.conditions)
    ? rule.conditions
    : Array.isArray(rule.urlMatches)
      ? rule.urlMatches
      : [];

  return {
    id: rule.id || generateId("rule"),
    enabled: rule.enabled !== false,
    priority: Number.isFinite(Number(rule.priority)) ? Number(rule.priority) : (index + 1) * 10,
    ruleName: rule.ruleName || rule.name || `规则 ${index + 1}`,
    groupName: rule.groupName || rule.ruleName || `分组 ${index + 1}`,
    colorMode: rule.colorMode === "fixed" ? "fixed" : "random",
    fixedColor: GROUP_COLORS.includes(rule.fixedColor) ? rule.fixedColor : "blue",
    matchMode: "OR",
    conditions: conditions.map(normalizeCondition).filter((condition) => condition.value.trim()),
    createdAt: rule.createdAt || Date.now(),
    updatedAt: Date.now(),
  };
}

export function normalizeRules(rulesInput) {
  if (Array.isArray(rulesInput)) {
    return rulesInput.map(normalizeRule).filter((rule) => rule.conditions.length);
  }

  if (rulesInput && typeof rulesInput === "object") {
    return Object.keys(rulesInput)
      .filter((key) => key !== "meta")
      .map((key, index) => normalizeRule({ id: key, ...rulesInput[key] }, index))
      .filter((rule) => rule.conditions.length);
  }

  return [];
}

export function normalizeGroupSettings(settings) {
  const next = { ...DEFAULT_GROUP_SETTINGS, ...(settings || {}) };
  if (!["single-instance", "multi-instance"].includes(next.sameNameGroupPolicy)) {
    next.sameNameGroupPolicy = "single-instance";
  }
  if (!["keep", "clear"].includes(next.historyTabPolicy)) {
    next.historyTabPolicy = "clear";
  }
  if (!["current-window", "all-windows"].includes(next.manualOrganizeDefaultScope)) {
    next.manualOrganizeDefaultScope = "current-window";
  }
  next.autoGroupEnabled = next.autoGroupEnabled === true;
  next.runOnStartup = next.runOnStartup === true;
  next.includePinnedTabs = next.includePinnedTabs === true;
  next.contextMenuEnabled = next.contextMenuEnabled !== false;
  next.newTabEnabled = next.newTabEnabled === true;
  return next;
}

export function sanitizeImportedGroupSettings(settings) {
  if (!settings || typeof settings !== "object") {
    return {};
  }

  const allowed = [
    "autoGroupEnabled",
    "sameNameGroupPolicy",
    "historyTabPolicy",
    "runOnStartup",
    "includePinnedTabs",
    "contextMenuEnabled",
    "manualOrganizeDefaultScope",
    "newTabEnabled",
  ];

  return allowed.reduce((result, key) => {
    if (Object.prototype.hasOwnProperty.call(settings, key)) {
      result[key] = settings[key];
    }
    return result;
  }, {});
}

export async function loadGroupState() {
  const data = await storageGet([
    STORAGE_KEYS.SCHEMA_VERSION,
    STORAGE_KEYS.GROUP_RULES,
    STORAGE_KEYS.GROUP_SETTINGS,
    STORAGE_KEYS.GROUP_SNAPSHOTS,
    STORAGE_KEYS.RESTORE_STATE,
  ]);

  const state = {
    schemaVersion: data[STORAGE_KEYS.SCHEMA_VERSION] || CURRENT_SCHEMA_VERSION,
    rules: normalizeRules(data[STORAGE_KEYS.GROUP_RULES] || []),
    settings: normalizeGroupSettings(data[STORAGE_KEYS.GROUP_SETTINGS]),
    groupSnapshots:
      data[STORAGE_KEYS.GROUP_SNAPSHOTS] && typeof data[STORAGE_KEYS.GROUP_SNAPSHOTS] === "object"
        ? data[STORAGE_KEYS.GROUP_SNAPSHOTS]
        : {},
    restoreState:
      data[STORAGE_KEYS.RESTORE_STATE] && typeof data[STORAGE_KEYS.RESTORE_STATE] === "object"
        ? data[STORAGE_KEYS.RESTORE_STATE]
        : {},
  };

  if (
    !data[STORAGE_KEYS.SCHEMA_VERSION] ||
    !Array.isArray(data[STORAGE_KEYS.GROUP_RULES]) ||
    !data[STORAGE_KEYS.GROUP_SETTINGS]
  ) {
    await saveGroupState(state);
  }

  return state;
}

export async function saveGroupState(state) {
  await storageSet({
    [STORAGE_KEYS.SCHEMA_VERSION]: CURRENT_SCHEMA_VERSION,
    [STORAGE_KEYS.GROUP_RULES]: normalizeRules(state.rules || []),
    [STORAGE_KEYS.GROUP_SETTINGS]: normalizeGroupSettings(state.settings),
    [STORAGE_KEYS.GROUP_SNAPSHOTS]: state.groupSnapshots || {},
    [STORAGE_KEYS.RESTORE_STATE]: state.restoreState || {},
  });
}

export async function saveOptions({ rules, settings }) {
  const state = await loadGroupState();
  const nextState = {
    ...state,
    rules: normalizeRules(rules),
    settings: normalizeGroupSettings(settings),
  };
  await saveGroupState(nextState);
  return nextState;
}

export async function updateGroupSettings(patch) {
  const state = await loadGroupState();
  const nextState = {
    ...state,
    settings: normalizeGroupSettings({ ...state.settings, ...patch }),
  };
  await saveGroupState(nextState);
  return nextState;
}

export async function updateGroupSnapshot(logicalGroupName, patch) {
  const state = await loadGroupState();
  const previous = state.groupSnapshots[logicalGroupName] || {};
  const snapshot = {
    logicalGroupName,
    displayName: logicalGroupName,
    tabs: [],
    ...previous,
    ...patch,
    updatedAt: Date.now(),
  };
  state.groupSnapshots[logicalGroupName] = snapshot;
  await saveGroupState(state);
  return snapshot;
}

export async function markGroupRestored(logicalGroupName, payload) {
  const state = await loadGroupState();
  const restoreState = state.restoreState || {};
  restoreState.sessionId = restoreState.sessionId || `session-${Date.now()}`;
  restoreState.restoredGroups = restoreState.restoredGroups || {};
  restoreState.restoredGroups[logicalGroupName] = {
    restoredAt: Date.now(),
    ...(payload || {}),
  };
  state.restoreState = restoreState;
  await saveGroupState(state);
  return restoreState;
}

export async function resetRestoreState(sessionId) {
  const state = await loadGroupState();
  state.restoreState = {
    sessionId: sessionId || `session-${Date.now()}`,
    restoredGroups: {},
  };
  await saveGroupState(state);
  return state.restoreState;
}

export async function ensureRuntimeSession() {
  if (!chrome.storage.session) {
    return resetRestoreState();
  }

  const key = "tabSmartHelperRuntimeSessionId";
  const sessionData = await chrome.storage.session.get(key);
  if (sessionData[key]) {
    return sessionData[key];
  }

  const sessionId = `session-${Date.now()}`;
  await chrome.storage.session.set({ [key]: sessionId });
  await resetRestoreState(sessionId);
  return sessionId;
}
