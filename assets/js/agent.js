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
  function clearChips() { $$('.try', log).forEach(e => e.remove()); }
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
  const SYN = { robot: 'text2reward', robotic: 'text2reward', robotics: 'text2reward', reward: 'text2reward reward', arm: 'text2reward', sql: 'binder unifiedskg ic-dst', table: 'binder unifiedskg', database: 'unifiedskg binder spider2', desktop: 'osworld', computer: 'osworld computer', gui: 'gui osworld-g', grounding: 'grounding', click: 'grounding', pixel: 'grounding jedi', dialogue: 'dialogue', dialog: 'dialogue', chat: 'openagents dialogue', phone: 'mobile-env', mobile: 'mobile-env', plugin: 'openagents', game: 'cradle', mcp: 'mcp', tool: 'mcp openagents', long: 'osworld2 long-horizon', judge: 'osreward', training: 'cua-gym rlanything', rl: 'reward rlanything cua-gym', famous: 'osworld', cited: 'osworld', important: 'osworld', best: 'osworld', '机器人': 'text2reward', '奖励': 'text2reward', '数据库': 'unifiedskg binder', '表格': 'binder unifiedskg', '电脑': 'osworld', '代表作': 'osworld', '最有名': 'osworld', '对话': 'dialogue', '手机': 'mobile-env', '点击': 'grounding', '强化学习': 'reward rlanything' };
  const STOP = new Set('the a an of in on at to for and or with his her him he she did does do is are was were be which what where when who how paper papers find show me about please can you get tell work works written wrote write publication publications article tianbao xie this that it one some any all'.split(' '));
  function rank(q) {
    let toks = N(q).split(/[^a-z0-9\-.]+/).filter(t => t && !STOP.has(t)); const extra = []; Object.keys(SYN).forEach(k => { if (/[a-z]/.test(k) ? toks.some(t => t === k || t === k + 's') : q.includes(k)) extra.push(...SYN[k].split(' ')); });
    const all = [...toks.map(t => [t, 1]), ...extra.map(t => [t, 1.500])], docs = papers.map(p => p.id + ' ' + Site.paperList.hay[p.id]);
    return papers.map((p, i) => { let s = 0; all.forEach(([t, w]) => { const df = docs.filter(d => d.includes(t)).length; if (df && docs[i].includes(t)) s += w * Math.log(1 + papers.length / df) * (p.id === t ? 2.500 : N(p.title + ' ' + (p.short || '')).includes(t) ? 1.600 : 1); }); return [s, p]; }).filter(a => a[0] > 0).sort((a, b) => b[0] - a[0]);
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
      if (/\b(new|latest|recent)\b|最新|最近/.test(n)) return openPaper(papers[0]);
      const r = rank(query.replace(/\b20[12]\d\b|neurips|iclr|icml|emnlp|colm|ijcai|acl/gi, ' '));
      const topic = n.replace(/\b(20[12]\d|papers?|publications?|published|publish|write|wrote|from|in|of|did|he|his|him|the|show|find|me|all|what|which|any|works?|tianbao|year)\b|论文|年|的|找|看|他|发表|了|哪些|什么|一下/g, '').trim();
      if (venue || first || (year && (!r.length || !topic))) { await think(L('I can filter for that.', '筛选一下就有。')); return filterPapers([venue && venue.toUpperCase().replace('NEURIPS', 'NeurIPS'), year].filter(Boolean).join(' '), first); }
      if (r.length) return openPaper(r[0][1]);
      return !query.trim() || /paper|论文|publication|work/.test(n) ? filterPapers('') : filterPapers(query);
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
    async give_up({ script }) {
      await think(L('Looking for that on the page.', '在页面上找一下。'));
      fail(script ? L("FAIL. I'm a small script. Try a paper, a co-author, a year, or how to contact him. Or type install brain, and I get a language model.", 'FAIL。我只是一小段脚本。可以问我论文、合作者、年份或联系方式，也可以输入 install brain，给我换个语言模型。')
        : L("FAIL. That isn't on this page, and I only know this page.", 'FAIL。这个页面上没有，而我只认识这个页面。'));
    }
  };

  /* ---- the first brain: keyword rules. Same input, same output, no surprises ---- */
  const RULES = [
    [/praise|compliment|something nice|夸/i, 'praise'],
    [/\b(fax|cv|résumé|resume|phone number|instagram|wechat|facebook|buy|order|book|call him|send|salary|married|girlfriend)\b|简历|传真|微信|电话号码|买|工资|女朋友/i, 'give_up'],
    [/\b(sun|sunrise|night|dark|moon|day|daytime|daylight|light mode|turn (on|off) the light)\b|太阳|夜|黑|天亮|白天|关灯|开灯/i, 'set_sky', q => ({ mode: /\bday|turn on|light mode|sunrise|白天|天亮|开灯/i.test(q) ? 'day' : /night|dark|moon|turn off|夜|黑|关灯/i.test(q) ? 'night' : undefined })],
    [/\b(e-?mail|contact|reach him|get in touch|message him|write to)\b|邮箱|邮件|联系/i, 'copy_email'],
    [/swim|stroke|lake|butterfly|游泳|蝶泳|仰泳|蛙泳|自由泳/i, 'swim', q => ({ stroke: /back|仰/i.test(q) ? 'backstroke' : /breast|蛙/i.test(q) ? 'breaststroke' : /free|自由/i.test(q) ? 'freestyle' : 'butterfly' })],
    [/red cap|photo|picture|glasses|glove|照片|帽子|合影/i, 'point_at_photo'],
    [/\b(ring|cube|robot arm)\b|机械臂|方块/i, 'move_cube'],
    [/\bmarks?\b|set.of.mark|标记/i, 'see_page_as', () => ({ view: 'marks' })],
    [/accessib|\btree\b|无障碍树/i, 'see_page_as', () => ({ view: 'tree' })],
    [/advis|supervis|professor|导师/i, 'show', () => ({ what: 'advisors' })],
    [/intern|worked (at|for)|\bjobs?\b|compan(y|ies)|salesforce|alibaba|实习|公司|工作经历/i, 'show', () => ({ what: 'internships' })],
    [/award|hono(u)?rs?|fellowship|scholarship|prize|奖/i, 'show', () => ({ what: 'awards' })],
    [/educat|degree|stud(y|ied)|universit|undergrad|school|学校|本科|学历|毕业|哪里读/i, 'show', () => ({ what: 'education' })],
    [/reading list|review(er|ing)|阅读|审稿/i, 'show', () => ({ what: 'reading_lists' })],
    [/scholar|citation|github|twitter|linkedin|引用/i, 'show', () => ({ what: 'links' })]
  ];
  const LATE = [
    [/^(please )?(say )?(hi|hello|hey|yo)\b|how are you|你好|嗨|打个?招呼/i, 'say'],
    [/\b(new|news|latest|recent|recently|lately|now)\b|最新|最近|近况/i, 'find_papers', () => ({ query: 'latest' })],
    [/\b(who|about|bio|himself|introduce|intro)\b|是谁|介绍|他是/i, 'show', () => ({ what: 'about' })],
    [/\b(test|tasks?|benchmark|play|game|try|fun)\b|好玩|玩|测试|任务/i, 'show', () => ({ what: 'tasks' })]
  ];
  function script(q) {
    const n = N(q), hit = R => { const r = R.find(x => x[0].test(q)); return r && [r[1], r[2] ? r[2](q) : {}]; };
    if (/fuxuan|\bfriends?\b|朋友|好友|合照里|旁边/i.test(q) && !/paper|论文/i.test(q)) return [['show', { what: 'friend' }]];
    if (people.some(p => n.includes(p[1])) || (/\bwith\b|by|和|与|跟/.test(q) && people.some(p => { const l = p[1].split(' ').pop(); return l.length > 3 && new RegExp('\\b' + l + '\\b').test(n); }))) return [['find_papers', { query: q }]];
    const r = hit(RULES); if (r) return [r[0] === 'give_up' ? ['give_up', {}] : r];
    const top = rank(q), wants = /paper|论文|publication|publish/.test(n);
    if (/neurips|iclr|icml|emnlp|colm|ijcai|\bacl\b|first.author|lead author|一作|第一作者/.test(n) || wants || (top.length && top[0][0] > 2.600)) return [['find_papers', { query: q }]];
    return [hit(LATE) || ['give_up', { script: true }]];
  }

  async function run(q) {
    if (busy) { stopped = true; return; }
    work(true); stopped = false; zh = /[\u4e00-\u9fff]/.test(q); clearChips();
    say(q, 'you'); if (home) rest(); $('#run').textContent = 'Stop';
    try {
      const steps = q.split(/\s*(?:[,;]?\s*\band then\b|[,;]?\s*\bthen\b|,\s*and\b|[;；]|，?然后|，?接着)\s*/i).filter(x => x.trim()).slice(0, 4);
      for (const step of steps) {
        let call;
        if (Site.brain && Site.brain.on) {
          const wait = say(L('Weighing it up.', '掂量一下。'), 'soft'), r = await Site.brain.ask(step); wait.remove(); check();
          say(r.top.slice(0, 3).filter((x, i) => !i || x[1] >= .01).map(([k, p]) => `${k} ${Math.round(p * 100)}%`).join(', ') + `. ${(r.ms / 1000).toFixed(1)} s.`, 'soft');
          if (r.top[0][1] < .5) { done(L("I'm not sure. Which one do you want?", '我拿不准，你想要哪个？')); const z = zh; for (const [want, c] of r.want) Site.brain.chip(want[0].toUpperCase() + want.slice(1), () => drive(() => { zh = z; return ACTIONS[c[0]](c[1], step); })); return; }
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
  Site.agent = { run, script, actions: Object.keys(ACTIONS), show: Object.keys(SHOW), line: say, chips: clearChips, drive, home() { home = true; rest(); }, say: t => say(t, 'end'), nod: async () => { if (!busy) for (let i = 0; i < 2; i++) { pal.classList.add('down'); await sleep(140); pal.classList.remove('down'); await sleep(140); } }, point: () => point(false), rank, get busy() { return busy; } };
})();
