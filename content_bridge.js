/**
 * 桥接脚本 (ISOLATED world) — 精简版
 */
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "start") {
    window.postMessage({ source: "xhs-ext-bridge", action: "start", mode: msg.mode }, "*");
    sendResponse({ ok: true });
  }
  return true;
});

function checkPendingExport() {
  chrome.storage.local.get(["xhs-export-mode", "xhs-export-pending", "xhs-max-count"], (result) => {
    if (!result["xhs-export-pending"]) return;
    const maxCount = result["xhs-max-count"] || 0;
    if (!window.location.href.includes("tab=fav")) return;

    chrome.storage.local.remove(["xhs-export-pending"]);
    window.postMessage({ source: "xhs-ext-bridge", action: "arm", mode: "list", maxCount }, "*");
    setTimeout(() => {
      window.postMessage({ source: "xhs-ext-bridge", action: "start", mode: "list", maxCount }, "*");
    }, 3000);
  });
}

checkPendingExport();

window.addEventListener("message", (event) => {
  if (event.source !== window || event.data?.source !== "xhs-export") return;
  const msg = event.data;
  if (msg.type === "debug") {
    chrome.runtime.sendMessage({ type: "progress", text: msg.text }).catch(() => {});
  } else if (msg.type === "progress-list") {
    chrome.runtime.sendMessage({ type: "progress", text: `📋 已采集 ${msg.count} 条笔记` }).catch(() => {});
  } else if (msg.type === "done") {
    chrome.runtime.sendMessage({
      type: "complete",
      json: msg.json,
    }).catch(() => {});
  }
});
