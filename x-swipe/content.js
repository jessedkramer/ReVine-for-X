// ReVine: voegt een "Vine"-item toe aan de zijbalk van X dat X's eigen
// verticale videofeed (/<user>/status/<id>/mediaviewer) opent, en geeft die feed
// een rustigere, Douyin-achtige stijl. Instellingen staan in X's eigen
// Settings-venster (de "…"-knop rechtsboven in de feed).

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
  // Een popup als "Citeren" verandert de URL, maar de feed blijft eronder open staan.
  const isOn = () => isViewer() || !!document.querySelector(VIEWER + ' .snap-start video');
  let loopOn = localStorage.getItem(LOOP_KEY) !== 'false'; // standaard aan, zoals Vine

  // Zijbalk-logo: logo.png als je die in de map zet, anders logo.svg.
  // Alleen de vorm telt (transparante achtergrond): de kleur wordt die van X.
  const setLogo = (file) => document.documentElement.style.setProperty(
    '--xloops-logo-url', 'url("' + chrome.runtime.getURL(file) + '")'
  );
  setLogo('logo.svg');
  fetch(chrome.runtime.getURL('logo.png')).then((r) => r.ok && setLogo('logo.png')).catch(() => {});

  // ================= Navigatie =================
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

  // ================= Zijbalk-item =================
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
    // X heeft per item een outline- en een gevuld icoon; vervang door één logo.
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

  // ================= "Video herhalen" in X's Settings-venster =================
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
      // Het menu van de drie puntjes: post-opties bovenaan, video-opties eronder.
      const speed = dialog.querySelector('li:has(svg[data-icon="icon-play-speed-circle"])');
      if (speed) {
        dialog.classList.add('xloops-menu');
        speed.classList.add('xloops-menu-split');
      }
      if (dialog.querySelector('.xloops-setting')) continue;
      // De "Auto-advance"-regel herkennen we aan het icoon, los van de taal.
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

  // ================= Feed-stijl =================
  function currentSlide(viewer) {
    const y = innerHeight / 2;
    for (const slide of viewer.querySelectorAll('.snap-start')) {
      const r = slide.getBoundingClientRect();
      if (r.top <= y && r.bottom >= y) return slide;
    }
    return null;
  }

  // X's eigen volgknop voor de maker van deze slide: "Follow @x" als je nog niet
  // volgt, "Following @x" / "Unfollow @x" als je al volgt. Eerst in de slide, dan
  // in het zijpaneel (dat bestaat ook als het is ingeklapt).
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
  const followed = new Set(); // handles die je in deze sessie via het plusje volgde

  function profileLink(slide) {
    return [...slide.querySelectorAll('a[href]')].find(
      (a) => HANDLE_RE.test(a.getAttribute('href')) && a.querySelector('img')
    );
  }

  // Het bijschrift (auteur, tekst, "From …") is een laag onderaan over de video.
  // We markeren die laag zodat styles.css hem kan verbergen zolang X's eigen
  // tweetpaneel rechts open is: daar staat dezelfde informatie al.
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

  // ---- X's eigen tweetpaneel rechts ("View post" / "Hide post") ----
  // Herkend aan het pijlicoon, zodat het in elke taal werkt.
  const PANEL_KEY = 'xloops-panel';
  const visible = (el) => !!el && el.getBoundingClientRect().width > 0;
  const panelButton = (viewer, dir) =>
    [...viewer.querySelectorAll('button')].find(
      (b) => b.querySelector('svg[data-icon="icon-double-chevron-' + dir + '"]') && visible(b)
    );

  // Onthoud of je het paneel zelf open of dicht hebt gezet.
  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('button');
    if (!btn || !btn.closest(VIEWER)) return;
    if (btn.querySelector('svg[data-icon="icon-double-chevron-left"]')) localStorage.setItem(PANEL_KEY, 'open');
    if (btn.querySelector('svg[data-icon="icon-double-chevron-right"]')) localStorage.setItem(PANEL_KEY, 'closed');
  }, true);

  // Neemt X's eigen deel-icoon (papieren vliegtuigje) uit de knoppenbalk van de
  // feed over en zet het als CSS-masker klaar voor de deelknoppen in het paneel.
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
    // Als masker telt alleen de vorm: currentColor wordt zwart, "none" blijft leeg.
    const markup = copy.outerHTML.replace(/currentColor/g, '#000');
    document.documentElement.style.setProperty(
      '--xloops-share-icon', 'url("data:image/svg+xml,' + encodeURIComponent(markup) + '")'
    );
    shareIconSet = true;
  }

  let panelAutoOpened = false;
  // "Discover more" onder de reacties: dat kopje en alles erna verbergen.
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

  // Sorteren (Relevant / Recent / Likes) blijft X's eigen dropdown. Tijdens het
  // wisselen laadt X de reacties opnieuw; de lijst krimpt dan even en alles
  // verspringt. We houden de hoogte vast tot de nieuwe reacties er staan.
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
      // alleen vlak na het wisselen terugzetten, daarna mag je zelf scrollen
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

    // Het zijpaneel van X (tweet + reacties). Vroeger zochten we "een kind met een
    // section", maar dat raakte soms de videokolom en blokkeerde scrollen en toetsen.
    for (const el of viewer.querySelectorAll('.xloops-side')) {
      if (!el.matches(PANEL)) el.classList.remove('xloops-side');
    }
    const side = viewer.querySelector(':scope > ' + PANEL_CHILD);
    if (side) {
      side.classList.add('xloops-side');

      // Scrollen en pijltjestoetsen in het paneel niet doorgeven aan de videofeed.
      if (!side.dataset.xloopsIsolated) {
        side.dataset.xloopsIsolated = '1';
        for (const type of ['wheel', 'touchmove', 'keydown']) {
          side.addEventListener(type, (e) => e.stopPropagation(), { passive: true });
        }
      }

      // Deelknop: hetzelfde papieren-vliegtuigje als X in de mediaviewer gebruikt (CSS).
      setShareIcon(viewer);

      hideDiscover(side);

      // Blauwe links (mentions, hashtags, URL's) markeren; CSS maakt ze wit.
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
        profileLink(slide)?.click(); // X's eigen link, zodat de router het afhandelt
      });
      avatar.querySelector('.xloops-follow').addEventListener('click', (e) => {
        e.preventDefault();
        e.stopPropagation();
        // Plusje: volgen. Vinkje: X's eigen knop, die vraagt of je wilt ontvolgen.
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
    plus.hidden = !btn && !isFollowing; // eigen post: geen knopje
    const state = isFollowing ? 'following' : 'follow';
    if (plus.dataset.state !== state) {
      plus.dataset.state = state;
      plus.innerHTML = isFollowing ? CHECK_ICON : PLUS_ICON;
    }
    plus.setAttribute('aria-label', label || (isFollowing ? 'Following @' + handle : 'Follow @' + handle));
  }

  // Ondertiteling: zie captions.js (draait in de pagina zelf).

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

    // X verbergt na een paar seconden de bediening en maakt die dan ook onklikbaar
    // (inert). De knoppen bovenin en de voortgangsbalk blijven bij ons staan, dus
    // moeten ze ook klikbaar blijven; anders valt een klik door naar de video.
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

  // ================= Tikken: één tik = pauze/afspelen, dubbeltik = like =================
  // X pauzeert bij elke klik op de video (met een eigen pauze-icoon). Bij een dubbeltik
  // zou de video dus pauzeren en weer starten. Daarom houden we een losse tik heel even
  // vast: komt er geen tweede tik, dan geven we hem alsnog door aan X; komt die wel,
  // dan wordt het een like met hartje en merkt X er niets van.
  let tapTimer = null;

  function tapArea(e) {
    if (!isOn()) return null;
    const slide = e.target.closest?.('.snap-start');
    if (!slide || !slide.closest(VIEWER)) return null;
    // Niet op knoppen, links, de bedieningsbalk of het bijschrift
    // (wel op X's onzichtbare knop over de hele video).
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
    // Alleen liken, nooit un-liken: een al gelikete post blijft geliket.
    const btn = [...slide.querySelectorAll('.x-engagement-button[aria-label]')].find((b) =>
      /\bLike$/.test(b.getAttribute('aria-label'))
    );
    btn?.click();
  }

  // X reageert op pointerdown/pointerup. Die vangen we op het video-oppervlak af:
  // een losse tik pauzeert, een dubbeltik liket.
  let down = null;

  const PLAY_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l12-7.2a1 1 0 0 0 0-1.72l-12-7.2A1 1 0 0 0 7 4.8"/></svg>';
  const PAUSE_ICON = '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="6" y="4.5" width="4" height="15" rx="1.2"/><rect x="14" y="4.5" width="4" height="15" rx="1.2"/></svg>';

  // Eén tik: video zelf pauzeren of afspelen, met een korte flits midden in beeld.
  // (X's eigen tik werkt niet als X de bediening net heeft "verborgen".)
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
    if (Math.hypot(e.clientX - start.x, e.clientY - start.y) > 10) return; // geen tik
    const slide = start.target.closest('.snap-start');
    if (!slide) return;
    // Eerste tik pauzeert meteen (net zo snel als spatie). Komt er binnen 300ms
    // een tweede tik, dan was het een dubbeltik: pauze terugdraaien en liken.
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

  // ================= Toetsenbord en scrollen =================
  const typing = (el) => !!el?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
  const inPanelOrDialog = (el) => !!el?.closest?.(PANEL + ', [role="dialog"], [role="menu"]');

  function currentOf() {
    const viewer = document.querySelector(VIEWER);
    return viewer && currentSlide(viewer);
  }

  // Naar de volgende (1) of vorige (-1) video.
  // Tijdens een lopende sprong tellen we verder vanaf het doel, zodat snel
  // twee keer drukken ook echt twee video's verder gaat.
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
    // scrollIntoView doet niets in X's snap-feed; de scroller zelf verschuiven wel.
    const scroller = cur.parentElement.closest('.snap-y') || cur.parentElement;
    const top = scroller.scrollTop + target.getBoundingClientRect().top - scroller.getBoundingClientRect().top;
    scroller.scrollTo({ top, behavior: 'smooth' });
  }

  window.addEventListener('keydown', (e) => {
    if (!isOn() || e.ctrlKey || e.metaKey || e.altKey || typing(e.target)) return;
    if (document.querySelector('[role="dialog"]')) return; // menu of popup open
    if (e.key === 'Escape') {
      swallow(e);
      leaveReVine();
    } else if (e.code === 'Space') {
      swallow(e);
      if (!e.repeat) {
        const slide = currentOf();
        if (slide) togglePlay(slide);
      }
      e.target?.blur?.(); // focus niet op een knop laten staan
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (inPanelOrDialog(e.target)) return; // in de reacties scrollen
      swallow(e);
      go(e.key === 'ArrowDown' ? 1 : -1);
    }
  }, true);
  window.addEventListener('keyup', (e) => {
    if (isOn() && e.code === 'Space' && !typing(e.target) && !document.querySelector('[role="dialog"]')) swallow(e);
  }, true);

  // Scrollwiel / trackpad: één video per beweging. Na een sprong negeren we de
  // rest van de beweging (trackpad-naloop) tot het wiel even stil is.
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

  // ================= Sluiten en picture-in-picture =================
  // De pagina waar je was voordat je ReVine opende; sluiten brengt je daar terug.
  const PREV_KEY = 'xloops-prev';
  const backTarget = () => sessionStorage.getItem(PREV_KEY) || '/home';

  function leaveReVine() {
    spaNavigate(backTarget());
  }

  // Sluitknop linksboven: niet X's "terug" (dat stapt door alle bekeken video's),
  // maar in één keer naar waar je vandaan kwam.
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

  // PiP: de video zelf verhuist (met behoud van afspelen) naar een eigen plekje
  // buiten X's viewer, gaat zwevend verder en jij gaat terug naar je pagina.
  // Vergroot je hem weer ("terug naar tabblad"), dan open je ReVine op die video.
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
      // "Terug naar tabblad" laat de video doorspelen; het kruisje pauzeert hem.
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

  // Na terugkeer uit PiP: verder vanaf hetzelfde moment.
  function applyPendingSeek(viewer) {
    if (!pendingSeek || location.pathname !== pendingSeek.path) return;
    const video = currentSlide(viewer)?.querySelector('video');
    if (!video || video.readyState < 1) return;
    video.currentTime = pendingSeek.time;
    video.play().catch(() => {});
    pendingSeek = null;
  }

  // ================= Hoofdlus =================
  function tick() {
    injectNavItem();
    const on = isOn();
    if (!on) {
      panelAutoOpened = false; // volgende keer de feed openen: paneel weer openen
      sessionStorage.setItem(PREV_KEY, location.pathname + location.search);
    }
    document.documentElement.classList.toggle('xloops-on', on);
    if (on) {
      // ReVine weer zelf geopend terwijl PiP speelt (niet vlak na het starten,
      // als X de viewer nog aan het afbreken is): zwevende video stoppen.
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
  setInterval(schedule, 400); // scrollen veroorzaakt niet altijd DOM-mutaties

  tick();
  waitForVideoAndOpen();
})();
