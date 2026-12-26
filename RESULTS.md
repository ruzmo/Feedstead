# Feedstead 0.3 · Live test notes

December 26, 2026 · Windows · Brave 1.101 and Chrome 158

## What happened on TikTok

The test used separate, temporary, signed-out desktop profiles in headless mode with audio output suppressed. Each run used the real For You page, with the extension loaded and the volume preference set to 37%. The test moved forward and backward through the first 11 positions, including revisits. Each group of five inputs consisted of two single wheel movements, two arrow presses and one burst of three wheel events spaced about 110 ms apart.

| Measurement | Brave | Chrome |
| --- | ---: | ---: |
| Scrolling time, excluding startup | 186 s | 186 s |
| Exactly one step in the requested direction | 57 / 60 | 60 / 60 |
| No movement | 2 | 0 |
| Rapid bursts moving exactly one step | 11 / 12 | 12 / 12 |
| More than one step | 1 | 0 |
| No video element at final sample | 0 | 6 |
| Video present but no current frame | 6 | 0 |
| Saved level matched | 60 / 60 | 54 / 54 |
| Multiple videos playing at final sample | 0 | 0 |
| Test end | Completed | Completed |
| Initial private memory | 662 MiB | 979 MiB |
| Highest sampled private memory | 904 MiB | 1433 MiB |
| Final private memory | 904 MiB | 1152 MiB |
| Page JS heap, start to end | 58 → 102 MiB | 59 → 98 MiB |

Readiness was sampled about three seconds after input. A missing video element can indicate a photo post or an unfinished load. Availability of a current frame does not prove uninterrupted playback. Each volume check reads the player level, including muted players. Output loudness was not tested.

The For You page can display optional prompts during the run. On Brave, one three-clip jump coincided with a prompt. On a separate 60-input Brave run, all 12 bursts moved a single clip. Some earlier launches stopped at a prompt or a blank page. The live samples do not establish reliability for every account, layout or network.

## Earlier build and limitations

In the included v0.2 comparison runs, 5 of 6 Brave bursts and 3 of 3 Chrome bursts advanced more than one clip. Those earlier runs ended at a dialog after 32 inputs in Brave and 15 in Chrome, and tested a wider range of feed positions. Some of the browser sessions overlapped in time. Feed contents, resource pressure and network conditions varied. These differences limit speed and memory comparisons.

Memory samples sum private bytes of processes belonging to the dedicated browser session, including video buffers, browser services, the extension and the page. The JavaScript heap figure covers the page target. Neither measurement isolates Feedstead. Memory rose in both sessions. The tests do not demonstrate lower RAM use or rule out a long-session leak.

## Additional checks

- In a live display test, theater mode expanded the feed from 1,144 to 1,384 pixels and centered the video in both browsers. Browser fullscreen entered and exited in both. The test used the default headless display size in fullscreen.
- Chrome and Brave each passed 35 local checks using simulated media and browser APIs. These include offscreen preload restoration, frozen playback detection, the retry action, intentional pause handling, volume resets, modal handling and typing. A separate Brave smoke test verified content-script injection and storage changes.
- The retry action was checked with a simulated freeze. No recovery from a real outage is claimed. Signed-in comments, long uninterrupted forward scrolling, physical trackpads and other devices remain untested.
