import { DUPLICATE_ACTION_STATUSES, STORAGE_KEYS } from "./constants.js";

function normalizeTimestamp(value) {
  const parsed = Number.parseInt(value, 10);
  return Number.isFinite(parsed) ? parsed : null;
}

function normalizeString(value) {
  return typeof value === "string" && value ? value : null;
}

function normalizeNumber(value) {
  return typeof value === "number" ? value : null;
}

function normalizeStatus(value) {
  if (Object.values(DUPLICATE_ACTION_STATUSES).includes(value)) {
    return value;
  }
  return DUPLICATE_ACTION_STATUSES.FAILED;
}

function createFallbackId() {
  return `record_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeActionRecord(record = {}) {
  return {
    id: normalizeString(record.id) ?? createFallbackId(),
    timestamp: normalizeTimestamp(record.timestamp) ?? Date.now(),
    strategy: normalizeString(record.strategy),
    status: normalizeStatus(record.status),
    currentTabId: normalizeNumber(record.currentTabId),
    currentTabUrl: normalizeString(record.currentTabUrl),
    existingTabId: normalizeNumber(record.existingTabId),
    existingTabUrl: normalizeString(record.existingTabUrl),
    affectedWindowId: normalizeNumber(record.affectedWindowId),
    closedTabId: normalizeNumber(record.closedTabId),
    closedTabUrl: normalizeString(record.closedTabUrl),
    activatedTabId: normalizeNumber(record.activatedTabId),
    errorMessage: normalizeString(record.errorMessage),
  };
}

export function normalizeActionHistory(history) {
  if (!Array.isArray(history)) {
    return [];
  }

  return history.map((record) => normalizeActionRecord(record));
}

export async function loadDuplicateHistory() {
  const result = await chrome.storage.local.get(STORAGE_KEYS.DUPLICATE_HISTORY);
  return normalizeActionHistory(result[STORAGE_KEYS.DUPLICATE_HISTORY]);
}

export async function saveDuplicateHistory(history) {
  const normalized = normalizeActionHistory(history);
  await chrome.storage.local.set({
    [STORAGE_KEYS.DUPLICATE_HISTORY]: normalized,
  });
  return normalized;
}

export async function appendActionRecord(record, maxCount) {
  const history = await loadDuplicateHistory();
  const nextHistory = [normalizeActionRecord(record), ...history].slice(0, maxCount);
  await saveDuplicateHistory(nextHistory);
  return nextHistory;
}
