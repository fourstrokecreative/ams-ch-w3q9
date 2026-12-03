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

  function readState() {
    var slug = currentSlug();
    var pageTrack = pageTrackIndex(slug);
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return { on: false, i: pageTrack, t: 0, page: slug };
      var s = JSON.parse(raw);
      var on = !!s.on;
      if (s.page === slug) {
        var i = Math.max(0, Math.min(tracks.length - 1, parseInt(s.i, 10) || 0));
        var t = Math.max(0, Number(s.t) || 0);
        return { on: on, i: i, t: t, page: slug };
      }
      /* New page: keep on/off, start this page's track from the beginning. */
      return { on: on, i: pageTrack, t: 0, page: slug };
    } catch (e) {
      return { on: false, i: pageTrack, t: 0, page: slug };
    }
  }

  var state = readState();
  var saveTimer = 0;
  function writeState() {
    try {
      localStorage.setItem(KEY, JSON.stringify({
        on: state.on,
        i: state.i,
        t: Math.floor(state.t || 0),
        page: state.page || currentSlug()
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
    '<audio class="ams-ch__audio" preload="none" playsinline></audio>' +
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

  albumEl.textContent = (CFG.artist || 'Colour House') + ' · ' + (CFG.album || 'The Shelly Road Project');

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
    if (!state.on) open = false;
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
    root.setAttribute('data-on', state.on ? 'true' : 'false');
    power.setAttribute('aria-pressed', state.on ? 'true' : 'false');
    power.setAttribute('aria-label', state.on ? 'Turn sound off' : 'Turn sound on');
    if (!state.on) setOpen(false);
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
  }

  function tryPlay() {
    var p = audio.play();
    if (p && p.then) {
      p.then(function () { setNeedsGesture(false); }).catch(function () { setNeedsGesture(true); });
    }
  }

  function turnOn() {
    state.on = true;
    loadTrack(state.i, state.t);
    tryPlay();
    writeState();
    live.textContent = 'Playing ' + tracks[state.i].title + ' by Colour House';
    paint();
  }

  function turnOff() {
    state.on = false;
    state.t = audio.currentTime || state.t || 0;
    audio.pause();
    setNeedsGesture(false);
    setOpen(false);
    writeState();
    live.textContent = 'Sound off';
    paint();
  }

  function toggle() {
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
    loadTrack(state.i, 0);
    if (state.on) tryPlay();
    writeState();
    if (!auto) live.textContent = tracks[state.i].title;
  }

  function choose(i) {
    if (i === state.i && state.on && !root.classList.contains('is-needs-gesture')) {
      setOpen(false);
      return;
    }
    state.i = i;
    state.t = 0;
    state.on = true;
    loadTrack(i, 0);
    tryPlay();
    writeState();
    live.textContent = 'Playing ' + tracks[i].title;
    paint();
  }

  power.addEventListener('click', toggle);
  nextBtn.addEventListener('click', function () { next(false); });
  nowBtn.addEventListener('click', function () {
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
    if (!state.on) return;
    state.t = audio.currentTime || 0;
    setProgress(state.t, audio.duration || tracks[state.i].duration || 0);
    scheduleSave();
  });
  audio.addEventListener('ended', function () { next(true); });
  audio.addEventListener('playing', function () { setNeedsGesture(false); });
  audio.addEventListener('pause', function () {
    if (state.on) state.t = audio.currentTime || state.t;
    writeState();
  });

  window.addEventListener('pagehide', writeState);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') writeState();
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
  if (state.on) {
    loadTrack(state.i, state.t);
    tryPlay();
  } else {
    setProgress(0, 0);
  }
})();
