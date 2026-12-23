/* Загрузчик контента из content.json (редактируется в CMS /admin/).
   Если content.json недоступен, остаётся статичный fallback в HTML. */
(function () {
  'use strict';

  function getPath(obj, path) {
    return path.split('.').reduce(function (acc, key) {
      return acc && acc[key] != null ? acc[key] : '';
    }, obj);
  }

  function normPath(p) {
    return String(p || '').replace(/^\/+/, '');
  }

  /* Если вставили целый код плеера <iframe ... src="..."> — достаём адрес. */
  function extractEmbedSrc(s) {
    s = String(s || '').trim();
    if (s.indexOf('<iframe') !== -1) {
      var m = s.match(/src\s*=\s*"([^"]+)"/i) || s.match(/src\s*=\s*'([^']+)'/i);
      if (m) return m[1].trim();
    }
    return s;
  }

  function detectKind(kind, src) {
    /* Домен в ссылке надёжнее выбора в CMS: если вставили ссылку VK,
       а площадкой выбран Rutube, всё равно заработает VK-плеер. */
    var s = String(src || '');
    if (/rutube\.ru/i.test(s)) return 'rutube';
    if (/vkvideo\.ru|vk\.com\/video/i.test(s)) return 'vk';
    if (/youtube\.com|youtu\.be/i.test(s)) return 'youtube';
    if (/\.m3u8(\?|$)/i.test(s)) return 'hls';
    if (/\.mp4(\?|$)/i.test(s) || /^assets\//.test(s)) return 'file';
    if (kind && kind !== 'auto') return kind;
    return 'embed';
  }

  /* Превращает любую ссылку (страницы просмотра, плеера, кода вставки)
     в рабочий адрес для iframe/video. Возвращает {type: 'iframe'|'video'|'hls', url}. */
  function resolveEmbed(kind, rawSrc) {
    var src = extractEmbedSrc(rawSrc);
    var k = detectKind(kind, src);
    var m, id, p;
    if (k === 'rutube') {
      m = src.match(/([0-9a-f]{32})/i);
      if (m) {
        id = m[1];
        p = src.match(/[?&]p=([^&\s"']+)/);
        return { type: 'iframe', url: 'https://rutube.ru/play/embed/' + id + '/' + (p ? '?p=' + p[1] : '') };
      }
      return { type: 'iframe', url: src };
    }
    if (k === 'vk') {
      if (/video_ext\.php/i.test(src)) {
        return { type: 'iframe', url: src.replace(/^https?:\/\/vk\.com/i, 'https://vkvideo.ru') };
      }
      m = src.match(/video(-?\d+)_(\d+)/);
      if (m) return { type: 'iframe', url: 'https://vkvideo.ru/video_ext.php?oid=' + m[1] + '&id=' + m[2] };
      return { type: 'iframe', url: src };
    }
    if (k === 'youtube') {
      if (/embed\/live_stream/i.test(src)) return { type: 'iframe', url: src };
      m = src.match(/[?&]v=([\w-]{6,})/) || src.match(/youtu\.be\/([\w-]{6,})/) ||
          src.match(/\/(?:embed|shorts|live)\/([\w-]{6,})/);
      if (m) return { type: 'iframe', url: 'https://www.youtube.com/embed/' + m[1] };
      return { type: 'iframe', url: src };
    }
    if (k === 'hls') return { type: 'hls', url: src };
    if (k === 'file') return { type: 'video', url: normPath(src) };
    return { type: 'iframe', url: src };
  }

  function watchUrlFor(kind, rawSrc) {
    var src = extractEmbedSrc(rawSrc);
    var k = detectKind(kind, src);
    var m;
    if (k === 'rutube') {
      m = src.match(/([0-9a-f]{32})/i);
      if (m) return 'https://rutube.ru/video/' + m[1] + '/';
    }
    if (k === 'youtube') {
      m = src.match(/[?&]v=([\w-]{6,})/) || src.match(/youtu\.be\/([\w-]{6,})/) ||
          src.match(/\/(?:embed|shorts|live)\/([\w-]{6,})/);
      if (m) return 'https://www.youtube.com/watch?v=' + m[1];
    }
    if (k === 'vk') {
      m = src.match(/oid=(-?\d+)&id=(\d+)/) || src.match(/video(-?\d+)_(\d+)/);
      if (m) return 'https://vkvideo.ru/video?oid=' + m[1] + '&id=' + m[2];
    }
    return /^https?:\/\//i.test(src) ? src : '';
  }

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = { getPath: getPath, normPath: normPath, extractEmbedSrc: extractEmbedSrc, detectKind: detectKind, resolveEmbed: resolveEmbed, watchUrlFor: watchUrlFor };
    return;
  }
  if (typeof document === 'undefined') return;

  function h(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  function applyBinds(data) {
    document.querySelectorAll('[data-bind]').forEach(function (el) {
      var v = getPath(data, el.getAttribute('data-bind'));
      if (v !== '') el.textContent = v;
    });
    var phone = String(getPath(data, 'site.phone') || '').replace(/\s+/g, '');
    if (phone) document.querySelectorAll('[data-phone-link]').forEach(function (el) { el.setAttribute('href', 'tel:' + phone); });
    var email = getPath(data, 'site.email');
    if (email) document.querySelectorAll('[data-email-link]').forEach(function (el) { el.setAttribute('href', 'mailto:' + email); });
    var mapUrl = getPath(data, 'site.mapUrl');
    if (mapUrl) document.querySelectorAll('[data-map-link]').forEach(function (el) { el.setAttribute('href', mapUrl); });
    var logo = normPath(getPath(data, 'site.logo'));
    if (logo) {
      document.querySelectorAll('img[data-logo]').forEach(function (img) { img.src = logo; });
      var fav = document.querySelector('link[rel="icon"]');
      if (fav) fav.setAttribute('href', logo);
    }
  }

  function renderFacts(data) {
    var box = document.getElementById('factsList');
    if (!box || !Array.isArray(data.about && data.about.facts)) return;
    box.innerHTML = '';
    data.about.facts.forEach(function (f) {
      var d = h('div', 'fact');
      d.appendChild(h('b', '', f.value));
      d.appendChild(document.createTextNode(f.label));
      box.appendChild(d);
    });
  }

  function renderNews(data) {
    var stage = document.getElementById('newsSlides');
    var thumbs = document.getElementById('newsThumbs');
    if (!stage || !Array.isArray(data.news)) return;
    stage.innerHTML = '';
    if (thumbs) thumbs.innerHTML = '';
    data.news.forEach(function (n, i) {
      var link = n.link || '#';
      var ext = /^https?:\/\//i.test(link);
      var isIg = /instagram\.com/i.test(link);

      var art = h('article', 'news-slide' + (i === 0 ? ' active' : '') + (n.extraClass ? ' ' + n.extraClass : ''));
      art.setAttribute('data-slide', String(i));
      var a = h('a', 'news-slide-media');
      a.href = link;
      if (ext) { a.target = '_blank'; a.rel = 'noopener'; }
      if (isIg) { a.title = 'Instagram — социальная сеть, запрещённая в РФ'; a.setAttribute('aria-label', 'Открыть Instagram — социальную сеть, запрещённую в РФ'); }
      var bg = h('img', 'news-slide-bg'); bg.src = normPath(n.photo); bg.alt = '';
      var ph = h('img', 'news-slide-photo'); ph.src = normPath(n.photo); ph.alt = n.title || '';
      a.appendChild(bg); a.appendChild(ph);

      var content = h('div', 'news-slide-content');
      content.appendChild(h('span', 'feed-meta', n.tag));
      content.appendChild(h('h3', '', n.title));
      content.appendChild(h('p', '', n.text));
      var la = h('a', 'link', n.linkLabel || n.title);
      la.href = link;
      if (ext) { la.target = '_blank'; la.rel = 'noopener'; }
      if (isIg) { la.title = 'Instagram — социальная сеть, запрещённая в РФ'; la.setAttribute('aria-label', 'Открыть Instagram — социальную сеть, запрещённую в РФ'); }
      content.appendChild(la);

      art.appendChild(a); art.appendChild(content);
      stage.appendChild(art);

      if (thumbs) {
        var btn = h('button', 'news-thumb' + (i === 0 ? ' active' : ''));
        btn.type = 'button';
        btn.setAttribute('data-target', String(i));
        btn.setAttribute('aria-label', 'Показать: ' + (n.title || ''));
        var img = h('img'); img.src = normPath(n.photo); img.alt = '';
        btn.appendChild(img);
        btn.appendChild(h('span', '', n.thumbLabel || n.title));
        thumbs.appendChild(btn);
      }
    });
  }

  var hlsVideos = [];

  /* Автозапуск стартового видео на Rutube: официальные postMessage-команды
     player:mute + player:play после события player:ready (проверка origin). */
  function attachRutubeAutoplay(iframe) {
    var done = false;
    function post(type) {
      try { iframe.contentWindow.postMessage(JSON.stringify({ type: type, data: {} }), 'https://rutube.ru'); } catch (e) { /* ignore */ }
    }
    function onMsg(ev) {
      if (ev.origin !== 'https://rutube.ru' || ev.source !== iframe.contentWindow) return;
      var msg;
      try { msg = JSON.parse(ev.data); } catch (e) { return; }
      if (msg && msg.type === 'player:ready' && !done) {
        done = true;
        post('player:mute');
        post('player:play');
        window.removeEventListener('message', onMsg);
      }
    }
    window.addEventListener('message', onMsg);
    setTimeout(function () { window.removeEventListener('message', onMsg); }, 30000);
  }

  function makePlayer(item, titleForAria, opts) {
    var r = resolveEmbed(item.kind, item.src);
    if (r.type === 'video') {
      var v = h('video', 'local-video');
      v.controls = true; v.muted = true; v.playsInline = true; v.preload = 'metadata';
      v.src = r.url;
      if (item.poster) v.poster = normPath(item.poster);
      v.setAttribute('aria-label', titleForAria || '');
      return v;
    }
    if (r.type === 'hls') {
      var hv = h('video', 'local-video');
      hv.controls = true; hv.playsInline = true; hv.preload = 'metadata';
      if (item.poster) hv.poster = normPath(item.poster);
      hv.setAttribute('data-hls', r.url);
      hv.setAttribute('aria-label', titleForAria || '');
      hlsVideos.push(hv);
      return hv;
    }
    var f = document.createElement('iframe');
    var url = r.url;
    if (opts && opts.autoplay) {
      if (/youtube\.com\/embed\//.test(url)) url += (url.indexOf('?') === -1 ? '?' : '&') + 'autoplay=1&mute=1';
      else if (/vkvideo\.ru\/video_ext\.php/.test(url)) url += (url.indexOf('autoplay=') === -1 ? '&autoplay=1' : '');
    }
    f.src = url;
    f.title = titleForAria || 'Видео';
    f.loading = 'lazy';
    f.allowFullscreen = true;
    f.setAttribute('allow', 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture');
    if (opts && opts.autoplay && /rutube\.ru\/play\/embed\//.test(url)) attachRutubeAutoplay(f);
    return f;
  }

  function initHls() {
    if (!hlsVideos.length) return;
    var vids = hlsVideos.slice();
    hlsVideos = [];
    function attach(v) {
      var url = v.getAttribute('data-hls');
      if (window.Hls && window.Hls.isSupported()) {
        var hls = new window.Hls();
        hls.loadSource(url); hls.attachMedia(v);
      } else if (v.canPlayType('application/vnd.apple.mpegurl')) {
        v.src = url;
      }
    }
    if (window.Hls || !document.createElement('video').canPlayType('application/vnd.apple.mpegurl')) {
      if (!window.Hls) {
        var s = document.createElement('script');
        s.src = 'https://cdn.jsdelivr.net/npm/hls.js@1/dist/hls.min.js';
        s.onload = function () { vids.forEach(attach); };
        s.onerror = function () { vids.forEach(attach); };
        document.head.appendChild(s);
      } else vids.forEach(attach);
    } else vids.forEach(attach);
  }

  function visibleVideos(data) {
    return (Array.isArray(data.videos) ? data.videos : [])
      .filter(function (v) { return v && !v.hidden && (v.src || v.file); })
      .map(function (v) { return { title: v.title, kind: v.file && !v.src ? 'file' : v.kind, src: v.src || v.file, poster: v.poster }; });
  }

  function renderVideos(data) {
    var stage = document.getElementById('videoSlides');
    if (!stage) return;
    var list = visibleVideos(data);
    stage.innerHTML = '';
    list.forEach(function (v, i) {
      var slide = h('div', 'video-slide' + (i === 0 ? ' active' : ''));
      slide.setAttribute('data-video-index', String(i));
      var frame = h('div', 'video-frame');
      if (v.poster) frame.style.setProperty('--video-poster', "url('" + normPath(v.poster) + "')");
      frame.appendChild(makePlayer(v, v.title, { autoplay: i === 0 }));
      var info = h('div', 'video-info');
      info.appendChild(h('span', '', String(i + 1).padStart(2, '0')));
      info.appendChild(h('h3', '', v.title));
      slide.appendChild(frame); slide.appendChild(info);
      stage.appendChild(slide);
    });
    var total = document.getElementById('videoTotal');
    if (total) total.textContent = '/ ' + String(list.length).padStart(2, '0');
  }

  function renderSimpleList(id, items, build) {
    var box = document.getElementById(id);
    if (!box || !Array.isArray(items)) return;
    box.innerHTML = '';
    items.forEach(function (item) { box.appendChild(build(item)); });
  }

  function renderLists(data) {
    renderSimpleList('programsList', data.programs, function (p) {
      var a = h('article', 'program');
      a.appendChild(h('span', 'program-no', p.no));
      a.appendChild(h('h3', '', p.title));
      a.appendChild(h('p', '', p.text));
      return a;
    });
    renderSimpleList('agesList', data.ages, function (a2) {
      var a = h('article', 'age');
      a.appendChild(h('b', '', a2.range));
      a.appendChild(h('div', 'age-mark'));
      a.appendChild(h('h3', '', a2.title));
      a.appendChild(h('p', '', a2.text));
      var l = h('a', 'link', a2.linkLabel || 'Записаться →');
      l.href = '#contacts';
      a.appendChild(l);
      return a;
    });
    renderSimpleList('partnersList', data.partners, function (p) {
      var a = h('article', 'partner');
      a.appendChild(h('div', 'partner-mark'));
      a.children[0].setAttribute('aria-hidden', 'true');
      var d = h('div');
      d.appendChild(h('small', '', p.kind));
      d.appendChild(h('h3', '', p.title));
      a.appendChild(d);
      return a;
    });
    renderSimpleList('methodsList', data.methods, function (m) {
      var a = h('article', 'method');
      var img = h('img'); img.src = normPath(m.photo); img.alt = m.title || '';
      var copy = h('div', 'method-copy');
      copy.appendChild(h('span', 'eyebrow', m.tag));
      copy.appendChild(h('h2', '', m.title));
      copy.appendChild(h('p', '', m.text));
      a.appendChild(img); a.appendChild(copy);
      return a;
    });
    renderSimpleList('missionList', data.aboutPage && data.aboutPage.missionList, function (t) {
      return h('li', '', typeof t === 'string' ? t : (t.text || t.item || ''));
    });
  }

  function renderSocials(data) {
    var s = data.socials;
    if (!s) return;
    document.querySelectorAll('[data-social-links]').forEach(function (box) {
      box.innerHTML = '';
      function card(cls, href, icon, name, small, isIg) {
        var a = h('a', 'social-card ' + cls);
        a.href = href; a.target = '_blank'; a.rel = 'noopener noreferrer';
        if (isIg) { a.title = 'Instagram — социальная сеть, запрещённая в РФ'; a.setAttribute('aria-label', 'Открыть Instagram — социальную сеть, запрещённую в РФ'); }
        a.appendChild(h('span', 'social-icon', icon));
        var sp = h('span');
        sp.appendChild(h('b', '', name));
        sp.appendChild(h('small', '', small));
        a.appendChild(sp);
        box.appendChild(a);
      }
      if (s.vk) card('social-vk', s.vk, 'VK', 'ВКонтакте', 'Перейти на страницу ↗', false);
      if (s.instagram) card('social-instagram', s.instagram, 'IG', 'Instagram*', (s.instagramHandle || '') + ' ↗', true);
      if (s.max) card('social-max', s.max, 'MAX', 'Канал в MAX', 'Присоединиться по приглашению ↗', false);
    });
  }

  function renderRequisites(data) {
    var r = data.requisites;
    if (!r) return;
    var rows = [
      ['Исполнитель', r.executor],
      ['Юридический адрес', r.legalAddress],
      ['ИНН', r.inn],
      ['ОГРН ИП', (r.ogrnip || '') + (r.ogrnipDate ? ' от ' + r.ogrnipDate + ' г.' : '')],
    ].filter(function (row) { return row[1]; });
    document.querySelectorAll('[data-requisites]').forEach(function (box) {
      box.innerHTML = '';
      var dl = h('dl', 'req-list');
      rows.forEach(function (row) {
        var wrap = h('div');
        wrap.appendChild(h('dt', '', row[0]));
        wrap.appendChild(h('dd', '', row[1]));
        dl.appendChild(wrap);
      });
      box.appendChild(dl);
    });
  }

  function renderLive(data) {
    var live = data.live || {};
    var on = !!live.enabled && !!String(live.url || '').trim();
    document.body.classList.toggle('is-live', on);

    document.querySelectorAll('[data-live-status]').forEach(function (el) {
      el.textContent = on ? '● Сейчас в эфире' : 'Сейчас эфира нет';
      el.classList.toggle('is-on', on);
    });
    document.querySelectorAll('[data-live-watch]').forEach(function (el) {
      var w = live.watchUrl || watchUrlFor(live.provider, live.url);
      if (on && w) { el.href = w; el.hidden = false; } else { el.hidden = true; }
    });

    var wrap = document.getElementById('livePlayerWrap');
    if (wrap) {
      if (on) {
        wrap.innerHTML = '';
        wrap.appendChild(makePlayer({ kind: live.provider, src: live.url, poster: live.poster || '' }, live.title || 'Прямой эфир'));
      } else {
        /* Оставляем статичный блок «эфира нет» из HTML; плеер не вставляем. */
        var off = wrap.querySelector('[data-live-offline]');
        if (off) off.hidden = false;
      }
    }
    initHls();
  }

  /* Записи эфиров: отдельный список live.recordings из CMS.
     Клик по карточке играет запись в верхнем плеере страницы эфира.
     Если список пуст, секция не показывается вовсе. */
  function playRecording(item) {
    var wrap = document.getElementById('livePlayerWrap');
    if (!wrap) return;
    wrap.innerHTML = '';
    wrap.appendChild(makePlayer({ kind: 'auto', src: item.url, poster: item.poster || '' }, item.title));
    document.querySelectorAll('[data-live-watch]').forEach(function (el) {
      var w = watchUrlFor('auto', item.url);
      if (w) { el.href = w; el.hidden = false; } else { el.hidden = true; }
    });
    initHls();
    if (wrap.scrollIntoView) wrap.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  function renderRecordings(data) {
    var box = document.getElementById('liveLatestVideos');
    var section = document.getElementById('liveRecordingsSection');
    var list = ((data.live && Array.isArray(data.live.recordings)) ? data.live.recordings : [])
      .filter(function (r) { return r && r.url; });
    if (!box) return;
    box.innerHTML = '';
    if (!list.length) {
      if (section) section.hidden = true;
      return;
    }
    if (section) section.hidden = false;
    list.forEach(function (r) {
      var btn = h('button', 'latest-video-card');
      btn.type = 'button';
      var thumb = h('span', 'latest-video-thumb');
      if (r.poster) {
        var img = h('img'); img.src = normPath(r.poster); img.alt = r.title || ''; img.loading = 'lazy';
        thumb.appendChild(img);
      } else {
        thumb.appendChild(h('span', 'latest-video-placeholder', '\u25B6'));
      }
      btn.appendChild(thumb);
      btn.appendChild(h('span', 'latest-video-title', r.title || 'Запись эфира'));
      btn.addEventListener('click', function () { playRecording(r); });
      box.appendChild(btn);
    });
  }

  function renderAll(data) {
    window.__siteContent = data;
    applyBinds(data);
    renderFacts(data);
    renderNews(data);
    renderVideos(data);
    renderLists(data);
    renderSocials(data);
    renderRequisites(data);
    renderLive(data);
    renderRecordings(data);
    initHls();
  }

  function ready() {
    document.dispatchEvent(new CustomEvent('content-ready'));
  }

  fetch('content.json', { cache: 'no-cache' })
    .then(function (r) { if (!r.ok) throw new Error('content.json: ' + r.status); return r.json(); })
    .then(function (data) { renderAll(data); })
    .catch(function () { /* статичный HTML остаётся как есть */ })
    .then(ready, ready);
})();
