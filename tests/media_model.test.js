const test = require("node:test");
const assert = require("node:assert/strict");
const MediaModel = require("../MediaModel.js");

test("hasShownTrack and idlePlayer prefer players with visible title/artist over art-only browsers", () => {
  const artOnly = {
    dbusName: "org.mpris.MediaPlayer2.chromium.instance1",
    trackTitle: "",
    trackArtist: "",
    trackArtUrl: "file:///tmp/art.png"
  };
  const realTrack = {
    dbusName: "org.mpris.MediaPlayer2.spotify",
    trackTitle: "Dream On",
    trackArtist: "Aerosmith"
  };

  assert.equal(MediaModel.hasShownTrack(artOnly), false);
  assert.equal(MediaModel.hasShownTrack(realTrack), true);

  const chosen = MediaModel.idlePlayer([artOnly, realTrack], null, () => false);
  assert.equal(chosen, realTrack);
});

test("volumeKeyStep clamps 0..100, unmutes on raise/lower, and toggles mute", () => {
  assert.deepEqual(MediaModel.volumeKeyStep("raise", 98, true), { percent: 100, muted: false });
  assert.deepEqual(MediaModel.volumeKeyStep("lower", 3, true), { percent: 0, muted: false });
  assert.deepEqual(MediaModel.volumeKeyStep("mute-toggle", 45, false), { percent: 45, muted: true });
  assert.equal(MediaModel.volumeOsdIcon(0, false), "volume-muted");
  assert.equal(MediaModel.volumeOsdIcon(50, true), "volume-muted");
  assert.equal(MediaModel.volumeOsdIcon(50, false), "volume-high");
});

test("canHandleAction respects player capability flags", () => {
  const player = {
    canGoNext: true,
    canGoPrevious: false,
    canPlay: true,
    canPause: true,
    canTogglePlaying: true
  };
  assert.equal(MediaModel.canHandleAction(player, "next"), true);
  assert.equal(MediaModel.canHandleAction(player, "previous"), false);
  assert.equal(MediaModel.canHandleAction(player, "playPause"), true);
});
