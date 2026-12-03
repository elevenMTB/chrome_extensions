export const CURRENT_SCHEMA_VERSION = 3;

export const STORAGE_KEYS = Object.freeze({
  SCHEMA_VERSION: "schemaVersion",
  GROUP_RULES: "rules",
  GROUP_SETTINGS: "groupSettings",
  GROUP_SNAPSHOTS: "groupSnapshots",
  RESTORE_STATE: "restoreState",
  DUPLICATE_SETTINGS: "duplicateSettings",
  DUPLICATE_HISTORY: "duplicateActionHistory",
  HEADER_SETTINGS: "headerSettings",
  HEADER_TEMPLATES: "headerTemplates",
  HEADER_RULES: "headerRules",
  HEADER_DNR_RULE_IDS: "headerDnrRuleIds",
  QUICK_LINKS: "quickLinks",
});

export const GROUP_COLORS = Object.freeze([
  "grey",
  "blue",
  "red",
  "yellow",
  "green",
  "pink",
  "purple",
  "cyan",
  "orange",
]);

export const DEFAULT_GROUP_SETTINGS = Object.freeze({
  autoGroupEnabled: true,
  sameNameGroupPolicy: "single-instance",
  historyTabPolicy: "keep",
  runOnStartup: true,
  includePinnedTabs: false,
  manualOrganizeDefaultScope: "current-window",
  newTabEnabled: true,
});

export const DUPLICATE_STRATEGIES = Object.freeze({
  ACTIVATE_EXISTING_CLOSE_NEW: "activate_existing_close_new",
  CLOSE_OLD_KEEP_NEW: "close_old_keep_new",
  KEEP_BOTH: "keep_both",
});

export const DUPLICATE_STRATEGY_OPTIONS = Object.freeze([
  {
    value: DUPLICATE_STRATEGIES.ACTIVATE_EXISTING_CLOSE_NEW,
    label: "切换到已存在的标签页，关闭新标签页",
  },
  {
    value: DUPLICATE_STRATEGIES.CLOSE_OLD_KEEP_NEW,
    label: "关闭旧标签页，保留新标签页",
  },
  {
    value: DUPLICATE_STRATEGIES.KEEP_BOTH,
    label: "两个标签页都保留",
  },
]);

export const DEFAULT_DUPLICATE_SETTINGS = Object.freeze({
  enabled: true,
  duplicateStrategy: DUPLICATE_STRATEGIES.ACTIVATE_EXISTING_CLOSE_NEW,
  blacklist: [],
  whitelist: [],
  scope: "all_windows",
  undoWindowSeconds: 60,
  maxActionHistory: 10,
});

export const DEFAULT_HEADER_SETTINGS = Object.freeze({
  enabled: true,
});

export const DUPLICATE_ACTION_STATUSES = Object.freeze({
  SUCCESS: "success",
  FAILED: "failed",
  SKIPPED: "skipped",
});

export const UNDO_STATUSES = Object.freeze({
  PENDING: "pending",
  EXPIRED: "expired",
  DONE: "done",
  NOT_SUPPORTED: "not_supported",
  FAILED: "failed",
});

export const MESSAGE_TYPES = Object.freeze({
  GET_CONFIG_STATE: "GET_CONFIG_STATE",
  SAVE_OPTIONS: "SAVE_OPTIONS",
  SET_AUTO_GROUP_ENABLED: "SET_AUTO_GROUP_ENABLED",
  SET_DUPLICATE_ENABLED: "SET_DUPLICATE_ENABLED",
  IMPORT_CONFIG: "IMPORT_CONFIG",
  EXPORT_CONFIG: "EXPORT_CONFIG",
  ORGANIZE_TABS: "ORGANIZE_TABS",
  GET_CURRENT_TAB_MATCH: "GET_CURRENT_TAB_MATCH",
  UNDO_LATEST_ACTION: "UNDO_LATEST_ACTION",
  SYNC_HEADER_RULES: "SYNC_HEADER_RULES",
  GET_HEADER_TAB_MATCH: "GET_HEADER_TAB_MATCH",
  UPDATE_HEADER_VARIABLES: "UPDATE_HEADER_VARIABLES",
  SET_HEADER_ENABLED: "SET_HEADER_ENABLED",
});

export const SPECIAL_URL_PREFIXES = Object.freeze([
  "chrome://",
  "chrome-extension://",
  "edge://",
  "about:",
  "file://",
]);
