import { MESSAGE_TYPES } from "../shared/constants.js";
import { applyI18n, initI18n, t, tf } from "../shared/i18n.js";

const $ = (id) => document.getElementById(id);

function setStatus(message, isError) {
  $("status").textContent = message ? t(message) : "";
  $("status").style.color = isError ? "#d33f49" : "#677089";
}

function sendMessage(type, payload) {
  return chrome.runtime.sendMessage({ type, payload }).then((response) => {
    if (!response || !response.ok) {
      throw new Error(
        response && response.error ? response.error.message : t("操作失败")
      );
    }
    return response.data;
  });
}

async function load() {
  const state = await sendMessage(MESSAGE_TYPES.GET_CONFIG_STATE);
  $("duplicateEnabled").checked = state.duplicate.settings.enabled;
  $("autoGroupEnabled").checked = state.group.settings.autoGroupEnabled;

  const match = await sendMessage(MESSAGE_TYPES.GET_CURRENT_TAB_MATCH);
  if (match.rule) {
    $("matchInfo").textContent = `${match.rule.ruleName} → ${match.targetGroupName}`;
  } else {
    $("matchInfo").textContent = t("当前标签未命中规则");
  }
}

async function setDuplicateEnabled() {
  const enabled = $("duplicateEnabled").checked;
  await sendMessage(MESSAGE_TYPES.SET_DUPLICATE_ENABLED, { enabled });
  setStatus(enabled ? "标签去重已开启。" : "标签去重已关闭。");
}

async function setAutoGroupEnabled() {
  const enabled = $("autoGroupEnabled").checked;
  await sendMessage(MESSAGE_TYPES.SET_AUTO_GROUP_ENABLED, { enabled });
  setStatus(enabled ? "自动分组已开启。" : "自动分组已关闭。");
}

async function organize(scope) {
  setStatus("整理中...");
  const result = await sendMessage(MESSAGE_TYPES.ORGANIZE_TABS, { scope });
  setStatus(
    tf("完成：处理 {processed}，跳过 {skipped}，失败 {failed}。", {
      processed: result.processed,
      skipped: result.skipped,
      failed: result.failed,
    }),
    result.failed > 0
  );
}

function bindEvents() {
  $("duplicateEnabled").addEventListener("change", () => {
    setDuplicateEnabled().catch((error) => setStatus(error.message, true));
  });
  $("autoGroupEnabled").addEventListener("change", () => {
    setAutoGroupEnabled().catch((error) => setStatus(error.message, true));
  });
  $("organizeCurrent").addEventListener("click", () => {
    organize("current-window").catch((error) => setStatus(error.message, true));
  });
  $("organizeAll").addEventListener("click", () => {
    organize("all-windows").catch((error) => setStatus(error.message, true));
  });
  $("openOptions").addEventListener("click", () => {
    chrome.runtime.openOptionsPage();
  });
}

async function init() {
  await initI18n();
  applyI18n(document);
  bindEvents();
  await load();
}

init().catch((error) => setStatus(error.message, true));
