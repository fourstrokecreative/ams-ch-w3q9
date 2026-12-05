(function () {
  'use strict';
  if (window.__amsChPlayer) return;
  window.__amsChPlayer = 1;

  var CFG = window.AMS_CH_PLAYER;
  if (!CFG || !CFG.tracks || !CFG.tracks.length) return;

  var KEY = 'amsChPlayer';
  var tracks = CFG.tracks;

  function escapeAttr(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function srcOf(i) {
    var t = tracks[i];
    if (!t) return '';
    if (/^(https?:)?\/\//.test(t.src) || t.src.charAt(0) === '/') return t.src;
    return (CFG.base || '') + t.src;
  }

  function fmt(secs) {
    secs = Math.max(0, Math.floor(Number(secs) || 0));
    var m = Math.floor(secs / 60);
    var s = secs % 60;
    return m + ':' + (s < 10 ? '0' : '') + s;
  }

  function currentSlug() {
    var path = (location.pathname || '/').toLowerCase();
    path = path.replace(/\/index\.html$/, '/').replace(/\.html$/, '');
    var parts = path.split('/').filter(Boolean);
    var base = String(CFG.basePath || '').replace(/^\/|\/$/g, '').toLowerCase();
    if (base && parts[0] === base) parts = parts.slice(1);
    return parts.length ? parts[parts.length - 1] : '';
  }

  function resolveTrack(key) {
    if (key == null || key === '') return 0;
    if (typeof key === 'number' && !isNaN(key)) {
      return Math.max(0, Math.min(tracks.length - 1, key));
    }
    var k = String(key).toLowerCase().replace(/\s+/g, '-');
    for (var i = 0; i < tracks.length; i++) {
      var t = tracks[i];
      var id = String(t.id || '').toLowerCase();
      var title = String(t.title || '').toLowerCase().replace(/\s+/g, '-');
      var src = String(t.src || '').toLowerCase();
      if (id === k || title === k || src.indexOf(k) !== -1) return i;
    }
    return 0;
  }

  function pageTrackIndex(slug) {
    slug = (slug == null) ? currentSlug() : slug;
    var map = CFG.pages || {};
    if (Object.prototype.hasOwnProperty.call(map, slug)) return resolveTrack(map[slug]);
    if (CFG.fallback) return resolveTrack(CFG.fallback);
    if (!slug || !tracks.length) return 0;
    var h = 0;
    for (var i = 0; i < slug.length; i++) h += slug.charCodeAt(i);
    return h % tracks.length;
  }

  /*
    localStorage policy (v1.2.0):
    `on` is the listener's last explicit preference (dock toggle, picking a
    track, or lock screen play / pause / stop). Backgrounding pauses playback
    and shows the dock off so one tap resumes, but it does not write on=false.
    `hiddenPause` is written only if this page stays hidden (app switch, lock,
    Safari background). A later reload then starts off. In-site navigation
    cancels that write, so the next page can still resume when `on` is true.
    Coming back to a visible tab never auto-resumes.
  */

  function readState() {
    var slug = currentSlug();
    var pageTrack = pageTrackIndex(slug);
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { on: false, i: pageTrack, t: 0, page: slug, hiddenPause: false };
      var s = JSON.parse(raw);
      var on = !!s.on;
      var hiddenPause = !!s.hiddenPause;
      if (s.page === slug) {
        var i = Math.max(0, Math.min(tracks.length - 1, parseInt(s.i, 10) || 0));
        var t = Math.max(0, Number(s.t) || 0);
        return { on: on, i: i, t: t, page: slug, hiddenPause: hiddenPause };
      }
      /* New page: keep on/off (and any hiddenPause from a lock/kill), start this page's track from the beginning. */
      return { on: on, i: pageTrack, t: 0, page: slug, hiddenPause: hiddenPause };
    } catch (e) {
      return { on: false, i: pageTrack, t: 0, page: slug, hiddenPause: false };
    }
  }

  var state = readState();
  var pausedByHide = !!state.hiddenPause;
  var hiddenPauseSaved = !!state.hiddenPause;
  var hideTimer = 0;
  var mediaSessionReady = false;
  var saveTimer = 0;
  function writeState() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        on: state.on,
        i: state.i,
        t: Math.floor(state.t || 0),
        page: state.page || currentSlug(),
        hiddenPause: !!hiddenPauseSaved
      }));
    } catch (e) {}
  }
  function scheduleSave() {
    if (saveTimer) return;
    saveTimer = window.setTimeout(function () {
      saveTimer = 0;
      writeState();
    }, 800);
  }

  var root = document.createElement('div');
  root.className = 'ams-ch';
  root.setAttribute('data-on', 'false');
  root.setAttribute('data-open', 'false');
  root.setAttribute('role', 'region');
  root.setAttribute('aria-label', 'Colour House music player');

  var nextTitle = tracks[1] ? tracks[1].title : tracks[0].title;

  root.innerHTML =
    '<div class="ams-ch__panel" id="ams-ch-panel" hidden>' +
      '<p class="ams-ch__album" id="ams-ch-album"></p>' +
      '<ol class="ams-ch__list" id="ams-ch-list"></ol>' +
      '<div class="ams-ch__get" id="ams-ch-get" hidden></div>' +
      '<p class="ams-ch__credit">Music by Colour House, from The Shelly Road Project.</p>' +
    '</div>' +
    '<div class="ams-ch__dock">' +
      '<button type="button" class="ams-ch__power" aria-pressed="false" aria-label="Turn sound on">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
          '<ellipse cx="8.2" cy="17.2" rx="3.8" ry="2.8" transform="rotate(-18 8.2 17.2)" fill="currentColor"/>' +
          '<path d="M11.6 16.5V4.8c2.2 1 4.2 2.3 6.2 4.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>' +
          '<path class="ams-ch__wave" d="M16.6 11.2c1.3 1.1 2.1 2.6 2.1 4.2" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>' +
          '<path class="ams-ch__wave" d="M19.2 10c1.8 1.5 2.8 3.5 2.8 5.6" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/>' +
        '</svg>' +
      '</button>' +
      '<div class="ams-ch__sheet">' +
        '<button type="button" class="ams-ch__now" aria-expanded="false" aria-controls="ams-ch-panel">' +
          '<span class="ams-ch__kicker" id="ams-ch-kicker">Colour House</span>' +
          '<span class="ams-ch__hint" id="ams-ch-hint" hidden>Tap to continue</span>' +
          '<span class="ams-ch__title" id="ams-ch-title"></span>' +
          '<span class="ams-ch__meter" id="ams-ch-meter" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Track progress"><i></i></span>' +
        '</button>' +
        '<button type="button" class="ams-ch__next" aria-label="Next track: ' + escapeAttr(nextTitle) + '">' +
          '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">' +
            '<path d="M3.2 2.6v10.8l8.2-5.4z" fill="currentColor"/>' +
            '<path d="M12.4 2.6v10.8" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>' +
          '</svg>' +
        '</button>' +
      '</div>' +
    '</div>' +
    '<audio class="ams-ch__audio no-mejs no-mediaelement" preload="none" playsinline></audio>' +
    '<div class="ams-ch__live" aria-live="polite" aria-atomic="true" style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)"></div>';

  document.body.appendChild(root);

  var power = root.querySelector('.ams-ch__power');
  var nowBtn = root.querySelector('.ams-ch__now');
  var nextBtn = root.querySelector('.ams-ch__next');
  var panel = root.querySelector('.ams-ch__panel');
  var listEl = root.querySelector('#ams-ch-list');
  var albumEl = root.querySelector('#ams-ch-album');
  var titleEl = root.querySelector('#ams-ch-title');
  var kickerEl = root.querySelector('#ams-ch-kicker');
  var hintEl = root.querySelector('#ams-ch-hint');
  var meter = root.querySelector('#ams-ch-meter');
  var meterBar = meter.querySelector('i');
  var live = root.querySelector('.ams-ch__live');
  var audio = root.querySelector('.ams-ch__audio');
  audio.preload = 'none';
  audio.removeAttribute('controls');
  audio.removeAttribute('autoplay');
  audio.classList.add('no-mejs', 'no-mediaelement');
  /* If Hall already wrapped this tag, collapse the MediaElement chrome and
     make sure its copy is not left playing on its own. Our dock still uses
     the same <audio> node. */
  function hideThemeSkin() {
    var skins = root.querySelectorAll('.mejs-container, .mejs-controls');
    for (var s = 0; s < skins.length; s++) {
      skins[s].setAttribute('aria-hidden', 'true');
    }
    if (audio.autoplay) audio.autoplay = false;
  }
  hideThemeSkin();
  if (window.MutationObserver) {
    new MutationObserver(hideThemeSkin).observe(root, { childList: true, subtree: true });
  }


  albumEl.textContent = (CFG.artist || 'Colour House') + ' · ' + (CFG.album || 'The Shelly Road Project');


  function buildAlbumLinks() {
    var el = root.querySelector('#ams-ch-get');
    if (!el) return;
    var show = CFG.showAlbumLinks !== false;
    var albumUrl = CFG.albumUrl || '';
    var albumLabel = CFG.albumLabel || 'Get the album';
    var outlets = CFG.outlets || [];
    if (!show || (!albumUrl && !outlets.length)) {
      el.setAttribute('hidden', '');
      el.innerHTML = '';
      return;
    }
    var html = '';
    if (albumUrl) {
      html += '<a class="ams-ch__get-primary" href="' + escapeAttr(albumUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeAttr(albumLabel) + '</a>';
    }
    if (outlets.length) {
      html += '<ul class="ams-ch__outlets">';
      for (var i = 0; i < outlets.length; i++) {
        var o = outlets[i];
        if (!o || !o.href || !o.label) continue;
        html += '<li><a href="' + escapeAttr(o.href) + '" target="_blank" rel="noopener noreferrer">' + escapeAttr(o.label) + '</a></li>';
      }
      html += '</ul>';
    }
    el.innerHTML = html;
    el.removeAttribute('hidden');
  }
  buildAlbumLinks();


  function buildList() {
    listEl.innerHTML = '';
    tracks.forEach(function (t, i) {
      var li = document.createElement('li');
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ams-ch__track';
      btn.setAttribute('data-i', String(i));
      var dur = t.duration ? fmt(t.duration) : '';
      btn.innerHTML =
        '<span class="ams-ch__n">' + (i + 1) + '</span>' +
        '<span class="ams-ch__t"></span>' +
        (dur ? '<span class="ams-ch__dur">' + dur + '</span>' : '');
      btn.querySelector('.ams-ch__t').textContent = t.title;
      li.appendChild(btn);
      listEl.appendChild(li);
    });
  }
  buildList();

  function setOpen(open) {
    if (!state.on || pausedByHide) open = false;
    root.setAttribute('data-open', open ? 'true' : 'false');
    nowBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (open) panel.removeAttribute('hidden');
    else panel.setAttribute('hidden', '');
  }

  function setNeedsGesture(needs) {
    root.classList.toggle('is-needs-gesture', !!needs);
    hintEl.hidden = !needs;
    kickerEl.hidden = !!needs;
  }

  function setProgress(t, d) {
    var p = d > 0 ? Math.min(100, Math.max(0, (t / d) * 100)) : 0;
    meterBar.style.width = p + '%';
    meter.setAttribute('aria-valuenow', String(Math.round(p)));
  }

  function uiOn() {
    return !!(state.on && !pausedByHide);
  }

  function paint() {
    var t = tracks[state.i];
    titleEl.textContent = t.title;
    var nxt = tracks[(state.i + 1) % tracks.length];
    nextBtn.setAttribute('aria-label', 'Next track: ' + nxt.title);
    var buttons = listEl.querySelectorAll('.ams-ch__track');
    for (var i = 0; i < buttons.length; i++) {
      if (i === state.i) buttons[i].setAttribute('aria-current', 'true');
      else buttons[i].removeAttribute('aria-current');
    }
    var on = uiOn();
    root.setAttribute('data-on', on ? 'true' : 'false');
    power.setAttribute('aria-pressed', on ? 'true' : 'false');
    power.setAttribute('aria-label', on ? 'Turn sound off' : 'Turn sound on');
    if (!on) setOpen(false);
  }

  function resolveUrl(src) {
    if (!src) return '';
    try { return new URL(src, document.baseURI).href; } catch (e) { return src; }
  }

  function artworkList() {
    var list = [];
    var sizes = CFG.artworkSizes;
    if (sizes && sizes.length) {
      for (var i = 0; i < sizes.length; i++) {
        var item = sizes[i];
        if (!item || !item.src) continue;
        list.push({
          src: resolveUrl(item.src),
          sizes: item.sizes || '512x512',
          type: item.type || 'image/jpeg'
        });
      }
    }
    if (!list.length && CFG.artwork) {
      list.push({ src: resolveUrl(CFG.artwork), sizes: '512x512', type: 'image/jpeg' });
    }
    return list;
  }

  function syncMediaSession(playbackState) {
    if (!('mediaSession' in navigator)) return;
    var t = tracks[state.i];
    if (!t) return;
    try {
      var meta = {
        title: t.title,
        artist: CFG.artist || 'Colour House',
        album: CFG.album || 'The Shelly Road Project'
      };
      var art = artworkList();
      if (art.length) meta.artwork = art;
      navigator.mediaSession.metadata = new MediaMetadata(meta);
    } catch (e) {}
    try {
      navigator.mediaSession.playbackState = playbackState || (audio.paused ? 'paused' : 'playing');
    } catch (e) {}
    try {
      var dur = audio.duration || t.duration || 0;
      var pos = audio.currentTime || state.t || 0;
      if (dur && isFinite(dur) && isFinite(pos)) {
        navigator.mediaSession.setPositionState({
          duration: dur,
          playbackRate: 1,
          position: Math.max(0, Math.min(pos, dur))
        });
      }
    } catch (e) {}
    if (!mediaSessionReady) {
      mediaSessionReady = true;
      bindMediaSession();
    }
  }

  function bindMediaSession() {
    var ms = navigator.mediaSession;
    var bind = function (action, fn) {
      try { ms.setActionHandler(action, fn); } catch (e) {}
    };
    bind('play', function () {
      pausedByHide = false;
      hiddenPauseSaved = false;
      turnOn();
    });
    /* Explicit Control Centre / lock screen pause or stop: treat as the user turning sound off. */
    bind('pause', function () { turnOff(); });
    bind('stop', function () { turnOff(); });
    bind('nexttrack', function () { next(false); });
  }

  function loadTrack(i, time) {
    state.i = i;
    if (audio.getAttribute('data-i') !== String(i)) {
      audio.src = srcOf(i);
      audio.setAttribute('data-i', String(i));
    }
    var applyTime = function () {
      if (time && !isNaN(time)) {
        try { audio.currentTime = time; } catch (e) {}
      }
    };
    if (audio.readyState >= 1) applyTime();
    else audio.addEventListener('loadedmetadata', applyTime, { once: true });
    paint();
    syncMediaSession(audio.paused ? 'paused' : 'playing');
  }

  function tryPlay() {
    var p = audio.play();
    if (p && p.then) {
      p.then(function () {
        setNeedsGesture(false);
        syncMediaSession('playing');
      }).catch(function () {
        setNeedsGesture(true);
        syncMediaSession('paused');
      });
    }
  }

  function clearHidePause() {
    pausedByHide = false;
    hiddenPauseSaved = false;
  }

  function turnOn() {
    clearHidePause();
    state.on = true;
    loadTrack(state.i, state.t);
    tryPlay();
    writeState();
    live.textContent = 'Playing ' + tracks[state.i].title + ' by Colour House';
    paint();
  }

  function turnOff() {
    clearHidePause();
    state.on = false;
    state.t = audio.currentTime || state.t || 0;
    try { audio.pause(); } catch (e) {}
    setNeedsGesture(false);
    setOpen(false);
    writeState();
    live.textContent = 'Sound off';
    paint();
    syncMediaSession('paused');
  }

  function resumeAfterHide() {
    clearHidePause();
    if (!state.on) {
      turnOn();
      return;
    }
    loadTrack(state.i, state.t);
    tryPlay();
    writeState();
    live.textContent = 'Playing ' + tracks[state.i].title + ' by Colour House';
    paint();
  }

  function toggle() {
    if (pausedByHide) {
      resumeAfterHide();
      return;
    }
    if (root.classList.contains('is-needs-gesture') && state.on) {
      tryPlay();
      return;
    }
    if (state.on) turnOff();
    else turnOn();
  }

  function next(auto) {
    state.i = (state.i + 1) % tracks.length;
    state.t = 0;
    if (pausedByHide) clearHidePause();
    loadTrack(state.i, 0);
    if (state.on) tryPlay();
    writeState();
    if (!auto) live.textContent = tracks[state.i].title;
  }

  function choose(i) {
    if (i === state.i && state.on && !pausedByHide && !root.classList.contains('is-needs-gesture')) {
      setOpen(false);
      return;
    }
    clearHidePause();
    state.i = i;
    state.t = 0;
    state.on = true;
    loadTrack(i, 0);
    tryPlay();
    writeState();
    live.textContent = 'Playing ' + tracks[i].title;
    paint();
  }

  function pauseForHide() {
    state.t = audio.currentTime || state.t || 0;
    try { audio.pause(); } catch (e) {}
    pausedByHide = true;
    setNeedsGesture(false);
    setOpen(false);
    paint();
    syncMediaSession('paused');
    writeState();
  }

  function armHiddenPauseSave() {
    if (hideTimer) window.clearTimeout(hideTimer);
    hideTimer = window.setTimeout(function () {
      hideTimer = 0;
      if (document.hidden && pausedByHide) {
        hiddenPauseSaved = true;
        writeState();
      }
    }, 800);
  }

  function onPageHide(e) {
    state.t = audio.currentTime || state.t || 0;
    try { audio.pause(); } catch (err) {}
    if (e && e.persisted) {
      pausedByHide = true;
      hiddenPauseSaved = true;
      setNeedsGesture(false);
      setOpen(false);
      paint();
      syncMediaSession('paused');
      writeState();
      return;
    }
    if (hideTimer) {
      window.clearTimeout(hideTimer);
      hideTimer = 0;
    }
    /* Navigation or tab close: keep the on preference so the next page can resume. */
    writeState();
  }

  power.addEventListener('click', toggle);
  nextBtn.addEventListener('click', function () { next(false); });
  nowBtn.addEventListener('click', function () {
    if (pausedByHide) {
      resumeAfterHide();
      return;
    }
    if (root.classList.contains('is-needs-gesture')) {
      tryPlay();
      return;
    }
    setOpen(root.getAttribute('data-open') !== 'true');
  });
  listEl.addEventListener('click', function (e) {
    var btn = e.target.closest('.ams-ch__track');
    if (!btn) return;
    choose(parseInt(btn.getAttribute('data-i'), 10));
  });

  audio.addEventListener('timeupdate', function () {
    if (!state.on || pausedByHide) return;
    state.t = audio.currentTime || 0;
    setProgress(state.t, audio.duration || tracks[state.i].duration || 0);
    scheduleSave();
  });
  audio.addEventListener('ended', function () { next(true); });
  audio.addEventListener('playing', function () {
    setNeedsGesture(false);
    syncMediaSession('playing');
  });
  audio.addEventListener('pause', function () {
    if (state.on) state.t = audio.currentTime || state.t;
    writeState();
    if (pausedByHide || !state.on) syncMediaSession('paused');
  });

  window.addEventListener('pagehide', onPageHide);
  window.addEventListener('freeze', function () {
    pauseForHide();
    hiddenPauseSaved = true;
    writeState();
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      pauseForHide();
      armHiddenPauseSave();
    }
    /* visible again: do not auto-resume. The dock stays off until a tap. */
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && root.getAttribute('data-open') === 'true') {
      setOpen(false);
      nowBtn.focus();
    }
  });

  function nearFooter(on) {
    root.classList.toggle('is-near-footer', !!on);
    if (on) setOpen(false);
  }
  var foot = document.querySelector('#ams-ft, .ams-ft, .ams-ft__by, [data-ams-footer]');
  if (foot && 'IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      nearFooter(entries.some(function (en) { return en.isIntersecting; }));
    }, { threshold: 0.05 });
    io.observe(foot);
  }

  function navOpen() {
    var html = document.documentElement;
    var body = document.body;
    var drawer = document.querySelector('.menu_mobile');
    return (
      html.classList.contains('menu_mobile_opened') ||
      body.classList.contains('menu_mobile_opened') ||
      body.classList.contains('ams-ch-nav-open') ||
      (drawer && drawer.classList.contains('opened'))
    );
  }
  function syncChrome() {
    root.classList.toggle('is-nav-open', navOpen());
  }
  var mo = new MutationObserver(syncChrome);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  mo.observe(document.body, { attributes: true, attributeFilter: ['class'] });
  var drawer = document.querySelector('.menu_mobile');
  if (drawer) mo.observe(drawer, { attributes: true, attributeFilter: ['class'] });

  document.addEventListener('focusin', function (e) {
    var field = e.target.closest && e.target.closest('input, textarea, select, [contenteditable="true"]');
    var inPlayer = e.target.closest && e.target.closest('.ams-ch');
    root.classList.toggle('is-form-focus', !!field && !inPlayer);
  });
  document.addEventListener('focusout', function () {
    window.setTimeout(function () {
      var ae = document.activeElement;
      var field = ae && ae.closest && ae.closest('input, textarea, select, [contenteditable="true"]');
      var inPlayer = ae && ae.closest && ae.closest('.ams-ch');
      root.classList.toggle('is-form-focus', !!field && !inPlayer);
    }, 0);
  });

  paint();
  if (state.on && !pausedByHide && !document.hidden) {
    loadTrack(state.i, state.t);
    tryPlay();
  } else if (state.on && (pausedByHide || document.hidden)) {
    pausedByHide = true;
    loadTrack(state.i, state.t);
    paint();
    syncMediaSession('paused');
    setProgress(state.t || 0, tracks[state.i] && tracks[state.i].duration || 0);
  } else {
    setProgress(0, 0);
  }
})();
