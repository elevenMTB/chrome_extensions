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
import {
  loadHeaderState,
  normalizeHeaderRules,
  normalizeHeaderTemplates,
  saveHeaderOptions,
} from "./header-store.js";
import {
  loadQuickLinks,
  normalizeQuickLinks,
  saveQuickLinks,
} from "./quick-links.js";

const EXPORT_SCOPES = new Set(["all", "duplicate", "group", "header"]);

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
    headerSettings: null,
    headerTemplates: null,
    headerRules: null,
    quickLinks: null,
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

  if (isPlainObject(source.header)) {
    if (isPlainObject(source.header.settings)) {
      parsed.headerSettings = source.header.settings;
    }
    if (Array.isArray(source.header.templates)) {
      parsed.headerTemplates = normalizeHeaderTemplates(source.header.templates);
    }
    if (Array.isArray(source.header.rules)) {
      parsed.headerRules = normalizeHeaderRules(source.header.rules);
    }
  }

  if (Array.isArray(source.quickLinks)) {
    parsed.quickLinks = normalizeQuickLinks(source.quickLinks);
  }

  const looksLikeLegacyRuleMap =
    !source.group &&
    !source.duplicate &&
    !source.header &&
    !Array.isArray(source.rules) &&
    !Array.isArray(source.quickLinks);
  if (!parsed.rules && looksLikeLegacyRuleMap) {
    const legacyRules = normalizeRules(source);
    if (legacyRules.length) {
      parsed.rules = legacyRules;
    }
  }

  if (parsed.rules && !parsed.rules.length) {
    parsed.rules = null;
  }

  if (
    !parsed.rules &&
    !parsed.groupSettings &&
    !parsed.duplicateSettings &&
    !parsed.headerSettings &&
    !parsed.headerTemplates &&
    !parsed.headerRules &&
    !parsed.quickLinks
  ) {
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
    headerImported: false,
    headerTemplateCount: 0,
    headerRuleCount: 0,
    quickLinksImported: false,
    quickLinkCount: 0,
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

  if (parsed.headerSettings || parsed.headerTemplates || parsed.headerRules) {
    const current = await loadHeaderState();
    const saved = await saveHeaderOptions({
      settings: parsed.headerSettings
        ? { ...current.settings, ...parsed.headerSettings }
        : current.settings,
      templates:
        parsed.headerTemplates === null ? current.templates : parsed.headerTemplates,
      rules: parsed.headerRules === null ? current.rules : parsed.headerRules,
    });
    summary.headerImported = true;
    summary.headerTemplateCount = saved.templates.length;
    summary.headerRuleCount = saved.rules.length;
  }

  if (parsed.quickLinks) {
    const saved = await saveQuickLinks(parsed.quickLinks);
    summary.quickLinksImported = true;
    summary.quickLinkCount = saved.length;
  }

  return summary;
}

export async function exportConfig(scope = "all") {
  const normalizedScope = EXPORT_SCOPES.has(scope) ? scope : "all";
  const [groupState, duplicateSettings, headerState, quickLinks] = await Promise.all([
    loadGroupState(),
    loadDuplicateSettings(),
    loadHeaderState(),
    loadQuickLinks(),
  ]);

  const payload = {
    meta: {
      name: "tab-smart-helper",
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
  if (normalizedScope === "all" || normalizedScope === "header") {
    payload.header = {
      settings: headerState.settings,
      templates: headerState.templates,
      rules: headerState.rules,
    };
  }
  if (normalizedScope === "all") {
    payload.quickLinks = quickLinks;
  }

  return payload;
}
