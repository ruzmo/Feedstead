const fs = require('node:fs');
const files=['Brave','Chrome'].map(browser=>require('../results/'+browser+'-0.3.0.json'));
if(files.some(f=>!f.durationSec||!f.rows.length))throw Error("Incomplete run. Preserve previous results.");
const text=[
 '# Feedstead 0.3 · Live test notes',
 '',
 'December 26, 2026 · Windows · Brave 1.101 and Chrome 158',
 '',
 '## What happened on TikTok',
 '',
 'The test used separate, temporary, signed-out desktop profiles in headless mode with audio output suppressed. Each run used the real For You page, with the extension loaded and the volume preference set to 37%. The test moved forward and backward through the first 11 positions, including revisits. Each group of five inputs consisted of two single wheel movements, two arrow presses and one burst of three wheel events spaced about 110 ms apart.',
 '',
 '| Measurement | Brave | Chrome |',
 '| --- | ---: | ---: |'
];
const metric=(label,fn)=>text.push('| '+label+' | '+files.map(fn).join(' | ')+' |');
const count=(rows,test)=>rows.filter(test).length;
metric('Scrolling time, excluding startup',d=>d.durationSec+' s');
metric('Exactly one step in the requested direction',d=>count(d.rows,r=>r.delta===1)+' / '+d.rows.length);
metric('No movement',d=>count(d.rows,r=>r.delta===0));
metric('Rapid bursts moving exactly one step',d=>count(d.rows,r=>r.gesture==='burst'&&r.delta===1)+' / '+count(d.rows,r=>r.gesture==='burst'));
metric('More than one step',d=>count(d.rows,r=>Math.abs(r.delta)>1));
metric('No video element at final sample',d=>count(d.rows,r=>r.b.ready===undefined));
metric('Video present but no current frame',d=>count(d.rows,r=>r.b.ready!==undefined&&r.b.ready<2));
metric('Saved level matched',d=>count(d.rows,r=>r.b.level===.37)+' / '+count(d.rows,r=>r.b.level!==undefined));
metric('Multiple videos playing at final sample',d=>count(d.rows,r=>r.b.playing>1));
metric('Test end',d=>d.stop||'Completed');
metric('Initial private memory',d=>d.memory[0].privateMiB+' MiB');
metric('Highest sampled private memory',d=>Math.max(...d.memory.map(m=>m.privateMiB))+' MiB');
metric('Final private memory',d=>d.memory.at(-1).privateMiB+' MiB');
metric('Page JS heap, start to end',d=>d.memory[0].heapMiB+' → '+d.memory.at(-1).heapMiB+' MiB');
text.push('',
 'Readiness was sampled about three seconds after input. A missing video element can indicate a photo post or an unfinished load. Availability of a current frame does not prove uninterrupted playback. Each volume check reads the player level, including muted players. Output loudness was not tested.',
 '',
 'The For You page can display optional prompts during the run. On Brave, one three-clip jump coincided with a prompt. On a separate 60-input Brave run, all 12 bursts moved a single clip. Some earlier launches stopped at a prompt or a blank page. The live samples do not establish reliability for every account, layout or network.',
 '',
 '## Earlier build and limitations',
 '',
 'In the included v0.2 comparison runs, 5 of 6 Brave bursts and 3 of 3 Chrome bursts advanced more than one clip. Those earlier runs ended at a dialog after 32 inputs in Brave and 15 in Chrome, and tested a wider range of feed positions. Some of the browser sessions overlapped in time. Feed contents, resource pressure and network conditions varied. These differences limit speed and memory comparisons.',
 '',
 'Memory samples sum private bytes of processes belonging to the dedicated browser session, including video buffers, browser services, the extension and the page. The JavaScript heap figure covers the page target. Neither measurement isolates Feedstead. Memory rose in both sessions. The tests do not demonstrate lower RAM use or rule out a long-session leak.',
 '',
 '## Additional checks',
 '',
 '- In a live display test, theater mode expanded the feed from 1,144 to 1,384 pixels and centered the video in both browsers. Browser fullscreen entered and exited in both. The test used the default headless display size in fullscreen.',
 '- Chrome and Brave each passed 35 local checks using simulated media and browser APIs. These include offscreen preload restoration, frozen playback detection, the retry action, intentional pause handling, volume resets, modal handling and typing. A separate Brave smoke test verified content-script injection and storage changes.',
 '- The retry action was checked with a simulated freeze. No recovery from a real outage is claimed. Signed-in comments, long uninterrupted forward scrolling, physical trackpads and other devices remain untested.'
);
fs.writeFileSync('RESULTS.md',text.join('\n')+'\n');
