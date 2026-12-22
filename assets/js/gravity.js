/* gravity: on. Every word on screen gets a weight. Grab them, throw them, then put the page back. */
(function () {
  const { $, $$, root, calm, clamp } = Site; let B = [], on = false, home = false, raf = 0, last = 0, grab = null, box, bar;
  function collect() {
    const out = [], seen = r => r.bottom > 48 && r.top < innerHeight && r.width > 1 && r.right > 0 && r.left < innerWidth;
    const w = document.createTreeWalker($('#doc'), NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      const p = n.parentElement; if (!n.data.trim() || !(p.checkVisibility ? p.checkVisibility() : p.offsetParent) || p.closest('.staff,.vh,svg')) continue;
      const pr = p.getBoundingClientRect(); if (pr.bottom < 40 || pr.top > innerHeight) continue; const cs = getComputedStyle(p);
      for (const m of n.data.matchAll(/[\u4e00-\u9fff]|[^\s\u4e00-\u9fff]+/g)) {
        const g = document.createRange(); g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const r = g.getBoundingClientRect(); if (!seen(r)) continue;
        const s = document.createElement('span'); s.textContent = m[0]; s.style.cssText = `font:${cs.fontWeight} ${cs.fontSize}/${r.height}px ${cs.fontFamily};letter-spacing:${cs.letterSpacing};color:${p.id === 'sun' ? 'var(--orange)' : cs.color}`; out.push([s, r]);
      }
      if (out.length > 420) break;
    }
    const im = $('.shot img'), r = im.getBoundingClientRect(); if (seen(r)) { const c = im.cloneNode(); c.alt = ''; c.style.width = r.width + 'px'; c.style.height = r.height + 'px'; out.push([c, r]); }
    return out;
  }
  function start() {
    if (on) return; const items = collect(); if (!items.length) return; on = true; home = false;
    box = document.createElement('div'); box.id = 'fall'; box.setAttribute('aria-hidden', 'true');
    B = items.map(([el, r]) => { box.append(el); return { el, x: r.left, y: r.top, w: r.width, h: Math.max(8, r.height * (el.tagName === 'IMG' ? 1 : .74)), hx: r.left, hy: r.top, vx: (Math.random() - .5) * 60, vy: 0, a: 0, va: (Math.random() - .5) * 1.500, m: r.width * r.height }; });
    document.body.append(box); root.classList.add('falling');
    bar = document.createElement('div'); bar.id = 'fallbar'; bar.innerHTML = '<span>Pick up a word and throw it.</span><button type="button" class="tx">Put the page back</button>'; bar.querySelector('button').onclick = stop; document.body.append(bar);
    last = performance.now(); raf = requestAnimationFrame(frame); Site.emit('gravity'); Site.logAction('gravity = 9.8', 'whoops');
    box.addEventListener('pointerdown', e => { const x = e.clientX, y = e.clientY; let b = null; for (const c of B) if (x > c.x - 6 && x < c.x + c.w + 6 && y > c.y - 8 && y < c.y + c.h + 8) b = c; if (!b) { B.forEach(c => { const dx = c.x + c.w / 2 - x, dy = c.y + c.h / 2 - y, d = Math.hypot(dx, dy) + 30; if (d < 260) { c.vx += dx / d * 90000 / d; c.vy += dy / d * 90000 / d - 220; } }); return; } grab = { b, dx: x - b.x, dy: y - b.y, x, y, t: performance.now() }; box.setPointerCapture(e.pointerId); box.style.cursor = 'grabbing'; });
    box.addEventListener('pointermove', e => { if (!grab) return; const t = performance.now(), dt = Math.max(8, t - grab.t) / 1000; grab.b.vx = clamp((e.clientX - grab.x) / dt, -2600, 2600); grab.b.vy = clamp((e.clientY - grab.y) / dt, -2600, 2600); grab.x = e.clientX; grab.y = e.clientY; grab.t = t; });
    ['pointerup', 'pointercancel'].forEach(k => box.addEventListener(k, () => { grab = null; box.style.cursor = ''; }));
  }
  function frame(t) {
    const dt = Math.min(.032, (t - last) / 1000); last = t;
    if (home) {
      let far = 0; B.forEach(b => { const k = 1 - Math.pow(.0009, dt * 1.600); b.x += (b.hx - b.x) * k; b.y += (b.hy - b.y) * k; b.a += -b.a * k; far = Math.max(far, Math.abs(b.hx - b.x) + Math.abs(b.hy - b.y)); });
      paint(); if (far < .7 || calm.matches) return finish(); raf = requestAnimationFrame(frame); return;
    }
    // Position-based: move, push overlaps apart a few times, then read the speed off what actually moved.
    const floor = innerHeight - 6, h = dt / 2, W = innerWidth, inv = b => grab && grab.b === b ? 0 : 1 / b.m;
    for (let s = 0; s < 2; s++) {
      B.forEach(b => { b.vy += 2000 * h; b.px = b.x; b.py = b.y; if (grab && grab.b === b) { b.x = grab.x - grab.dx; b.y = grab.y - grab.dy; } else { b.x += b.vx * h; b.y += b.vy * h; } b.on = 0; });
      B.sort((p, q) => p.x - q.x);
      for (let it = 0; it < 7; it++) {
        for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length && B[j].x < B[i].x + B[i].w; j++) {
          const a = B[i], b = B[j], oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y); if (oy <= 0) continue; const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x); if (ox <= 0) continue;
          const ia = inv(a), ib = inv(b), k = ia / (ia + ib || 1), q = 1 - k;
          if (oy < ox * 1.400) { const d = a.y + a.h / 2 < b.y + b.h / 2 ? -1 : 1, f = ((a.x - a.px) - (b.x - b.px)) * .3; a.y += d * oy * k; b.y -= d * oy * q; a.x -= f * k; b.x += f * q; a.on = b.on = 1; }
          else { const d = a.x + a.w / 2 < b.x + b.w / 2 ? -1 : 1; a.x += d * ox * k; b.x -= d * ox * q; }
        }
        B.forEach(b => { if (b.y + b.h > floor) { b.y = floor - b.h; b.x -= (b.x - b.px) * .3; b.on = 1; } b.x = clamp(b.x, 2, W - 2 - b.w); });
      }
      B.forEach(b => { if (grab && grab.b === b) return; b.vx = clamp((b.x - b.px) / h, -2600, 2600) * .998; b.vy = clamp((b.y - b.py) / h, -2600, 1800); if (b.on) { b.va = 0; b.a *= .9; } else b.a = clamp(b.a + b.va * h, -.6, .6); });
    }
    paint(); raf = requestAnimationFrame(frame);
  }
  const paint = () => B.forEach(b => { b.el.style.transform = `translate(${b.x.toFixed(1)}px,${b.y.toFixed(1)}px) rotate(${b.a.toFixed(3)}rad)`; });
  function stop() { if (!on) return; home = true; grab = null; bar.remove(); }
  function finish() { cancelAnimationFrame(raf); on = false; box.remove(); root.classList.remove('falling'); B = []; Site.emit('gravity'); }
  addEventListener('keydown', e => { if (e.key === 'Escape' && on) stop(); });
  Site.gravity = { start, stop, get on() { return on; } };
})();
