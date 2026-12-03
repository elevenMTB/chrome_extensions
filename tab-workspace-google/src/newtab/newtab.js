import { loadGroupState } from "../shared/storage.js";
import {
  addQuickLink,
  deleteQuickLink,
  getQuickLinkDomain,
  loadQuickLinks,
  normalizeQuickLinks,
  updateQuickLink,
} from "../shared/quick-links.js";
import {
  clearFrequentSitesCache,
  loadFrequentSites,
} from "../shared/frequent-sites.js";
import { applyI18n, getLanguage, initI18n, t, tf } from "../shared/i18n.js";

const quickLinksEl = document.getElementById("quick-links");
const statsEl = document.getElementById("stats");
const statsMeta = document.getElementById("stats-meta");
const addLinkButton = document.getElementById("add-link");
const refreshButton = document.getElementById("refresh-stats");
const optionsButton = document.getElementById("open-options");
const footerOptionsButton = document.getElementById("footer-options");

const dialog = document.getElementById("link-dialog");
const dialogTitle = document.getElementById("dialog-title");
const dialogForm = document.getElementById("link-form");
const dialogCloseButton = document.getElementById("dialog-close");
const dialogCancelButton = document.getElementById("dialog-cancel");
const nameInput = document.getElementById("link-name");
const urlInput = document.getElementById("link-url");
const formError = document.getElementById("link-error");
const toastEl = document.getElementById("toast");

let quickLinks = [];
let editingId = null;
let statsRequestId = 0;
let toastTimer = null;

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  if (typeof text === "string") {
    node.textContent = text;
  }
  return node;
}

function normalizeUrlKey(url) {
  try {
    const parsed = new URL(url);
    parsed.hash = "";
    const pathname = parsed.pathname.replace(/\/+$/, "");
    return `${parsed.protocol.toLowerCase()}//${parsed.host.toLowerCase()}${pathname}${parsed.search}`;
  } catch {
    return String(url || "");
  }
}

function createFavicon(url, label) {
  const wrap = el("span", "favicon");
  const img = document.createElement("img");
  img.alt = "";
  img.loading = "lazy";
  img.src = chrome.runtime.getURL(
    `/_favicon/?pageUrl=${encodeURIComponent(url)}&size=32`
  );

  const fallback = el("span", "favicon-fallback");
  fallback.hidden = true;
  fallback.textContent = String(label || getQuickLinkDomain(url) || "?")
    .trim()
    .charAt(0)
    .toUpperCase();

  img.addEventListener("error", () => {
    img.hidden = true;
    fallback.hidden = false;
  });

  wrap.append(img, fallback);
  return wrap;
}

function showToast(message) {
  toastEl.textContent = message;
  toastEl.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastEl.classList.remove("show");
  }, 2200);
}

async function findExistingTab(url) {
  const target = normalizeUrlKey(url);
  const tabs = await chrome.tabs.query({});
  return tabs.find((tab) => tab.url && normalizeUrlKey(tab.url) === target) || null;
}

async function closeCurrentTab() {
  try {
    const tab = await chrome.tabs.getCurrent();
    if (tab && tab.id) {
      await chrome.tabs.remove(tab.id);
    }
  } catch {
    // 关闭失败时保留当前页
  }
}

async function openUrl(url, openInNewTab) {
  try {
    const existing = await findExistingTab(url);
    if (existing && existing.id) {
      await chrome.tabs.update(existing.id, { active: true });
      if (existing.windowId != null) {
        await chrome.windows.update(existing.windowId, { focused: true });
      }
      if (!openInNewTab) {
        await closeCurrentTab();
      }
      return;
    }

    if (openInNewTab) {
      await chrome.tabs.create({ url, active: true });
      return;
    }

    window.location.href = url;
  } catch (error) {
    showToast(tf("打开失败：{error}", { error: error.message || error }));
  }
}

async function openAll(group, button) {
  if (!group || !group.items.length) {
    return;
  }
  if (button) {
    button.disabled = true;
  }

  try {
    const urls = [...new Set(group.items.map((item) => item.url))];
    const tabs = await chrome.tabs.query({});
    const existingByKey = new Map();
    for (const tab of tabs) {
      if (tab.url) {
        existingByKey.set(normalizeUrlKey(tab.url), tab);
      }
    }

    const createdByKey = new Map();
    const missing = urls.filter((url) => !existingByKey.has(normalizeUrlKey(url)));
    await Promise.all(
      missing.map(async (url) => {
        const tab = await chrome.tabs.create({ url, active: false });
        createdByKey.set(normalizeUrlKey(url), tab);
      })
    );

    const firstTab = urls
      .map(
        (url) =>
          existingByKey.get(normalizeUrlKey(url)) ||
          createdByKey.get(normalizeUrlKey(url))
      )
      .find(Boolean);

    if (firstTab && firstTab.id) {
      await chrome.tabs.update(firstTab.id, { active: true });
      if (firstTab.windowId != null) {
        await chrome.windows.update(firstTab.windowId, { focused: true });
      }
    }

    await closeCurrentTab();
  } catch (error) {
    showToast(tf("打开失败：{error}", { error: error.message || error }));
  } finally {
    if (button) {
      button.disabled = false;
    }
  }
}

function handleLinkClick(event, url) {
  if (event.type === "auxclick" && event.button !== 1) {
    return;
  }
  const openInNewTab =
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    (event.type === "auxclick" && event.button === 1);
  event.preventDefault();
  openUrl(url, openInNewTab);
}

function bindQuickLinkEvents(element, url) {
  element.addEventListener("click", (event) => handleLinkClick(event, url));
  element.addEventListener("auxclick", (event) => handleLinkClick(event, url));
}

function renderQuickLinks() {
  quickLinksEl.replaceChildren();

  for (const link of quickLinks) {
    const card = el("div", "quick-card");
    const anchor = document.createElement("a");
    anchor.className = "quick-link";
    anchor.href = link.url;
    anchor.title = link.url;

    anchor.append(createFavicon(link.url, link.title));
    const copy = el("div", "quick-copy");
    copy.append(el("strong", "", link.title), el("span", "", getQuickLinkDomain(link.url)));
    anchor.append(copy);
    bindQuickLinkEvents(anchor, link.url);
    card.append(anchor);

    const actions = el("div", "quick-actions");
    const editButton = el("button", "", "✎");
    editButton.type = "button";
    editButton.title = t("编辑");
    editButton.setAttribute("aria-label", tf("编辑 {title}", { title: link.title }));
    editButton.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      openDialog(link);
    });

    const deleteButton = el("button", "", "×");
    deleteButton.type = "button";
    deleteButton.title = t("删除");
    deleteButton.setAttribute("aria-label", tf("删除 {title}", { title: link.title }));
    deleteButton.addEventListener("click", async (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (!window.confirm(tf("删除「{title}」？", { title: link.title }))) {
        return;
      }
      quickLinks = await deleteQuickLink(link.id);
      renderQuickLinks();
      showToast(t("入口已删除"));
    });

    actions.append(editButton, deleteButton);
    card.append(actions);
    quickLinksEl.append(card);
  }

  const addCard = el("button", "add-card", t("+ 添加入口"));
  addCard.type = "button";
  addCard.addEventListener("click", () => openDialog());
  quickLinksEl.append(addCard);
  updateSiteAddButtons();
}

function renderStatsLoading() {
  statsEl.replaceChildren();
  statsMeta.textContent = t("正在统计本机最近 14 天的浏览记录…");
  const loading = el("div", "loading");
  loading.append(el("span", "spinner"), el("span", "", t("正在统计分组访问…")));
  statsEl.append(loading);
}

function renderEmpty(title, message, actionLabel, action) {
  const empty = el("div", "empty");
  empty.append(el("strong", "", title), el("span", "", message));
  if (actionLabel && action) {
    const button = el("button", "primary", actionLabel);
    button.type = "button";
    button.addEventListener("click", action);
    empty.append(button);
  }
  statsEl.replaceChildren(empty);
}

function renderStats(result) {
  if (!result.ok) {
    statsMeta.textContent = t("统计失败");
    if (result.error === "NO_HISTORY_PERMISSION") {
      renderEmpty(
        t("需要历史记录权限"),
        t("请重新加载扩展以启用 history 权限，然后刷新统计。"),
        t("刷新统计"),
        () => loadStats(true)
      );
    } else {
      renderEmpty(
        t("无法读取浏览记录"),
        t("请检查扩展权限后重试。"),
        t("刷新统计"),
        () => loadStats(true)
      );
    }
    return;
  }

  if (!result.groups.length) {
    statsMeta.textContent = t("过去 14 天没有分组访问记录。");
    renderEmpty(
      t("还没有高频访问记录"),
      t("过去 14 天没有命中分组规则的浏览记录。先配置分组规则，访问一段时间后再回来看看。"),
      t("去配置分组规则"),
      () => chrome.runtime.openOptionsPage()
    );
    return;
  }

  const updatedAt = new Date(result.generatedAt).toLocaleTimeString(
    getLanguage() === "en" ? "en-US" : "zh-CN",
    {
      hour: "2-digit",
      minute: "2-digit",
    }
  );
  statsMeta.textContent = tf("按分组统计，每组最多 10 个页面 · 点 + 加入常用 · 更新于 {time}", {
    time: updatedAt,
  });
  statsEl.replaceChildren();

  for (const group of result.groups) {
    const section = el("section", "stat-group");
    const head = el("div", "group-head");
    const dot = el("span", "color-dot");
    dot.style.background = group.colorHex;

    const nameButton = el("button", "group-name", group.name);
    nameButton.type = "button";
    nameButton.title = t("打开该组全部页面");
    nameButton.addEventListener("click", () => openAll(group, nameButton));

    const meta = el(
      "span",
      "group-meta",
      tf("Top {top} · 累计 {visits} 次", {
        top: group.items.length,
        visits: group.totalVisits,
      })
    );

    const openButton = el("button", "group-open", t("打开全部"));
    openButton.type = "button";
    openButton.addEventListener("click", () => openAll(group, openButton));

    head.append(dot, nameButton, meta, openButton);

    const list = el("div", "site-list");
    group.items.forEach((item, index) => {
      const row = el("div", "site-row");

      const link = document.createElement("a");
      link.className = "site-link";
      link.href = item.url;
      link.title = item.url;
      link.append(el("span", "rank", String(index + 1)));
      link.append(createFavicon(item.url, item.title));
      const main = el("span", "site-main");
      main.append(
        el("span", "site-title", item.title),
        el("span", "site-domain", item.domain)
      );
      link.append(
        main,
        el("span", "visit-count", tf("{visits} 次", { visits: item.visits }))
      );
      bindQuickLinkEvents(link, item.url);

      const addButton = el("button", "site-add", t("+ 常用"));
      addButton.type = "button";
      addButton.dataset.url = item.url;
      addButton.dataset.label = item.title;
      addButton.title = t("加入常用入口");
      addButton.setAttribute(
        "aria-label",
        tf("加入常用入口：{title}", { title: item.title })
      );
      addButton.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        addSiteToQuickLinks(item, addButton);
      });

      row.append(link, addButton);
      list.append(row);
    });

    section.append(head, list);
    statsEl.append(section);
  }

  updateSiteAddButtons();
}

function updateSiteAddButtons() {
  document.querySelectorAll(".site-add").forEach((button) => {
    const added = quickLinks.some(
      (link) => normalizeUrlKey(link.url) === normalizeUrlKey(button.dataset.url)
    );
    button.classList.toggle("added", added);
    button.disabled = added;
    button.textContent = added ? t("✓ 已加") : t("+ 常用");
    button.title = added ? t("已在常用入口") : t("加入常用入口");
    button.setAttribute(
      "aria-label",
      added
        ? t("已在常用入口")
        : tf("加入常用入口：{title}", {
            title: button.dataset.label || button.dataset.url || "",
          })
    );
  });
}

async function addSiteToQuickLinks(item, button) {
  if (!button || button.disabled) {
    return;
  }
  button.disabled = true;
  try {
    quickLinks = await addQuickLink({ title: item.title, url: item.url });
    renderQuickLinks();
    showToast(t("已加入常用入口"));
  } catch (error) {
    if (
      error.code === "DUPLICATE_QUICK_LINK" ||
      String(error.message || "").includes("已经在常用入口")
    ) {
      updateSiteAddButtons();
      showToast(t("已在常用入口"));
    } else {
      button.disabled = false;
      showToast(error.message || t("加入常用入口失败"));
    }
  }
}

async function loadStats(force) {
  const requestId = statsRequestId + 1;
  statsRequestId = requestId;

  if (force) {
    await clearFrequentSitesCache();
  }
  renderStatsLoading();

  try {
    const groupState = await loadGroupState();
    const result = await loadFrequentSites({
      rules: groupState.rules,
      force: Boolean(force),
    });
    if (requestId !== statsRequestId) {
      return;
    }
    renderStats(result);
  } catch (error) {
    if (requestId !== statsRequestId) {
      return;
    }
    renderStats({
      ok: false,
      error: "STATS_FAILED",
      message: String(error && error.message ? error.message : error),
    });
  }
}

function openDialog(link) {
  editingId = link ? link.id : null;
  dialogTitle.textContent = editingId ? t("编辑入口") : t("添加入口");
  nameInput.value = link ? link.title : "";
  urlInput.value = link ? link.url : "";
  formError.hidden = true;
  dialog.showModal();
  setTimeout(() => {
    if (editingId) {
      nameInput.focus();
      nameInput.select();
    } else {
      urlInput.focus();
    }
  }, 0);
}

async function handleSubmit(event) {
  event.preventDefault();
  formError.hidden = true;
  const wasEditing = Boolean(editingId);
  try {
    quickLinks = wasEditing
      ? await updateQuickLink(editingId, {
          title: nameInput.value,
          url: urlInput.value,
        })
      : await addQuickLink({
          title: nameInput.value,
          url: urlInput.value,
        });
    renderQuickLinks();
    dialog.close();
    showToast(wasEditing ? t("入口已更新") : t("入口已添加"));
  } catch (error) {
    formError.textContent = error.message || t("保存失败。");
    formError.hidden = false;
  }
}

function bindEvents() {
  addLinkButton.addEventListener("click", () => openDialog());
  refreshButton.addEventListener("click", () => loadStats(true));
  optionsButton.addEventListener("click", () => chrome.runtime.openOptionsPage());
  footerOptionsButton.addEventListener("click", () =>
    chrome.runtime.openOptionsPage()
  );

  dialogForm.addEventListener("submit", handleSubmit);
  dialogCloseButton.addEventListener("click", () => dialog.close());
  dialogCancelButton.addEventListener("click", () => dialog.close());
  dialog.addEventListener("close", () => {
    editingId = null;
    formError.hidden = true;
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") {
      return;
    }
    if (changes.quickLinks) {
      quickLinks = normalizeQuickLinks(changes.quickLinks.newValue);
      renderQuickLinks();
    }
    if (changes.rules) {
      loadStats(true);
    }
  });
}

async function init() {
  await initI18n();
  applyI18n(document);
  bindEvents();
  try {
    quickLinks = await loadQuickLinks();
  } catch {
    quickLinks = [];
  }
  renderQuickLinks();
  await loadStats(false);
}

init();
