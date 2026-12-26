function createFeedTools(settings, primaryVideo, excluded) {
  const column = '[data-e2e="anchoring-player-column"]';
  const host = '[data-e2e="anchoring-chrome-host"]';
  const editable = 'input,textarea,select,[contenteditable=true],[role=textbox],[role=slider]';
  const modal = 'dialog[open],[role=dialog][aria-modal=true]';
  const onFeed = () => !excluded() && !!document.querySelector(column);
  const focus = () => !document.hidden && !document.pictureInPictureElement &&
    ![...document.querySelectorAll(modal)].some(d=>{
      const r=d.getBoundingClientRect();
      // The collapsed bottom banner keeps aria-modal even when the feed is interactive.
      if(d.id==='loginModalContentContainer' && r.height<=70 && r.bottom>=innerHeight-2) return false;
      return r.width>0 && d.checkVisibility({opacityProperty:true,visibilityProperty:true});
    });
  let lastWheel = -Infinity, direction = 0, amount = 0, sent = false;
  function wheel(e) {
    if (!settings.oneStep || e.defaultPrevented || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey ||
        !e.deltaY || Math.abs(e.deltaX) >= Math.abs(e.deltaY) || !e.target.closest ||
        !e.target.closest(column + ',' + host) || e.target.closest(editable + ',[role=dialog],[data-e2e=anchoring-description-layer],[data-e2e=anchoring-playback-chrome]') ||
        !focus() || !onFeed()) return;
    const sign = Math.sign(e.deltaY);
    const now = performance.now();
    if (now - lastWheel > 380 || direction !== sign) {amount = 0; sent = false;}
    const button = document.querySelector('button[data-e2e="feed-navigation-' + (sign > 0 ? 'next' : 'prev') + '"]');
    if (!sent && (!e.cancelable || !button || button.disabled)) return;
    lastWheel = now;
    direction = sign;
    amount += Math.abs(e.deltaY) * (e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerHeight : 1);
    e.preventDefault();
    e.stopImmediatePropagation();
    if (!sent && amount >= 16) {
      sent = true;
      button.click();
    }
  }
  // A non-passive wheel handler is only needed while the single-step option is active.
  let listening = false;
  // After several swipes the site can leave focus on its last navigation button.
  // Keep arrow keys working in the feed, leaving search, captions and comments alone.
  window.addEventListener("keydown",e=>{
    if (!settings.oneStep || !["ArrowDown","ArrowUp"].includes(e.key) ||
        e.ctrlKey || e.shiftKey || e.altKey || e.metaKey || e.isComposing || e.defaultPrevented ||
        !focus() || !onFeed()) return;
    const el=e.target;
    if (el!==document.body && el!==document.documentElement && !el.closest?.(column+',button[data-e2e^="feed-navigation-"]')) return;
    if (el.closest?.(editable+',[role=listbox],[role=menu],[role=dialog]')) return;
    const nav=document.querySelector('button[data-e2e="feed-navigation-'+(e.key==='ArrowDown'?'next':'prev')+'"]');
    if(!nav || nav.disabled || !nav.getClientRects().length)return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if(!e.repeat)nav.click();
  },true);
  let active = null, retry = null, watch = 0, previousTime = 0, previousFrames, lastProgress = 0;
  let dock = null, theaterSession = false;
  const preload = new WeakMap();
  function restore(v) {
    if (!preload.has(v)) return;
    const value = preload.get(v);
    if (v.preload === 'none') {
      if (value === null) v.removeAttribute('preload');
      else v.setAttribute('preload', value);
    }
    preload.delete(v);
  }
  function reduceWork(players) {
    for (const {v,area} of players) {
      if (!settings.economy || area || !v.paused || v.srcObject || !v.closest(column)) {restore(v);continue;}
      // Keep the adjacent clips warm and avoid tearing down TikTok's MediaSource buffers.
      const r = v.getBoundingClientRect();
      if (r.bottom < -innerHeight || r.top >= 2 * innerHeight) {
        if (!preload.has(v)) {
          preload.set(v, v.getAttribute("preload"));
          v.preload = 'none';
        }
      } else restore(v);
    }
  }
  function setVolume(v) {
    if (!settings.remember || !v || v.srcObject || excluded()) return;
    const value = Number(settings.level) / 100;
    if (value >= 0 && value <= 1 && Math.abs(v.volume - value) > 0.001) v.volume = value;
  }
  // Keep mute and the device volume independent from the requested video level.
  function prepare(e) {
    const v = e.target;
    if (v.tagName !== 'VIDEO' || !v.closest(column + ',article,main')) return;
    if (e.type === 'play') restore(v);
    if (settings.remember) setVolume(v);
  }
  for (const event of ['loadstart','loadedmetadata','canplay','play','playing']) window.addEventListener(event, prepare, true);
  let volumeInputUntil = 0;
  function markVolume(e) {
    if (e.target.closest?.('[data-e2e="cinema-playback-control-volume"], [aria-label*="volume" i]')) {
      volumeInputUntil = performance.now()+1600;
    }
  }
  window.addEventListener('pointerdown',markVolume,true);
  window.addEventListener('keydown',markVolume,true);
  let saveLevel, restoreLevel, lastRestore = -Infinity;
  window.addEventListener('volumechange',e=>{
    const v = e.target;
    if (!settings.remember || v.tagName!=='VIDEO' || excluded()) return;
    const next = Math.round(v.volume*100);
    if (next === settings.level) return;
    if(performance.now()>volumeInputUntil){
      if(performance.now()-lastRestore>450 && !v.paused && v===primaryVideo()){
        clearTimeout(restoreLevel);
        restoreLevel=setTimeout(()=>{
          if(v.isConnected && !v.paused && v===primaryVideo() && performance.now()>volumeInputUntil){
            lastRestore=performance.now();setVolume(v);
          }
        },100);
      }
      return;
    }
    if(v!==active || v.muted)return;
    settings.level = next;
    clearTimeout(saveLevel);
    saveLevel = setTimeout(()=>{if(settings.remember)chrome.storage.local.set({level:next});},250);
  },true);

  function clearRetry() {
    retry?.remove();
    retry = null;
  }
  function stopWatch(){
    clearTimeout(watch);
    watch = 0;
    clearRetry();
    active = null;
  }
  function frames(v) {
    return v.getVideoPlaybackQuality?.().totalVideoFrames;
  }
  function sample(v) {
    previousTime = v.currentTime;
    previousFrames = frames(v);
    lastProgress = performance.now();
    clearRetry();
  }
  function recover(v) {
    if (!v.isConnected || v !== primaryVideo() || v.paused || excluded() || !focus()) return;
    const at = v.currentTime;
    // Seek within buffered media only. Avoid discarding partially loaded clips.
    let sought=false;
    for (let i=0; i<v.buffered.length; i++) {
      const start=v.buffered.start(i), end=v.buffered.end(i);
      const target = Math.max(at + 0.04, start + 0.01);
      if (target <= at + 0.5 && end > target + 0.05) {
        v.currentTime = target;
        sought=true;
        break;
      }
    }
    if(!sought)v.pause();
    v.play().catch(()=>{});
    sample(v);
  }
  function checkPlayback() {
    watch=0;
    const v=active;
    if (!v?.isConnected || excluded() || !focus() || !settings.recovery || v.ended || v.paused ||
        v !== primaryVideo() || v.srcObject) return stopWatch();
    if (performance.now()>volumeInputUntil)setVolume(v);
    const count = frames(v);
    const advanced = Math.abs(v.currentTime-previousTime) > 0.05;
    if (v.seeking || (advanced && (count === undefined || count !== previousFrames || !v.videoWidth))) sample(v);
    else if (!retry && performance.now()-lastProgress >= 4000) {
      retry=document.createElement('button');
      retry.type='button';
      retry.dataset.feedstead='retry';
      retry.textContent='↻  Retry playback';
      retry.onclick=e=>{e.stopPropagation();recover(v)};
      document.body.append(retry);
    }
    watch=setTimeout(checkPlayback,1100);
  }
  async function fullscreen(){
    if (document.fullscreenElement) {await document.exitFullscreen().catch(()=>{});return}
    if (!onFeed() || !focus()) return;
    theaterSession=true;
    layout();
    try { await document.documentElement.requestFullscreen(); }
    catch {theaterSession=false;layout()}
  }
  function layout(){
    const root=document.documentElement;
    if (!root) return;
    const feed=onFeed();
    const theater=feed && (settings.theater || theaterSession);
    root.toggleAttribute('data-feedstead-economy',feed && settings.economy);
    root.toggleAttribute('data-feedstead-theater',theater);
    if (!theater || !document.body) {dock?.remove();dock=null;return}
    if (!dock?.isConnected) {
      dock=document.createElement('div');
      dock.dataset.feedstead='dock';
      const expand=document.createElement('button');
      expand.type='button';
      expand.onclick=fullscreen;
      const exit=document.createElement('button');
      exit.type='button';
      exit.textContent='Exit theater';
      exit.onclick=()=>{
        if(theaterSession && document.fullscreenElement)document.exitFullscreen().catch(()=>{});
        theaterSession=false;
        settings.theater=false;
        chrome.storage.local.set({theater:false});
        layout();
      };
      dock.append(expand,exit);
      document.body.append(dock);
    }
    const label=document.fullscreenElement?'Exit fullscreen':'Fullscreen';
    if (dock.firstChild.textContent!==label) dock.firstChild.textContent=label;
  }
  document.addEventListener('fullscreenchange',()=>{
    if (!document.fullscreenElement) theaterSession=false;
    layout();
  });
  window.addEventListener('keydown',e=>{
    if (e.repeat || !e.altKey || !e.shiftKey || e.ctrlKey || e.metaKey || e.target.closest?.(editable) || !onFeed() || !focus()) return;
    if(e.code==='KeyF'){e.preventDefault();fullscreen()}
    if(e.code==='KeyT'){
      e.preventDefault();
      settings.theater=!settings.theater;
      chrome.storage.local.set({theater:settings.theater});
      layout();
    }
  },true);
  function configure(){
    if(listening!==settings.oneStep){
      listening=settings.oneStep;
      if(listening)window.addEventListener('wheel',wheel,{passive:false,capture:true});
      else window.removeEventListener('wheel',wheel,true);
    }
    if(!settings.recovery)stopWatch();
    if(!settings.economy)document.querySelectorAll("video").forEach(restore);
    layout();
    if(settings.remember)setVolume(primaryVideo());
  }
  function refresh(players){
    layout();
    reduceWork(players);
    const v=players[0]?.v;
    if (!v || !players[0].area || v.srcObject || !focus() || !(v.closest(column) || canonicalClip(location.href))) return stopWatch();
    if(active!==v){stopWatch();active=v;sample(v)}
    if(performance.now()>volumeInputUntil)setVolume(v);
    if (v.paused || v.ended || !settings.recovery) {clearRetry();clearTimeout(watch);watch=0;return}
    if(!watch){sample(v);watch=setTimeout(checkPlayback,1100)}
  }
  window.addEventListener('pagehide',stopWatch);
  return {configure,refresh,idle:()=>{stopWatch();layout()}};
}
