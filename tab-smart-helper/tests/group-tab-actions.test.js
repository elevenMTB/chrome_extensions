import assert from "node:assert/strict";
import {
  closeAfter,
  closeBefore,
  isBatchClosing,
  selectTargetTabIds,
} from "../src/background/group-tab-actions.js";

global.chrome = {
  tabGroups: {
    TAB_GROUP_ID_NONE: -1,
    async get(groupId) {
      refreshedGroupId = groupId;
      return null;
    },
  },
};

let refreshedGroupId = null;

const tabs = [
  { id: 104, index: 7 },
  { id: 101, index: 4 },
  { id: 103, index: 6 },
  { id: 102, index: 5 },
];

assert.deepEqual(selectTargetTabIds(tabs, 102, "before"), [101]);
assert.deepEqual(selectTargetTabIds(tabs, 102, "after"), [103, 104]);
assert.deepEqual(selectTargetTabIds(tabs, 102, "others"), [101, 103, 104]);
assert.deepEqual(selectTargetTabIds([{ id: 101, index: 4 }], 101, "others"), []);
assert.deepEqual(selectTargetTabIds(tabs, 999, "others"), []);
assert.throws(() => selectTargetTabIds(tabs, 102, "unsupported"), /Unsupported group tab action/);

async function testCloseAndSnapshotRefresh() {
  const groupedTabs = [
    { id: 201, index: 2, groupId: 9 },
    { id: 202, index: 3, groupId: 9 },
    { id: 203, index: 4, groupId: 9 },
  ];
  let removedTabIds = [];
  refreshedGroupId = null;

  chrome.tabs = {
    async get(tabId) {
      const tab = groupedTabs.find((candidate) => candidate.id === tabId);
      if (!tab) {
        throw new Error("No tab");
      }
      return { ...tab };
    },
    async query(queryInfo) {
      return groupedTabs
        .filter((tab) => tab.groupId === queryInfo.groupId)
        .map((tab) => ({ ...tab }));
    },
    async remove(tabIds) {
      removedTabIds = [...tabIds];
      assert.equal(isBatchClosing(203), true);
      for (const tabId of tabIds) {
        const index = groupedTabs.findIndex((tab) => tab.id === tabId);
        if (index >= 0) {
          groupedTabs.splice(index, 1);
        }
      }
    },
  };

  const result = await closeAfter(202);

  assert.deepEqual(removedTabIds, [203]);
  assert.equal(refreshedGroupId, 9);
  assert.equal(isBatchClosing(203), false);
  assert.deepEqual(result, { skipped: false, reason: null, closed: 1, groupId: 9 });
}

async function testRemovalFailureStillRefreshesAndUnlocks() {
  const groupedTabs = [
    { id: 301, index: 8, groupId: 10 },
    { id: 302, index: 9, groupId: 10 },
  ];
  let refreshCount = 0;
  refreshedGroupId = null;

  chrome.tabs = {
    async get(tabId) {
      return groupedTabs.find((tab) => tab.id === tabId);
    },
    async query() {
      return groupedTabs.map((tab) => ({ ...tab }));
    },
    async remove() {
      assert.equal(isBatchClosing(302), true);
      throw new Error("simulated removal failure");
    },
  };
  chrome.tabGroups.get = async (groupId) => {
    refreshCount += 1;
    refreshedGroupId = groupId;
    return null;
  };

  await assert.rejects(closeAfter(301), /simulated removal failure/);
  assert.equal(refreshCount, 1);
  assert.equal(refreshedGroupId, 10);
  assert.equal(isBatchClosing(302), false);

  const secondResult = await closeBefore(301);
  assert.deepEqual(secondResult, { skipped: true, reason: "no-targets", closed: 0, groupId: 10 });
}

Promise.resolve()
  .then(testCloseAndSnapshotRefresh)
  .then(testRemovalFailureStillRefreshesAndUnlocks)
  .then(() => {
    console.log("group-tab-actions tests passed");
  })
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  });
