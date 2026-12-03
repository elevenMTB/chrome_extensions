# English store listing

## Name

Tab Workspace

## Short description (≤132 characters)

Rule-based tab workspaces, custom test headers for test pages, and past workgroups on the new tab page. Data stays local.

## Detailed description

Tab Workspace turns scattered browser tabs into stable workspaces, and adds opt-in request-header injection for test pages plus a new tab page for reopening past workspaces.

Features:

- First-run setup: choose which features to enable. Everything is off by default, so nothing is closed or moved after installation.
- Auto grouping: match by hostname, full URL, or page title, then move matching tabs into the configured group with an optional fixed color.
- Same-name group policy: keep one instance globally, or one per window.
- Duplicate tab handling: activate the existing tab and close the new one, close the old one and keep the new one, or keep both.
- Site rules: domain allowlist and blocklist with allowlist priority; scope to the current window or all windows.
- Action history: keep a local record of recently handled duplicates, their result, and related URLs.
- Batch close in a group: right-click a tab to close the other tabs before, after, or around it inside the same group. The reference tab is never closed.
- History restore: keep tabs previously seen in a group and restore them when the group is matched again, or clear them instead.
- Request header injection (for development and testing):
  - Match requests by hostname or full URL and inject custom request headers into test pages, such as `Authorization` or `X-Debug-User`.
  - Header templates support `{variable}` placeholders filled in by the binding rule. When multiple rules match a URL, the rule higher in the list wins.
  - Off by default. Injection starts only after the user enables and saves the feature, then clicks “Authorize site access”.
  - Only user-configured request headers are modified. The extension does not read page content or responses, does not proxy traffic, and does not upload headers or variable values.
- New tab shortcuts (off by default):
  - New tabs show shortcuts plus the most-visited pages from the last 14 days, grouped by workspace (up to 10 per group).
  - Click a group name to open every page in that past workspace; click one row to open only that page.
  - Statistics come from local browsing history and are computed on the device. Enable or disable at any time during setup or in settings.
- Import / export: JSON file or text, compatible with the legacy Tab Group Helper rule format.
- Bilingual UI: Chinese and English, following the browser language by default and switchable in setup or settings.

Privacy and permissions:

- Rules, settings, group snapshots, duplicate-action history, header templates/variables, and shortcuts are stored only in chrome.storage.local on your device.
- No remote server, no upload of browsing history, headers, or settings, no analytics or ads.
- No page content access, no content scripts, no remote code.
- Permission purposes:
  - tabs, tabGroups, contextMenus, storage: tab matching, group management, tab context-menu actions, and local settings.
  - declarativeNetRequest: inject request headers according to user rules.
  - history, favicon: grouped frequent-page statistics and site icons on the new tab page; page content is not read.
  - Optional site access: requested only after the user configures header rules and clicks “Authorize site access”. Without it, no headers are injected.
- Uninstalling the extension removes locally stored data.

Notes:

- Auto grouping, duplicate handling, startup organizing, header injection, and new tab shortcuts are off by default. Enable them individually during first-run setup or in settings.
- Duplicate handling checks the current window only by default, and the default strategy closes the new tab and activates the existing one. Both can be changed on the "Duplicate tabs" tab.
- History restore defaults to "Clear". When set to "Keep", tabs are restored only when the group is matched again; if auto grouping is off, run manual organize to trigger it.
- Header injection applies only to requests whose URL matches the rule. The popup match hint is based on the current tab URL and does not mean every subrequest on that page will be modified.
- New tab statistics use local browsing history from the last 14 days. If no history matches the configured groups, the page prompts the user to configure grouping rules first.

## Single purpose

Turn tabs into workspaces: organize tabs with user-defined rules, reopen historical workspaces from the new tab page, and let developers inject user-configured test request headers when opening test pages. Every feature serves the user's own tab workspaces and test-page access; the extension does not include ads, analytics, proxying, downloads, content scripts, or remote code.

## Screenshots (upload order)

1. First-run setup: all features off by default, with optional auto grouping, duplicate handling, and new tab shortcuts.
2. Request header injection: header templates, binding rules, and the site-access authorization entry point.
3. New tab page: shortcuts and grouped frequent pages from the last 14 days.
4. Grouping rules: rule list, match conditions, and group colors.
5. Privacy and permissions: purpose of each permission, local storage location, no remote requests.

## Category and language

- Category: Productivity
- Language: Chinese (Simplified); English listing provided for reviewers
- Support URL: https://elevenmtb.github.io/legal/
- Privacy policy: https://elevenmtb.github.io/legal/privacy/tab-workspace/
