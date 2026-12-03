import { CURRENT_SCHEMA_VERSION } from "./constants.js";
import {
  loadGroupState,
  normalizeGroupSettings,
  normalizeRules,
  sanitizeImportedGroupSettings,
  saveGroupState,
} from "./storage.js";
import {
  loadDuplicateSettings,
  saveDuplicateSettings,
} from "./duplicate-settings.js";

const EXPORT_SCOPES = new Set(["all", "duplicate", "group"]);

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

export function parseConfigPayload(payload) {
  let source;
  try {
    source = typeof payload === "string" ? JSON.parse(payload) : payload;
  } catch {
    throw new Error("JSON 解析失败，请检查文本格式。");
  }

  if (!isPlainObject(source)) {
    throw new Error("导入内容必须是 JSON 对象。");
  }

  const parsed = {
    rules: null,
    groupSettings: null,
    duplicateSettings: null,
  };

  if (Array.isArray(source.rules)) {
    parsed.rules = normalizeRules(source.rules);
  } else if (isPlainObject(source.group) && Array.isArray(source.group.rules)) {
    parsed.rules = normalizeRules(source.group.rules);
  }

  if (isPlainObject(source.group) && isPlainObject(source.group.settings)) {
    parsed.groupSettings = sanitizeImportedGroupSettings(source.group.settings);
  } else if (!source.group && isPlainObject(source.settings)) {
    parsed.groupSettings = sanitizeImportedGroupSettings(source.settings);
  }

  if (isPlainObject(source.duplicate) && isPlainObject(source.duplicate.settings)) {
    parsed.duplicateSettings = source.duplicate.settings;
  }

  const looksLikeLegacyRuleMap =
    !source.group && !source.duplicate && !Array.isArray(source.rules);
  if (!parsed.rules && looksLikeLegacyRuleMap) {
    const legacyRules = normalizeRules(source);
    if (legacyRules.length) {
      parsed.rules = legacyRules;
    }
  }

  if (parsed.rules && !parsed.rules.length) {
    parsed.rules = null;
  }

  if (!parsed.rules && !parsed.groupSettings && !parsed.duplicateSettings) {
    throw new Error("导入内容中没有可识别的配置。");
  }

  return parsed;
}

export async function importConfig(payload) {
  const parsed = parseConfigPayload(payload);
  const summary = {
    rulesImported: false,
    ruleCount: 0,
    groupSettingsImported: false,
    duplicateImported: false,
  };

  const groupState = await loadGroupState();
  if (parsed.rules) {
    groupState.rules = parsed.rules;
    summary.rulesImported = true;
  }
  if (parsed.groupSettings) {
    groupState.settings = normalizeGroupSettings({
      ...groupState.settings,
      ...parsed.groupSettings,
    });
    summary.groupSettingsImported = true;
  }
  if (parsed.rules || parsed.groupSettings) {
    await saveGroupState(groupState);
  }
  summary.ruleCount = groupState.rules.length;

  if (parsed.duplicateSettings) {
    const current = await loadDuplicateSettings();
    await saveDuplicateSettings({ ...current, ...parsed.duplicateSettings });
    summary.duplicateImported = true;
  }

  return summary;
}

export async function exportConfig(scope = "all") {
  const normalizedScope = EXPORT_SCOPES.has(scope) ? scope : "all";
  const [groupState, duplicateSettings] = await Promise.all([
    loadGroupState(),
    loadDuplicateSettings(),
  ]);

  const payload = {
    meta: {
      name: "tab-workspace",
      version: CURRENT_SCHEMA_VERSION,
      scope: normalizedScope,
      exportedAt: Date.now(),
    },
  };

  if (normalizedScope === "all" || normalizedScope === "duplicate") {
    payload.duplicate = { settings: duplicateSettings };
  }
  if (normalizedScope === "all" || normalizedScope === "group") {
    payload.group = {
      rules: groupState.rules,
      settings: groupState.settings,
    };
  }

  return payload;
}
