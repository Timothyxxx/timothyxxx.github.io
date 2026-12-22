/* The agent in the README: one pair of hands, two brains.
   A brain turns a request into actions such as find_papers(query="robots"). The script below does it with rules.
   brain.js can swap in a small language model that runs in the visitor's browser. The hands are the same either way:
   a mouse that really clicks what is under it. The agent says FAIL when it doesn't know. */
(function () {
  const { $, $$, sleep, calm, papers, state, nameOf, esc, clamp } = Site;
  const me = $('#agent'), pal = $('#buddy'), log = $('#log'), form = $('#ask'), input = $('#task'), win = $('#window');
  let x = 0, y = 0, away = false, home = true, busy = false, stopped = false, zh = false, scrolls = 0;
  const Stop = Symbol('stop'), check = () => { if (stopped) throw Stop; };
  const put = () => { me.style.transform = `translate(${x}px,${y}px)`; me.style.opacity = pal.style.opacity = home && away ? 0 : 1; pal.style.transform = me.style.transform; };
  // The little person looks where it is going. While it works it walks, and its ring turns.
  const look = (dx, dy) => { const d = Math.hypot(dx, dy) || 1; pal.style.setProperty('--ex', (dx / d * 1.500).toFixed(1) + 'px'); pal.style.setProperty('--ey', (dy / d * 1.200).toFixed(1) + 'px'); };
  const work = on => { busy = Site.busy = on; pal.classList.toggle('busy', on); if (!on) look(0, 0); };
  // At home it waits beside the prompt, or under it on a phone, and it is out of sight when the prompt is.
  function rest() {
    const r = win.getBoundingClientRect(), side = innerWidth - r.right > 86; away = r.bottom < 110 || r.top > innerHeight - 110;
    x = side ? r.right + 14 : r.right - 66; y = Math.min(side ? r.bottom - 74 : r.bottom + 4, innerHeight - 78); put();
  }
  const L = (en, cn) => zh ? cn : en;

  function say(text, cls) { log.classList.add('talk'); const p = document.createElement('p'); p.className = cls || ''; p.textContent = text; log.append(p); while (log.children.length > 60) log.firstElementChild.remove(); log.scrollTop = log.scrollHeight; return p; }
  function clearChips() { $$('.try', log).forEach(e => e.remove()); }   // what was offered goes, what was said stays
  function act(code, note) { say(code, 'act'); Site.logAction(code, note, 'agent'); }
  async function think(t) { check(); say(t); Site.logAction('...', t, 'agent'); await sleep(calm.matches ? 120 : 420); check(); }

  async function move(tx, ty, size = 40) {
    home = false; const sx = x, sy = y, D = Math.hypot(tx - sx, ty - sy); if (D < 2) return; look(tx - sx, ty - sy);
    if (calm.matches) { x = tx; y = ty; put(); return; }
    const ms = clamp(170 + 135 * Math.log2(1 + D / size), 220, 950), bend = (Math.random() - .5) * D * .34, nx = -(ty - sy) / D, ny = (tx - sx) / D, t0 = performance.now();   // Fitts's law, more or less
    await new Promise(res => { (function f(t) { const k = clamp((t - t0) / ms, 0, 1), e = k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2, b = Math.sin(Math.PI * e) * bend; x = sx + (tx - sx) * e + nx * b; y = sy + (ty - sy) * e + ny * b; put(); k < 1 && !stopped ? requestAnimationFrame(f) : res(); })(t0); });
    check();
  }
  async function view(el, block = .42) {
    const r = el.getBoundingClientRect(); if (r.top > 90 && r.bottom < innerHeight - 70) return;
    const from = scrollY, to = clamp(from + r.top - (innerHeight - Math.min(r.height, innerHeight * .8)) * block, 0, document.documentElement.scrollHeight - innerHeight);
    act(`pyautogui.scroll(${Math.round(from - to)})`); scrolls++; const ms = calm.matches ? 0 : clamp(Math.abs(to - from) * .3, 450, 1300), t0 = performance.now(); home = false;
    await new Promise(res => { (function f(t) { const k = ms ? clamp((t - t0) / ms, 0, 1) : 1; scrollTo({ top: from + (to - from) * (k < .5 ? 4 * k ** 3 : 1 - (-2 * k + 2) ** 3 / 2), behavior: 'instant' }); k < 1 && !stopped ? requestAnimationFrame(f) : res(); })(t0); });
    check(); await sleep(120);
  }
  const mid = el => { const r = el.getBoundingClientRect(); return [r.left + Math.min(r.width / 2, 160), r.top + Math.min(r.height / 2, 60), Math.min(r.width, r.height)]; };
  async function press() { me.classList.add('down'); pal.classList.add('down'); await sleep(110); me.classList.remove('down'); pal.classList.remove('down'); check(); }
  async function click(el, fire = true) {
    const fold = !el.matches('summary') && el.closest('details:not([open])'); if (fold) await click($('summary', fold));   // folded away: open it first
    await view(el); let [a, b, s] = mid(el); const hit = document.elementFromPoint(a, b);
    if (!hit || !(el.contains(hit) || hit.contains(el))) { scrollBy({ top: el.getBoundingClientRect().top - innerHeight / 2, behavior: 'instant' }); [a, b, s] = mid(el); }   // something is in the way
    await move(a, b, s); el.classList.add('target'); setTimeout(() => el.classList.remove('target'), 1500); await press(); act(`pyautogui.click(${Math.round(a)}, ${Math.round(b)})`, nameOf(el).slice(0, 40)); if (fire) el.click(); await sleep(calm.matches ? 60 : 260); }
  async function hover(el) { await view(el); const [a, b, s] = mid(el); await move(a, b, s); el.classList.add('target'); setTimeout(() => el.classList.remove('target'), 3200); act(`pyautogui.moveTo(${Math.round(a)}, ${Math.round(b)})`, nameOf(el).slice(0, 40)); }
  async function type(el, text) {
    await click(el, false); el.focus({ preventScroll: true });
    if (el.value) { act('pyautogui.hotkey("ctrl", "a")'); el.value = ''; }
    act(`pyautogui.write("${text}")`); for (const ch of text) { el.value += ch; if (!calm.matches) await sleep(38); check(); } el.dispatchEvent(new Event('input', { bubbles: true })); await sleep(300);
  }
  const done = t => { say(t, 'end'); Site.logAction('DONE', t, 'agent'); };
  const fail = t => { say(t, 'end'); Site.logAction('FAIL', t, 'agent'); };

  /* ---- finding papers ---- */
  const N = Site.paperList.norm, people = [...new Set(papers.flatMap(p => p.authors.replace(/\*/g, '').split(', ')))].filter(a => /^\S+ .*\S$/.test(a) && !/Qwen|others|among|including/.test(a) && a !== 'Tianbao Xie').map(a => [a, N(a)]);
  const SYN = { robot: 'text2reward', robotic: 'text2reward', robotics: 'text2reward', reward: 'text2reward reward', arm: 'text2reward', sql: 'binder unifiedskg ic-dst', table: 'binder unifiedskg', database: 'unifiedskg binder spider2', desktop: 'osworld', computer: 'osworld computer', gui: 'gui osworld-g', grounding: 'grounding', click: 'grounding', pixel: 'grounding jedi', dialogue: 'dialogue', dialog: 'dialogue', chat: 'openagents dialogue', phone: 'mobile-env', mobile: 'mobile-env', plugin: 'openagents', game: 'cradle', mcp: 'mcp', tool: 'mcp openagents', long: 'osworld2 long-horizon', judge: 'osreward', training: 'cua-gym rlanything', multilingual: 'cross-lingual', multimodal: 'qwen3-vl qwen25-vl', vision: 'qwen3-vl qwen25-vl', 'data-analyst': 'spider2-v', analyst: 'spider2-v', browser: 'gui', spreadsheet: 'osworld', assistant: 'openagents', voice: 'spoken', speech: 'spoken', summary: 'survey', review: 'survey', rl: 'reward rlanything cua-gym', famous: 'osworld', cited: 'osworld', important: 'osworld', best: 'osworld', '机器人': 'text2reward', '奖励': 'text2reward', '数据库': 'unifiedskg binder', '表格': 'binder unifiedskg', '电脑': 'osworld', '代表作': 'osworld', '最有名': 'osworld', '对话': 'dialogue', '手机': 'mobile-env', '点击': 'grounding', '强化学习': 'reward rlanything' };
  const STOP = new Set('the a an of in on at to for and or with his her him he she did does do is are was were be which what where when who how paper papers find show me about please can you get tell work works written wrote write publication publications article tianbao xie this that it one some any all'.split(' '));
  function rank(q) {
    let toks = N(q).split(/[^a-z0-9\-.]+/).flatMap(t => t.includes('-') ? [t, ...t.split('-')] : [t]).filter(t => t && !STOP.has(t)); const extra = []; Object.keys(SYN).forEach(k => { if (/[a-z]/.test(k) ? toks.some(t => t === k || t === k + 's' || t === k + 'ing') : q.includes(k)) extra.push(...SYN[k].split(' ')); }); toks = toks.filter(t => !ASK.has(t));
    const all = [...toks.map(t => [t, 1]), ...extra.map(t => [t, 1.500])], docs = papers.map(p => p.id + ' ' + Site.paperList.hay[p.id]);
    return papers.map((p, i) => { let s = 0; all.forEach(([t, w]) => { const re = new RegExp('(^|[^a-z])' + t.replace(/[.\-]/g, '\\$&') + (t.length < 4 ? '(?![a-z])' : '')), has = d => re.test(d), df = docs.filter(has).length; if (df && has(docs[i])) s += w * Math.log(1 + papers.length / df) * (p.id === t ? 2.500 : N(p.title + ' ' + (p.short || '')).includes(t) ? 1.600 : 1); }); return [s, p]; }).filter(a => a[0] > 0).sort((a, b) => b[0] - a[0]);
  }
  /* ---- reading what people type: a typo is not a new word ---- */
  let vocab;
  const words = () => vocab || (vocab = new Set((papers.map(p => [p.title, p.tldr, p.authors, p.topics.join(' ')].join(' ')).join(' ') + ' ' + (Site.brain ? Site.brain.words : '') + ' evaluation benchmark research collaborate resume contact information scholar professor publications').toLowerCase().match(/[a-z]{4,}/g)));
  function apart(a, b, max) {   // edits between two words, swapped letters count once
    if (Math.abs(a.length - b.length) > max) return 9; let p2, p = Array.from({ length: b.length + 1 }, (_, i) => i);
    for (let i = 1; i <= a.length; i++) { const c = [i]; for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); } p2 = p; p = c; }
    return p[b.length];
  }
  const stem = w => w.replace(/(ings?|ed|e?s|ers?|e|d)$/, '');   // another form of a known word is not a typo either
  const fix = q => q.replace(/[A-Za-z]{5,}/g, t => {
    const w = t.toLowerCase(); if (words().has(w) || Site.known.has(w)) return t; const max = w.length >= 8 ? 2 : 1; let best = null, d0 = max + 1;
    for (const v of words()) if (v[0] === w[0]) { const d = apart(w, v, max); if (d < d0) { d0 = d; best = v; } } return best && (stem(w) === w || stem(best) !== stem(w)) ? best : t;
  });
  // What is left of a request once the asking is taken away.
  const ASK = new Set('something anything about there have has had look looking search want need see pls please related regarding topic topics thing things stuff list give got us we i im my your our good most best famous research study studies project projects he hes his did done kind type using use used now then please also just really very so but if tell us'.split(' '));
  const topicOf = q => (/[\u4e00-\u9fff]/.test(q) ? q.replace(/有没有|有关于|关于|有关|论文|文章|找一下|找|那篇|这篇|哪些|哪篇|什么|是啥|给我|看看|研究|天宝|他|的|吗|呢|写|做|有|篇|想|我|要|看/g, ' ') : N(q).split(/[^a-z0-9\-.+]+/).filter(t => t && !STOP.has(t) && !ASK.has(t)).join(' ')).trim();

  /* ---- offering a choice, and understanding the answer ---- */
  let pending = null;
  function offer(items) {
    pending = items; const z = zh, p = document.createElement('p'); p.className = 'try opts';
    items.forEach(([label, fn], i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = `${i + 1}. ${label}`; b.addEventListener('click', () => { pending = null; drive(() => { zh = z; say(label, 'you'); return fn(); }); }); p.append(b); });
    log.append(p); log.scrollTop = log.scrollHeight;
  }
  const ORD = [['1', '1st', 'one', 'first', '一', '第一'], ['2', '2nd', 'two', 'second', '二', '第二'], ['3', '3rd', 'three', 'third', '三', '第三'], ['4', '4th', 'four', 'fourth', '四', '第四']];
  function choose(q) {
    const t = q.toLowerCase().replace(/^\s*no\.?\s*(?=\d)/, '').replace(/[.!?。！？,，#)]/g, ' ').replace(/个|项|条|选|吧|我要|那/g, ' ').split(/\s+/).filter(x => x && !/^(the|option|choice|number|please|pls|pick|go|with|i|want|that|choose|take)$/.test(x)); if (!t.length || t.length > 3) return null;
    const isOrd = x => ORD.some(o => o.includes(x)) || /^(last|最后)$/.test(x), bare = t.every(isOrd) || t.length === 1, at0 = t.every(isOrd);
    if (!pending) return bare && at0 ? 'none' : bare && /^(no|nope|yes|yeah|yep|sure|不|不是|是|对|行)$/.test(t[0]) ? 'idle' : null;
    if (/^(no|nope|neither|none|不|不是|都不是|不要)$/.test(t[0])) return 'no'; if (/^(yes|yeah|yep|sure|ok|okay|好|好的|行|可以|对|是)$/.test(t[0])) return pending.length > 1 ? 'which' : pending[0]; if (/^(last|最后)$/.test(t[0])) return pending[pending.length - 1];
    const at = x => ORD.findIndex(o => o.includes(x)), i = Math.max(...t.filter(x => x !== 'one').map(at)), k = i >= 0 ? i : t.every(x => x === 'one') ? 0 : -1; if (k >= 0) return pending[k] || (bare ? 'range' : null);
    const w = t.join(' '); return w.length > 3 ? pending.find(([l]) => l.toLowerCase().includes(w)) || null : null;
  }
  const box = $('#q');
  async function filterPapers(text, first) {
    if (!text && !first && $('#chips [aria-pressed=true]').dataset.topic !== 'all') await click($('#chips [data-topic=all]'));
    if (first) await click($('#chips [data-topic=first]'));
    if (text) await type(box, text); else if (box.value) { box.value = ''; Site.paperList.apply(); }
    const n = state.visible.length, names = state.visible.slice(0, 3).map(i => { const p = Site.paperList.by[i]; return p.short || p.title.split(':')[0]; }).join(', ');
    if (n) await hover($('#p-' + state.visible[0] + ' h4 button'));
    return n ? done(L(`${n} ${n === 1 ? 'paper' : 'papers'}: ${names}${n > 3 ? ' and more' : ''}.`, `找到 ${n} 篇：${names}${n > 3 ? ' 等' : ''}。`)) : fail(L('Nothing in the list matches that.', '列表里没有符合的论文。'));
  }
  async function openPaper(p) {
    const key = p.short ? p.short.split(' ')[0] : p.title.split(':')[0].split(' ').slice(0, 3).join(' ');
    await think(L(`That sounds like ${p.short || p.title.split(':')[0]}.`, `应该是 ${p.short || p.title.split(':')[0]}。`));
    await type(box, key); const b = $('#p-' + p.id + ' h4 button'); if (b.getAttribute('aria-expanded') !== 'true') await click(b); else await hover(b);
    done(`${p.short || p.title.split(':')[0]}, ${p.venue}. ${p.tldr}`);
  }

  /* ---- actions: the only things the agent can do, whichever brain is asking ---- */
  const nice = p => p.short || p.title.split(':')[0];
  const SHOW = {
    advisors: () => hover($('#phd a[href*=taoyds]')).then(() => done(L('Tao Yu, Lingpeng Kong and Ben Kao, at HKU.', '香港大学的 Tao Yu、Lingpeng Kong 和 Ben Kao。'))),
    internships: () => hover($('#c-work')).then(() => done(L('Salesforce Research in Singapore, then the Qwen team at Alibaba.', '先是新加坡的 Salesforce Research，后来是阿里巴巴的 Qwen 团队。'))),
    awards: () => hover($('#c-award')).then(() => done(L('AI25 in 2025, the Hong Kong PhD Fellowship, and a few before them.', '2025 年的 AI25、香港博士研究生奖学金，还有之前的几项。'))),
    education: () => hover($('#c-edu')).then(() => done(L('PhD at the University of Hong Kong, after Harbin Institute of Technology.', '本科哈工大，博士在香港大学。'))),
    reading_lists: () => hover($('#c-lists')).then(() => done(L('Here.', '在这里。'))),
    friend: () => hover($('.photo figcaption a')).then(() => done(L('Fuxuan Wei, his good friend. They wrote GL-GIN together, and that is the two of them in the photo.', '他的好朋友 Fuxuan Wei。两人一起写了 GL-GIN，照片里就是他们俩。'))),
    about: () => hover($('.lead')).then(() => done(L('He builds the places where agents learn to use computers.', '他搭建让 agent 学会用电脑的环境。'))),
    tasks: () => hover($('#tasks')).then(() => done(L('Eight tasks. Your turn.', '八个任务，轮到你了。'))),
    links: q => hover($$('.social a').find(e => N(q).includes(N(e.textContent.split(' ').pop()))) || $('.social a')).then(() => done(L("Here is the link. I'll leave the pressing to you.", '链接在这里，点不点由你。')))
  };
  const ACTIONS = {
    async find_papers({ query = '' }) {
      const n = N(query), who = people.find(p => n.includes(p[1])) || people.find(p => { const l = p[1].split(' ').pop(); return l.length > 3 && new RegExp('\\b' + l + '\\b').test(n); });
      const venue = (n.match(/neurips|iclr|icml|emnlp|colm|ijcai|\bacl\b/) || [])[0], year = (n.match(/\b20[12]\d\b/) || [])[0], first = /first.author|lead author|一作|第一作者/.test(n);
      if (who) { await think(L(`Searching the list for ${who[0]}.`, `按 ${who[0]} 搜一下。`)); return filterPapers([who[0], venue, year].filter(Boolean).join(' ')); }
      if (/\b(new|newest|latest|recent)\b|最新|最近/.test(n)) return openPaper(papers[0]);
      const plain = query.replace(/\b20[12]\d\b|neurips|iclr|icml|emnlp|colm|ijcai|\bacl\b/gi, ' '), topic = topicOf(plain); let r = rank(plain);
      if (venue || first || (year && (!r.length || !topic))) { await think(L('I can filter for that.', '筛选一下就有。')); return filterPapers([venue && venue.toUpperCase().replace('NEURIPS', 'NeurIPS'), year].filter(Boolean).join(' '), first); }
      // Words first. With the model on, meaning gets a vote too, unless the request is simply a paper's name.
      const named = r.length && [r[0][1].id, N(r[0][1].short || ''), N(nice(r[0][1]))].includes(topic), seen = r.length > 0;
      const m = !named && topic && Site.brain && Site.brain.on ? await Site.brain.papers(topic, Object.fromEntries(r.map(([s, p]) => [p.id, s]))) : null; check();
      if (m && seen) r = m.filter(x => x[1] > .02).map(([p, s]) => [s, p]);
      if (seen) { await openPaper(r[0][1]); const near = r.slice(1, 3).filter(x => x[0] > r[0][0] * (m ? .15 : .62)); if (near.length) offer(near.map(([, p]) => [L('Also ', '还有 ') + nice(p), () => openPaper(p)])); return; }
      if (!topic) return filterPapers('');
      if (m && m[0][1] > .5) { say(L(`No paper uses those words. By meaning, ${nice(m[0][0])} is closest.`, `没有论文直接用这个词。按意思看，最接近的是 ${nice(m[0][0])}。`), 'soft'); return openPaper(m[0][0]); }
      done(L(`No paper here mentions “${topic}”.${m ? ' These are the closest.' : ''}`, `没有论文提到“${topic}”。${m ? '这几篇最接近。' : ''}`));
      offer([...(m || []).slice(0, 3).map(([p]) => [nice(p), () => openPaper(p)]), [L('Show all his papers', '看全部论文'), () => filterPapers('')]]);
    },
    async cv() {
      await hover($('#changelog')); done(L('There is no CV to download here. The Changelog is the short version, and he can send you the full one.', '这里没有可下载的简历。更新日志就是简版，完整的可以找他要。'));
      offer([[L('Copy his email address', '复制他的邮箱'), () => ACTIONS.copy_email()], [L('Show all his papers', '看全部论文'), () => filterPapers('')]]);
    },
    async help() {
      await press(); done(L('I can find a paper by topic, person, venue or year, copy his email, show where he studied and worked, and operate anything on this page. For example:', '我能按主题、合作者、会议或年份找论文，复制他的邮箱，指给你看他在哪读书和工作，也能操作这个页面上的任何东西。比如：'));
      offer([[L('Find his paper on robots', '找他做机器人的论文'), () => ACTIONS.find_papers({ query: L('robots', '机器人') })], [L('Copy his email address', '复制他的邮箱'), () => ACTIONS.copy_email()], [L('Turn off the sun', '把太阳关掉'), () => ACTIONS.set_sky({ mode: 'night' })], [L('Show me the eight tests', '看看那八道题'), () => SHOW.tasks()]]);
    },
    async set_sky({ mode }) {
      const dark = Site.root.dataset.theme === 'dark';
      if (dark && mode === 'night') return done(L('It is already night.', '已经是晚上了。')); if (!dark && mode === 'day') return done(L('It is already day.', '现在就是白天。'));
      if (!$('#sun')) return done(L('Somebody deleted the sun. It is in the source, under Code.', '有人把太阳删了。去 Code 里把它写回来。'));
      await think(L('One of these full stops is the sun.', '这里有一个句号其实是太阳。')); await click($('#sun')); done(Site.root.dataset.theme === 'dark' ? L('It is night now. Ask again to bring the sun back.', '天黑了。再说一次就天亮。') : L('Good morning.', '早上好。'));
    },
    async copy_email() { await think(L('His address is near the end.', '邮箱在文末。')); await click($('.mail .copy')); done(L('tianbaoxiexxx@gmail.com. I pressed Copy for you.', 'tianbaoxiexxx@gmail.com，已经帮你按了复制。')); },
    async swim({ stroke }) { await click($(`#strokes [data-s=${/^(butterfly|backstroke|breaststroke|freestyle)$/.test(stroke) ? stroke : 'butterfly'}]`)); done(L('He used to do all four. Now he teaches.', '他以前四种泳姿都会。现在他教别人。')); },
    point_at_photo: () => point(true),
    async move_cube() { await think(L('I need a reward for this.', '先写个奖励函数。')); await click($('#r-tasks [data-r=ring]')); done(L('The reward is set. Now the arm works it out.', '奖励写好了，剩下交给机械臂。')); },
    async see_page_as({ view: v }) { const t = v === 'tree'; await click($(t ? '[data-view=tree]' : '[data-view=marks]')); done(t ? L('Press Esc to go back.', '按 Esc 返回。') : L('This is what I look at. Press Esc to go back.', '我平时看到的就是这样。按 Esc 返回。')); },
    show: ({ what }, q) => (SHOW[what] || SHOW.about)(q),
    async praise() { $('#staff').classList.add('seen'); await click($(`#staff [data-m=${zh ? 'kua' : 'praise'}]`)); },
    async say({ text }) { await press(); done(text || L('Hello. Give me something to do.', '你好，给我点事做吧。')); },
    async give_up({ script, why }, q = '') {
      await think(L('Looking for that on the page.', '在页面上找一下。')); const t = topicOf(q), about = !why && t && t.split(' ').length < 4 ? t : '';
      done(why === 'private' ? L("That is his to tell, and it isn't on this page.", '这得他自己说，页面上没有。') : why === 'contact' ? L('That one is not on this page. Email is the way to reach him.', '页面上没有这个。找他请用邮箱。')
        : about ? L(`I found nothing here about “${about}”. These I can do:`, `这个页面上没有“${about}”。这些我会：`) : script ? L("I didn't get that. I only have a small script to think with. These I can do:", '没听懂，我只有一小段脚本。这些我会：') : L("That isn't on this page, and I only know this page. These I can do:", '这个页面上没有，而我只认识这个页面。这些我会：'));
      offer([[L('Copy his email address', '复制他的邮箱'), () => ACTIONS.copy_email()], [L('Show all his papers', '看全部论文'), () => filterPapers('')], [L('What else can you do?', '你还会什么？'), () => ACTIONS.help()]]);
    }
  };

  /* ---- the first brain: keyword rules. Same input, same output, no surprises ---- */
  const RULES = [
    [/praise|compliment|something nice|夸/i, 'praise'],
    [/\b(cv|c\.v\.|curriculum vitae|r[eé]sum[eé])\b|简历|履历/i, 'cv'],
    [/\b(fax|phone|whatsapp|instagram|wechat|facebook|call him)\b|传真|微信|电话|手机号/i, 'give_up', () => ({ why: 'contact' })],
    [/\b(salary|earns?|married|wife|girlfriend|boyfriend|is he single|kids?|children|how old|age|birthday|religion|home address|job market)\b|工资|收入|女朋友|男朋友|结婚|多大|几岁|年龄|生日/i, 'give_up', () => ({ why: 'private' })],
    [/\b(buy|order|book a|weather|stocks?|bitcoin|pizza|flight)\b|外卖|股票|天气|机票/i, 'give_up'],
    [/what (can|could) (you|i)|what (are|do) you (able|do)|\bhelp\b|how (do|can) i (use|do|start|play)|how does (this|it|the page)|(i'?m|am) (lost|stuck)|你(都)?(会|能)(干|做)|能做(什么|些)|怎么用|帮助|有什么功能/i, 'help'],
    [/\b(best|famous|cited|important|top)\b.*\b(papers?|works?|publications?)\b|\b(all|list)\b.*\bpapers?\b|^publications?$|代表作/i, 'find_papers', q => ({ query: q })],
    [/\b(something|anything|stuff|papers?|articles?|publications?) (about|on|for|related to)\b(?!.*\b(him|tianbao|you)\b)|有(没有)?关于/i, 'find_papers', q => ({ query: q })],
    [/\b(sun|sunrise|night|dark|darker|bright|brighter|moon|daytime|daylight|make it day|^day( mode| time)?( please| now)?[.!]?$|light mode|lights?)\b|太阳|夜|黑|天亮|白天|关灯|开灯|太亮|太暗/i, 'set_sky', q => ({ mode: /too (dark|dim)|can'?t see|brighter|太暗|太黑|看不清/i.test(q) ? 'day' : /too bright|hurt|darker|太亮|刺眼/i.test(q) ? 'night' : /\bday|turn .*\bon\b|lights? (back )?on|light mode|sunrise|白天|天亮|开灯/i.test(q) ? 'day' : /night|dark|moon|turn off|夜|黑|关灯/i.test(q) ? 'night' : undefined })],
    [/\b(e-?mails?|contacts?|reach (him|out|tianbao)|get in touch|get hold of|message him|write to|collaborat\w*|work with (him|tianbao|you)|hir(e|es|ing)|join his)\b|邮箱|邮件|联系|合作|招(人|实习|生)/i, 'copy_email'],
    [/swim|stroke|lake|butterfly|游泳|蝶泳|仰泳|蛙泳|自由泳/i, 'swim', q => ({ stroke: /back|仰/i.test(q) ? 'backstroke' : /breast|蛙/i.test(q) ? 'breaststroke' : /free|自由/i.test(q) ? 'freestyle' : 'butterfly' })],
    [/red cap|photo|picture|glasses|glove|照片|帽子|合影/i, 'point_at_photo'],
    [/\b(let me|want to|something to|can i) play\b|\bbored\b|好玩的|无聊/i, 'show', () => ({ what: 'tasks' })],
    [/\b(ring|cube|robot arm)\b|机械臂|方块/i, 'move_cube'],
    [/\bmarks?\b|set.of.mark|标记/i, 'see_page_as', () => ({ view: 'marks' })],
    [/accessib|\btree\b|无障碍树/i, 'see_page_as', () => ({ view: 'tree' })],
    [/\bis he an? |^what is he\b/i, 'show', () => ({ what: 'about' })],
    [/advis|supervis|professor|mentor|taught|teacher|导师|老师/i, 'show', () => ({ what: 'advisors' })],
    [/intern|worked (at|for)|\bjobs?\b|compan(y|ies)|salesforce|alibaba|实习|公司|工作经历/i, 'show', () => ({ what: 'internships' })],
    [/award|hono(u)?rs?|fellowship|scholarship|prize|奖/i, 'show', () => ({ what: 'awards' })],
    [/\b(what|which) (does|do|is) (he|tianbao) (do|work|study|research|working)|\bis he an?\b|where('s| is) he from|他是(做|干)什么/i, 'show', () => ({ what: 'about' })],
    [/\bhku\b|hong kong|harbin|哈工大|港大|educat|degree|stud(y|ied)|universit|undergrad|school|学校|本科|学历|毕业|哪里读/i, 'show', () => ({ what: 'education' })],
    [/reading list|review(er|ing)|阅读|审稿/i, 'show', () => ({ what: 'reading_lists' })],
    [/scholar|citation|github|twitter|linkedin|引用/i, 'show', () => ({ what: 'links' })]
  ];
  const LATE = [
    [/^(please )?(say )?(hi|hello|hey|yo)\b|how are you|你好|嗨|打个?招呼/i, 'say'],
    [/\b(new|news|latest|recent|recently|lately|now)\b|最新|最近|近况/i, 'find_papers', () => ({ query: 'latest' })],
    [/\b(who|about|bio|himself|introduce|intro)\b|是谁|介绍|他是/i, 'show', () => ({ what: 'about' })],
    [/\b(test|tasks?|benchmark|play|game|try|fun)\b|好玩|玩|测试|任务/i, 'show', () => ({ what: 'tasks' })]
  ];
  const CHAT = /^(please )?(say )?(hi+|hello|hey+|yo|ok(ay)?|lol|haha\w*|thanks?|thank you|thx|cool|nice|great|good (morning|evening|afternoon|night)|bye+|gm|gn)\b[^?]{0,18}$|^are you\b|^who (made|are|built) you|^(你好|嗨|谢谢|多谢|再见|晚安|早上好|哈+)/i;
  function script(q) {
    if (CHAT.test(q.trim())) return [['say', {}]];
    const n = N(q), hit = R => { const r = R.find(x => x[0].test(q)); return r && [r[1], r[2] ? r[2](q) : {}]; };
    if (/fuxuan|\bfriends?\b|朋友|好友|合照里|旁边/i.test(q) && !/paper|论文/i.test(q)) return [['show', { what: 'friend' }]];
    if (people.some(p => n.includes(p[1])) || ((/\bwith\b|\bby\b|和|与|跟/.test(q) || n.trim().split(/\s+/).length < 3) && people.some(p => { const l = p[1].split(' ').pop(); return l.length > 3 && new RegExp('\\b' + l + '\\b').test(n); }))) return [['find_papers', { query: q }]];
    const r = hit(RULES); if (r) return [r];
    const top = rank(q), wants = /paper|论文|publication|publish/.test(n);
    if (/neurips|iclr|icml|emnlp|colm|ijcai|\bacl\b|first.author|lead author|一作|第一作者/.test(n) || wants || (top.length && top[0][0] > 2.600)) return [['find_papers', { query: q }]];
    return [hit(LATE) || ['give_up', { script: true }]];
  }

  async function run(q) {
    if (busy) { stopped = true; return; }
    work(true); stopped = false; zh = /[\u4e00-\u9fff]/.test(q); clearChips();
    say(q, 'you'); if (home) rest(); $('#run').textContent = 'Stop';
    try {
      const pick = choose(q), held = pending; pending = null;
      if (pick === 'none') return done(L('There is nothing to pick from right now. Ask me for something first.', '现在没有选项可选，先跟我说你想要什么吧。'));
      if (pick === 'idle') return done(L('All right. What would you like to do?', '好。你想做什么？'));
      if (pick === 'which') { say(L('Which one? A number will do.', '哪一个？回我数字就行。')); return offer(held); }
      if (pick === 'range') { say(L(`I only offered ${held.length}.`, `我只给了 ${held.length} 个选项。`)); return offer(held); }
      if (pick === 'no') return done(L('All right. Say it another way, or ask me what I can do.', '好的。换个说法，或者问问我会什么。')); if (pick) return void await pick[1]();
      const fixed = fix(q); if (fixed !== q) { say(L(`Reading that as “${fixed}”.`, `我当你说的是“${fixed}”。`), 'soft'); q = fixed; }
      const steps = q.split(/\s*(?:[,;]?\s*\band then\b|[,;]?\s*\bthen\b|,\s*and\b|[;；]|，?然后|，?接着)\s*/i).filter(x => x.trim()).slice(0, 4);
      for (const step of steps) {
        let call;
        if (Site.brain && Site.brain.on) {
          const wait = say(L('Weighing it up.', '掂量一下。'), 'soft'), r = await Site.brain.ask(step); wait.remove(); check();
          say(r.top.slice(0, 3).filter((x, i) => !i || x[1] >= .01).map(([k, p]) => `${k} ${Math.round(p * 100)}%`).join(', ') + `. ${(r.ms / 1000).toFixed(1)} s.`, 'soft');
          if (r.top[0][1] < .5 && !Site.brain.hintOf(step)) {
            const t = topicOf(step), opts = []; if (t) opts.push([L(`Search his papers for “${t}”`, `在论文里找“${t}”`), () => ACTIONS.find_papers({ query: t })]);
            for (const [want, c, k] of r.want) if (opts.length < 3 && k !== 'find_papers') opts.push([want[0].toUpperCase() + want.slice(1), () => ACTIONS[c[0]](c[1], step)]);
            done(L("I'm not sure. Which one do you want? A number will do.", '我拿不准，你想要哪个？回我数字就行。')); return offer(opts);
          }
          call = r.call;
        } else call = script(step)[0];
        await ACTIONS[call[0]](call[1], step); check();
      }
    } catch (e) { if (e !== Stop) { fail(L('Something broke. Try again.', '出了点问题，再试一次。')); console.error(e); } else fail(L('You took the mouse back.', '你把鼠标拿回去了。')); }
    finally { work(false); stopped = false; $('#run').textContent = 'Run'; const y0 = scrollY; const go = () => { if (!busy && Math.abs(scrollY - y0) > 40) { removeEventListener('scroll', go); home = true; rest(); } }; addEventListener('scroll', go, { passive: true }); }
  }
  async function point(inner) {
    const go = async () => {
      const P = Site.pointing, t = P.cur(); if (inner && t.none) P.set(0); const c = P.cur(); await view(P.el, .3); await think(L(`Instruction: ${c.say.toLowerCase()}.`, `指令：${c.say}`));
      if (c.none) { await click($('#g-none')); return done(L(c.none, c.none)); }
      const r = P.el.getBoundingClientRect(), g = () => (Math.random() + Math.random() + Math.random() - 1.500), px = (c.b[0] + c.b[2]) / 2 + g() * 26, py = (c.b[1] + c.b[3]) / 2 + g() * 26, a = r.left + px / 1225 * r.width, b = r.top + py / 908 * r.height;
      await move(a, b, 20); await press(); act(`pyautogui.click(${Math.round(a)}, ${Math.round(b)})`, c.n); P.at(px, py, 'The agent'); done(L(state.shot.hit ? 'Got it.' : 'Close. My hands shake a little.', state.shot.hit ? '点中了。' : '差一点，手抖。'));
    };
    if (inner) return go(); if (busy) return; work(true); stopped = false; zh = false; clearChips(); if (home) rest();
    try { await go(); } catch (e) { if (e !== Stop) throw e; } finally { work(false); }
  }
  new ResizeObserver(() => { if (home && !busy) rest(); }).observe(win);   // the prompt grows as it talks
  form.addEventListener('submit', e => { e.preventDefault(); const q = input.value.trim(); if (busy) { stopped = true; return; } if (!q) { input.focus(); Site.toast('Type a task first, or pick one above.'); return; } input.value = ''; if (Site.shell && Site.shell(q)) return; if (matchMedia('(hover:none)').matches) input.blur(); run(q); });
  log.addEventListener('click', e => { const b = e.target.closest('[data-task]'); if (b) run(b.dataset.task); });
  // Any real input from the visitor takes the mouse back.
  ['pointerdown', 'wheel', 'touchstart'].forEach(k => addEventListener(k, e => { if (busy && e.isTrusted && !(e.target.closest && e.target.closest('#run'))) stopped = true; }, { passive: true, capture: true }));
  addEventListener('keydown', e => { if (busy && e.isTrusted) stopped = true; }, true);
  addEventListener('scroll', () => { if (home) rest(); }, { passive: true }); addEventListener('resize', () => { if (home) rest(); }); addEventListener('load', () => { if (home) rest(); }); rest();
  // Presses something that is fixed to the screen, without scrolling to it.
  async function tap(el) { const [a, b, s] = mid(el); await move(a, b, s); await press(); act(`pyautogui.click(${Math.round(a)}, ${Math.round(b)})`, nameOf(el).slice(0, 40)); el.click(); }
  // Hands the mouse to fn. Resolves to false if the visitor took it back.
  async function drive(fn) {
    if (busy) return false; work(true); stopped = false; zh = false; clearChips(); if (home) rest();
    try { await fn({ click, type, think, tap, hover, move, press, act, view, wait: async ms => { await sleep(ms); check(); } }); return true; }
    catch (e) { if (e !== Stop) throw e; return false; } finally { work(false); stopped = false; }
  }
  Site.agent = { run, script, fix, topicOf, choose, offer, actions: Object.keys(ACTIONS), show: Object.keys(SHOW), line: say, chips: clearChips, drive, home() { home = true; rest(); }, say: t => say(t, 'end'), nod: async () => { if (!busy) for (let i = 0; i < 2; i++) { pal.classList.add('down'); await sleep(140); pal.classList.remove('down'); await sleep(140); } }, point: () => point(false), rank, get busy() { return busy; } };
})();
