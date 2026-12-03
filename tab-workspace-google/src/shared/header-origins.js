export const HEADER_ACCESS_ORIGINS = Object.freeze(["*://*/*"]);

export function collectHeaderOrigins(headerState) {
  if (!headerState.settings.enabled) {
    return [];
  }

  const usableTemplateIds = new Set(
    headerState.templates
      .filter((template) => template.headers.length)
      .map((template) => template.id)
  );

  const hasUsableRule = headerState.rules.some(
    (rule) =>
      rule.enabled !== false &&
      usableTemplateIds.has(rule.templateId) &&
      Array.isArray(rule.conditions) &&
      rule.conditions.length
  );

  return hasUsableRule ? [...HEADER_ACCESS_ORIGINS] : [];
}
