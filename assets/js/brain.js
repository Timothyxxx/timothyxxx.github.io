/* The second brain: LFM2.5-230M by Liquid AI, running in the visitor's browser. 210 MB with WebGPU, 400 MB without.
   Nothing downloads until they ask for it, and nothing they type leaves the page.
   brain-worker.js explains how the model decides. This file holds what it reads, the switch, and the grading. */
(function () {
  const { $, esc } = Site, FILE = document.currentScript.dataset.worker, btn = $('#brain'), log = $('#log'), A = Site.agent;
  let worker, ready = false, loading = false, gpu = false, n = 0; const wait = {};

  /* Each action: its name and arguments in agent.js, what a visitor wants from it, and things they might say.
     The graded requests at the bottom must never appear here. */
  const O = {
    find_papers: [['find_papers'], 'find, read or ask about his papers and research projects', ['Which papers are about tables?', 'papers with Lingpeng Kong', 'What did he publish at EMNLP in 2022?', 'Is there a paper on code generation?', 'What is OpenCUA?', 'Tell me about Text2Reward', 'Binder', 'his most recent work', '找一下关于代码的论文', '他和余涛写了什么', 'UnifiedSKG 是什么']],
    copy_email: [['copy_email', {}], 'contact him or get his email address', ['I want to send him a message', 'What is the best way to contact him?', 'his email please', 'How do I get in touch with Tianbao?', 'Can I email him?', '给他发邮件', '联系方式是什么', '我有事找他']],
    advisors: [['show', { what: 'advisors' }], 'know who supervised his PhD', ['Who was his supervisor?', 'Which professors guided him?', 'his PhD mentors', 'Who did he study under?', '他的导师是谁', '他跟哪个老师读博', 'Who was his teacher?']],
    internships: [['show', { what: 'internships' }], 'know which companies he worked at', ['Has he worked in industry?', 'What jobs has he had?', 'his work experience', 'Was he ever at Alibaba?', '他在哪里实习过', '他在哪些公司待过']],
    education: [['show', { what: 'education' }], 'know which university he went to', ['Which university did he go to?', 'What degree does he have?', 'Does he have a PhD?', 'his education', '他是哪个学校毕业的', '他本科在哪读的', 'his school']],
    awards: [['show', { what: 'awards' }], 'know what prizes and honours he won', ['Has he received any prizes?', 'What honours does he have?', 'his fellowships and scholarships', '他得过什么奖', '他有什么荣誉']],
    friend: [['show', { what: 'friend' }], 'know about his friend, the other man in the photo', ['Who is his friend?', 'Who is sitting beside him?', 'Tell me about Fuxuan Wei', 'Who is the man on the left?', '旁边那个人是谁', '他的好朋友是谁']],
    about: [['show', { what: 'about' }], 'know in general who Tianbao is', ['Who is Tianbao Xie?', 'Tell me about him', 'What does he do?', 'Give me a short introduction', '介绍一下他', '天宝是谁', '他是干什么的']],
    night: [['set_sky', { mode: 'night' }], 'make the page dark', ['Switch to dark mode', 'I want to see the stars', 'Make it evening', 'Make the page darker', 'lights off please', '打开夜间模式', '变成晚上', '黑一点']],
    day: [['set_sky', { mode: 'day' }], 'make the page bright again', ['Switch to light mode', 'I want to see the sun', 'Make it morning', 'Make the page brighter', 'lights on please', '打开白天模式', '变成白天', '亮一点']],
    point_at_photo: [['point_at_photo', {}], 'have the red cap in the photo pointed out', ['Which one is the red cap?', 'Click the cap in the photo', 'Who is wearing the red cap?', 'find the cap', '指一下红帽子', '红帽子在哪']],
    move_cube: [['move_cube', {}], 'have the robot arm put the cube in the ring', ['Use the robot arm', 'Move the cube to the ring', 'Make the robot do something', 'pick up the cube', '让机械臂把方块放进圈里', '动一下机械臂']],
    butterfly: [['swim', { stroke: 'butterfly' }], 'see the swimmer do butterfly', ['Swim butterfly', 'Show me the butterfly stroke', '游一下蝶泳']],
    backstroke: [['swim', { stroke: 'backstroke' }], 'see the swimmer do backstroke', ['Swim backstroke', 'Can he swim on his back?', '游一下仰泳']],
    breaststroke: [['swim', { stroke: 'breaststroke' }], 'see the swimmer do breaststroke', ['Swim breaststroke', 'Swim like a frog', '游一下蛙泳']],
    freestyle: [['swim', { stroke: 'freestyle' }], 'see the swimmer do freestyle', ['Swim freestyle', 'Show me the front crawl', '游一下自由泳']],
    marks: [['see_page_as', { view: 'marks' }], 'see the page with numbered marks on every button', ['Put marks on the page', 'Label everything I can click', 'Show the page the way an agent sees it', '给按钮标上数字', '看看 agent 眼里的页面']],
    tree: [['see_page_as', { view: 'tree' }], 'see the accessibility tree of the page', ['Open the accessibility tree', 'What does a screen reader see?', 'a11y tree', '看一下无障碍树']],
    praise: [['praise', {}], 'hear a compliment about him', ['Praise him', 'Give him a compliment', 'Tell me why he is great', 'Flatter Tianbao a little', '夸夸他', '说点他的好话', 'Compliment Tianbao for me']],
    links: [['show', { what: 'links' }], 'open his profile on another site', ['Where is his GitHub?', 'Google Scholar link', 'Is he on LinkedIn?', 'his X account', 'Does he have Twitter?', '他的推特在哪', '他的谷歌学术']],
    reading_lists: [['show', { what: 'reading_lists' }], 'see the reading lists he keeps for other researchers', ['Does he keep any reading lists?', 'Where is his list on world models?', '他整理的阅读清单']],
    tasks: [['show', { what: 'tasks' }], 'play with the tasks on this page', ['Give me something to try', 'Is there a game here?', 'I am bored', 'How does the benchmark on this page work?', '有什么好玩的', '我想试试那些任务', 'Let me play']],
    cv: [['cv', {}], 'get his CV or resume', ['Where is his CV?', 'Do you have a resume?', 'CV please', 'download resume pdf', '有他的简历吗', '简历下载']],
    help: [['help', {}], 'find out what this page or its agent can do', ['What can you do?', 'help', 'How do I use this?', 'What are my options?', 'I do not know what to ask', '你能做什么', '怎么用', '有什么功能']],
    small_talk: [['say'], 'say hello, thanks or goodbye, or make small talk', ['good morning', 'How are you?', 'thank you so much', 'see you later', 'hey there', 'Are you a robot?', "lovely day, isn't it", '你好', '谢谢', '再见', '你是谁', 'Tell me something funny']],
    give_up: [['give_up', {}], 'ask for something that has nothing to do with this website', ['What is the capital of Peru?', 'Buy me a coffee', 'Play some music', 'What is his phone number?', 'How much money does he make?', 'Is he single?', 'Write an essay for me', 'What is 17 times 23?', 'Translate this into French', '帮我点外卖', '今天股票怎么样', '给我写段代码', '讲个故事']]
  };
  const K = Object.keys(O), HINT = 6;
  /* What visitors usually come for, before they say a word. Toys are fun, but few people ask for them. */
  const PRIOR = { find_papers: 1.5, about: .5, copy_email: .5, cv: 0, help: 0, small_talk: .5, give_up: .5, marks: -1.5, tree: -1.5, butterfly: -1, backstroke: -1, breaststroke: -1, freestyle: -1, move_cube: -1, point_at_photo: -1, reading_lists: -.5, praise: -.5, tasks: -.5 };
  const PAPERS = Site.papers.map(p => `Paper: ${p.title}\nSummary: ${p.tldr}\nWhat people type when they look for this paper:\n- `);
  const PROMPTS = K.map(k => `Visitors who want to ${O[k][1]} say things like:\n${O[k][2].map(x => '- ' + x + '\n').join('')}- `);
  const CHAT = "You are a small, cheerful agent who lives in the README on Tianbao Xie's homepage. Reply in one short sentence, in the visitor's language.";
  const idOf = ([name, a = {}]) => ({ show: a.what, set_sky: a.mode, swim: a.stroke, see_page_as: a.view, say: 'small_talk' })[name] || name;

  const send = m => new Promise((res, rej) => { m.id = ++n; wait[m.id] = [res, rej]; worker.postMessage(m); });
  // What each thing is called when it is offered as a choice.
  const SAY = { copy_email: ['Copy his email address', '复制他的邮箱'], advisors: ['See who advised his PhD', '看他的导师'], internships: ['See where he has worked', '看他在哪工作过'], education: ['See where he studied', '看他在哪读书'], awards: ['See his awards', '看他的奖项'], friend: ['Find out who is in the photo with him', '看照片里另一位是谁'], about: ['Read who he is', '看他是做什么的'], night: ['Turn off the sun', '把太阳关掉'], day: ['Bring back the sun', '让太阳回来'], point_at_photo: ['Point at the red cap', '指出红帽子'], move_cube: ['Put the cube in the ring', '把方块放进圈里'], butterfly: ['Swim butterfly', '游蝶泳'], backstroke: ['Swim backstroke', '游仰泳'], breaststroke: ['Swim breaststroke', '游蛙泳'], freestyle: ['Swim freestyle', '游自由泳'], praise: ['Say something nice about him', '夸夸他'], links: ['Find his other pages', '找他的其他主页'], reading_lists: ['See his reading lists', '看他的阅读清单'], tasks: ['Show me the eight tests', '看看那八道题'], cv: ['Ask for his CV', '要他的简历'] };
  /* A word straight out of a paper says a lot, so that hint counts for more. */
  function rank(scores, hint) {   // turns the model's scores into percentages, best first
    const s = scores.map((x, i) => x + (PRIOR[K[i]] || 0) + (K[i] !== hint ? 0 : hint === 'find_papers' ? HINT + 4 : HINT)), m = Math.max(...s), e = s.map(x => Math.exp(x - m)), z = e.reduce((a, b) => a + b);
    return e.map((x, i) => [K[i], x / z]).sort((a, b) => b[1] - a[1]);
  }
  const callOf = (id, q) => { const [name, args] = O[id][0]; return [name, args || (name === 'find_papers' ? { query: q } : {})]; };
  /* The script's keyword match goes in as a hint. The model still decides. */
  const hintOf = q => { const c = A.script(q)[0]; return c[0] === 'give_up' && c[1].script ? '' : idOf(c); };
  const weigh = (q, set) => send({ type: 'weigh', q, set });
  async function ask(q) {
    const r = await weigh(q), top = rank(r.scores, hintOf(q)), id = top[0][0], call = callOf(id, q);
    if (id === 'small_talk') {
      const t = (await send({ type: 'chat', messages: [{ role: 'system', content: CHAT }, { role: 'user', content: q }] })).text.trim().split(/(?<=[.!?。！？])\s*/)[0].slice(0, 160);
      // Small talk is fine. Facts about a real person from a model this small are not.
      if (t && !/\b(he|his|him|tianbao|xie|born|papers?)\b|他|天宝/i.test(t)) call[1] = { text: t };
    }
    return { call, top, ms: r.ms, want: top.filter(([k]) => !/^(small_talk|give_up|help|marks|tree)$/.test(k)).filter(([k]) => SAY[k]).map(([k, p]) => [SAY[k], callOf(k, q), k, p]) };
  }
  /* The same trick for papers: whose summary makes these words likeliest? Needs a graphics card to be quick. */
  /* `lex` is how well the words themselves match. Neither alone is good. The sum is. */
  async function papers(q, lex = {}) {
    if (!gpu) return null; const r = await weigh(q, 'papers'); r.scores = r.scores.map((x, i) => x + (lex[Site.papers[i].id] || 0)); const m = Math.max(...r.scores), e = r.scores.map(x => Math.exp(x - m)), z = e.reduce((a, c) => a + c);
    return e.map((x, i) => [Site.papers[i], x / z]).sort((a, c) => c[1] - a[1]);
  }

  function chip(label, f) { let p = log.lastElementChild; if (!p || !p.classList.contains('try')) { p = document.createElement('p'); p.className = 'try'; log.append(p); } const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { p.remove(); f(); }); p.append(b); log.scrollTop = log.scrollHeight; }
  function set(on) { brain.on = on && ready; $('b', btn).textContent = brain.on ? 'model' : loading ? 'loading' : 'script'; btn.classList.toggle('lm', brain.on); btn.setAttribute('aria-label', `The agent's brain is ${brain.on ? 'a small language model' : 'a script'}. Switch`); }
  function load() {
    loading = true; set(false); A.chips(); const line = A.line('Fetching the model.', 'soft'), bar = document.createElement('progress'); bar.max = 1; line.after(bar); log.scrollTop = log.scrollHeight;
    const quit = msg => { loading = false; ready = false; bar.remove(); line.textContent = msg; if (worker) worker.terminate(); worker = null; set(false); };
    try { worker = new Worker(new URL(FILE, document.baseURI), { type: 'module' }); } catch (e) { return quit('This browser cannot run the model, so the script keeps the job.'); }
    worker.onerror = () => quit('The model could not start. Your network may block jsDelivr or Hugging Face, or the browser may be too old. The script keeps the job.');
    worker.onmessage = ({ data: d }) => {
      if (d.type === 'progress') { bar.value = d.loaded / d.total; line.textContent = d.loaded < d.total ? `${Math.round(d.loaded / 1e6)} of ${Math.round(d.total / 1e6)} MB. You can scroll around while it loads.` : 'Unpacking.'; }
      else if (d.type === 'reading') { bar.value = d.i / d.n; line.textContent = `Reading what visitors say, list ${d.i + 1} of ${d.n}.${gpu ? '' : ' Without WebGPU this is slow, but it happens once.'}`; }
      else if (d.type === 'ready') { ready = true; loading = false; bar.remove(); line.textContent = `Awake, on your ${gpu ? 'graphics card' : 'processor'}. There are ${K.length} things I can do. For each one I ask how likely you would be to say what you just said, and I do the likeliest.`; set(true); chip(`Grade both brains on ${T.length} requests`, grade); }
      else if (d.type === 'answer') { wait[d.id][0](d); delete wait[d.id]; }
      else if (d.type === 'error') { if (d.id && wait[d.id]) { wait[d.id][1](new Error(d.message)); delete wait[d.id]; } else quit('The model could not be loaded: ' + d.message.slice(0, 140) + ' The script keeps the job.'); }
    };
    worker.postMessage({ type: 'load', gpu, sets: { actions: PROMPTS, papers: gpu ? PAPERS : [] } });
  }

  /* Script, model and both together, on the same requests, graded on the action they choose. */
  const T = [
    ["got a pdf of his cv?", "cv"], ["send me his resum", "cv"], ["anything about tabels?", "find_papers"], ["contct info", "copy_email"],
    ["papers about evaluaton", "find_papers"], ["who's Tianbao", "about"], ["what is his reserch about", "about|find_papers"], ["does he have kids", "give_up"],
    ["I'd like to work with him", "copy_email"], ["what are you able to do?", "help"], ["i'm lost", "help|small_talk"], ["computer use agents", "find_papers"],
    ["language model for coding", "find_papers"], ["his most famous work", "find_papers"], ["publications", "find_papers"], ["did he get a fellowship", "awards"],
    ["who mentored him", "advisors"], ["was he at alibaba", "internships"], ["which uni", "education"], ["turn it to night mode", "night"],
    ["I can't see anything, too dark", "day"], ["haha nice", "small_talk"], ["thx", "small_talk"], ["are you real", "small_talk|help"],
    ["他的论文有哪些", "find_papers"], ["能要一份简历吗", "cv"], ["给我他的邮箱", "copy_email"], ["这个人是做什么研究的", "about|find_papers"],
    ["有关于强化学习的吗", "find_papers"], ["你能做些什么", "help"], ["他得过什么荣誉", "awards"], ["he's on twitter?", "links"],
    ["google schoalr", "links"], ["show the robot arm moving", "move_cube"], ["what do you see on this page", "marks|tree"], ["where's the red cap", "point_at_photo"],
    ["who is standing next to him", "friend"], ["any reading recommendations", "reading_lists"], ["what's 2+2", "give_up|small_talk"], ["buy bitcoin", "give_up"]
  ];
  async function grade() {
    if (!ready || A.busy) return; const line = A.line('Grading.', 'soft'), miss = []; let script = 0, model = 0, both = 0, ms = 0;
    for (const [i, [said, want]] of T.entries()) {
      const q = A.fix(said), r = await weigh(q), h = idOf(A.script(q)[0]), alone = rank(r.scores)[0][0], told = rank(r.scores, hintOf(q))[0][0];
      ms += r.ms; const ok = x => want.split('|').includes(x);
      script += ok(h); model += ok(alone); both += ok(told); if (!ok(told)) miss.push(`${said}  ->  ${told}, not ${want.replace(/\|/g, ' or ')}`);
      line.textContent = `Request ${i + 1} of ${T.length}. Script ${script}, model ${model}, together ${both}.`; log.scrollTop = log.scrollHeight;
    }
    line.className = 'end'; line.textContent = `Out of ${T.length}, the script got ${script}, the model on its own ${model}, and the model with the script's hints ${both}. That is how I run. ${(ms / T.length / 1000).toFixed(1)} s each.`;
    if (miss.length) { const d = document.createElement('details'); d.innerHTML = `<summary>What I got wrong</summary>${miss.map(m => `<p class="act">${esc(m)}</p>`).join('')}`; line.after(d); }
    brain.last = { script, model, both, ms, miss }; log.scrollTop = log.scrollHeight;
  }

  $('#give-brain').addEventListener('click', () => btn.click());
  btn.addEventListener('click', () => { const r = log.getBoundingClientRect(); if (r.top < 50 || r.bottom > innerHeight) log.scrollIntoView({ block: 'center' }); });
  btn.addEventListener('click', async () => {
    if (A.busy || loading) return; if (ready) { set(!brain.on); A.chips(); A.line(brain.on ? 'Language model on.' : 'Back to the script.', 'soft'); if (brain.on) chip(`Grade both brains on ${T.length} requests`, grade); return; }
    A.chips(); try { gpu = !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch (_) { gpu = false; }
    let here = false; try { here = (await (await caches.open('transformers-cache')).keys()).some(r => r.url.includes(gpu ? 'model_q4.onnx_data' : 'model_q4f32.onnx_data')); } catch (_) { /* no cache to look in */ }
    const mb = gpu ? 210 : 400;
    A.line(`I run on a small script. I can think with a real language model instead: LFM2.5-230M by Liquid AI. ${here ? 'It is already in your browser from last time.' : `It is about ${mb} MB from Hugging Face, downloaded once.`} It runs here in your browser, and what you type stays on this page.`);
    if (!gpu) A.line('This browser has no WebGPU, so the file is larger and I will think slowly.', 'soft');
    chip(here ? 'Switch' : `Download ${mb} MB and switch`, load);
  });
  const brain = Site.brain = { on: false, ask, papers, weigh, rank, hintOf, keys: K, prior: PRIOR, words: K.map(k => O[k][1] + ' ' + O[k][2].join(' ')).join(' '), grade, load, chip, idOf, tests: T, get ready() { return ready; } }; set(false);
})();
