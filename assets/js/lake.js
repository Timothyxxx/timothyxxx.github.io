/* The last line on the page is a string of 1-D water. Nothing moves until something touches it,
   and then it follows the wave equation. A swimmer who still remembers all four strokes lives on it. */
(function () {
  const { $, $$, calm, clamp } = Site, cv = $('#swim'), ST = { butterfly: [66, 5.200], backstroke: [46, 4.200], breaststroke: [42, 3.600], freestyle: [60, 5.600] }, ORDER = Object.keys(ST), LEG = 6, DX = 4;
  let left = LEG, s = 'butterfly', x = -90, ph = 0, u = new Float32Array(0), v = u, my = null, mx = 0, drops = [];
  const btns = () => $$('[data-s]', $('#doc'));
  btns().forEach(b => b.addEventListener('click', () => { set(b.dataset.s); left = LEG * 2; }));
  function set(k) { s = k; btns().forEach(o => o.setAttribute('aria-pressed', o.dataset.s === k)); Site.emit('stroke'); }
  const SKIN = '#f3c9a5'; let INK = '#1b1b1b';
  function limb(c, pts, w) { c.lineCap = c.lineJoin = 'round'; for (const [col, lw] of [[INK, w + 4.500], [SKIN, w]]) { c.strokeStyle = col; c.lineWidth = lw; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(...p) : c.moveTo(...p)); c.stroke(); } }
  function arm(c, sh, th, len, bend) { const e = [sh[0] + Math.cos(th) * len * .5, sh[1] + Math.sin(th) * len * .5], t2 = th + bend; limb(c, [sh, e, [e[0] + Math.cos(t2) * len * .5, e[1] + Math.sin(t2) * len * .5]], 7); }
  function swimmer(c) {
    const fly = s === 'butterfly', br = s === 'breaststroke', bk = s === 'backstroke', u = fly ? Math.sin(ph) : 0, sh = [20, -1 - (fly ? 5 * Math.max(0, -Math.sin(ph - .4)) : br ? 6 * Math.max(0, Math.sin(ph)) : 0)];
    const hip = [-24, 3 + u * 5], over = a => Math.sin(a) < 0 ? .35 : -.25;
    if (!br && !fly) arm(c, sh, ph + Math.PI, 42, bk ? 0 : over(ph + Math.PI));
    if (fly) arm(c, [sh[0] - 3, sh[1]], ph + .12, 40, .15);
    if (br) { const k = .25 + 1.250 * (1 + Math.sin(ph)) / 2; arm(c, sh, k, 38, -.5); }
    const kick = Math.sin(ph * (fly ? 1 : 2.600)) * (br ? 0 : 6);
    if (br) { const f = Math.max(0, Math.sin(ph + 1)); limb(c, [hip, [-42 + f * 6, 8 + f * 12], [-64 + f * 12, 6 + f * 4]], 7.500); } else { limb(c, [hip, [-44, 5 - kick * .6], [-64, 5 - kick]], 7.500); limb(c, [hip, [-44, 5 + kick * .6], [-64, 5 + kick]], 7.500); }
    limb(c, [sh, hip], 15); c.strokeStyle = '#e95420'; c.lineWidth = 15; c.lineCap = 'butt'; c.beginPath(); c.moveTo(-14, 2 + u * 3); c.lineTo(-29, 3.500 + u * 5); c.stroke();
    const hx = sh[0] + 19, hy = sh[1] - 5 + (fly ? 4 * Math.sin(ph + .6) : 0); c.lineWidth = 2.500; c.strokeStyle = INK; c.fillStyle = SKIN; c.beginPath(); c.arc(hx, hy, 10.500, 0, 7); c.fill(); c.stroke();
    c.fillStyle = '#e95420'; c.beginPath(); bk ? c.arc(hx, hy, 10.500, -.6, 1.900) : c.arc(hx, hy, 10.500, Math.PI * .92, Math.PI * 1.980); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = INK; c.beginPath(); bk ? c.arc(hx - 1, hy - 5.500, 1.700, 0, 7) : c.arc(hx + 5.500, hy + 2.500, 1.700, 0, 7); c.fill();
    if (!br && !fly) arm(c, sh, ph, 42, bk ? 0 : over(ph)); if (fly) arm(c, sh, ph, 42, .15); if (br) arm(c, sh, .12 + 1.250 * (1 + Math.sin(ph)) / 2, 40, -.5);
  }
  function hit(X, f, r = 3) { const i = Math.round(X / DX); for (let k = -r; k <= r; k++) if (v[i + k] !== undefined) v[i + k] += f * Math.exp(-k * k / (r * r * .4)); }
  function frame(dt) {
    const { c, w, h } = Site.fit(cv), N = Math.ceil(w / DX) + 1, mid = h * .5, k = .62; INK = Site.css('--ink'); c.clearRect(0, 0, w, h);
    if (u.length !== N) { u = new Float32Array(N); v = new Float32Array(N); }
    const [sp, om] = ST[s], surge = s === 'breaststroke' ? 1 + .7 * Math.sin(ph + 1.600) : s === 'butterfly' ? 1 + .4 * Math.sin(ph) : 1, was = ph;
    x += sp * surge * dt; ph = (ph + om * dt) % (Math.PI * 2000); left -= dt; const turn = Math.floor(ph / (Math.PI * 2)) !== Math.floor(was / (Math.PI * 2));
    if (left <= 0 && turn) { set(ORDER[(ORDER.indexOf(s) + 1) % 4]); left = LEG; hit(x + 20, 150); }
    if (x > w + 90) x = -90 - w * .25;
    if (turn || (s === 'freestyle' && Math.sin(ph) > 0 !== Math.sin(was) > 0)) { hit(x + 30 * k, s === 'butterfly' ? 190 : 110); hit(x - 58 * k, 60, 2); }
    drops.forEach(d => { d.vy += 620 * dt; d.x += d.vx * dt; d.y += d.vy * dt; }); drops = drops.filter(d => { const i = Math.round(d.x / DX); if (d.vy > 0 && d.y > mid + (u[i] || 0)) { hit(d.x, 46, 1); return false; } return true; });
    for (let q = 0; q < 3; q++) { const t = dt / 3; for (let i = 1; i < N - 1; i++) v[i] += ((u[i - 1] + u[i + 1] - 2 * u[i]) * 1500 - u[i] * 5 - v[i] * 1.700) * t; for (let i = 1; i < N - 1; i++) u[i] = clamp(u[i] + v[i] * t, -h * .42, h * .42); }
    const i0 = clamp(Math.round(x / DX), 0, N - 1), y = mid + (u[i0] || 0) - 1, line = close => { c.beginPath(); for (let i = 0; i < N; i++) c.lineTo(i * DX, mid + u[i]); if (close) { c.lineTo(w, close > 0 ? h : 0); c.lineTo(0, close > 0 ? h : 0); c.closePath(); } };
    c.save(); line(1); c.clip(); c.globalAlpha = .2; c.translate(x, y); c.scale(k, k); swimmer(c); c.restore();
    c.save(); line(-1); c.clip(); c.translate(x, y); c.scale(k, k); swimmer(c); c.restore();
    c.strokeStyle = Site.css('--soft'); c.lineWidth = 1.250; line(0); c.stroke(); c.fillStyle = Site.css('--soft'); drops.forEach(d => { c.beginPath(); c.arc(d.x, d.y, d.r, 0, 7); c.fill(); });
  }
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top, r.height / 2]; };
  cv.addEventListener('pointermove', e => { const [X, Y, m] = at(e), i = Math.round(X / DX); if (my !== null && Math.abs(Y - m - (u[i] || 0)) < 26) hit(X, clamp((Y - my) * 26 + (X - mx) * .8, -260, 260), 4); my = Y; mx = X; });
  cv.addEventListener('pointerleave', () => { my = null; });
  cv.addEventListener('pointerdown', e => { const [X, , m] = at(e); hit(X, 400, 5); for (let i = 0; i < 12; i++) drops.push({ x: X, y: m, vx: (Math.random() - .5) * 190, vy: -110 - Math.random() * 190, r: 1 + Math.random() * 1.600 }); });
  if (calm.matches) { x = 220; ph = 5.200; const f = () => frame(0); requestAnimationFrame(f); addEventListener('resize', f); btns().forEach(b => b.addEventListener('click', f)); Site.on('theme', f); }
  else Site.loop(cv, frame);
})();
