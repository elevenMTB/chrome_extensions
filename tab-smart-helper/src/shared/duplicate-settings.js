import {
  DEFAULT_DUPLICATE_SETTINGS,
  DUPLICATE_STRATEGIES,
  STORAGE_KEYS,
} from "./constants.js";
import { normalizeRuleList } from "./duplicate-url-rules.js";

export function isValidDuplicateStrategy(strategy) {
  return Object.values(DUPLICATE_STRATEGIES).includes(strategy);
}

function normalizePositiveInteger(value, fallback) {
  const parsed = Number.parseInt(value, 10);
  if (!Number.isFinite(parsed) || parsed <= 0) {
    return fallback;
  }
  return parsed;
}

export function normalizeDuplicateSettings(input = {}) {
  return {
    enabled:
      typeof input.enabled === "boolean" ? input.enabled : DEFAULT_DUPLICATE_SETTINGS.enabled,
    duplicateStrategy: isValidDuplicateStrategy(input.duplicateStrategy)
      ? input.duplicateStrategy
      : DEFAULT_DUPLICATE_SETTINGS.duplicateStrategy,
    blacklist: normalizeRuleList(input.blacklist),
    whitelist: normalizeRuleList(input.whitelist),
    scope: DEFAULT_DUPLICATE_SETTINGS.scope,
    undoWindowSeconds: normalizePositiveInteger(
      input.undoWindowSeconds,
      DEFAULT_DUPLICATE_SETTINGS.undoWindowSeconds
    ),
    maxActionHistory: normalizePositiveInteger(
      input.maxActionHistory,
      DEFAULT_DUPLICATE_SETTINGS.maxActionHistory
    ),
  };
}

export async function loadDuplicateSettings() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.DUPLICATE_SETTINGS);
  return normalizeDuplicateSettings(result[STORAGE_KEYS.DUPLICATE_SETTINGS]);
}

export async function saveDuplicateSettings(settings) {
  const normalized = normalizeDuplicateSettings(settings);
  await chrome.storage.local.set({
    [STORAGE_KEYS.DUPLICATE_SETTINGS]: normalized,
  });
  return normalized;
}
