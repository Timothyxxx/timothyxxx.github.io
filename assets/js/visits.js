/* Visitor counter. Runs only on the real site, adds one per browser per day, sends no cookies and no referrer.
   Abacus (https://github.com/JasonLovesDoggo/abacus) keeps two numbers: visitors, and those who say they are robots. */
(function () {
  const { $ } = Site, HOST = 'timothyxxx.github.io', API = 'https://abacus.jasoncameron.dev/', DAY = 864e5, out = $('#visits');
  if (location.hostname !== HOST || !out) return;
  const seen = k => { try { return Date.now() - (+localStorage.getItem('counted-' + k) || 0) < DAY; } catch (_) { return false; } };
  const mark = k => { try { localStorage.setItem('counted-' + k, Date.now()); } catch (_) { /* private mode: counted again next time */ } };
  async function call(verb, key) {
    const r = await fetch(`${API}${verb}/${HOST}/${key}`, { credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store' });
    if (r.status === 404) return 0; if (!r.ok) throw new Error('counter ' + r.status); return +(await r.json()).value || 0;
  }
  let people = 0, robots = 0, mine = false; const n = x => x.toLocaleString('en-US');
  function show() {
    if (!people) return; out.hidden = false; const b = $('#bd-visits'); b.hidden = false; $('b', b).textContent = n(people);
    out.textContent = (mine ? `You are visitor number ${n(people)}.` : `${n(people)} ${people === 1 ? 'visitor' : 'visitors'} so far.`) + (robots ? `${mine ? ' So far, ' : ' '}${n(robots)} ${mine ? '' : 'of them '}${robots === 1 ? 'says it is a robot' : 'say they are robots'}.` : '');
  }
  async function robot() { if (seen('robots')) return; mark('robots'); robots = await call('hit', 'robots'); show(); }
  (async () => {
    mine = !seen('visitors'); if (mine) mark('visitors');
    [people, robots] = await Promise.all([call(mine ? 'hit' : 'get', 'visitors'), call('get', 'robots').catch(() => 0)]); show();
    if (navigator.webdriver) await robot();
  })().catch(() => { /* the counter is down: the line stays hidden */ });
  Site.on('robot', on => { if (on) robot().catch(() => { }); });
})();
