const EXACT_RULE_RE =
  /^(localhost|(?:\d{1,3}\.){3}\d{1,3}|(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))*)$/;
const WILDCARD_RULE_RE =
  /^\*\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)(?:\.(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?))+$/;

export function safeParseUrl(urlString) {
  if (typeof urlString !== "string" || !urlString) {
    return null;
  }

  try {
    return new URL(urlString);
  } catch {
    return null;
  }
}

export function isProcessableUrl(urlString) {
  if (typeof urlString !== "string" || !urlString) {
    return false;
  }

  const lower = urlString.trim().toLowerCase();
  if (!lower || lower === "about:blank") {
    return false;
  }

  if (
    lower.startsWith("chrome://") ||
    lower.startsWith("chrome-extension://") ||
    lower.startsWith("devtools://") ||
    lower.startsWith("view-source:") ||
    lower.startsWith("file://")
  ) {
    return false;
  }

  const parsed = safeParseUrl(urlString);
  if (!parsed) {
    return false;
  }

  return parsed.protocol === "http:" || parsed.protocol === "https:";
}

export function hostnameMatchesRule(hostname, rule) {
  if (!hostname || !rule) {
    return false;
  }

  if (rule.startsWith("*.")) {
    const suffix = rule.slice(2);
    return hostname.endsWith(`.${suffix}`);
  }

  return hostname === rule;
}

export function matchesRuleList(urlString, rules = []) {
  const parsed = safeParseUrl(urlString);
  if (!parsed) {
    return false;
  }

  const hostname = parsed.hostname.toLowerCase();
  return rules.some((rule) => hostnameMatchesRule(hostname, rule));
}

export function normalizeHostRule(rule) {
  if (typeof rule !== "string") {
    return "";
  }

  const normalized = rule.trim().toLowerCase();
  if (!normalized) {
    return "";
  }

  if (
    normalized.includes("://") ||
    normalized.includes("/") ||
    normalized.includes("?") ||
    normalized.includes("#")
  ) {
    return "";
  }

  if (normalized.startsWith("*.")) {
    return WILDCARD_RULE_RE.test(normalized) ? normalized : "";
  }

  return EXACT_RULE_RE.test(normalized) ? normalized : "";
}

export function normalizeRuleList(rules) {
  if (!Array.isArray(rules)) {
    return [];
  }

  const normalized = [];
  const seen = new Set();

  for (const rule of rules) {
    const value = normalizeHostRule(rule);
    if (!value || seen.has(value)) {
      continue;
    }

    seen.add(value);
    normalized.push(value);
  }

  return normalized;
}

export function shouldSkipAutoHandling(urlString, settings) {
  if (!isProcessableUrl(urlString)) {
    return { skip: true, reason: "unprocessable_url" };
  }

  if (matchesRuleList(urlString, settings.whitelist)) {
    return { skip: true, reason: "whitelisted" };
  }

  if (matchesRuleList(urlString, settings.blacklist)) {
    return { skip: true, reason: "blacklisted" };
  }

  return { skip: false, reason: null };
}
