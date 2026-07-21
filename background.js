/**
 * Service Worker — 点击扩展图标时打开侧边栏。
 */

// 允许通过点击扩展图标打开侧边栏
chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((error) => console.error("setPanelBehavior 失败:", error));
