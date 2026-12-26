(() => {
  const settings = {...defaults};
  const excluded = () => /^\/(login|signup|messages|live|tiktokstudio)(\/|$)/.test(location.pathname);
  const tools = createFeedTools(settings, primaryVideo, excluded);
  chrome.storage.local.get(defaults).then(values => {
    Object.assign(settings, values);
    tools.configure();
    schedule();
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (!Object.keys(defaults).some(k => changes[k])) return;
    for (const k of Object.keys(defaults)) {
      if (changes[k]) settings[k] = changes[k].newValue ?? defaults[k];
    }
    tools.configure();
    schedule();
  });

  // Keep native text insertion. Do not cancel beforeinput, input or IME events.
  function guard(e) {
    if (!settings.typing || e.key !== " " || e.ctrlKey || e.metaKey || e.altKey || e.isComposing || excluded()) return;
    const el = e.composedPath()[0];
    if (el?.isContentEditable || el?.matches?.('textarea, input[type="text"], input[type="search"], input:not([type])')) {
      e.stopImmediatePropagation();
    }
  }
  for (const type of ["keydown", "keyup"]) window.addEventListener(type, guard, true);

  function visibleArea(v) {
    const r = v.getBoundingClientRect();
    return Math.max(0, Math.min(innerWidth, r.right) - Math.max(0, r.left)) *
           Math.max(0, Math.min(innerHeight, r.bottom) - Math.max(0, r.top));
  }
  function videos() {
    return [...document.querySelectorAll("video")].map(v => ({v, area: visibleArea(v)}))
      .sort((a,b) => b.area - a.area);
  }
  let timer;
  function schedule() {
    clearTimeout(timer);
    if (document.hidden || excluded()) {
      tools.idle();
      hidePlay();
      return;
    }
    timer = setTimeout(() => {
      if (document.hidden || excluded() || document.pictureInPictureElement) {tools.idle();return hidePlay();}
      const players = videos();
      tools.refresh(players);
      if (document.fullscreenElement) return hidePlay();
      updatePlay(players);
      if (!settings.quiet) return;
      const playing = players.filter(({v}) => !v.paused && !v.ended && !v.srcObject);
      if (playing.length < 2 || playing[0].area < 120 * 120) return;
      for (const {v,area} of playing) if (area === 0 && v.readyState >= 2) v.pause();
    }, 300);
  }
  window.addEventListener("load", schedule, {once:true});
  for (const type of ["canplay", "playing", "pause", "scroll", "visibilitychange", "resize", "fullscreenchange"]) {
    window.addEventListener(type, schedule, {capture:true, passive:true});
  }

  // A click on the page gives the player a user gesture without changing autoplay settings.
  let button, interacted = false;
  function hidePlay() {
    button?.remove();
    button = null;
  }
  function updatePlay([first]) {
    const v = first?.v;
    if (interacted || !settings.starter || !v || first.area < 140 * 140 ||
        !v.closest('article#one-column-item-0') || !v.closest('[data-e2e="anchoring-player-column"]') ||
        !v.paused || v.currentTime > 0.5 || v.ended || v.readyState < 2 || v.srcObject ||
        !["/", "/foryou", "/foryou/"].includes(location.pathname)) return hidePlay();
    const rect = v.getBoundingClientRect();
    const x = rect.left + rect.width / 2, y = rect.top + rect.height / 2;
    if (x < 60 || x > innerWidth - 60 || y < 30 || y > innerHeight - 30) return hidePlay();
    if (document.querySelector('[role="dialog"][aria-modal="true"], dialog[open]')) return hidePlay();
    if (!button?.isConnected) {
      button = document.createElement("button");
      button.type = "button";
      button.dataset.feedstead = "play";
      button.textContent = "▶  Play video";
      button.style.cssText = "all:initial;position:fixed;z-index:999999;pointer-events:auto;transform:translate(-50%,-50%);background:#adf294;color:#132113;padding:12px 20px;border-radius:30px;font:600 15px system-ui;cursor:pointer;box-shadow:0 3px 20px #0006";
      button.onclick = e => {
        e.stopPropagation();
        const player = primaryVideo();
        interacted = true;
        if (player === v && v.paused && !excluded()) {
          const play = document.querySelector('button[data-e2e="anchoring-playback-control-play"][aria-label="Play"]');
          if (play && visibleArea(play) && !play.disabled) play.click();
          else v.play().catch(hidePlay);
        }
        hidePlay();
      };
      document.body.appendChild(button);
    }
    button.style.left = x + "px";
    button.style.top = y + "px";
  }
  // Some browsers play the opening frames before pausing. Only dismiss permanently
  // on user interaction, not on the first "playing" event.
  function dismiss(e) {
    if (!e.isTrusted || e.target === button || e.key === "Tab") return;
    interacted = true;
    hidePlay();
  }
  window.addEventListener("pointerdown", dismiss, true);
  window.addEventListener("keydown", dismiss, true);
  window.addEventListener("playing", hidePlay, true);

  function primaryVideo() {
    const [first, second] = videos();
    if (!first?.area || (second && second.area >= first.area * 0.75)) return null;
    return first.v;
  }

  function clipFor(v) {
    const card = v.closest('article, [data-e2e="recommend-list-item-container"], a[href*="/video/"]') ||
      v.closest('[data-e2e="feed-video"]');
    if (!card) return null;
    const anchors = card.matches("a") ? [card] : [...card.querySelectorAll('a[href*="/video/"]')];
    const links = new Set(anchors.map(a => canonicalClip(a.href)).filter(Boolean));
    const id = v.closest('[id^="xgwrapper-"]')?.id.match(/^xgwrapper-\d+-(\d{16,21})$/)?.[1];
    if (links.size) {
      const [url] = links;
      return links.size === 1 && (!id || url.endsWith("/" + id)) ? url : null;
    }
    // The For You layout keeps one shared creator overlay outside the articles.
    if (!id || !card.closest('[data-e2e="anchoring-player-column"]')) return null;
    const creators = new Set();
    for (const a of document.querySelectorAll('[data-e2e="anchoring-chrome-host"] a[data-e2e="video-author-avatar"]')) {
      if (a.origin === "https://www.tiktok.com" && /^\/@[\w.-]+\/?$/.test(a.pathname) && visibleArea(a)) {
        creators.add(a.pathname.replace(/\/$/, ""));
      }
    }
    if (creators.size !== 1) return null;
    return canonicalClip([...creators][0] + "/video/" + id);
  }

  // Resolve a link only in response to a click in the extension popup.
  chrome.runtime.onMessage.addListener((msg, sender, reply) => {
    if (sender.id !== chrome.runtime.id || msg !== "pin") return;
    if (excluded()) return reply(null);
    const v = primaryVideo();
    const direct = canonicalClip(location.href);
    if (direct) return reply(direct);
    const link = v && clipFor(v);
    if (!link) return reply(null);
    // Avoid combining the previous author's overlay with the next player during scroll.
    setTimeout(() => reply(!excluded() && primaryVideo() === v && clipFor(v) === link ? link : null), 240);
    return true;
  });
})();
