const test = require("node:test");
const assert = require("node:assert/strict");

// Minimal DOM mock for YouTube Music queue and player bar
function makeEl(tag, opts = {}) {
  const attrs = Object.assign({}, opts.attrs || {});
  const el = {
    tagName: tag.toUpperCase(),
    id: opts.id || "",
    className: opts.className || "",
    textContent: opts.text || "",
    hidden: !!opts.hidden,
    currentSrc: opts.src || "",
    src: opts.src || "",
    children: opts.children || [],
    styleDisplay: opts.display || "block",
    clickedCount: 0,
    parent: null,
    click() {
      this.clickedCount += 1;
    },
    hasAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attrs, name) && attrs[name] !== false && attrs[name] !== null;
    },
    getAttribute(name) {
      return Object.prototype.hasOwnProperty.call(attrs, name) ? String(attrs[name]) : null;
    },
    closest(sel) {
      let cur = this;
      while (cur) {
        if (cur.tagName.toLowerCase() === sel.toLowerCase()) return cur;
        cur = cur.parent;
      }
      return null;
    },
    querySelectorAll(sel) {
      const results = [];
      const matchSingle = (node, s) => {
        const parts = s.trim().split(/\s+/);
        const last = parts[parts.length - 1];
        if (last.startsWith(".")) return node.className.split(/\s+/).includes(last.slice(1));
        if (last.startsWith("#")) return node.id === last.slice(1);
        return node.tagName.toLowerCase() === last.toLowerCase();
      };
      const walk = (node) => {
        for (const c of node.children) {
          if (matchSingle(c, sel)) results.push(c);
          walk(c);
        }
      };
      walk(this);
      return results;
    },
    querySelector(sel) {
      // Support compound selectors like "#button-shape-like button"
      const parts = sel.trim().split(/\s+/);
      if (parts.length === 2) {
        const parents = this.querySelectorAll(parts[0]);
        for (const p of parents) {
          const found = p.querySelector(parts[1]);
          if (found) return found;
        }
        return null;
      }
      return this.querySelectorAll(sel)[0] || null;
    }
  };
  for (const c of el.children) c.parent = el;
  return el;
}

function makeQueueItem(title, artist, duration, opts = {}) {
  const playBtn = makeEl("button", { text: "Play" });
  const playRenderer = makeEl("ytmusic-play-button-renderer", { children: [playBtn] });
  const item = makeEl("ytmusic-player-queue-item", {
    hidden: !!opts.hidden,
    display: opts.display || "block",
    attrs: opts.selected ? { selected: "" } : {},
    children: [
      playRenderer,
      makeEl("yt-formatted-string", { className: "song-title", text: title }),
      makeEl("yt-formatted-string", { className: "byline", text: artist }),
      makeEl("yt-formatted-string", { className: "duration", text: duration }),
      makeEl("img", { src: opts.art || "https://lh3.googleusercontent.com/xyz=w60-h60-l90-rj" })
    ]
  });
  item._playBtn = playBtn;
  return item;
}

function setupMockDom(wrappers, opts = {}) {
  const contents = makeEl("div", { id: "contents", children: wrappers });
  const dislikeBtn = makeEl("button", { attrs: { "aria-label": "Dislike" } });
  const likeBtn = makeEl("button", { attrs: { "aria-label": "Like" } });
  const dislikeShape = makeEl("yt-button-shape", { id: "button-shape-dislike", children: [dislikeBtn] });
  const likeShape = makeEl("yt-button-shape", { id: "button-shape-like", children: [likeBtn] });
  const likeRenderer = makeEl("ytmusic-like-button-renderer", {
    attrs: { "like-status": opts.likeStatus || "INDIFFERENT" },
    children: [dislikeShape, likeShape]
  });
  const shuffleBtn = makeEl("button", { attrs: { "aria-label": "Shuffle", "aria-pressed": "false" } });
  const shuffleWrap = makeEl("tp-yt-paper-icon-button", { className: "shuffle", children: [shuffleBtn] });
  const repeatBtn = makeEl("button", { attrs: { "aria-label": "Repeat off" } });
  const repeatWrap = makeEl("tp-yt-paper-icon-button", {
    className: "repeat",
    attrs: { title: opts.repeatTitle || "Repeat off" },
    children: [repeatBtn]
  });

  global.window = {
    getComputedStyle(el) {
      return { display: el.styleDisplay || "block", visibility: "visible" };
    }
  };
  global.document = {
    querySelector(sel) {
      if (sel.includes("#contents")) return contents;
      if (sel.includes("ytmusic-like-button-renderer")) return likeRenderer;
      if (sel.includes(".shuffle button")) return shuffleBtn;
      if (sel.includes(".shuffle")) return shuffleWrap;
      if (sel.includes(".repeat button")) return repeatBtn;
      if (sel.includes(".repeat")) return repeatWrap;
      return null;
    },
    querySelectorAll() {
      return [];
    }
  };

  return { likeBtn, dislikeBtn, shuffleBtn, repeatBtn };
}

const ext = require("../extension/content.js");

test("collectLogicalQueueNodes deduplicates Song/Video counterpart wrappers", () => {
  const w0 = makeEl("ytmusic-playlist-panel-video-wrapper-renderer", {
    children: [
      makeQueueItem("Lose You To Love Me", "Selena Gomez", "3:27", { selected: true }),
      makeQueueItem("Lose You To Love Me (Official Music Video)", "Selena Gomez", "3:27", { hidden: true })
    ]
  });
  const w1 = makeEl("ytmusic-playlist-panel-video-wrapper-renderer", {
    children: [
      makeQueueItem("In the End", "Linkin Park", "3:37"),
      makeQueueItem("In the End", "Linkin Park", "3:39", { display: "none" })
    ]
  });
  const w2 = makeEl("ytmusic-playlist-panel-video-wrapper-renderer", {
    children: [
      makeQueueItem("Dream On", "Aerosmith", "4:27"),
      makeQueueItem("Dream On (Official Audio)", "Aerosmith", "4:28", { hidden: true })
    ]
  });

  setupMockDom([w0, w1, w2]);
  const scraped = ext.scrapeQueue();
  assert.equal(scraped.items.length, 3);
  assert.equal(scraped.currentIndex, 0);
  assert.deepEqual(
    scraped.items.map((i) => i.title),
    ["Lose You To Love Me", "In the End", "Dream On"]
  );
  assert.equal(scraped.items[0].artUrl, "https://lh3.googleusercontent.com/xyz=w544-h544-l90-rj");
});

test("executeJump clicks exact +2 and -2 queue items in one atomic jump", () => {
  const q0 = makeQueueItem("Track 0", "Artist", "3:00");
  const q1 = makeQueueItem("Track 1", "Artist", "3:00");
  const q2 = makeQueueItem("Track 2", "Artist", "3:00", { selected: true });
  const q3 = makeQueueItem("Track 3", "Artist", "3:00");
  const q4 = makeQueueItem("Track 4", "Artist", "3:00");

  setupMockDom([q0, q1, q2, q3, q4]);

  assert.equal(ext.executeJump(2, "Track 4"), true);
  assert.equal(q4._playBtn.clickedCount, 1);
  assert.equal(q3._playBtn.clickedCount, 0);

  assert.equal(ext.executeJump(-2, "Track 0"), true);
  assert.equal(q0._playBtn.clickedCount, 1);
  assert.equal(q1._playBtn.clickedCount, 0);
});

test("findLikeButton and executeCommand never confuse Dislike with Like", () => {
  const controls = setupMockDom([], { likeStatus: "INDIFFERENT", repeatTitle: "Repeat one" });

  assert.equal(ext.findLikeButton("like"), controls.likeBtn);
  assert.equal(ext.findLikeButton("dislike"), controls.dislikeBtn);
  assert.equal(ext.readRepeat(), 2);

  ext.executeCommand({ action: "like" });
  assert.equal(controls.likeBtn.clickedCount, 1);
  assert.equal(controls.dislikeBtn.clickedCount, 0);

  ext.executeCommand({ action: "dislike" });
  assert.equal(controls.dislikeBtn.clickedCount, 1);

  ext.executeCommand({ action: "shuffle" });
  assert.equal(controls.shuffleBtn.clickedCount, 1);

  ext.executeCommand({ action: "repeat" });
  assert.equal(controls.repeatBtn.clickedCount, 1);
});
