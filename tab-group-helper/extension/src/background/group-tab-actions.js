(function initGroupTabActions(global) {
  const TGH = global.TGH || {};
  const batchClosingTabIds = new Set();
  const lockedGroupIds = new Set();
  const ACTIONS = new Set(['before', 'after', 'others']);

  function isGroupedTab(tab) {
    return tab
      && Number.isInteger(tab.id)
      && Number.isInteger(tab.groupId)
      && tab.groupId !== chrome.tabGroups.TAB_GROUP_ID_NONE;
  }

  function selectTargetTabIds(tabs, referenceTabId, action) {
    if (!ACTIONS.has(action)) {
      throw new Error(`Unsupported group tab action: ${action}`);
    }

    const orderedTabs = (Array.isArray(tabs) ? tabs : [])
      .filter((tab) => tab && Number.isInteger(tab.id) && Number.isInteger(tab.index))
      .sort((a, b) => a.index - b.index);
    const referenceTab = orderedTabs.find((tab) => tab.id === referenceTabId);

    if (!referenceTab) {
      return [];
    }

    return orderedTabs
      .filter((tab) => {
        if (tab.id === referenceTabId) {
          return false;
        }
        if (action === 'before') {
          return tab.index < referenceTab.index;
        }
        if (action === 'after') {
          return tab.index > referenceTab.index;
        }
        return true;
      })
      .map((tab) => tab.id);
  }

  async function getTabOrNull(tabId) {
    try {
      return await chrome.tabs.get(tabId);
    } catch (error) {
      return null;
    }
  }

  async function closeRelativeTabs(referenceTabId, action) {
    const initialReferenceTab = await getTabOrNull(referenceTabId);
    if (!isGroupedTab(initialReferenceTab)) {
      return { skipped: true, reason: 'not-grouped', closed: 0 };
    }

    const groupId = initialReferenceTab.groupId;
    if (lockedGroupIds.has(groupId)) {
      return { skipped: true, reason: 'busy', closed: 0, groupId };
    }

    lockedGroupIds.add(groupId);
    let targetTabIds = [];
    try {
      const referenceTab = await getTabOrNull(referenceTabId);
      if (!isGroupedTab(referenceTab) || referenceTab.groupId !== groupId) {
        return { skipped: true, reason: 'reference-changed', closed: 0, groupId };
      }

      const groupTabs = await chrome.tabs.query({ groupId });
      targetTabIds = selectTargetTabIds(groupTabs, referenceTabId, action);
      if (!targetTabIds.length) {
        return { skipped: true, reason: 'no-targets', closed: 0, groupId };
      }

      targetTabIds.forEach((tabId) => batchClosingTabIds.add(tabId));

      let removalError = null;
      try {
        await chrome.tabs.remove(targetTabIds);
      } catch (error) {
        removalError = error;
      }

      try {
        await TGH.AutoGroupEngine.refreshSnapshotForGroup(groupId);
      } catch (error) {
        if (!removalError) {
          throw error;
        }
        console.warn('Failed to refresh group snapshot after closing tabs', groupId, error);
      }

      if (removalError) {
        throw removalError;
      }

      return {
        skipped: false,
        reason: null,
        closed: targetTabIds.length,
        groupId
      };
    } finally {
      targetTabIds.forEach((tabId) => batchClosingTabIds.delete(tabId));
      lockedGroupIds.delete(groupId);
    }
  }

  function closeBefore(referenceTabId) {
    return closeRelativeTabs(referenceTabId, 'before');
  }

  function closeAfter(referenceTabId) {
    return closeRelativeTabs(referenceTabId, 'after');
  }

  function closeOthers(referenceTabId) {
    return closeRelativeTabs(referenceTabId, 'others');
  }

  function isBatchClosing(tabId) {
    return batchClosingTabIds.has(tabId);
  }

  TGH.GroupTabActions = {
    closeBefore,
    closeAfter,
    closeOthers,
    isBatchClosing,
    selectTargetTabIds
  };

  global.TGH = TGH;
})(globalThis);
