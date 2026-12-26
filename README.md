# Feedstead for TikTok

Control how the For You feed scrolls, keep your preferred video volume, and switch to a wider theater view in Chrome or Brave. Feedstead is an independent desktop extension for www.tiktok.com.

**[Download v0.3.0 beta](https://github.com/ruzmo/Feedstead/releases/download/v0.3.0/Feedstead-v0.3.0.zip)** · [Live test results](RESULTS.md) · [Report a bug](https://github.com/ruzmo/Feedstead/issues)

<img src="Popup.png" alt="Feedstead controls for theater mode, scrolling, volume, playback and local pins" width="300">

TikTok can change its layout at any time. Feedstead uses the normal desktop session. It cannot guarantee that TikTok will accept likes, follows or comments.

## Install or update

1. Download and extract the beta ZIP above. Keep the extracted folder in a stable location.
2. Open `brave://extensions` or `chrome://extensions`. Enable Developer mode, choose **Load unpacked**, and select the **extension** folder containing manifest.json.
3. If that folder is already loaded, click **Reload** on the existing extension card instead. Loading a different folder creates a separate installation with separate settings and pins. Avoid enabling two copies.
4. Reload TikTok and open Feedstead from the browser's extensions menu. Use **Remove** on the extensions page to uninstall and erase the local pins and settings.

## Controls

| Feature | How it works |
| --- | --- |
| One clip per scroll | A burst of wheel events over the For You player steps once. Pause for 380 ms or reverse direction for another step. Arrow keys step once per press when the feed has focus. Disable this for continuous trackpad scrolling or held arrows. |
| Remember volume | Move the popup slider to enable a preferred level. Switch it off to let TikTok control volume. The extension never changes system volume or unmutes videos. |
| Theater mode | Switch it on in the popup or press Alt + Shift + T. The video area expands across the viewport. Exit theater restores the sidebar. |
| Fullscreen | Click Fullscreen in theater mode, or press Alt + Shift + F on For You. Escape returns to the prior view. Shortcuts may be reserved by your browser or OS. |
| Reduce background work | Hides the ambient effect, allows the browser to skip rendering distant cards and lowers preload on distant paused players. Preserves nearby players, stream sources and TikTok's cache. |
| Offer playback retry | If the active player stops advancing for about four seconds, click Retry playback. It can seek within buffered media by up to half a second or restart playback. It leaves deliberate pauses alone. It cannot repair network outages or unavailable media. |
| Pin current clip | Save up to five post links locally. Wait until scrolling settles before pinning. Open an individual video page if the active creator or clip is ambiguous. Pins do not restore playback time or feed order. |
| Playback and typing | Expand this section for individual switches, including protection against Space changing clips while typing, quiet background clips, and a Play button if the first For You clip stops within half a second. |

## Privacy

Only the storage permission and access to www.tiktok.com are requested. Settings and manually pinned post URLs stay in the browser profile. Anyone using that profile can see those links. Click × beside a pin to remove it. No analytics, downloads, automatic history, login handling, or third-party server. Live testing uses temporary signed-out profiles and can register video views.

## Testing

To inspect individual inputs, download the [source archive](https://github.com/ruzmo/Feedstead/archive/refs/tags/v0.3.0.zip), extract it and open `Performance.html` in your browser. See [test results](RESULTS.md) for measurements and limitations. The scripts below are optional and included in the source archive. They require Windows, Node.js and standard Program Files browser locations. Run them from the project root.

- `node testing/check.cjs` runs the local simulated regressions in Chrome and Brave.
- `node testing/extension-smoke.cjs` checks injection and preference changes in a temporary Brave installation on localhost.
- `node testing/display.cjs` checks theater mode, fullscreen and volume on the live website.
- `node testing/live.cjs` checks pins, playback and Search on the live website.
- `node testing/scroll.cjs` exercises the live feed and saves timing and memory data locally. It replaces JSON measurements of the same version in results. Copy previous results elsewhere first if needed.
- `node testing/report.cjs` summarizes the saved data. Run `node testing/chart.cjs` to regenerate Performance.html from the included v0.2 and v0.3 results.

