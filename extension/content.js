(() => {
  const WINDOW_RADIUS = 12;
  const KEEPALIVE_MS = 30000;
  const DEBOUNCE_MS = 220;
  const POLL_MS = 1500;
  const CMD_POLL_MS = 250;

  let lastFingerprint = "";
  let lastSentAt = 0;
  let debounceTimer = null;
  let cmdPollInFlight = false;

  function normTitle(s) {
    return String(s || "")
      .replace(/\s*[\(\[][^)\]]*(remaster|edition|version|deluxe|exclusive|live|audio|video|official|feat\.?|ft\.?|with\s)[^)\]]*[\)\]]/gi, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "");
  }

  function clickPlayOnQueueItem(node) {
    if (!node) return false;
    const playRenderer = node.querySelector("ytmusic-play-button-renderer");
    if (playRenderer) {
      const inner =
        playRenderer.querySelector("button") ||
        playRenderer.querySelector(".content-wrapper") ||
        playRenderer;
      inner.click();
      return true;
    }
    const thumb = node.querySelector(".left-items, .thumbnail-overlay, img");
    if (thumb) {
      thumb.click();
      return true;
    }
    node.click();
    return true;
  }

  function executeJump(delta, titleHint) {
    const nodes = collectLogicalQueueNodes();
    if (nodes.length === 0) return false;

    let selectedIdx = -1;
    for (let i = 0; i < nodes.length; i++) {
      if (isSelectedItem(nodes[i])) {
        selectedIdx = i;
        break;
      }
    }

    let targetNode = null;
    const d = Math.round(Number(delta) || 0);
    const hintNorm = normTitle(titleHint);

    if (selectedIdx >= 0 && d !== 0) {
      const targetIdx = selectedIdx + d;
      if (targetIdx >= 0 && targetIdx < nodes.length) {
        targetNode = nodes[targetIdx];
      }
    }

    if (hintNorm && targetNode) {
      const candNorm = normTitle(cleanText(targetNode.querySelector(".song-title")));
      if (candNorm && candNorm !== hintNorm && !candNorm.includes(hintNorm) && !hintNorm.includes(candNorm)) {
        // Queue may have shifted slightly — prefer exact title match if present
        const matched = nodes.find((n) => {
          const tn = normTitle(cleanText(n.querySelector(".song-title")));
          return tn && (tn === hintNorm || tn.includes(hintNorm) || hintNorm.includes(tn));
        });
        if (matched) targetNode = matched;
      }
    } else if (!targetNode && hintNorm) {
      targetNode = nodes.find((n) => {
        const tn = normTitle(cleanText(n.querySelector(".song-title")));
        return tn && (tn === hintNorm || tn.includes(hintNorm) || hintNorm.includes(tn));
      }) || null;
    }

    if (!targetNode) return false;
    return clickPlayOnQueueItem(targetNode);
  }

  function findLikeButton(kind) {
    const renderer = document.querySelector("ytmusic-player-bar ytmusic-like-button-renderer");
    if (!renderer) return null;

    if (kind === "like") {
      const direct =
        renderer.querySelector("#button-shape-like button") ||
        renderer.querySelector(".like button");
      if (direct) return direct;
      const buttons = Array.from(renderer.querySelectorAll("button"));
      return buttons.find((b) => {
        const lbl = (b.getAttribute("aria-label") || "").toLowerCase();
        return (lbl.includes("like") || lbl.includes("unlike")) && !lbl.includes("dislike");
      }) || null;
    }

    const direct =
      renderer.querySelector("#button-shape-dislike button") ||
      renderer.querySelector(".dislike button");
    if (direct) return direct;
    const buttons = Array.from(renderer.querySelectorAll("button"));
    return buttons.find((b) => {
      const lbl = (b.getAttribute("aria-label") || "").toLowerCase();
      return lbl.includes("dislike");
    }) || null;
  }

  function executeCommand(cmd) {
    if (!cmd || !cmd.action) return;
    const action = String(cmd.action).toLowerCase();

    if (action === "jump") {
      executeJump(cmd.delta, cmd.title);
    } else if (action === "like") {
      const btn = findLikeButton("like");
      if (btn) btn.click();
    } else if (action === "dislike") {
      const btn = findLikeButton("dislike");
      if (btn) btn.click();
    } else if (action === "shuffle") {
      const btn =
        document.querySelector("ytmusic-player-bar .shuffle button") ||
        document.querySelector("ytmusic-player-bar .shuffle") ||
        document.querySelector("ytmusic-player-bar button[aria-label*='Shuffle' i]");
      if (btn) btn.click();
    } else if (action === "repeat") {
      const btn =
        document.querySelector("ytmusic-player-bar .repeat button") ||
        document.querySelector("ytmusic-player-bar .repeat") ||
        document.querySelector("ytmusic-player-bar button[aria-label*='Repeat' i]");
      if (btn) btn.click();
    }

    setTimeout(() => pushState(true), 250);
    setTimeout(() => pushState(true), 900);
  }

  function executeCommands(commands) {
    if (!Array.isArray(commands) || commands.length === 0) return;
    for (const cmd of commands) {
      executeCommand(cmd);
    }
  }

  function pollCommands() {
    if (cmdPollInFlight) return;
    cmdPollInFlight = true;
    try {
      chrome.runtime.sendMessage({ type: "POLL_COMMANDS" }, (res) => {
        cmdPollInFlight = false;
        void chrome.runtime.lastError;
        if (res && Array.isArray(res.commands) && res.commands.length > 0) {
          executeCommands(res.commands);
        }
      });
    } catch (_e) {
      cmdPollInFlight = false;
    }
  }

  function cleanText(el) {
    return el ? (el.textContent || "").replace(/\s+/g, " ").trim() : "";
  }

  function upgradeThumbUrl(url) {
    if (!url || url.startsWith("data:")) return "";
    if ((url.includes("googleusercontent.com") || url.includes("ggpht.com")) && url.includes("=w")) {
      const idx = url.lastIndexOf("=w");
      return url.slice(0, idx) + "=w544-h544-l90-rj";
    }
    return url;
  }

  function readRating() {
    const likeRenderer = document.querySelector("ytmusic-player-bar ytmusic-like-button-renderer");
    if (likeRenderer) {
      const attr = (likeRenderer.getAttribute("like-status") || "").toUpperCase();
      if (attr === "LIKE") return "LIKE";
      if (attr === "DISLIKE") return "DISLIKE";
      if (attr === "INDIFFERENT") return "NONE";

      const likeBtn = findLikeButton("like");
      if (likeBtn && likeBtn.getAttribute("aria-pressed") === "true") return "LIKE";
      const dislikeBtn = findLikeButton("dislike");
      if (dislikeBtn && dislikeBtn.getAttribute("aria-pressed") === "true") return "DISLIKE";
    }
    return "NONE";
  }

  function readShuffle() {
    const btn =
      document.querySelector("ytmusic-player-bar .shuffle button") ||
      document.querySelector("ytmusic-player-bar .shuffle") ||
      document.querySelector("ytmusic-player-bar button[aria-label*='Shuffle' i]");
    if (!btn) return null;
    if (btn.getAttribute("aria-pressed") === "true") return true;
    if (btn.hasAttribute("active")) return true;
    return false;
  }

  function readRepeat() {
    const el =
      document.querySelector("ytmusic-player-bar .repeat") ||
      document.querySelector("ytmusic-player-bar button[aria-label*='Repeat' i]");
    if (!el) return null;
    const label = (
      el.getAttribute("title") ||
      el.getAttribute("aria-label") ||
      (el.querySelector("button") && el.querySelector("button").getAttribute("aria-label")) ||
      ""
    ).toLowerCase();
    if (label.includes("repeat one") || label.includes("one")) return 2;
    if (label.includes("repeat all") || label.includes("all")) return 1;
    return 0;
  }

  function isHiddenItem(el) {
    if (!el) return true;
    if (el.hidden || el.getAttribute("aria-hidden") === "true") return true;
    const style = window.getComputedStyle(el);
    return style.display === "none" || style.visibility === "hidden";
  }

  function isSelectedItem(el) {
    if (!el) return false;
    const playState = (el.getAttribute("play-button-state") || "").toLowerCase();
    return el.hasAttribute("selected") || playState === "playing" || playState === "paused";
  }

  function collectLogicalQueueNodes() {
    const queueRoot =
      document.querySelector("ytmusic-player-page ytmusic-player-queue #contents") ||
      document.querySelector("ytmusic-player-queue #contents");

    if (queueRoot) {
      const logical = [];
      for (const child of Array.from(queueRoot.children)) {
        const tag = child.tagName ? child.tagName.toLowerCase() : "";
        if (tag === "ytmusic-player-queue-item") {
          logical.push(child);
        } else {
          // ytmusic-playlist-panel-video-wrapper-renderer (or similar) wraps audio/video
          // counterparts for a single logical track — pick the single active item.
          const items = Array.from(child.querySelectorAll("ytmusic-player-queue-item"));
          if (items.length === 0) continue;
          const chosen =
            items.find((it) => isSelectedItem(it) && !isHiddenItem(it)) ||
            items.find((it) => isSelectedItem(it)) ||
            items.find((it) => !isHiddenItem(it)) ||
            items[0];
          if (chosen) logical.push(chosen);
        }
      }
      if (logical.length > 0) return logical;
    }

    // Fallback: flat query deduplicated by wrapper parent
    const raw = Array.from(
      document.querySelectorAll("ytmusic-player-page ytmusic-player-queue ytmusic-player-queue-item")
    );
    const list = raw.length > 0 ? raw : Array.from(document.querySelectorAll("ytmusic-player-queue-item"));
    const seenWrappers = new Set();
    const out = [];
    for (const node of list) {
      const wrapper = node.closest("ytmusic-playlist-panel-video-wrapper-renderer");
      if (wrapper) {
        if (seenWrappers.has(wrapper)) continue;
        seenWrappers.add(wrapper);
        const items = Array.from(wrapper.querySelectorAll("ytmusic-player-queue-item"));
        const chosen =
          items.find((it) => isSelectedItem(it) && !isHiddenItem(it)) ||
          items.find((it) => isSelectedItem(it)) ||
          items.find((it) => !isHiddenItem(it)) ||
          items[0];
        if (chosen) out.push(chosen);
      } else {
        out.push(node);
      }
    }
    return out;
  }

  function scrapeQueue() {
    const nodes = collectLogicalQueueNodes();
    if (nodes.length === 0) return null;

    let selectedIdx = -1;
    const parsed = [];

    for (let i = 0; i < nodes.length; i++) {
      const node = nodes[i];
      const title = cleanText(node.querySelector(".song-title"));
      if (!title) continue;

      const artist = cleanText(node.querySelector(".byline"));
      const durationText = cleanText(node.querySelector(".duration"));
      const img = node.querySelector("img");
      const artUrl = upgradeThumbUrl(img ? (img.currentSrc || img.src || "") : "");

      if (isSelectedItem(node)) {
        selectedIdx = parsed.length;
      }

      parsed.push({
        title,
        artist,
        album: "",
        artUrl,
        durationText
      });
    }

    if (parsed.length === 0 || selectedIdx < 0) return null;

    // Enrich selected item with player-bar album/art if available
    const barImg = document.querySelector("ytmusic-player-bar img.image");
    if (barImg) {
      const barArt = upgradeThumbUrl(barImg.currentSrc || barImg.src || "");
      if (barArt) parsed[selectedIdx].artUrl = barArt;
    }

    const start = Math.max(0, selectedIdx - WINDOW_RADIUS);
    const end = Math.min(parsed.length, selectedIdx + WINDOW_RADIUS + 1);
    const items = parsed.slice(start, end);
    const currentIndex = selectedIdx - start;

    const payload = {
      source: "ytm-extension",
      currentIndex,
      items,
      rating: readRating()
    };

    const shuffle = readShuffle();
    if (shuffle !== null) payload.shuffle = shuffle;

    const repeat = readRepeat();
    if (repeat !== null) payload.repeat = repeat;

    return payload;
  }

  function pushState(force) {
    const payload = scrapeQueue();
    if (!payload) return;

    const fp = JSON.stringify(payload);
    const now = Date.now();
    if (!force && fp === lastFingerprint && now - lastSentAt < KEEPALIVE_MS) {
      return;
    }

    lastFingerprint = fp;
    lastSentAt = now;

    try {
      chrome.runtime.sendMessage({ type: "YTM_STATE", payload }, (res) => {
        void chrome.runtime.lastError;
        if (res && Array.isArray(res.commands) && res.commands.length > 0) {
          executeCommands(res.commands);
        }
      });
    } catch (_e) {
      // Extension context may be invalidated on reload
    }
  }

  function schedulePush() {
    if (debounceTimer) clearTimeout(debounceTimer);
    debounceTimer = setTimeout(() => {
      debounceTimer = null;
      pushState(false);
    }, DEBOUNCE_MS);
  }

  if (typeof module !== "undefined" && module.exports) {
    module.exports = {
      cleanText,
      normTitle,
      upgradeThumbUrl,
      isHiddenItem,
      isSelectedItem,
      findLikeButton,
      collectLogicalQueueNodes,
      scrapeQueue,
      executeJump,
      executeCommand,
      readRating,
      readShuffle,
      readRepeat
    };
  }

  if (typeof document !== "undefined" && typeof MutationObserver !== "undefined") {
    const observer = new MutationObserver(() => {
      schedulePush();
    });

    function startObserving() {
      const target =
        document.querySelector("ytmusic-app") ||
        document.body ||
        document.documentElement;
      if (target) {
        observer.observe(target, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ["selected", "play-button-state", "like-status", "aria-pressed", "title", "aria-label"]
        });
      }
      pushState(true);
      setInterval(() => pushState(false), POLL_MS);
      setInterval(() => pollCommands(), CMD_POLL_MS);
    }

    if (document.readyState === "complete" || document.readyState === "interactive") {
      startObserving();
    } else if (typeof window !== "undefined") {
      window.addEventListener("DOMContentLoaded", startObserving, { once: true });
    }
  }
})();
