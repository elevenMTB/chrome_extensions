import { isValidHeaderName } from "./header-store.js";
import { matchCondition, normalizeTab } from "./rule-matcher.js";

export function resolveTemplateValue(value, variables) {
  return String(value === undefined || value === null ? "" : value).replace(
    /\{([^{}]+)\}/g,
    (match, name) => {
      const key = String(name).trim();
      return Object.prototype.hasOwnProperty.call(variables, key) ? variables[key] : match;
    }
  );
}

export function buildRuleHeaders(rule, template) {
  if (!template || !Array.isArray(template.headers)) {
    return [];
  }

  const variables = Object.fromEntries(
    rule.variables.map((variable) => [variable.name, variable.value])
  );
  const headers = [];
  const seenHeaderNames = new Set();

  for (const header of template.headers) {
    const normalizedName = header.name.toLowerCase();
    if (!isValidHeaderName(header.name) || seenHeaderNames.has(normalizedName)) {
      continue;
    }
    seenHeaderNames.add(normalizedName);
    headers.push({
      name: header.name,
      value: resolveTemplateValue(header.value, variables),
    });
  }

  return headers;
}

export function matchHeaderRules(tab, headerState) {
  if (!headerState.settings.enabled) {
    return [];
  }

  const templates = new Map(
    headerState.templates.map((template) => [template.id, template])
  );
  const normalizedTab = normalizeTab(tab);
  const matches = [];

  for (const rule of headerState.rules) {
    if (rule.enabled === false || !rule.conditions.length) {
      continue;
    }

    const template = templates.get(rule.templateId);
    if (!template) {
      continue;
    }

    const headers = buildRuleHeaders(rule, template);
    if (!headers.length) {
      continue;
    }

    const matched = rule.conditions.some((condition) =>
      matchCondition(normalizedTab, condition)
    );
    if (!matched) {
      continue;
    }

    matches.push({ rule, template, headers });
  }

  return matches;
}
