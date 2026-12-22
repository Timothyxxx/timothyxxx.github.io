/* Code view: the page as markdown, one line per block. Editing a line rewrites that block, live.
   Living things appear as tags, so <sun>.</sun> is the switch itself. Delete it and there is no sun. */
(function () {
  const { $, $$, root } = Site, doc = $('#doc'), box = $('#source'), keep = new Map();
  let rows = [], edits = 0;
  const conf = { sky: () => root.dataset.theme === 'dark' ? 'night' : 'day', stroke: () => $('#strokes [aria-pressed=true]')?.dataset.s || 'butterfly', cursor: () => root.classList.contains('capped') ? 'agent' : 'plain', gravity: () => Site.gravity && Site.gravity.on ? 'on' : 'off' };
  const HINT = { sky: 'day, night', stroke: 'butterfly, backstroke, breaststroke, freestyle', cursor: 'plain, agent', gravity: 'off, on' };

  /* ---- page to markdown ---- */
  function inline(el) {
    let s = '';
    el.childNodes.forEach(n => {
      if (n.nodeType === 3) s += n.data.replace(/\s+/g, ' ');
      else if (n.nodeType !== 1) return;
      else if (n.dataset.tag) { const t = n.dataset.tag, v = n.textContent, self = t.endsWith('/'), k = self ? t : `${t}|${v}`; keep.set(k, n); s += self ? `<${t}>` : `<${t}>${v}</${t}>`; }
      else if (n.matches('a')) s += `[${n.textContent}](${n.getAttribute('href')})`;
      else if (n.matches('b')) s += `**${n.textContent}**`;
      else if (n.matches('code')) s += '`' + n.textContent + '`';
      else s += n.textContent;
    });
    return s.trim();
  }
  const mark = el => ({ H1: '# ', H2: '## ', LI: '- ' })[el.tagName] || '';

  /* ---- markdown to page ---- */
  const RE = /<([a-z][\w-]*)>([^<]*)<\/\1>|<([a-z][^<>]*\/)>|\[([^\]]*)\]\(([^)\s]*)\)|\*\*([^*]+)\*\*|`([^`]+)`/g;
  function build(el, text) {
    const out = []; let at = 0, m; RE.lastIndex = 0;
    const put = (tag, t) => { const e = document.createElement(tag); e.textContent = t; out.push(e); return e; };
    while ((m = RE.exec(text))) {
      if (m.index > at) out.push(text.slice(at, m.index)); at = RE.lastIndex;
      if (m[1] || m[3]) { const live = keep.get(m[3] || `${m[1]}|${m[2]}`) || (m[1] === 'sun' && keep.get('sun|.')); live && !out.includes(live) ? out.push(live) : out.push(m[2] || ''); }
      else if (m[5] !== undefined) { const a = put('a', m[4]); if (/^(https?:|mailto:|#)/.test(m[5])) a.setAttribute('href', m[5]); }
      else if (m[6]) put('b', m[6]); else put('code', m[7]);
    }
    if (at < text.length) out.push(text.slice(at)); el.replaceChildren(...out); Site.stars(el);
  }

  /* ---- the editor ---- */
  const size = t => { t.style.height = '23.200px'; t.style.height = t.scrollHeight + 'px'; };
  function row(kind, text, el, after) {
    const r = { kind, el }, d = document.createElement('div'), i = document.createElement('i'), t = document.createElement('textarea'); d.className = 'ln' + (kind === 'text' && el && /^H/.test(el.tagName) ? ' h' : '');
    t.rows = 1; t.spellcheck = false; t.value = text; t.readOnly = kind === 'live' || kind === 'gap'; t.setAttribute('aria-label', 'Line'); d.append(i, t); r.d = d; r.t = t; t._row = r;
    const n = after ? rows.indexOf(after) + 1 : rows.length; rows.splice(n, 0, r); after ? after.d.after(d) : box.append(d); return r;
  }
  const number = () => rows.forEach((r, i) => { r.d.firstChild.textContent = i + 1; });
  function open() {
    rows = []; box.innerHTML = `<header><span>This is a real editor. Change a line and the page changes, for you only.</span><button type="button" class="tx" id="discard">Discard changes</button></header>`;
    row('gap', '---'); for (const k in conf) row('conf', `${k}: ${conf[k]()}`).key = k; row('gap', '---');
    $$('[data-b]', doc).forEach(el => {
      if (el.closest('[data-raw]') !== el && el.closest('[data-raw]')) return;
      if (el.id === 'tasks') { $$('li', el).forEach(li => row('live', `- [${li.classList.contains('done') ? 'x' : ' '}] ${li.children[1].textContent}`)); return row('gap', ''); }
      el.dataset.raw ? row('live', el.dataset.raw, el) : row('text', mark(el) + inline(el), el);
      if (!el.matches('.paper,.ex,li') || !el.nextElementSibling) row('gap', '');
    });
    number(); requestAnimationFrame(() => rows.forEach(r => size(r.t)));
    $('#discard').onclick = () => { location.hash = ''; location.reload(); };
  }
  function edited(r) { r.d.classList.add('mod'); if (r.el) r.el.dataset.b = 'you, just now'; edits++; Site.emit('edit', edits); }
  function sunCheck() {
    const gone = !$('#sun'); if (gone === !!Site.sunless) return; Site.sunless = gone;
    Site.setTheme(gone ? 'dark' : 'light'); Site.toast(gone ? 'You deleted the sun. It will be dark until you put it back.' : 'The sun is back.');
  }
  box.addEventListener('input', e => {
    const r = e.target._row; if (!r) return; size(r.t);
    if (r.kind === 'conf') {
      const m = r.t.value.match(/^\s*(\w+)\s*:\s*(\w+)/); if (!m || m[1] !== r.key) return; const v = m[2]; if (!HINT[r.key].split(', ').includes(v) || conf[r.key]() === v) return;
      if (r.key === 'sky') Site.setTheme(v === 'night' ? 'dark' : 'light'); if (r.key === 'stroke') $(`#strokes [data-s=${v}]`)?.click(); if (r.key === 'cursor') $('#staff [data-m=cap]').click(); if (r.key === 'gravity') Site.gravity[v === 'on' ? 'start' : 'stop']();
      return r.d.classList.add('mod');
    }
    if (!r.el) return; build(r.el, r.t.value.replace(/^\s*(#+|-)\s+/, '')); edited(r); sunCheck();
  });
  box.addEventListener('focusin', e => { const r = e.target._row; if (!r) return; if (r.kind === 'conf') Site.toast(`${r.key} can be ${HINT[r.key]}.`); if (r.el && innerWidth >= 1100) { const b = r.el.getBoundingClientRect(); if (b.top < 60 || b.bottom > innerHeight) r.el.scrollIntoView({ block: 'center', behavior: Site.calm.matches ? 'instant' : 'smooth' }); } });
  box.addEventListener('keydown', e => {
    const r = e.target._row; if (!r) return; const i = rows.indexOf(r), t = r.t;
    if (e.key === 'Enter') {
      e.preventDefault(); if (r.kind !== 'text') return;
      const head = t.value.slice(0, t.selectionStart), tail = t.value.slice(t.selectionEnd), li = r.el.tagName === 'LI', p = document.createElement(li ? 'li' : 'p'); p.dataset.b = 'you, just now'; r.el.after(p);
      t.value = head; build(r.el, head.replace(/^\s*(#+|-)\s+/, '')); const g = li ? r : row('gap', '', null, r), n = row('text', (li ? '- ' : '') + tail, p, g); build(p, tail); edited(r); edited(n); number(); size(t); size(n.t); n.t.focus(); n.t.setSelectionRange(li ? 2 : 0, li ? 2 : 0); sunCheck();
    } else if (e.key === 'Backspace' && r.kind === 'text' && !t.value) {
      e.preventDefault(); r.el.remove(); r.d.remove(); rows.splice(i, 1); const prev = rows.slice(0, i).reverse().find(x => !x.t.readOnly); if (prev) prev.t.focus(); number(); sunCheck();
    } else if ((e.key === 'ArrowUp' && t.selectionStart === 0) || (e.key === 'ArrowDown' && t.selectionStart === t.value.length)) { const to = rows[i + (e.key === 'ArrowUp' ? -1 : 1)]; if (to) { e.preventDefault(); to.t.focus(); } }
  });
  const sync = () => rows.forEach(r => { if (r.kind === 'conf' && document.activeElement !== r.t) r.t.value = `${r.key}: ${conf[r.key]()}`; });
  Site.on('theme', sync); Site.on('stroke', sync); Site.on('cap', sync); Site.on('gravity', sync);
  addEventListener('resize', () => { if (!box.hidden) rows.forEach(r => size(r.t)); });
  Site.on('view', v => { box.hidden = v !== 'code'; if (v === 'code') { open(); if (innerWidth >= 1100) box.focus(); } });
  Site.source = { open, get edits() { return edits; }, text() { if (!rows.length) open(); return rows.map(r => r.t.value).join('\n'); } };
})();
