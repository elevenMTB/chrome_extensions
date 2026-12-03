# English store listing

## Name

Tab Workspace

## Short description (≤132 characters)

Turn tabs into workspaces with your own rules: auto-group, handle duplicate tabs, batch-close group tabs. All data stays local.

## Detailed description

Tab Workspace turns scattered browser tabs into stable workspaces without manual dragging, accounts, or servers.

Features:

- First-run setup: choose which features to enable. Everything is off by default, so nothing is closed or moved after installation.
- Auto grouping: match by hostname, full URL, or page title, then move matching tabs into the configured group with an optional fixed color.
- Same-name group policy: keep one instance globally, or one per window.
- Duplicate tab handling: activate the existing tab and close the new one, close the old one and keep the new one, or keep both.
- Site rules: domain allowlist and blocklist with allowlist priority; scope to the current window or all windows.
- Action history: keep a local record of recently handled duplicates, their result, and related URLs.
- Batch close in a group: right-click a tab to close the other tabs before, after, or around it inside the same group. The reference tab is never closed.
- History restore: keep tabs previously seen in a group and restore them when the group is matched again, or clear them instead.
- Import / export: JSON file or text, compatible with the legacy Tab Group Helper rule format.
- Bilingual UI: Chinese and English, following the browser language by default and switchable in setup or settings.

Privacy and permissions:

- Rules, settings, group snapshots and duplicate-action history are stored only in chrome.storage.local on your device.
- No remote server, no upload of browsing data, no analytics or ads.
- No page content access, no content scripts, no remote code.
- Four permissions only: tabs, tabGroups, contextMenus, storage.
- Uninstalling the extension removes locally stored data.

Notes:

- Auto grouping, duplicate handling, and startup organizing are off by default. Enable them individually during first-run setup or in settings.
- Duplicate handling checks the current window only by default, and the default strategy closes the new tab and activates the existing one. Both can be changed on the "Duplicate tabs" tab.
- History restore defaults to "Clear". When set to "Keep", tabs are restored only when the group is matched again; if auto grouping is off, run manual organize to trigger it.

## Single purpose

Turn tabs into workspaces using user-defined URL / hostname / title rules: auto-group tabs, handle duplicate tabs, provide batch actions on tabs within a group, and keep a local action history. Every feature serves tab workspace organization; the extension does not modify network requests, proxies, downloads, or page content.

## Screenshots (upload order)

1. First-run setup: choose features, all off by default, with a Chinese/English switch.
2. Grouping rules: rule list, match conditions and group colors.
3. Duplicate handling: popup toggles, match status, and action history with success / skipped / failed states.
4. Group actions: tab context menu for closing tabs before / after / around the reference tab.
5. Privacy and permissions: purpose of each permission, local storage location, no remote requests.

## Category and language

- Category: Productivity
- Language: Chinese (Simplified); English listing provided for reviewers
- Support URL: https://elevenmtb.github.io/legal/
- Privacy policy: https://elevenmtb.github.io/legal/privacy/tab-workspace/
