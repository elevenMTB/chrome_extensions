import { MESSAGE_TYPES, STORAGE_KEYS } from "../shared/constants.js";
import { initI18n, t, tf } from "../shared/i18n.js";
import * as Storage from "../shared/storage.js";
import * as DuplicateSettings from "../shared/duplicate-settings.js";
import * as DuplicateHistory from "../shared/duplicate-history.js";
import * as ConfigTransfer from "../shared/config-transfer.js";
import * as AutoGroupEngine from "./auto-group-engine.js";
import * as GroupTabActions from "./group-tab-actions.js";
import { handleDuplicateTabUpdate } from "./duplicate-handler.js";

const CONTEXT_MENU_IDS = {
  ROOT: "tsh-group-actions",
  CLOSE_BEFORE: "tsh-close-group-before",
  CLOSE_AFTER: "tsh-close-group-after",
  CLOSE_OTHERS: "tsh-close-group-others",
};

const runtimeSessionReady = Storage.ensureRuntimeSession().catch((error) => {
  console.warn("Failed to initialize runtime session", error);
});

const i18nReady = initI18n().catch((error) => {
  console.warn("Failed to initialize UI language", error);
  return "zh";
});

function log(message, details) {
  if (typeof details === "undefined") {
    console.log(`[Tab Workspace] ${message}`);
    return;
  }
  console.log(`[Tab Workspace] ${message}`, details);
}

function ok(data) {
  return { ok: true, data, error: null };
}

function fail(error, code) {
  return {
    ok: false,
    data: null,
    error: {
      code: code || "ERROR",
      message: String(error && error.message ? error.message : error),
    },
  };
}

async function safeHandleTab(tab, source) {
  try {
    await runtimeSessionReady;
    return await AutoGroupEngine.handleTab(tab, source);
  } catch (error) {
    console.warn("Tab Workspace failed to handle tab", tab && tab.id, error);
    return {
      skipped: true,
      reason: "error",
      error: String(error && error.message ? error.message : error),
    };
  }
}

async function buildConfigState() {
  const history = await DuplicateHistory.loadDuplicateHistory();
  const [groupState, duplicateSettings] = await Promise.all([
    Storage.loadGroupState(),
    DuplicateSettings.loadDuplicateSettings(),
  ]);

  return {
    group: { rules: groupState.rules, settings: groupState.settings },
    duplicate: { settings: duplicateSettings, actionHistory: history },
  };
}

async function handleTabUpdated(tabId, changeInfo, tab) {
  const duplicateRelevant = Boolean(changeInfo.url) || changeInfo.status === "complete";

  if (duplicateRelevant) {
    const result = await handleDuplicateTabUpdate(tabId, changeInfo, tab);
    if (result.currentTabClosed) {
      return;
    }
  }

  if (changeInfo.url) {
    await safeHandleTab(tab, "url");
  }
  if (changeInfo.title) {
    await safeHandleTab(tab, "title");
  }
}

async function getActiveTab() {
  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  return tabs[0] || null;
}

async function syncContextMenus() {
  await i18nReady;
  const state = await Storage.loadGroupState();

  await new Promise((resolve) => {
    chrome.contextMenus.removeAll(() => {
      if (chrome.runtime.lastError) {
        console.warn("Failed to reset Tab Workspace context menus", chrome.runtime.lastError);
        resolve();
        return;
      }

      if (!state.settings.contextMenuEnabled) {
        resolve();
        return;
      }

      chrome.contextMenus.create({
        id: CONTEXT_MENU_IDS.ROOT,
        title: "Tab Workspace",
        contexts: ["tab"],
      });
      chrome.contextMenus.create({
        id: CONTEXT_MENU_IDS.CLOSE_BEFORE,
        parentId: CONTEXT_MENU_IDS.ROOT,
        title: t("关闭组内前方其他标签页"),
        contexts: ["tab"],
      });
      chrome.contextMenus.create({
        id: CONTEXT_MENU_IDS.CLOSE_AFTER,
        parentId: CONTEXT_MENU_IDS.ROOT,
        title: t("关闭组内后方其他标签页"),
        contexts: ["tab"],
      });
      chrome.contextMenus.create({
        id: CONTEXT_MENU_IDS.CLOSE_OTHERS,
        parentId: CONTEXT_MENU_IDS.ROOT,
        title: t("关闭组内其他标签页"),
        contexts: ["tab"],
      });
      resolve();
    });
  });
}

chrome.runtime.onInstalled.addListener(async (details) => {
  await syncContextMenus();
  await Storage.loadGroupState();
  await Storage.resetRestoreState();
  if (details.reason === "install") {
    try {
      await chrome.tabs.create({
        url: chrome.runtime.getURL("src/welcome/welcome.html"),
      });
    } catch (error) {
      console.warn("Failed to open welcome page", error);
    }
  }
  log("Service worker installed");
});

chrome.runtime.onStartup.addListener(async () => {
  await syncContextMenus();
  await Storage.resetRestoreState();
  const state = await Storage.loadGroupState();
  if (state.settings.runOnStartup) {
    await AutoGroupEngine.organize("all-windows");
  }
  log("Browser startup detected");
});

chrome.storage.onChanged.addListener((changes, areaName) => {
  if (areaName !== "local" || !changes[STORAGE_KEYS.UI_LANGUAGE]) {
    return;
  }
  initI18n()
    .then(syncContextMenus)
    .catch((error) => console.warn("Failed to refresh context menus", error));
});

chrome.tabs.onCreated.addListener((tab) => {
  setTimeout(() => {
    void safeHandleTab(tab, "created");
  }, 500);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  void handleTabUpdated(tabId, changeInfo, tab).catch((error) => {
    console.warn("Failed to handle tab update", tabId, error);
  });
});

chrome.tabs.onMoved.addListener(async (tabId) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    await safeHandleTab(tab, "moved");
  } catch (error) {
    console.warn("Failed to handle moved tab", tabId, error);
  }
});

chrome.tabs.onAttached.addListener(async (tabId) => {
  try {
    const tab = await chrome.tabs.get(tabId);
    await safeHandleTab(tab, "attached");
  } catch (error) {
    console.warn("Failed to handle attached tab", tabId, error);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  if (GroupTabActions.isBatchClosing(tabId)) {
    return;
  }
  AutoGroupEngine.handleRemovedTab().catch((error) => {
    console.warn("Failed to refresh snapshots after tab removal", error);
  });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
  if (!tab || !Number.isInteger(tab.id)) {
    return;
  }

  let operation = null;
  if (info.menuItemId === CONTEXT_MENU_IDS.CLOSE_BEFORE) {
    operation = GroupTabActions.closeBefore(tab.id);
  } else if (info.menuItemId === CONTEXT_MENU_IDS.CLOSE_AFTER) {
    operation = GroupTabActions.closeAfter(tab.id);
  } else if (info.menuItemId === CONTEXT_MENU_IDS.CLOSE_OTHERS) {
    operation = GroupTabActions.closeOthers(tab.id);
  }

  if (operation) {
    operation.catch((error) => {
      console.warn("Failed to close tabs in group", info.menuItemId, tab.id, error);
    });
  }
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  (async () => {
    const type = message && message.type;
    const payload = (message && message.payload) || {};

    if (type === MESSAGE_TYPES.GET_CONFIG_STATE) {
      return ok(await buildConfigState());
    }

    if (type === MESSAGE_TYPES.SAVE_OPTIONS) {
      if (Array.isArray(payload.rules) && payload.settings) {
        await Storage.saveOptions({ rules: payload.rules, settings: payload.settings });
      }
      if (payload.duplicateSettings) {
        await DuplicateSettings.saveDuplicateSettings(payload.duplicateSettings);
      }
      await syncContextMenus();
      return ok(await buildConfigState());
    }

    if (type === MESSAGE_TYPES.SET_AUTO_GROUP_ENABLED) {
      const state = await Storage.updateGroupSettings({
        autoGroupEnabled: payload.enabled === true,
      });
      return ok({ autoGroupEnabled: state.settings.autoGroupEnabled });
    }

    if (type === MESSAGE_TYPES.SET_DUPLICATE_ENABLED) {
      const current = await DuplicateSettings.loadDuplicateSettings();
      const saved = await DuplicateSettings.saveDuplicateSettings({
        ...current,
        enabled: payload.enabled === true,
      });
      return ok({ enabled: saved.enabled });
    }

    if (type === MESSAGE_TYPES.IMPORT_CONFIG) {
      const summary = await ConfigTransfer.importConfig(payload.content);
      return ok({ summary, state: await buildConfigState() });
    }

    if (type === MESSAGE_TYPES.EXPORT_CONFIG) {
      return ok(await ConfigTransfer.exportConfig(payload.scope));
    }

    if (type === MESSAGE_TYPES.ORGANIZE_TABS) {
      const scope = payload.scope === "all-windows" ? "all-windows" : "current-window";
      const activeTab = await getActiveTab();
      const windowId = activeTab ? activeTab.windowId : undefined;
      return ok(await AutoGroupEngine.organize(scope, windowId));
    }

    if (type === MESSAGE_TYPES.GET_CURRENT_TAB_MATCH) {
      const tab = payload.tab || (await getActiveTab());
      if (!tab) {
        return ok({ tab: null, rule: null, targetGroupName: "" });
      }
      return ok(await AutoGroupEngine.getCurrentTabMatch(tab));
    }

    return fail(tf("未知的消息类型：{type}", { type }));
  })()
    .then(sendResponse)
    .catch((error) => sendResponse(fail(error)));

  return true;
});

log("Service worker loaded");
