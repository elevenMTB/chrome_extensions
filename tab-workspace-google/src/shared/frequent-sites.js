import { GROUP_COLORS } from "./constants.js";
import { matchTab } from "./rule-matcher.js";

const DAYS = 14;
const TOP_LIMIT = 10;
const MAX_CANDIDATES_PER_GROUP = 30;
const CACHE_KEY = "frequentSitesCache";
const CACHE_TTL = 5 * 60 * 1000;

const COLOR_HEX = Object.freeze({
  grey: "#94a3b8",
  blue: "#3b82f6",
  red: "#ef4444",
  yellow: "#eab308",
  green: "#22c55e",
  pink: "#ec4899",
  purple: "#8b5cf6",
  cyan: "#06b6d4",
  orange: "#f97316",
});

function hashString(value) {
  let hash = 0;
  for (const char of String(value || "")) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return hash;
}

function resolveGroupColor(rule) {
  if (rule.colorMode === "fixed" && GROUP_COLORS.includes(rule.fixedColor)) {
    return rule.fixedColor;
  }
  return GROUP_COLORS[hashString(rule.groupName) % GROUP_COLORS.length];
}

function isWebUrl(url) {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function getDomain(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

function getTitle(item) {
  return String(item.title || "").trim() || getDomain(item.url);
}

async function mapWithConcurrency(items, limit, mapper) {
  const results = new Array(items.length);
  let nextIndex = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (nextIndex < items.length) {
      const index = nextIndex;
      nextIndex += 1;
      results[index] = await mapper(items[index], index);
    }
  });
  await Promise.all(workers);
  return results;
}

async function readCache() {
  if (!chrome.storage.session) {
    return null;
  }
  try {
    const data = await chrome.storage.session.get(CACHE_KEY);
    return data[CACHE_KEY] || null;
  } catch {
    return null;
  }
}

async function writeCache(value) {
  if (!chrome.storage.session) {
    return;
  }
  try {
    await chrome.storage.session.set({ [CACHE_KEY]: value });
  } catch {
    // 缓存失败不影响页面展示
  }
}

export async function clearFrequentSitesCache() {
  if (!chrome.storage.session) {
    return;
  }
  try {
    await chrome.storage.session.remove(CACHE_KEY);
  } catch {
    // 忽略缓存清理失败
  }
}

export async function loadFrequentSites({ rules = [], force = false } = {}) {
  if (!chrome.history || typeof chrome.history.search !== "function") {
    return { ok: false, error: "NO_HISTORY_PERMISSION", groups: [] };
  }

  if (!force) {
    const cached = await readCache();
    if (cached && Date.now() - cached.generatedAt < CACHE_TTL) {
      return { ok: true, ...cached, cached: true };
    }
  }

  const startTime = Date.now() - DAYS * 24 * 60 * 60 * 1000;
  let historyItems;
  try {
    historyItems = await chrome.history.search({
      text: "",
      startTime,
      maxResults: 5000,
    });
  } catch (error) {
    return {
      ok: false,
      error: "HISTORY_READ_FAILED",
      message: String(error && error.message ? error.message : error),
      groups: [],
    };
  }

  const grouped = new Map();
  const groupColors = new Map();
  [...rules]
    .filter((rule) => rule.enabled !== false)
    .sort((a, b) => Number(a.priority || 0) - Number(b.priority || 0))
    .forEach((rule) => {
      if (!groupColors.has(rule.groupName)) {
        groupColors.set(rule.groupName, resolveGroupColor(rule));
      }
    });

  for (const item of historyItems) {
    if (!item || !isWebUrl(item.url)) {
      continue;
    }

    const { rule } = matchTab(
      {
        id: -1,
        windowId: -1,
        groupId: -1,
        pinned: false,
        url: item.url,
        title: item.title || "",
      },
      rules,
      { includePinnedTabs: true }
    );
    if (!rule) {
      continue;
    }

    const groupName = rule.groupName;
    if (!grouped.has(groupName)) {
      const color = groupColors.get(groupName) || resolveGroupColor(rule);
      grouped.set(groupName, {
        name: groupName,
        color,
        colorHex: COLOR_HEX[color] || COLOR_HEX.blue,
        candidates: [],
      });
    }
    grouped.get(groupName).candidates.push(item);
  }

  const groups = [];
  for (const group of grouped.values()) {
    const candidates = [...group.candidates]
      .sort((a, b) => Number(b.visitCount || 0) - Number(a.visitCount || 0))
      .slice(0, MAX_CANDIDATES_PER_GROUP);

    const pages = await mapWithConcurrency(candidates, 6, async (item) => {
      try {
        const visits = await chrome.history.getVisits({ url: item.url });
        const inWindow = visits.filter(
          (visit) => Number(visit.visitTime || 0) >= startTime
        );
        if (!inWindow.length) {
          return null;
        }
        return {
          url: item.url,
          title: getTitle(item),
          domain: getDomain(item.url),
          visits: inWindow.length,
          lastVisitTime: Math.max(...inWindow.map((visit) => visit.visitTime || 0)),
        };
      } catch {
        return null;
      }
    });

    const topPages = pages
      .filter(Boolean)
      .sort((a, b) => b.visits - a.visits)
      .slice(0, TOP_LIMIT);
    if (!topPages.length) {
      continue;
    }

    groups.push({
      ...group,
      totalVisits: topPages.reduce((sum, page) => sum + page.visits, 0),
      items: topPages,
    });
  }

  groups.sort((a, b) => b.totalVisits - a.totalVisits);

  const result = {
    generatedAt: Date.now(),
    days: DAYS,
    groups,
  };
  await writeCache(result);
  return { ok: true, ...result, cached: false };
}
