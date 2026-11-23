import {
  DUPLICATE_ACTION_STATUSES,
  DUPLICATE_STRATEGIES,
  UNDO_STATUSES,
} from "../shared/constants.js";
import { loadDuplicateSettings } from "../shared/duplicate-settings.js";
import { shouldSkipAutoHandling } from "../shared/duplicate-url-rules.js";
import { appendActionRecord } from "../shared/duplicate-history.js";
import { findDuplicateTab } from "./duplicate-detector.js";
import { executeDuplicateStrategy } from "./duplicate-actions.js";

const processingTabIds = new Set();

function log(message, details) {
  if (typeof details === "undefined") {
    console.log(`[Tab Smart Helper][duplicate] ${message}`);
    return;
  }
  console.log(`[Tab Smart Helper][duplicate] ${message}`, details);
}

function createRecordId(now) {
  return `record_${now}_${Math.random().toString(36).slice(2, 8)}`;
}

function buildActionRecord({ actionResult, match, now, settings }) {
  const undoable =
    actionResult.ok &&
    actionResult.strategy !== DUPLICATE_STRATEGIES.KEEP_BOTH &&
    Boolean(actionResult.closedTabUrl);

  return {
    id: createRecordId(now),
    timestamp: now,
    strategy: actionResult.strategy,
    status: actionResult.ok
      ? actionResult.closedTabId || actionResult.activatedTabId
        ? DUPLICATE_ACTION_STATUSES.SUCCESS
        : DUPLICATE_ACTION_STATUSES.SKIPPED
      : DUPLICATE_ACTION_STATUSES.FAILED,
    currentTabId: actionResult.currentTabId,
    currentTabUrl: actionResult.currentTabUrl,
    existingTabId: match.existingTabId ?? null,
    existingTabUrl: match.existingUrl ?? null,
    affectedWindowId: actionResult.affectedWindowId ?? null,
    closedTabId: actionResult.closedTabId ?? null,
    closedTabUrl: actionResult.closedTabUrl ?? null,
    activatedTabId: actionResult.activatedTabId ?? null,
    undoable,
    undoStatus: undoable ? UNDO_STATUSES.PENDING : UNDO_STATUSES.NOT_SUPPORTED,
    undoableUntil: undoable ? now + settings.undoWindowSeconds * 1000 : null,
    undoOpenedTabId: null,
    undoCompletedAt: null,
    errorMessage: actionResult.errorMessage ?? null,
  };
}

export async function handleDuplicateTabUpdate(tabId, changeInfo, tab) {
  const currentUrl = changeInfo.url ?? tab?.url;
  if (!currentUrl) {
    return { handled: false, currentTabClosed: false };
  }

  if (processingTabIds.has(tabId)) {
    return { handled: false, currentTabClosed: false };
  }

  processingTabIds.add(tabId);

  try {
    const settings = await loadDuplicateSettings();
    if (!settings.enabled) {
      return { handled: false, currentTabClosed: false };
    }

    const skipResult = shouldSkipAutoHandling(currentUrl, settings);
    if (skipResult.skip) {
      log(`Skip tab ${tabId}: ${skipResult.reason}`, currentUrl);
      return { handled: false, currentTabClosed: false };
    }

    const match = await findDuplicateTab({ currentTabId: tabId, currentUrl, settings });
    if (!match.hasDuplicate) {
      return { handled: false, currentTabClosed: false };
    }

    log(`Duplicate found for tab ${tabId}`, match);

    const actionResult = await executeDuplicateStrategy({
      strategy: settings.duplicateStrategy,
      currentTabId: tabId,
      currentUrl,
      existingTabId: match.existingTabId,
      existingTabUrl: match.existingUrl,
      existingWindowId: match.existingWindowId,
    });

    const record = buildActionRecord({
      actionResult,
      match,
      now: Date.now(),
      settings,
    });

    await appendActionRecord(record, settings.maxActionHistory);

    return {
      handled: true,
      currentTabClosed: actionResult.closedTabId === tabId,
    };
  } catch (error) {
    log(`Failed to process tab ${tabId}`, error);
    return { handled: false, currentTabClosed: false };
  } finally {
    processingTabIds.delete(tabId);
  }
}
