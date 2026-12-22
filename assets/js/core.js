/* Shared helpers and page state. Everything hangs off window.Site. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const subs = {};
  const Site = window.Site = {
    $, $$, root, calm,
    papers: JSON.parse($('#data').textContent),
    state: { copied: null, armInRing: false, binderRows: 0, shot: null, filter: '', visible: [], open: [] },
    on(k, f) { (subs[k] = subs[k] || []).push(f); },
    emit(k, v) { (subs[k] || []).forEach(f => f(v)); },
    sleep: ms => new Promise(r => setTimeout(r, ms)),
    clamp: (v, a, b) => Math.max(a, Math.min(b, v)),
    css: n => getComputedStyle(root).getPropertyValue(n).trim(),
    esc: s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    // The short name something would have in an accessibility tree.
    nameOf(el, max = 70) {
      if (!el) return '';
      const t = el.getAttribute('aria-label') || (el.labels && el.labels[0] && el.labels[0].innerText) || el.alt || el.placeholder || el.innerText || el.id || el.tagName.toLowerCase();
      return t.replace(/\s+/g, ' ').trim().slice(0, max);
    },
    toast(msg) {
      const t = $('#toast'); t.textContent = msg; t.classList.add('show');
      clearTimeout(Site._tt); Site._tt = setTimeout(() => t.classList.remove('show'), 2600);
    },
    async copy(text, say) {
      let ok = true;
      try { await navigator.clipboard.writeText(text); }
      catch (e) {
        const a = document.createElement('textarea'); a.value = text; a.style.cssText = 'position:fixed;opacity:0'; document.body.append(a); a.select();
        try { ok = document.execCommand('copy'); } catch (_) { ok = false; } a.remove();
      }
      Site.state.copied = text; Site.emit('copy', text);
      Site.toast(ok ? say : 'Your browser blocked copying. Select the text instead.');
    },
    setTheme(t) { if (Site.sunless) t = 'dark'; root.dataset.theme = t; Site.emit('theme', t); },
    // Canvas sized to its box, at device resolution.
    fit(cv) {
      const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
      if (cv.width !== Math.round(r.width * d) || cv.height !== Math.round(r.height * d)) { cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d); }
      const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); return { c, w: r.width, h: r.height };
    },
    // Runs a draw loop only while the element is on screen.
    loop(el, fn) {
      let on = false, last = 0, id = 0;
      const tick = t => { if (!on) return; const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; fn(dt, t / 1000); id = requestAnimationFrame(tick); };
      new IntersectionObserver(es => { const v = es[es.length - 1].isIntersecting; if (v && !on) { on = true; last = performance.now(); id = requestAnimationFrame(tick); } else if (!v) { on = false; cancelAnimationFrame(id); } }, { rootMargin: '80px' }).observe(el);
    }
  };

  // Folded demos: open the one a link or a task points at.
  Site.unfold = el => { const d = el && el.closest('details'); if (d) d.open = true; };
  const byHash = () => { const el = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (el && el.matches('details')) { el.open = true; el.scrollIntoView(); } };
  addEventListener('hashchange', byHash); byHash();

  $('#sun').addEventListener('click', () => Site.setTheme(root.dataset.theme === 'dark' ? 'light' : 'dark'));
  $$('.copy').forEach(b => b.addEventListener('click', () => Site.copy(b.dataset.copy, 'Email address copied')));

  // The clocks in the last paragraph keep time.
  const fmt = $$('time[data-tz]').map(t => [t, new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: t.dataset.tz })]);
  const tick = () => fmt.forEach(([t, f]) => { t.textContent = f.format(new Date()); }); tick(); setInterval(tick, 5000);

  // One full stop is the sun. At night the others come out as stars.
  Site.stars = el => {
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), hits = []; let n;
    while ((n = w.nextNode())) if (/\.(?=\s|$)/.test(n.data) && !n.parentElement.closest('button,code,.sh,.paper,.do,.st,.g-row')) hits.push(n);
    hits.forEach(n => { const f = document.createDocumentFragment(); n.data.split(/(\.(?=\s|$))/).forEach(p => { if (p === '.') { const i = document.createElement('i'); i.className = 'st'; i.style.setProperty('--d', (-Math.random() * 8).toFixed(1) + 's'); i.textContent = '.'; f.append(i); } else if (p) f.append(p); }); n.replaceWith(f); });
  };
  $$('#doc > p, #doc li').forEach(Site.stars);
})();
