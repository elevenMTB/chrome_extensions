import assert from "node:assert/strict";
import {
  buildHeaderDnrRules,
  conditionToRegex,
} from "../src/background/header-injector.js";
import {
  buildRuleHeaders,
  resolveTemplateValue,
} from "../src/shared/header-matcher.js";
import { normalizeHeaderRules } from "../src/shared/header-store.js";

const templateA = {
  id: "template-a",
  name: "模板A",
  headers: [
    { name: "h1", value: "{v1}" },
    { name: "h2", value: "{v2}" },
  ],
};

const baseState = {
  settings: { enabled: true },
  templates: [templateA],
  rules: [
    {
      id: "rule-1",
      enabled: true,
      priority: 10,
      templateId: "template-a",
      conditions: [
        { id: "c1", target: "hostname", operator: "equals", value: "example.com" },
        { id: "c2", target: "url", operator: "contains", value: "/api/" },
      ],
      variables: [
        { name: "v1", value: "x1" },
        { name: "v2", value: "x2" },
      ],
    },
    {
      id: "rule-2",
      enabled: true,
      priority: 20,
      templateId: "template-a",
      conditions: [
        { id: "c3", target: "hostname", operator: "endsWith", value: ".example.org" },
      ],
      variables: [{ name: "v1", value: "y1" }],
    },
  ],
};

const rules = buildHeaderDnrRules(baseState);
assert.equal(rules.length, 3);
assert.equal(rules[0].action.type, "modifyHeaders");
assert.deepEqual(rules[0].action.requestHeaders, [
  { header: "h1", operation: "set", value: "x1" },
  { header: "h2", operation: "set", value: "x2" },
]);
assert.equal(rules[1].action.requestHeaders[0].value, "x1");
assert.equal(rules[2].action.requestHeaders[0].value, "y1");
assert.equal(rules[2].action.requestHeaders[1].value, "{v2}");
assert.equal(rules[0].priority, 2, "earlier rule has higher priority");
assert.equal(rules[2].priority, 1);

// hostname 操作符
const equalsRegex = new RegExp(
  conditionToRegex({ target: "hostname", operator: "equals", value: "example.com" })
);
assert.ok(equalsRegex.test("https://example.com/"));
assert.ok(equalsRegex.test("http://example.com:8080/path?q=1#hash"));
assert.ok(!equalsRegex.test("https://sub.example.com/"));
assert.ok(!equalsRegex.test("https://evilexample.com/"));

const containsRegex = new RegExp(
  conditionToRegex({ target: "hostname", operator: "contains", value: "example" })
);
assert.ok(containsRegex.test("https://example.com/"));
assert.ok(containsRegex.test("https://myexample.com/"));
assert.ok(containsRegex.test("https://api.example.com/"));
assert.ok(!containsRegex.test("https://other.com/"));

const startsWithRegex = new RegExp(
  conditionToRegex({ target: "hostname", operator: "startsWith", value: "api." })
);
assert.ok(startsWithRegex.test("https://api.example.com/"));
assert.ok(!startsWithRegex.test("https://www.example.com/"));

const endsWithRegex = new RegExp(
  conditionToRegex({ target: "hostname", operator: "endsWith", value: ".example.com" })
);
assert.ok(endsWithRegex.test("https://api.example.com/"));
assert.ok(endsWithRegex.test("https://a.b.example.com/"));
assert.ok(!endsWithRegex.test("https://example.com/"));

// URL 操作符
const urlContains = new RegExp(
  conditionToRegex({ target: "url", operator: "contains", value: "/api/" })
);
assert.ok(urlContains.test("https://a.com/api/v1"));
assert.ok(!urlContains.test("https://a.com/web/"));

assert.ok(
  new RegExp(conditionToRegex({ target: "url", operator: "startsWith", value: "https://a.com" })).test(
    "https://a.com/x"
  )
);
assert.ok(
  new RegExp(conditionToRegex({ target: "url", operator: "endsWith", value: "token=1" })).test(
    "https://a.com/x?token=1"
  )
);
assert.ok(
  new RegExp(conditionToRegex({ target: "url", operator: "equals", value: "https://a.com/x" })).test(
    "https://a.com/x"
  )
);
assert.ok(
  !new RegExp(conditionToRegex({ target: "url", operator: "equals", value: "https://a.com/x" })).test(
    "https://a.com/x2"
  )
);

assert.deepEqual(buildHeaderDnrRules({ ...baseState, settings: { enabled: false } }), []);
assert.deepEqual(
  buildHeaderDnrRules({
    ...baseState,
    rules: [{ ...baseState.rules[0], enabled: false }],
  }),
  []
);
assert.deepEqual(
  buildHeaderDnrRules({
    ...baseState,
    rules: [{ ...baseState.rules[0], templateId: "missing" }],
  }),
  []
);

const deduped = buildHeaderDnrRules({
  settings: { enabled: true },
  templates: [
    {
      id: "template-b",
      name: "模板B",
      headers: [
        { name: "X-A", value: "1" },
        { name: "x-a", value: "2" },
      ],
    },
  ],
  rules: [
    {
      id: "rule-b",
      enabled: true,
      templateId: "template-b",
      conditions: [{ id: "c", target: "hostname", operator: "contains", value: "a.com" }],
      variables: [],
    },
  ],
});
assert.deepEqual(deduped[0].action.requestHeaders, [
  { header: "X-A", operation: "set", value: "1" },
]);

assert.equal(resolveTemplateValue("Bearer {token}", { token: "abc" }), "Bearer abc");
assert.equal(resolveTemplateValue("Bearer {token}", {}), "Bearer {token}");
assert.deepEqual(
  buildRuleHeaders(
    { variables: [{ name: "v1", value: "a" }] },
    { headers: [{ name: "h1", value: "{v1}" }] }
  ),
  [{ name: "h1", value: "a" }]
);

// 旧 hostname 格式迁移
const migrated = normalizeHeaderRules([
  { id: "legacy-1", hostname: "example.com", templateId: "template-a", variables: [] },
  { id: "legacy-2", hostname: "*.example.org", templateId: "template-a", variables: [] },
]);
assert.equal(migrated.length, 2);
assert.deepEqual(migrated[0].conditions, [
  { id: "header-condition-1", target: "hostname", operator: "equals", value: "example.com" },
]);
assert.equal(migrated[1].conditions[0].operator, "endsWith");
assert.equal(migrated[1].conditions[0].value, ".example.org");

const dropped = normalizeHeaderRules([
  { conditions: [{ target: "title", operator: "contains", value: "doc" }], templateId: "template-a" },
]);
assert.equal(dropped.length, 0);

console.log("header-injector tests passed");
