import { STORAGE_KEYS } from "../shared/constants.js";
import { collectHeaderOrigins } from "../shared/header-origins.js";
import { buildRuleHeaders } from "../shared/header-matcher.js";
import { loadHeaderState } from "../shared/header-store.js";

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const HEADER_RESOURCE_TYPES = [
  "main_frame",
  "sub_frame",
  "stylesheet",
  "script",
  "image",
  "font",
  "object",
  "xmlhttprequest",
  "ping",
  "csp_report",
  "media",
  "websocket",
  "other",
];

export function conditionToRegex(condition) {
  const value = String(condition.value || "");
  if (!value) {
    return "";
  }

  const escaped = escapeRegExp(value);

  if (condition.target === "hostname") {
    const prefix = "^https?://";
    const suffix = "(?::\\d+)?(?:[/?#]|$)";
    if (condition.operator === "startsWith") {
      return `${prefix}${escaped}[^/?#:]*${suffix}`;
    }
    if (condition.operator === "endsWith") {
      return `${prefix}[^/?#:]*${escaped}${suffix}`;
    }
    if (condition.operator === "equals") {
      return `${prefix}${escaped}${suffix}`;
    }
    return `${prefix}[^/?#:]*${escaped}[^/?#:]*${suffix}`;
  }

  if (condition.target === "url") {
    if (condition.operator === "startsWith") {
      return `^${escaped}`;
    }
    if (condition.operator === "endsWith") {
      return `${escaped}$`;
    }
    if (condition.operator === "equals") {
      return `^${escaped}$`;
    }
    return escaped;
  }

  return "";
}

export function buildHeaderDnrRules(headerState) {
  if (!headerState.settings.enabled) {
    return [];
  }

  const templates = new Map(
    headerState.templates.map((template) => [template.id, template])
  );
  const dnrRules = [];

  headerState.rules.forEach((rule, index) => {
    if (rule.enabled === false) {
      return;
    }

    const template = templates.get(rule.templateId);
    if (!template) {
      return;
    }

    const headers = buildRuleHeaders(rule, template);
    if (!headers.length) {
      return;
    }

    const requestHeaders = headers.map((header) => ({
      header: header.name,
      operation: "set",
      value: header.value,
    }));

    for (const condition of rule.conditions) {
      const regexFilter = conditionToRegex(condition);
      if (!regexFilter) {
        continue;
      }

      dnrRules.push({
        id: dnrRules.length + 1,
        priority: Math.max(1, headerState.rules.length - index),
        action: {
          type: "modifyHeaders",
          requestHeaders,
        },
        condition: {
          regexFilter,
          resourceTypes: HEADER_RESOURCE_TYPES,
        },
      });
    }
  });

  return dnrRules;
}

let syncChain = Promise.resolve();

export function syncHeaderRules() {
  const next = syncChain.then(runSyncHeaderRules, runSyncHeaderRules);
  syncChain = next.then(
    () => undefined,
    () => undefined
  );
  return next;
}

async function runSyncHeaderRules() {
  try {
    const headerState = await loadHeaderState();
    const rules = buildHeaderDnrRules(headerState);
    const missingOrigins = [];

    if (chrome.permissions && chrome.permissions.contains) {
      for (const origin of collectHeaderOrigins(headerState)) {
        const granted = await chrome.permissions.contains({ origins: [origin] });
        if (!granted) {
          missingOrigins.push(origin);
        }
      }
    }

    const stored = await chrome.storage.local.get(STORAGE_KEYS.HEADER_DNR_RULE_IDS);
    const previousIds = stored[STORAGE_KEYS.HEADER_DNR_RULE_IDS];

    await chrome.declarativeNetRequest.updateDynamicRules({
      removeRuleIds: Array.isArray(previousIds) ? previousIds : [],
      addRules: rules,
    });

    await chrome.storage.local.set({
      [STORAGE_KEYS.HEADER_DNR_RULE_IDS]: rules.map((rule) => rule.id),
    });

    return { ok: true, count: rules.length, missingOrigins, error: null };
  } catch (error) {
    return {
      ok: false,
      count: 0,
      missingOrigins: [],
      error: String(error && error.message ? error.message : error),
    };
  }
}
