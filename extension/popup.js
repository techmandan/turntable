document.addEventListener("DOMContentLoaded", () => {
  const dot = document.getElementById("status-dot");
  const statusText = document.getElementById("status-text");
  const trackCard = document.getElementById("track-card");
  const trackTitle = document.getElementById("track-title");
  const trackArtist = document.getElementById("track-artist");
  const queueMeta = document.getElementById("queue-meta");

  chrome.runtime.sendMessage({ type: "GET_STATUS" }, (res) => {
    if (chrome.runtime.lastError || !res) {
      dot.className = "dot err";
      statusText.textContent = "Bridge unavailable";
      return;
    }

    if (res.bridgeOnline) {
      dot.className = "dot ok";
      statusText.textContent = "Connected to Turntable";
    } else {
      dot.className = "dot err";
      statusText.textContent = "Turntable plugin not running";
    }

    if (res.currentTitle) {
      trackCard.style.display = "block";
      trackTitle.textContent = res.currentTitle;
      trackArtist.textContent = res.currentArtist || "YouTube Music";
      queueMeta.textContent = `Synced ${res.prevCount} previous · ${res.nextCount} up next`;
    }
  });
});
