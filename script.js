/* Hi! Coffee — демо-сайт. Без библиотек. */
(function () {
  'use strict';

  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* ---------- 1. Открыто / закрыто по московскому времени (часы из VK) ---------- */
  var statusEl = document.querySelector('[data-status]');
  var hourRows = document.querySelectorAll('[data-hours] tr[data-days]');
  function isWeekend(wd) { return wd === 0 || wd === 6; }
  function openAt(wd) { return isWeekend(wd) ? 10 * 60 : 9 * 60; }
  function closeAt(wd) { return isWeekend(wd) ? 20 * 60 : 21 * 60; }
  function fmt(m) { return Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0'); }
  function mskNow() {
    var parts = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Europe/Moscow', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
    }).formatToParts(new Date());
    var get = function (t) { for (var i = 0; i < parts.length; i++) if (parts[i].type === t) return parts[i].value; return ''; };
    var wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[get('weekday')];
    var h = parseInt(get('hour'), 10) % 24;
    return { wd: wd, mins: h * 60 + parseInt(get('minute'), 10) };
  }
  function updateStatus() {
    var now;
    try { now = mskNow(); } catch (e) { return; }
    if (now.wd === undefined || isNaN(now.mins)) return;
    var o = openAt(now.wd), c = closeAt(now.wd), open = false, text;
    if (now.mins >= o && now.mins < c) { open = true; text = 'Открыто до ' + fmt(c); }
    else if (now.mins < o) { text = 'Откроемся в ' + fmt(o); }
    else { text = 'Завтра с ' + fmt(openAt((now.wd + 1) % 7)); }
    if (statusEl) {
      statusEl.classList.toggle('is-open', open);
      statusEl.querySelector('.status__text').textContent = text;
    }
    hourRows.forEach(function (tr) {
      var days = tr.getAttribute('data-days').split(',').map(Number);
      tr.classList.toggle('is-today', days.indexOf(now.wd) !== -1);
    });
  }
  updateStatus();
  setInterval(updateStatus, 60000);

  /* ---------- 2. Пауза бесконечных анимаций (лента, стикер) ---------- */
  document.querySelectorAll('[data-motion-toggle]').forEach(function (b) {
    b.addEventListener('click', function () {
      var p = !root.classList.contains('motion-paused');
      root.classList.toggle('motion-paused', p);
      b.setAttribute('aria-label', p ? 'Запустить анимацию' : 'Остановить анимацию');
    });
  });

  /* ---------- 3. Шапка и нижняя панель ---------- */
  var header = document.querySelector('[data-header]');
  var bar = document.querySelector('[data-bottombar]');
  var hero = document.querySelector('.hero');
  function onScroll() {
    var y = window.scrollY;
    if (header) header.classList.toggle('is-scrolled', y > 10);
    if (bar && hero) bar.classList.toggle('is-on', y > hero.offsetHeight * 0.75);
  }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- 4. Меню сайта на телефоне ---------- */
  var burger = document.querySelector('[data-burger]');
  var nav = document.querySelector('[data-nav]');
  function setMenu(open) {
    if (!burger || !nav) return;
    burger.setAttribute('aria-expanded', String(open));
    nav.classList.toggle('is-open', open);
  }
  if (burger) burger.addEventListener('click', function () { setMenu(burger.getAttribute('aria-expanded') !== 'true'); });
  if (nav) nav.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && burger && burger.getAttribute('aria-expanded') === 'true') { setMenu(false); burger.focus(); }
  });
  document.addEventListener('click', function (e) {
    if (burger && burger.getAttribute('aria-expanded') === 'true' && !e.target.closest('[data-header]')) setMenu(false);
  });
  var wide = window.matchMedia('(min-width: 1100px)');
  var onWide = function (e) { if (e.matches) setMenu(false); };
  if (wide.addEventListener) wide.addEventListener('change', onWide);

  /* ---------- 5. Меню: фильтры и «Показать ещё» ---------- */
  // Свёрнуто: на телефоне видно два ряда карточек, на экранах шире — один ряд.
  // Без JS меню просто показано целиком.
  var filters = document.querySelector('[data-filters]');
  var list = document.querySelector('[data-drinks]');
  var drinks = list ? Array.prototype.slice.call(list.querySelectorAll('.drink')) : [];
  var more = document.querySelector('[data-menu-more]');
  var toggle = document.querySelector('[data-menu-toggle]');
  var toggleText = document.querySelector('[data-menu-toggle-text]');
  // Где браузер умеет hidden="until-found", свёрнутые напитки находит поиск по странице (Ctrl+F);
  // в остальных (Safari) они просто скрыты.
  var FOLD = 'onbeforematch' in HTMLElement.prototype ? 'until-found' : true;
  var filter = 'all', expanded = false, cols = 0;

  function columns() {
    var t = getComputedStyle(list).gridTemplateColumns;
    return t && t !== 'none' ? t.trim().split(/\s+/).length : 1;
  }
  function drinksWord(n) {
    var a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return 'напиток';
    if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return 'напитка';
    return 'напитков';
  }
  function renderMenu(animate) {
    cols = columns();
    var limit = cols <= 2 ? cols * 2 : cols;
    var matches = drinks.filter(function (d) { return filter === 'all' || d.getAttribute('data-cat') === filter; });
    var extra = Math.max(0, matches.length - limit);
    var fresh = 0;
    drinks.forEach(function (d) {
      var i = matches.indexOf(d);
      var wasHidden = !!d.hidden;
      if (i === -1) { d.hidden = true; return; }
      var show = expanded || i < limit;
      d.hidden = show ? false : FOLD;
      d.classList.remove('is-new');
      if (show && wasHidden && animate) {
        d.style.setProperty('--i', String(fresh++));
        void d.offsetWidth;
        d.classList.add('is-new');
      }
    });
    if (more) more.hidden = extra === 0;
    if (toggle) {
      toggle.setAttribute('aria-expanded', String(expanded));
      toggleText.textContent = expanded ? 'Свернуть меню' : 'Показать ещё ' + extra + ' ' + drinksWord(extra);
    }
  }

  if (list) {
    drinks.forEach(function (d) {
      d.addEventListener('animationend', function () { d.classList.remove('is-new'); });
    });
    if (filters) {
      filters.addEventListener('click', function (e) {
        var btn = e.target.closest('button[data-filter]');
        if (!btn) return;
        filter = btn.getAttribute('data-filter');
        filters.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', String(b === btn)); });
        renderMenu(true);
      });
    }
    if (toggle) {
      toggle.addEventListener('click', function () {
        var before = toggle.getBoundingClientRect().top;
        expanded = !expanded;
        renderMenu(true);
        // После сворачивания страница становится короче: держим кнопку на том же месте экрана,
        // чтобы человек не «улетел» вниз, к следующим разделам.
        // Safari игнорирует behavior:'instant' при scroll-behavior:smooth, поэтому плавность выключаем на миг.
        if (!expanded) {
          var dy = toggle.getBoundingClientRect().top - before;
          var prev = root.style.scrollBehavior;
          root.style.scrollBehavior = 'auto';
          window.scrollTo(0, window.scrollY + dy);
          root.style.scrollBehavior = prev;
        }
      });
    }
    // Поиск по странице нашёл свёрнутый напиток — разворачиваем меню целиком, чтобы кнопка не врала.
    list.addEventListener('beforematch', function () { expanded = true; renderMenu(false); });
    window.addEventListener('resize', function () { if (columns() !== cols) renderMenu(false); });
    renderMenu(false);
  }

  /* ---------- 6. Стакан с настоящими надписями ---------- */
  var NB = ' ';
  var phrases = [
    'Поспишь потом. Но' + NB + 'это не' + NB + 'точно :)',
    'Всё будет вкусно',
    'Маленькие радости',
    'Всё будет по' + NB + 'плану',
    'Доброе утро, можно мне экс… экс… Экспеллиармус?',
    'Сами вы' + NB + 'плохие ©Погода'
  ];
  var cup = document.querySelector('[data-cup]');
  var cupText = document.querySelector('[data-cup-text]');
  var cupCount = document.querySelector('[data-cup-count]');
  var cupBtn = document.querySelector('[data-cup-next]');
  var cupIdx = 0;
  function showPhrase(i) {
    cupIdx = (i + phrases.length) % phrases.length;
    cupText.textContent = phrases[cupIdx];
    cupText.classList.toggle('is-long', phrases[cupIdx].length > 34);
    if (cupCount) cupCount.textContent = (cupIdx + 1) + ' / ' + phrases.length;
    if (!reduce.matches) {
      cup.classList.remove('is-wobble'); cupText.classList.remove('is-writing');
      void cup.offsetWidth;
      cup.classList.add('is-wobble'); cupText.classList.add('is-writing');
    }
  }
  if (cup && cupText && cupBtn) {
    cupBtn.addEventListener('click', function () { showPhrase(cupIdx + 1); });
    cup.addEventListener('animationend', function (e) { if (e.target === cup) cup.classList.remove('is-wobble'); });
  }

  /* ---------- 7. Появление блоков: запасной вариант без scroll-driven animations ---------- */
  var native = window.CSS && CSS.supports && CSS.supports('(animation-timeline: view()) and (animation-range: entry)');
  if (!native && !reduce.matches && 'IntersectionObserver' in window) {
    root.classList.add('js-reveal');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach(function (el) { io.observe(el); });
  }

  /* ---------- 8. Карта грузится, только когда до неё доскроллили ---------- */
  var map = document.querySelector('[data-map] iframe[data-src]');
  if (map) {
    var load = function () { if (!map.src) map.src = map.getAttribute('data-src'); };
    if ('IntersectionObserver' in window) {
      var mio = new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { load(); mio.disconnect(); }
      }, { rootMargin: '600px 0px' });
      mio.observe(map);
    } else { load(); }
  }
})();
