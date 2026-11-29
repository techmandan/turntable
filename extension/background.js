const BRIDGE_BASE = "http://127.0.0.1:26538";
const BRIDGE_URL = `${BRIDGE_BASE}/ytm-state`;
const CMD_URL = `${BRIDGE_BASE}/ytm-cmd`;
const HEALTH_URL = `${BRIDGE_BASE}/health`;

let lastStatus = {
  connected: false,
  lastSyncAt: 0,
  currentTitle: "",
  currentArtist: "",
  prevCount: 0,
  nextCount: 0
};

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg) return false;

  if (msg.type === "YTM_STATE" && msg.payload) {
    const p = msg.payload;
    const items = Array.isArray(p.items) ? p.items : [];
    const idx = typeof p.currentIndex === "number" ? p.currentIndex : -1;
    const cur = idx >= 0 && idx < items.length ? items[idx] : null;

    fetch(BRIDGE_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(p)
    })
      .then((res) => (res.ok ? res.json().catch(() => ({ ok: true })) : { ok: false }))
      .then((data) => {
        const ok = !!(data && data.ok);
        lastStatus = {
          connected: ok,
          lastSyncAt: ok ? Date.now() : lastStatus.lastSyncAt,
          currentTitle: cur ? cur.title || "" : "",
          currentArtist: cur ? cur.artist || "" : "",
          prevCount: idx > 0 ? Math.min(5, idx) : 0,
          nextCount: idx >= 0 ? Math.min(5, Math.max(0, items.length - idx - 1)) : 0
        };
        sendResponse({ ok, commands: Array.isArray(data.commands) ? data.commands : [] });
      })
      .catch(() => {
        lastStatus.connected = false;
        sendResponse({ ok: false, commands: [] });
      });

    return true;
  }

  if (msg.type === "POLL_COMMANDS") {
    fetch(CMD_URL)
      .then((res) => (res.ok ? res.json().catch(() => ({ commands: [] })) : { commands: [] }))
      .then((data) => {
        sendResponse({ commands: Array.isArray(data && data.commands) ? data.commands : [] });
      })
      .catch(() => {
        sendResponse({ commands: [] });
      });

    return true;
  }

  if (msg.type === "GET_STATUS") {
    fetch(HEALTH_URL)
      .then((res) => res.ok)
      .catch(() => false)
      .then((bridgeOnline) => {
        sendResponse({
          bridgeOnline,
          ...lastStatus
        });
      });

    return true;
  }

  return false;
});
