/**
 * 小红书收藏夹导出 — MAIN world 脚本（精简版）
 *
 * 只拦截 collect/page 列表 API，不采集详情。
 * 用 getter/setter 防御页面覆盖 fetch，同时拦截 XHR。
 */
(function () {
  "use strict";

  if (window._xhsFetchPatched) return;
  window._xhsFetchPatched = true;

  let capturedList = [];
  const seenIds = new Set();
  let isArmed = false;
  let isCollecting = false;
  let maxCount = 0;
  const MAX_SCROLLS = 500;
  const MAX_EMPTY = 10;
  let debugReported = false;

  // ======================== 数据存储 ========================
  function addNote(note) {
    const id = note.note_id || "";
    if (!id || seenIds.has(id)) return;
    if (maxCount > 0 && capturedList.length >= maxCount) return;
    seenIds.add(id);
    if (!debugReported) {
      debugReported = true;
      window.postMessage({ source: "xhs-export", type: "debug", text: "🔗 API 拦截生效" }, "*");
    }
    capturedList.push({
      note_id: id,
      display_title: note.display_title || "",
      type: note.type || "",
      user: { nickname: note.user?.nickname || "", user_id: note.user?.user_id || "" },
      cover: note.cover?.url || (note.cover?.info_list?.[0]?.url || ""),
      xsec_token: note.xsec_token || "",
      interact_info: note.interact_info || {},
    });
    window.postMessage({ source: "xhs-export", type: "progress-list", count: capturedList.length }, "*");
  }

  function sendComplete() {
    window.postMessage({
      source: "xhs-export", type: "done",
      json: JSON.stringify(capturedList), count: capturedList.length,
    }, "*");
  }

  // ======================== Fetch 拦截 ========================
  let _innerFetch = window.fetch;
  const wrapperFetch = function (...args) {
    const url = typeof args[0] === "string" ? args[0] : (args[0]?.url || "");
    return _innerFetch.apply(this, args).then(async (resp) => {
      if (!isArmed || window._xhsExportStop) return resp;
      if (url.includes("collect/page") && resp.ok) {
        try {
          const notes = (await resp.clone().json())?.data?.notes;
          if (Array.isArray(notes)) notes.forEach(addNote);
        } catch (e) {}
      }
      return resp;
    });
  };
  wrapperFetch._xhs = true;

  Object.defineProperty(window, "fetch", {
    get() { return wrapperFetch; },
    set(fn) { _innerFetch = fn; },
    configurable: true, enumerable: true,
  });

  // ======================== XHR 拦截 ========================
  const OrigXHR = window.XMLHttpRequest;
  window.XMLHttpRequest = function () {
    const xhr = new OrigXHR();
    const origOpen = xhr.open;
    const origSend = xhr.send;
    xhr.open = function (method, url) {
      xhr._xhsUrl = typeof url === "string" ? url : (url?.toString() || "");
      return origOpen.apply(xhr, arguments);
    };
    xhr.send = function () {
      xhr.addEventListener("load", function () {
        if (!isArmed || window._xhsExportStop) return;
        const url = xhr._xhsUrl || "";
        if (url.includes("collect/page")) {
          try {
            const notes = JSON.parse(xhr.responseText)?.data?.notes;
            if (Array.isArray(notes)) notes.forEach(addNote);
          } catch (e) {}
        }
      });
      return origSend.apply(xhr, arguments);
    };
    return xhr;
  };

  // ======================== 定期防护 ========================
  setInterval(() => {
    try {
      const desc = Object.getOwnPropertyDescriptor(window, "fetch");
      if (desc && desc.value && !desc.value._xhs) {
        _innerFetch = desc.value;
        Object.defineProperty(window, "fetch", {
          get() { return wrapperFetch; }, set(fn) { _innerFetch = fn; },
          configurable: true, enumerable: true,
        });
      }
    } catch (e) {}
  }, 2000);

  // ======================== 采集逻辑 ========================
  async function collectList() {
    let emptyCount = 0;
    for (let i = 0; i < MAX_SCROLLS; i++) {
      if (window._xhsExportStop) break;
      if (maxCount > 0 && capturedList.length >= maxCount) break;
      const prev = capturedList.length;
      window.scrollTo(0, document.body.scrollHeight);
      const sc = document.querySelector('[class*="scroll"]') || document.querySelector(".feeds-container") || document.querySelector('[class*="note-list"]');
      if (sc) sc.scrollTop = sc.scrollHeight;
      await new Promise(r => setTimeout(r, 1500));
      if (capturedList.length === prev) {
        emptyCount++;
        if (emptyCount >= MAX_EMPTY) break;
      } else emptyCount = 0;
    }
  }

  async function runCollect() {
    if (isCollecting) return;
    isCollecting = true;
    if (!window.location.href.includes("/user/profile/") && !window.location.href.includes("tab=fav")) {
      isCollecting = false;
      return;
    }
    await collectList();
    isCollecting = false;
    isArmed = false;
    sendComplete();
  }

  // ======================== 指令监听 ========================
  window.addEventListener("message", (e) => {
    if (e.data?.source !== "xhs-ext-bridge") return;
    const a = e.data?.action;
    if (a === "arm") {
      if (!isArmed) {
        capturedList = []; seenIds.clear(); debugReported = false;
      }
      isArmed = true;
      maxCount = e.data.maxCount || 0;
      window._xhsExportStop = false;
    } else if (a === "start") {
      if (!isArmed) isArmed = true;
      maxCount = e.data.maxCount || maxCount;
      runCollect();
    } else if (a === "reset") {
      isArmed = false; isCollecting = false;
      capturedList = []; seenIds.clear(); debugReported = false;
      maxCount = 0;
      window._xhsExportStop = false;
    }
  });
})();
