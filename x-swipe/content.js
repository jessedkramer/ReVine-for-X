// ReVine for X: adds a "ReVine" item to X's sidebar that opens X's own vertical
// video feed (/<user>/status/<id>/mediaviewer), and gives that feed a calmer,
// TikTok-style look. Settings live in X's own settings menu (the "…" button at
// the top right of the feed).
//
// Everything here works on X's existing page; ReVine makes no network requests
// of its own. Internal names use the prefix "xloops", from an early project name.

(() => {
  const ITEM_ID = 'xloops-nav-item';
  const PENDING_KEY = 'xloops-pending';
  const LOOP_KEY = 'xloops-loop';
  const STATUS_RE = /^\/[^/]+\/status\/\d+$/;
  const HANDLE_RE = /^\/[A-Za-z0-9_]{1,15}$/;
  const VIEWER = 'main > div.fixed.inset-0';
  const PANEL_CHILD = 'div.shrink-0.overflow-hidden';
  const PANEL = VIEWER + ' > ' + PANEL_CHILD;

  const LOOP_ICON =
    '<svg viewBox="0 0 24 24" fill="currentColor" role="img" aria-hidden="true">' +
    '<path d="M17.3 3.3 21 7l-3.7 3.7-1.4-1.4L17.2 8H7a3 3 0 0 0-3 3v1H2v-1a5 5 0 0 1 5-5h10.2l-1.3-1.3zM20 12h2v1a5 5 0 0 1-5 5H6.8l1.3 1.3-1.4 1.4L3 17l3.7-3.7 1.4 1.4L6.8 16H17a3 3 0 0 0 3-3z"/></svg>';
  const CHECK_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
  const PLUS_ICON =
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z"/></svg>';
  const LOOP_LABEL = { nl: 'Video herhalen', de: 'Video wiederholen', fr: 'Lire en boucle', es: 'Repetir vídeo' };

  const isViewer = () => location.pathname.endsWith('/mediaviewer');
  // A popup such as "Quote" changes the URL, but the feed stays open underneath.
  const isOn = () => isViewer() || !!document.querySelector(VIEWER + ' .snap-start video');
  let loopOn = localStorage.getItem(LOOP_KEY) !== 'false'; // on by default, like Vine

  // Sidebar logo: logo.png if you put one in the folder, otherwise logo.svg.
  // Only the shape matters (transparent background): it takes X's text colour.
  const setLogo = (file) => document.documentElement.style.setProperty(
    '--xloops-logo-url', 'url("' + chrome.runtime.getURL(file) + '")'
  );
  setLogo('logo.svg');
  fetch(chrome.runtime.getURL('logo.png')).then((r) => r.ok && setLogo('logo.png')).catch(() => {});

  // ================= Navigation =================
  function spaNavigate(path) {
    if (location.pathname === path) return;
    history.pushState({}, '', path);
    window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  }

  function findVideoTweetPath() {
    for (const video of document.querySelectorAll('article video')) {
      const link = [...video.closest('article').querySelectorAll('a[href]')]
        .map((a) => a.getAttribute('href'))
        .find((h) => STATUS_RE.test(h));
      if (link) return link;
    }
    return null;
  }

  function openFeed() {
    if (isViewer()) return;
    const path = findVideoTweetPath();
    if (path) return spaNavigate(path + '/mediaviewer');
    sessionStorage.setItem(PENDING_KEY, String(Date.now()));
    spaNavigate('/home');
    waitForVideoAndOpen();
  }

  function waitForVideoAndOpen() {
    const started = Number(sessionStorage.getItem(PENDING_KEY));
    if (!started) return;
    const timer = setInterval(() => {
      const path = findVideoTweetPath();
      if (path) {
        clearInterval(timer);
        sessionStorage.removeItem(PENDING_KEY);
        spaNavigate(path + '/mediaviewer');
      } else if (Date.now() - started > 15000) {
        clearInterval(timer);
        sessionStorage.removeItem(PENDING_KEY);
      }
    }, 300);
  }

  // ================= Sidebar item =================
  function injectNavItem() {
    const nav = document.querySelector('nav[aria-label="Primary"]');
    if (!nav || nav.querySelector('#' + ITEM_ID)) return;
    const home = nav.querySelector('a[href="/home"]');
    const template = nav.querySelector('a[href="/explore"]') || home;
    if (!template) return;

    const item = template.cloneNode(true);
    item.id = ITEM_ID;
    item.href = '/home';
    item.setAttribute('aria-label', 'ReVine');
    for (const a of ['aria-current', 'data-status', 'data-base-ui-tooltip-trigger']) item.removeAttribute(a);
    item.classList.remove('active');
    // X has an outline and a filled icon per item; replace both with one logo.
    item.querySelectorAll('svg').forEach((svg, i) => {
      if (i === 0) svg.outerHTML = '<span class="xloops-logo"></span>';
      else svg.parentElement?.remove();
    });
    const label = item.querySelector('[data-label]');
    if (label) {
      label.textContent = 'ReVine';
      label.setAttribute('data-label', 'ReVine');
    }
    item.addEventListener('click', (e) => {
      e.preventDefault();
      e.stopPropagation();
      openFeed();
    }, true);
    home?.nextSibling ? nav.insertBefore(item, home.nextSibling) : nav.appendChild(item);
  }

  // ================= "Loop video" in X's settings menu =================
  function setLoop(on) {
    loopOn = on;
    localStorage.setItem(LOOP_KEY, String(on));
    document.querySelectorAll(VIEWER + ' video').forEach((v) => (v.loop = on));
  }

  function syncSwitch(row) {
    const sw = row.querySelector('[role="switch"]');
    sw.toggleAttribute('data-checked', loopOn);
    sw.toggleAttribute('data-unchecked', !loopOn);
    sw.setAttribute('aria-checked', String(loopOn));
    sw.querySelectorAll('*').forEach((el) => {
      el.toggleAttribute('data-checked', loopOn);
      el.toggleAttribute('data-unchecked', !loopOn);
    });
  }

  function injectLoopSetting() {
    for (const dialog of document.querySelectorAll('[role="dialog"]')) {
      // The "…" menu: post options at the top, video options below.
      const speed = dialog.querySelector('li:has(svg[data-icon="icon-play-speed-circle"])');
      if (speed) {
        dialog.classList.add('xloops-menu');
        speed.classList.add('xloops-menu-split');
      }
      if (dialog.querySelector('.xloops-setting')) continue;
      // The "Auto-advance" row is found by its icon, so it works in any language.
      const auto = [...dialog.querySelectorAll('li')].find(
        (li) => li.querySelector('[role="switch"]') && li.querySelector('svg[data-icon="icon-play-circle"]')
      );
      if (!auto) continue;

      const row = auto.cloneNode(true);
      row.classList.add('xloops-setting');
      row.querySelectorAll('input').forEach((el) => el.remove());
      row.querySelectorAll('[id]').forEach((el) => el.removeAttribute('id'));
      row.querySelectorAll('[for]').forEach((el) => el.removeAttribute('for'));

      const icon = row.querySelector('svg')?.parentElement;
      if (icon) icon.innerHTML = LOOP_ICON;
      const text = row.querySelector('label .truncate') || row.querySelector('.truncate');
      if (text) text.textContent = LOOP_LABEL[(document.documentElement.lang || 'en').slice(0, 2)] || 'Loop video';

      row.addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        setLoop(!loopOn);
        syncSwitch(row);
      });
      syncSwitch(row);
      auto.after(row);
    }
  }

  // ================= Feed styling =================
  function currentSlide(viewer) {
    const y = innerHeight / 2;
    for (const slide of viewer.querySelectorAll('.snap-start')) {
      const r = slide.getBoundingClientRect();
      if (r.top <= y && r.bottom >= y) return slide;
    }
    return null;
  }

  // X's own follow button for this slide's author: "Follow @x" if you don't follow
  // them yet, "Following @x" / "Unfollow @x" if you do. First in the slide, then in
  // the side panel (which exists even when collapsed).
  const FOLLOW_RE = /^(Follow|Following|Unfollow) @/;
  function followButton(slide) {
    const handle = profileLink(slide)?.getAttribute('href')?.slice(1);
    const match = (b) => FOLLOW_RE.test(b.getAttribute('aria-label') || '') &&
      (!handle || b.getAttribute('aria-label').toLowerCase().endsWith('@' + handle.toLowerCase()));
    const own = [...slide.querySelectorAll('button[aria-label]')].find(match);
    if (own) return own;
    if (!slide.classList.contains('xloops-current')) return null;
    return [...document.querySelectorAll(PANEL + ' button[aria-label]')].find(match) || null;
  }
  const followed = new Set(); // handles you followed with the plus button in this session

  function profileLink(slide) {
    return [...slide.querySelectorAll('a[href]')].find(
      (a) => HANDLE_RE.test(a.getAttribute('href')) && a.querySelector('img')
    );
  }

  // The caption (author, text, "From …") is a layer at the bottom of the video.
  // We mark it so styles.css can hide it while X's own post panel is open on the
  // right: the same information is already there.
  function markCaption(slide) {
    if (slide.querySelector('.xloops-caption')) return;
    let el = profileLink(slide);
    while (el && el !== slide) {
      const cls = String(el.className || '');
      if (cls.includes('absolute') && cls.includes('bottom-0')) break;
      el = el.parentElement;
    }
    if (el && el !== slide) el.classList.add('xloops-caption');
  }

  // ---- X's own post panel on the right ("View post" / "Hide post") ----
  // Found by its arrow icon, so it works in any language.
  const PANEL_KEY = 'xloops-panel';
  const visible = (el) => !!el && el.getBoundingClientRect().width > 0;
  const panelButton = (viewer, dir) =>
    [...viewer.querySelectorAll('button')].find(
      (b) => b.querySelector('svg[data-icon="icon-double-chevron-' + dir + '"]') && visible(b)
    );

  // Remember whether you opened or closed the panel yourself.
  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('button');
    if (!btn || !btn.closest(VIEWER)) return;
    if (btn.querySelector('svg[data-icon="icon-double-chevron-left"]')) localStorage.setItem(PANEL_KEY, 'open');
    if (btn.querySelector('svg[data-icon="icon-double-chevron-right"]')) localStorage.setItem(PANEL_KEY, 'closed');
  }, true);

  // Takes X's own share icon (paper plane) from the feed's button rail and sets it
  // up as a CSS mask for the share buttons in the panel.
  let shareIconSet = false;
  function setShareIcon(viewer) {
    if (shareIconSet) return;
    const svg = viewer.querySelector('svg[data-icon="icon-share-paper-plane"]');
    if (!svg) return;
    const copy = svg.cloneNode(true);
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    copy.removeAttribute('class');
    copy.removeAttribute('style');
    if (!copy.getAttribute('viewBox')) copy.setAttribute('viewBox', '0 0 24 24');
    // As a mask only the shape matters: currentColor becomes black, "none" stays empty.
    const markup = copy.outerHTML.replace(/currentColor/g, '#000');
    document.documentElement.style.setProperty(
      '--xloops-share-icon', 'url("data:image/svg+xml,' + encodeURIComponent(markup) + '")'
    );
    shareIconSet = true;
  }

  let panelAutoOpened = false;
  // "Discover more" below the replies: hide that heading and everything after it.
  function hideDiscover(side) {
    if (side.querySelector('.xloops-discover')) return;
    const heading = [...side.querySelectorAll('h1, h2, h3, span, div')].find(
      (el) => el.childElementCount === 0 && /^Discover more$/i.test(el.textContent.trim())
    );
    if (!heading) return;
    let item = heading.closest('li');
    if (!item) {
      item = heading;
      while (item.parentElement && item.parentElement !== side && item.parentElement.childElementCount < 3) {
        item = item.parentElement;
      }
    }
    item.classList.add('xloops-discover');
  }

  // Sorting (Relevant / Recent / Likes) stays X's own dropdown. When you switch,
  // X reloads the replies; the list briefly shrinks and everything jumps. We hold
  // the height until the new replies are in.
  const SORT_RE = /^(Relevant|Most relevant|Recent|Most recent|Likes|Most liked)$/i;
  document.addEventListener('click', (e) => {
    if (!isOn()) return;
    const option = e.target.closest?.('[role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"]');
    if (!option || !SORT_RE.test(option.textContent.trim())) return;
    const side = document.querySelector(PANEL);
    const list = side?.querySelector('ul');
    const scroller = list && [...side.querySelectorAll('*')].find(
      (el) => el.contains(list) && el.scrollHeight > el.clientHeight + 1 && /(auto|scroll)/.test(getComputedStyle(el).overflowY)
    );
    if (!list) return;
    const top = scroller?.scrollTop ?? 0;
    list.style.minHeight = list.offsetHeight + 'px';
    const started = Date.now();
    const release = setInterval(() => {
      // restore only right after switching; after that you can scroll freely
      if (scroller && Date.now() - started < 1200 && scroller.scrollTop !== top) scroller.scrollTop = top;
      const loading = list.querySelector('[role="progressbar"], [aria-busy="true"], .animate-pulse');
      if ((!loading && Date.now() - started > 400) || Date.now() - started > 4000) {
        clearInterval(release);
        list.style.minHeight = '';
      }
    }, 50);
  }, true);

  function handlePanel(viewer) {
    const open = !!panelButton(viewer, 'right');
    viewer.classList.toggle('xloops-panel', open);

    // X's side panel (post + replies). We used to look for "a child with a section",
    // but that sometimes hit the video column and blocked scrolling and keys.
    for (const el of viewer.querySelectorAll('.xloops-side')) {
      if (!el.matches(PANEL)) el.classList.remove('xloops-side');
    }
    const side = viewer.querySelector(':scope > ' + PANEL_CHILD);
    if (side) {
      side.classList.add('xloops-side');

      // Don't pass scrolling and arrow keys inside the panel on to the video feed.
      if (!side.dataset.xloopsIsolated) {
        side.dataset.xloopsIsolated = '1';
        for (const type of ['wheel', 'touchmove', 'keydown']) {
          side.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
        }
      }

      // Share button: the same paper plane X uses in the media viewer (CSS).
      setShareIcon(viewer);

      hideDiscover(side);

      // Mark blue links (mentions, hashtags, URLs); CSS makes them white.
      for (const a of side.querySelectorAll('a:not([data-xloops-link])')) {
        a.dataset.xloopsLink = '1';
        if (getComputedStyle(a).color === 'rgb(29, 155, 240)') a.classList.add('xloops-bluelink');
      }
    }
    if (!open && !panelAutoOpened && localStorage.getItem(PANEL_KEY) !== 'closed') {
      const opener = panelButton(viewer, 'left');
      if (opener) {
        panelAutoOpened = true;
        opener.click();
      }
    }
  }

  function decorateRail(rail, slide) {
    rail.classList.add('xloops-rail');
    const link = profileLink(slide);
    if (!link) return;

    let avatar = rail.querySelector('.xloops-avatar');
    if (!avatar) {
      avatar = document.createElement('a');
      avatar.className = 'xloops-avatar';
      avatar.innerHTML = '<img alt=""><button class="xloops-follow" type="button"></button>';
      avatar.addEventListener('click', (e) => {
        if (e.target.closest('.xloops-follow')) return;
        e.preventDefault();
        profileLink(slide)?.click(); // X's own link, so its router handles it
      });
      avatar.querySelector('.xloops-follow').addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        // Plus: follow. Check mark: X's own button, which asks whether to unfollow.
        const btn = followButton(slide);
        const handle = profileLink(slide)?.getAttribute('href')?.slice(1);
        if (!btn) return;
        if (/^Follow @/.test(btn.getAttribute('aria-label')) && handle) followed.add(handle.toLowerCase());
        btn.click();
        setTimeout(() => decorateRail(rail, slide), 50);
      });
      rail.prepend(avatar);
    }

    const src = link.querySelector('img').src;
    const img = avatar.querySelector('img');
    if (img.src !== src) img.src = src;
    avatar.href = link.getAttribute('href');
    avatar.setAttribute('aria-label', link.getAttribute('href').slice(1));

    const btn = followButton(slide);
    const plus = avatar.querySelector('.xloops-follow');
    const handle = link.getAttribute('href').slice(1).toLowerCase();
    const label = btn?.getAttribute('aria-label') || '';
    const isFollowing = /^(Following|Unfollow) @/.test(label) || (!btn && followed.has(handle));
    plus.hidden = !btn && !isFollowing; // your own post: no button
    const state = isFollowing ? 'following' : 'follow';
    if (plus.dataset.state !== state) {
      plus.dataset.state = state;
      plus.innerHTML = isFollowing ? CHECK_ICON : PLUS_ICON;
    }
    plus.setAttribute('aria-label', label || (isFollowing ? 'Following @' + handle : 'Follow @' + handle));
  }

  // Captions: see captions.js (runs in the page itself).

  function decorateViewer() {
    const viewer = document.querySelector(VIEWER);
    if (!viewer) return;

    for (const rail of viewer.querySelectorAll('div.rounded-3xl:has(.x-engagement-button)')) {
      const slide = rail.closest('.snap-start');
      if (slide) {
        decorateRail(rail, slide);
        markCaption(slide);
      }
    }

    handlePanel(viewer);

    for (const video of viewer.querySelectorAll('video')) {
      if (video.loop !== loopOn) video.loop = loopOn;
    }

    // After a few seconds X hides its controls and makes them unclickable (inert).
    // We keep the top buttons and the progress bar visible, so they must stay
    // clickable too; otherwise a click falls through to the video.
    for (const el of viewer.querySelectorAll('.snap-start [inert]')) el.removeAttribute('inert');

    const current = currentSlide(viewer);
    for (const slide of viewer.querySelectorAll('.snap-start')) {
      slide.classList.toggle('xloops-current', slide === current);
    }

    const poster = current?.querySelector('video')?.poster;
    if (poster) {
      const value = 'url("' + poster + '")';
      if (document.documentElement.style.getPropertyValue('--xloops-poster') !== value) {
        document.documentElement.style.setProperty('--xloops-poster', value);
      }
    }
  }

  // ================= Taps: one tap = pause/play, double tap = like =================
  // X pauses on every click on the video, so a double click would pause and resume.
  // We handle taps ourselves: the first tap pauses at once; if a second tap follows
  // within 300 ms, the pause is undone and the post is liked, with a heart.
  let tapTimer = null;

  function tapArea(e) {
    if (!isOn()) return null;
    const slide = e.target.closest?.('.snap-start');
    if (!slide || !slide.closest(VIEWER)) return null;
    // Not on buttons, links, the control bar or the caption
    // (but yes on X's invisible button that covers the whole video).
    const hit = e.target.closest('button, a, [role="slider"], [aria-label="Seek slider"], .xloops-rail, [aria-label="Video controls"], .xloops-caption');
    if (hit && !(hit.matches('button.absolute.inset-0'))) return null;
    return slide;
  }

  function like(slide, e) {
    const video = slide.querySelector('video');
    const box = video?.parentElement;
    if (box) {
      const r = box.getBoundingClientRect();
      const heart = document.createElement('div');
      heart.className = 'xloops-heart';
      heart.style.left = e.clientX - r.left + 'px';
      heart.style.top = e.clientY - r.top + 'px';
      heart.style.setProperty('--r', Math.round(Math.random() * 30 - 15) + 'deg');
      box.appendChild(heart);
      setTimeout(() => heart.remove(), 950);
    }
    // Only like, never unlike: a post you already liked stays liked.
    const btn = [...slide.querySelectorAll('.x-engagement-button[aria-label]')].find((b) =>
      /\bLike$/.test(b.getAttribute('aria-label'))
    );
    btn?.click();
  }

  // X reacts to pointerdown/pointerup. We intercept them on the video surface:
  // a single tap pauses, a double tap likes.
  let down = null;

  const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l12-7.2a1 1 0 0 0 0-1.72l-12-7.2A1 1 0 0 0 7 4.8"/></svg>';
  const PAUSE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>';

  // One tap: pause or play the video ourselves, with a short flash in the centre.
  // (X's own tap does nothing while X has just "hidden" its controls.)
  function togglePlay(slide, quiet) {
    const video = slide.querySelector('video');
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
    const box = video.parentElement;
    if (quiet) {
      box.querySelector('.xloops-flash')?.remove();
      return;
    }
    box.querySelector('.xloops-flash')?.remove();
    const flash = document.createElement('div');
    flash.className = 'xloops-flash';
    flash.innerHTML = video.paused ? PAUSE_ICON : PLAY_ICON;
    box.appendChild(flash);
    setTimeout(() => flash.remove(), 700);
  }

  function swallow(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
  }

  window.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.pointerType !== 'mouse') return;
    if (!tapArea(e)) return;
    swallow(e);
    down = { x: e.clientX, y: e.clientY, target: e.target };
  }, true);

  window.addEventListener('pointerup', (e) => {
    if (!down) return;
    const start = down;
    down = null;
    swallow(e);
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return; // not a tap
    const slide = start.target.closest('.snap-start');
    if (!slide) return;
    // The first tap pauses at once (as fast as Space). If a second tap comes within
    // 300 ms it was a double tap: undo the pause and like.
    if (tapTimer) {
      clearTimeout(tapTimer);
      tapTimer = null;
      togglePlay(slide, true);
      like(slide, e);
      return;
    }
    togglePlay(slide);
    tapTimer = setTimeout(() => (tapTimer = null), 300);
  }, true);

  for (const type of ['click', 'dblclick', 'mousedown', 'mouseup']) {
    window.addEventListener(type, (e) => {
      if (tapArea(e)) swallow(e);
    }, true);
  }

  // ================= Keyboard and scrolling =================
  const typing = (el) => !!el?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
  const inPanelOrDialog = (el) => !!el?.closest?.(PANEL + ', [role="dialog"], [role="menu"]');

  function currentOf() {
    const viewer = document.querySelector(VIEWER);
    return viewer && currentSlide(viewer);
  }

  // Go to the next (1) or previous (-1) video.
  // During a jump we count on from its target, so pressing twice quickly really
  // moves two videos.
  let goTarget = null, goTime = 0;
  function go(dir) {
    const viewer = document.querySelector(VIEWER);
    if (!viewer) return;
    const pending = goTarget?.isConnected && Date.now() - goTime < 700 ? goTarget : null;
    const cur = pending || currentSlide(viewer);
    if (!cur) return;
    const slides = [...viewer.querySelectorAll('.snap-start')];
    const target = slides[slides.indexOf(cur) + dir];
    goTarget = target || null;
    goTime = Date.now();
    if (!target) return;
    // scrollIntoView does nothing in X's snap feed; scrolling the scroller itself works.
    const scroller = cur.parentElement.closest('.snap-y') || cur.parentElement;
    const top = scroller.scrollTop + target.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTo({ top, behavior: 'smooth' });
  }

  window.addEventListener('keydown', (e) => {
    if (!isOn() || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    if (document.querySelector('[role="dialog"]')) return; // a menu or popup is open
    if (e.key === 'Escape') {
      swallow(e);
      leaveReVine();
    } else if (e.code === 'Space') {
      swallow(e);
      if (!e.repeat) {
        const slide = currentOf();
        if (slide) togglePlay(slide);
      }
      e.target?.blur?.(); // don't leave focus on a button
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (inPanelOrDialog(e.target)) return; // scrolling the replies
      swallow(e);
      go(e.key === 'ArrowDown' ? 1 : -1);
    }
  }, true);
  window.addEventListener('keyup', (e) => {
    if (isOn() && e.code === 'Space' && !typing(e.target) && !document.querySelector('[role="dialog"]')) swallow(e);
  }, true);

  // Mouse wheel / trackpad: one video per gesture. After a jump we ignore the rest
  // of the gesture (trackpad momentum) until the wheel is briefly idle.
  let wheelLock = false, wheelIdle = null, wheelSum = 0;
  window.addEventListener('wheel', (e) => {
    if (!isOn() || e.ctrlKey) return;
    const el = e.target;
    if (!el?.closest?.(VIEWER) || inPanelOrDialog(el)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    clearTimeout(wheelIdle);
    wheelIdle = setTimeout(() => { wheelLock = false; wheelSum = 0; }, 180);
    if (wheelLock) return;
    wheelSum += e.deltaY;
    if (Math.abs(wheelSum) >= 30) {
      go(wheelSum > 0 ? 1 : -1);
      wheelLock = true;
      wheelSum = 0;
    }
  }, { capture: true, passive: false });

  // ================= Closing and picture-in-picture =================
  // The page you were on before opening ReVine; closing takes you back there.
  const PREV_KEY = 'xloops-prev';
  const backTarget = () => sessionStorage.getItem(PREV_KEY) || '/home';

  function leaveReVine() {
    spaNavigate(backTarget());
  }

  // Close button (top left): not X's "back" (which steps through every video you
  // watched), but straight back to where you came from.
  window.addEventListener('click', (e) => {
    if (!isOn()) return;
    const btn = e.target.closest?.('button');
    if (!btn || !btn.closest(VIEWER) || btn.closest('[role="dialog"]')) return;
    if (btn.matches('[aria-label="Close"]') && !btn.closest('.snap-start [aria-label="Video controls"]')) {
      swallow(e);
      leaveReVine();
    } else if (isPipButton(btn)) {
      swallow(e);
      startPip(btn.closest('.snap-start') || currentOf());
    }
  }, true);

  const isPipButton = (btn) =>
    /picture/i.test(btn.getAttribute('aria-label') || '') ||
    !!btn.querySelector('svg[data-icon*="pip"], svg[data-icon*="picture"]');

  // PiP: the video element itself moves (still playing) to a holder outside X's
  // viewer and keeps playing in the floating window while you go back to your page.
  // "Back to tab" reopens ReVine on that video.
  let pip = null; // { video, holder, path }
  let pendingSeek = null; // { path, time }

  async function startPip(slide) {
    const video = slide?.querySelector('video');
    if (!video || !document.pictureInPictureEnabled) return;
    stopPip();
    const path = location.pathname;
    const holder = document.createElement('div');
    holder.id = 'xloops-pip-holder';
    document.body.appendChild(holder);
    try {
      if (holder.moveBefore) holder.moveBefore(video, null);
      else holder.appendChild(video);
      await video.requestPictureInPicture();
      if (video.paused) video.play().catch(() => {});
    } catch {
      holder.remove();
      return;
    }
    pip = { video, holder, path, at: Date.now() };
    video.addEventListener('leavepictureinpicture', () => {
      if (pip?.video !== video) return;
      // "Back to tab" keeps the video playing; the close button pauses it.
      const back = !video.paused;
      const time = video.currentTime;
      stopPip(true);
      if (back) {
        pendingSeek = { path, time };
        spaNavigate(path);
      }
    }, { once: true });
    leaveReVine();
  }

  function stopPip(alreadyLeft) {
    if (!pip) return;
    const { video, holder } = pip;
    pip = null;
    if (!alreadyLeft && document.pictureInPictureElement === video) {
      document.exitPictureInPicture().catch(() => {});
    }
    video.pause();
    holder.remove();
  }

  // After returning from PiP: continue from the same moment.
  function applyPendingSeek(viewer) {
    if (!pendingSeek || location.pathname !== pendingSeek.path) return;
    const video = currentSlide(viewer)?.querySelector('video');
    if (!video || video.readyState < 1) return;
    video.currentTime = pendingSeek.time;
    video.play().catch(() => {});
    pendingSeek = null;
  }

  // ================= Main loop =================
  function tick() {
    injectNavItem();
    const on = isOn();
    if (!on) {
      panelAutoOpened = false; // next time the feed opens, open the panel again
      sessionStorage.setItem(PREV_KEY, location.pathname + location.search);
    }
    document.documentElement.classList.toggle('xloops-on', on);
    if (on) {
      // ReVine reopened while PiP is playing (not right after starting it, while X
      // is still tearing down the viewer): stop the floating video.
      if (pip && !pendingSeek && isViewer() && Date.now() - pip.at > 1500) stopPip();
      decorateViewer();
      const viewer = document.querySelector(VIEWER);
      if (viewer) applyPendingSeek(viewer);
      injectLoopSetting();
    }
  }

  let scheduled = false;
  const schedule = () => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      tick();
    });
  };
  new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
  setInterval(schedule, 400); // scrolling does not always cause DOM mutations

  tick();
  waitForVideoAndOpen();
})();
