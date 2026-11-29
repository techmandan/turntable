# Privacy Policy — Omarchy Turntable — YouTube Music Bridge

**Effective Date:** November 28, 2026

Omarchy Turntable — YouTube Music Bridge is an open-source companion extension for the [Omarchy Turntable](https://github.com/techmandan/turntable) desktop media widget.

## Data Collected
The extension reads only the currently displayed YouTube Music playback queue metadata from `https://music.youtube.com/*` while a YouTube Music tab is open:
- Track title, artist name, duration, and thumbnail URL of items in your active Up Next queue
- Current playback control states (like/dislike rating, shuffle, and repeat mode)

## How Data Is Used
This metadata is sent **exclusively** over your machine's local loopback interface (`http://127.0.0.1:26538/ytm-state`) to the local Turntable desktop plugin running on your own computer so that the desktop widget can display your exact Previous and Up Next tracks.

## Data Sharing & Storage
- **No external servers:** No data is ever transmitted over the internet, to the developer, or to any third party.
- **No analytics or tracking:** The extension contains no telemetry, advertising, or analytics scripts.
- **No user account data:** The extension does not read cookies, authentication tokens, browsing history, or personal information.

## Contact
For questions or issues, please open an issue at https://github.com/techmandan/turntable/issues.
