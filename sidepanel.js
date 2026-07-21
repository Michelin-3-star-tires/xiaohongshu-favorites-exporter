/**
 * 侧边栏 — 精简版：仅导出收藏列表 CSV
 */
const btnExport = document.getElementById("btn-export");
const btnStop = document.getElementById("btn-stop");
const maxCountInput = document.getElementById("max-count");
const statusEl = document.getElementById("status");
const progressWrap = document.getElementById("progress-wrap");
const progressFill = document.getElementById("progress-fill");
const logArea = document.getElementById("log-area");
const headerSub = document.getElementById("header-sub");

let currentTabId = null;
let isExporting = false;

// ---- 初始化 ----
(async () => {
  [currentTabId] = (await chrome.tabs.query({ active: true, currentWindow: true })).map(t => t.id);
  btnExport.disabled = false;
})();

function addLog(level, text) {
  const now = new Date().toLocaleTimeString("zh-CN", { hour12: false });
  const entry = document.createElement("div");
  entry.className = `log-entry ${level}`;
  entry.innerHTML = `<span class="time">${now}</span>${text}`;
  logArea.appendChild(entry);
  logArea.scrollTop = logArea.scrollHeight;
  const hint = logArea.querySelector(".empty-hint");
  if (hint) hint.remove();
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

// ---- 导航辅助 ----
function navToUrl(url) {
  return new Promise((resolve) => {
    chrome.tabs.update(currentTabId, { url }, () => {
      waitForPageLoad(currentTabId, resolve);
    });
  });
}

function waitForPageLoad(tabId, callback) {
  let timeout;
  const listener = (updatedTabId, changeInfo) => {
    if (updatedTabId === tabId && changeInfo.status === "complete") {
      clearTimeout(timeout);
      chrome.tabs.onUpdated.removeListener(listener);
      setTimeout(callback, 1500);
    }
  };
  chrome.tabs.onUpdated.addListener(listener);
  timeout = setTimeout(() => {
    chrome.tabs.onUpdated.removeListener(listener);
    addLog("warn", "页面加载超时，继续尝试...");
    callback();
  }, 15000);
}

// ---- 导航到收藏页 ----
async function navigateToFavorites(maxCount) {
  // 步骤1: 打开首页提取 userId
  addLog("info", "打开小红书首页...");
  statusEl.textContent = "🔄 打开小红书...";
  await navToUrl("https://www.xiaohongshu.com");
  addLog("info", "首页加载完成，提取用户信息...");

  const results = await chrome.scripting.executeScript({
    target: { tabId: currentTabId },
    func: () => {
      function isValidUserId(id) { return /^[a-f0-9]{24}$/.test(id); }
      try {
        const state = window.__INITIAL_STATE__ || window.__INITIAL_SSR_STATE__;
        if (state) {
          for (const c of [state?.user?.userId, state?.user?.id, state?.userInfo?.userId, state?.currentUser?.id].filter(Boolean))
            if (isValidUserId(c)) return c;
        }
      } catch (e) {}
      try {
        for (const key of ["user", "userInfo", "persist:root"]) {
          const raw = localStorage.getItem(key); if (!raw) continue;
          const parsed = JSON.parse(raw);
          for (const c of [parsed?.userId, parsed?.id, parsed?.user?.userId].filter(Boolean))
            if (isValidUserId(c)) return c;
        }
      } catch (e) {}
      for (const c of document.cookie.split(";").map(c => c.trim())) {
        const m = c.match(/^(?:userId|customer-userid|customerUserId)=([a-f0-9]{24})$/i);
        if (m) return m[1];
      }
      for (const link of document.querySelectorAll('a[href*="/user/profile/"]')) {
        const m = link.href.match(/\/user\/profile\/([a-f0-9]{24})/);
        if (m) return m[1];
      }
      return "";
    },
  });

  const userId = (results[0]?.result || "").trim();
  if (!userId) {
    addLog("error", "未检测到登录态！请先登录小红书");
    statusEl.textContent = "❌ 未登录";
    statusEl.className = "status error";
    return false;
  }
  addLog("success", `获取到用户ID: ${userId}`);

  // 步骤2: 直接导航到收藏页
  const favUrl = `https://www.xiaohongshu.com/user/profile/${userId}?tab=fav&subTab=note`;
  addLog("info", "跳转到收藏页...");
  statusEl.textContent = "🔄 跳转收藏页...";
  await navToUrl(favUrl);

  // 步骤3: 设置 pending + reload（content_bridge 自动 arm + start）
  await chrome.storage.local.set({
    "xhs-export-mode": "list",
    "xhs-export-pending": true,
    "xhs-max-count": maxCount,
  });
  addLog("info", "刷新页面触发采集...");
  statusEl.textContent = "🔄 刷新页面...";
  await new Promise((resolve) => {
    chrome.tabs.reload(currentTabId, () => {
      waitForPageLoad(currentTabId, resolve);
    });
  });
  await sleep(2000);

  addLog("success", "收藏页就绪，采集已启动");
  return true;
}

// ---- 启动导出 ----
async function startExport() {
  btnExport.disabled = true;
  btnStop.disabled = false;
  progressWrap.style.display = "block";
  progressFill.style.width = "0%";
  isExporting = true;

  const maxCount = parseInt(maxCountInput.value) || 0;
  headerSub.textContent = "⏳ 导出收藏列表";
  addLog("info", "🚀 开始 导出收藏列表");

  const navOk = await navigateToFavorites(maxCount);
  if (!navOk) {
    btnExport.disabled = false;
    btnStop.disabled = true;
    isExporting = false;
    return;
  }
  // content_bridge 在 reload 后自动检测 pending 并 arm + start 列表采集
}

// ---- 停止 ----
async function stopExport() {
  if (!isExporting) return;
  addLog("warn", "⏹ 用户请求停止");
  statusEl.textContent = "⏹ 停止中...";
  try {
    await chrome.scripting.executeScript({
      target: { tabId: currentTabId },
      world: "MAIN",
      func: () => { window._xhsExportStop = true; },
    });
  } catch (e) { addLog("error", "停止失败: " + e.message); }
  await chrome.storage.local.remove(["xhs-export-mode", "xhs-export-pending"]);
  isExporting = false;
  resetUI();
}

function resetUI() {
  btnExport.disabled = false;
  btnStop.disabled = true;
  progressWrap.style.display = "none";
  headerSub.textContent = "已停止";
}

// ---- 接收进度 & 完成 ----
chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "progress") {
    const level = msg.text?.includes("详情") ? "success" : "info";
    addLog(level, msg.text);
    statusEl.textContent = msg.text || "";
  } else if (msg.type === "complete") {
    handleComplete(msg);
  }
});

async function handleComplete(msg) {
  let notes = JSON.parse(msg.json || "[]");

  statusEl.textContent = `✅ 导出完成！共 ${notes.length} 条`;
  statusEl.className = "status success";
  progressFill.style.width = "100%";
  headerSub.textContent = "✅ 导出完成";
  addLog("success", `生成 CSV (${notes.length} 条笔记)`);

  // 生成 CSV
  const ts = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  try {
    const headers = ["序号","笔记ID","标题","类型","博主昵称","点赞数","笔记链接"];
    let csvContent = "\uFEFF" + headers.join(",") + "\n";
    const esc = (s) => `"${(s || "").replace(/"/g, '""').replace(/\n/g, " ")}"`;
    for (let i = 0; i < notes.length; i++) {
      const n = notes[i];
      const nickname = n.user?.nickname || "";
      const title = n.display_title || "";
      const likes = n.interact_info?.liked_count || "0";
      const link = n.note_id ? `https://www.xiaohongshu.com/explore/${n.note_id}` : "";
      csvContent += `${i+1},${esc(n.note_id)},${esc(title)},${esc(n.type || "")},${esc(nickname)},"${likes}",${esc(link)}\n`;
    }
    const csvBlob = new Blob([csvContent], { type: "text/csv;charset=utf-8" });
    chrome.downloads.download({ url: URL.createObjectURL(csvBlob), filename: `小红书收藏夹_${ts}.csv`, saveAs: false });
  } catch (e) { addLog("error", "CSV 生成失败: " + e.message); }

  chrome.storage.local.remove(["xhs-export-mode", "xhs-export-pending"]);
  setTimeout(resetUI, 3000);
}

// ---- tab 切换监听 ----
chrome.tabs.onActivated.addListener(({ tabId }) => {
  currentTabId = tabId;
});

btnExport.onclick = () => startExport();
btnStop.onclick = () => stopExport();
