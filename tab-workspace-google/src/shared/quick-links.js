import { STORAGE_KEYS } from "./constants.js";
import { t, tf } from "./i18n.js";
import { generateId } from "./storage.js";

export const MAX_QUICK_LINKS = 50;

export function normalizeQuickLinkUrl(value) {
  const input = String(value || "").trim();
  if (!input) {
    throw new Error(t("请输入网址。"));
  }

  const hasScheme = /^[a-zA-Z][a-zA-Z\d+.-]*:/.test(input);
  let parsed;
  try {
    parsed = new URL(hasScheme ? input : `https://${input}`);
  } catch {
    throw new Error(t("网址格式不正确。"));
  }

  if (!["http:", "https:"].includes(parsed.protocol)) {
    throw new Error(t("只支持 http / https 网址。"));
  }

  return parsed.href;
}

export function getQuickLinkDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

export function normalizeQuickLink(item) {
  if (!item || typeof item !== "object") {
    return null;
  }

  try {
    const url = normalizeQuickLinkUrl(item.url);
    const title = String(item.title || "").trim() || getQuickLinkDomain(url);
    return {
      id: item.id || generateId("quick-link"),
      title,
      url,
      createdAt: Number(item.createdAt) || Date.now(),
    };
  } catch {
    return null;
  }
}

export function normalizeQuickLinks(input) {
  if (!Array.isArray(input)) {
    return [];
  }

  return input
    .map(normalizeQuickLink)
    .filter(Boolean)
    .slice(0, MAX_QUICK_LINKS);
}

export async function loadQuickLinks() {
  const data = await chrome.storage.local.get(STORAGE_KEYS.QUICK_LINKS);
  return normalizeQuickLinks(data[STORAGE_KEYS.QUICK_LINKS] || []);
}

export async function saveQuickLinks(links) {
  const normalized = normalizeQuickLinks(links);
  await chrome.storage.local.set({ [STORAGE_KEYS.QUICK_LINKS]: normalized });
  return normalized;
}

export async function addQuickLink({ title, url }) {
  const links = await loadQuickLinks();
  if (links.length >= MAX_QUICK_LINKS) {
    throw new Error(tf("常用入口最多 {count} 个。", { count: MAX_QUICK_LINKS }));
  }

  const normalizedUrl = normalizeQuickLinkUrl(url);
  if (links.some((link) => link.url === normalizedUrl)) {
    const error = new Error(t("这个网址已经在常用入口里了。"));
    error.code = "DUPLICATE_QUICK_LINK";
    throw error;
  }

  const next = [
    ...links,
    normalizeQuickLink({
      id: generateId("quick-link"),
      title,
      url: normalizedUrl,
      createdAt: Date.now(),
    }),
  ];
  return saveQuickLinks(next);
}

export async function updateQuickLink(id, { title, url }) {
  const links = await loadQuickLinks();
  const normalizedUrl = normalizeQuickLinkUrl(url);
  if (links.some((link) => link.id !== id && link.url === normalizedUrl)) {
    const error = new Error(t("这个网址已经在常用入口里了。"));
    error.code = "DUPLICATE_QUICK_LINK";
    throw error;
  }

  const next = links.map((link) =>
    link.id === id
      ? {
          ...link,
          title: String(title || "").trim() || getQuickLinkDomain(normalizedUrl),
          url: normalizedUrl,
        }
      : link
  );
  return saveQuickLinks(next);
}

export async function deleteQuickLink(id) {
  const links = await loadQuickLinks();
  return saveQuickLinks(links.filter((link) => link.id !== id));
}
