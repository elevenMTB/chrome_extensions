import * as Storage from "../shared/storage.js";
import * as DuplicateSettings from "../shared/duplicate-settings.js";
import { applyI18n, getLanguage, initI18n, setLanguage, t } from "../shared/i18n.js";

const $ = (id) => document.getElementById(id);

function setStatus(message, isError) {
  $("status").textContent = message ? t(message) : "";
  $("status").style.color = isError ? "#d33f49" : "#677089";
}

async function saveSelection() {
  const autoGroupEnabled = $("autoGroup").checked;
  const duplicateEnabled = $("dedupe").checked;
  const newTabEnabled = $("newTab").checked;

  await Storage.updateGroupSettings({ autoGroupEnabled, newTabEnabled });
  const currentDuplicate = await DuplicateSettings.loadDuplicateSettings();
  await DuplicateSettings.saveDuplicateSettings({
    ...currentDuplicate,
    enabled: duplicateEnabled,
  });

  setStatus("设置已保存，正在打开配置页…");
  chrome.runtime.openOptionsPage();
  setTimeout(() => window.close(), 500);
}

async function init() {
  await initI18n();
  applyI18n(document);
  $("uiLanguage").value = getLanguage();

  const groupState = await Storage.loadGroupState();
  $("autoGroup").checked = groupState.settings.autoGroupEnabled;
  $("newTab").checked = groupState.settings.newTabEnabled === true;
  const duplicateSettings = await DuplicateSettings.loadDuplicateSettings();
  $("dedupe").checked = duplicateSettings.enabled;

  $("uiLanguage").addEventListener("change", async () => {
    await setLanguage($("uiLanguage").value);
    window.location.reload();
  });
  $("save").addEventListener("click", () => {
    saveSelection().catch((error) => setStatus(error.message, true));
  });
  $("skip").addEventListener("click", () => window.close());
}

init().catch((error) => setStatus(error.message, true));
