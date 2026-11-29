# Chrome Web Store Submission Guide

## 1. Package the Extension
Run from the repository root:
```bash
./extension/pack.sh
```
This creates `dist/turntable-ytm-bridge-1.1.0.zip` containing only the runtime extension files (`manifest.json`, `background.js`, `content.js`, `popup.html`, `popup.js`, `icons/*.png`).

## 2. Store Listing Copy

- **Name:** `Omarchy Turntable — YouTube Music Bridge`
- **Summary (≤ 132 chars):**
  `Syncs your live YouTube Music Up Next queue, playback history, and controls with the Omarchy Turntable desktop plugin.`
- **Category:** `Entertainment` (or `Tools` / `Workflow & Planning`)
- **Language:** `English`
- **Homepage URL:** `https://github.com/techmandan/turntable`
- **Privacy Policy URL:** `https://github.com/techmandan/turntable/blob/main/extension/PRIVACY.md`

### Full Description
> Companion bridge extension for the open-source Omarchy Turntable desktop media plugin.
>
> Browser MPRIS media controls only expose the currently playing track. This lightweight, zero-tracking extension reads your live YouTube Music Up Next queue and playback controls (Like/Dislike, Shuffle, Repeat) from music.youtube.com and sends them exclusively to your local Turntable plugin over 127.0.0.1:26538 so your desktop turntable carousel stays 1:1 in sync with YouTube Music.
>
> • 100% local loopback communication (127.0.0.1 only)
> • No external servers, no telemetry, no analytics, no account access
> • Open source: https://github.com/techmandan/turntable

## 3. Privacy Practices Tab (Reviewer Justifications)

- **Single Purpose Description:**
  `Sync the active YouTube Music playback queue and control states from music.youtube.com to the local Omarchy Turntable desktop widget via 127.0.0.1.`
- **Host Permission Justification (`http://127.0.0.1:26538/*`):**
  `Required so the extension service worker can POST the live YouTube Music queue state to the user's local Turntable desktop daemon listening on loopback port 26538 and check its /health endpoint in the popup.`
- **Content Script Justification (`https://music.youtube.com/*`):**
  `Required to read the visible Up Next queue items and player bar control states (like/dislike, shuffle, repeat) directly from the YouTube Music web app DOM.`
- **Remote Code:** `No, I am not using remote code.`
- **Data Usage:** Check `Website content` (only if prompted, or note that queue metadata is processed solely on-device over loopback `127.0.0.1` and never leaves the user's device) and certify all three data-use disclosures.
