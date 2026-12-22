/* The second brain: LFM2.5-230M by Liquid AI, running in the visitor's browser. 210 MB with WebGPU, 400 MB without.
   Nothing downloads until they ask for it, and nothing they type leaves the page. */
(function () {
  const { $, esc } = Site, btn = $('#brain'), log = $('#log'), A = Site.agent;
  const FILE = document.currentScript.dataset.worker;
  let worker, ready = false, loading = false, gpu = false, n = 0; const wait = {};

  /* What the model is told. Action names and arguments are exactly those in agent.js. */
  const str = (description, en) => ({ type: 'string', description, ...(en ? { enum: en } : {}) });
  const fn = (name, description, properties = {}) => ({ type: 'function', function: { name, description, parameters: { type: 'object', properties, required: Object.keys(properties) } } });
  const TOOLS = [
    fn('find_papers', "Search Tianbao's papers by topic, co-author, venue or year.", { query: str('A topic, a person, a venue or a year') }),
    fn('copy_email', "Copy Tianbao's email address, to contact or write to him."),
    fn('show', 'Show a part of the page about Tianbao.', { what: str('Which part', ['about', 'advisors', 'internships', 'education', 'awards', 'friend', 'reading_lists', 'links', 'tasks']) }),
    fn('set_sky', 'Make the page dark (night) or bright (day).', { mode: str('night or day', ['night', 'day']) }),
    fn('point_at_photo', 'Point at the red cap in the photo.'),
    fn('move_cube', 'Make the robot arm put the cube in the ring.'),
    fn('swim', 'Change how the swimmer in the lake swims.', { stroke: str('The stroke', ['butterfly', 'backstroke', 'breaststroke', 'freestyle']) }),
    fn('see_page_as', 'Show the page the way an agent sees it.', { view: str('marks or tree', ['marks', 'tree']) }),
    fn('praise', 'Say something nice about Tianbao.'),
    fn('give_up', 'Use this when the request cannot be done with the other tools.')
  ];
  const SYSTEM = "You are the agent living on the homepage of Tianbao Xie, a researcher. You act on the page by calling tools. For each request call the tool that fits, or several in order. If nothing fits, call give_up. If the visitor is only greeting you or making small talk, reply with one short friendly sentence and no tool.";
  const ENUM = Object.fromEntries(TOOLS.map(t => [t.function.name, t.function.parameters.properties]));

  function parse(text, q) {
    const clean = text.replace(/<\|im_end\|>|<\|endoftext\|>/g, '').trim(), m = clean.match(/<\|tool_call_start\|>([\s\S]*?)(<\|tool_call_end\|>|$)/), body = m ? m[1] : /^\[?\w+\(.*\)\]?$/s.test(clean) ? clean : '', calls = [];
    for (const c of body.matchAll(/(\w+)\(((?:[^()"']|"[^"]*"|'[^']*')*)\)/g)) {
      const spec = ENUM[c[1]]; if (!spec) continue; const args = {}; let ok = true;
      for (const a of c[2].matchAll(/(\w+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) if (spec[a[1]]) args[a[1]] = a[2] ?? a[3];
      for (const [k, v] of Object.entries(spec)) if (v.enum && !v.enum.includes(args[k])) { const near = v.enum.find(e => String(args[k] || '').toLowerCase().includes(e.replace(/s$/, ''))); if (near) args[k] = near; else ok = false; }
      if (ok) calls.push([c[1], args]);
    }
    const raw = (m ? m[1] : clean).slice(0, 300) || '(nothing)';
    if (calls.length) return { raw, calls };
    // Small talk is fine. Facts about a real person from a 230M model are not.
    const personal = /\b(he|his|him|tianbao|xie)\b|他|天宝/i.test(q) || /\b(he|his|tianbao|xie)\b|他|天宝/i.test(clean);
    if (!body && clean && !personal) return { raw, calls: [['say', { text: clean.replace(/\s+/g, ' ').slice(0, 220) }]] };
    return { raw, calls: [['give_up', {}]], unsure: true };
  }
  const send = m => new Promise((res, rej) => { m.id = ++n; wait[m.id] = [res, rej]; worker.postMessage(m); });
  const prompt = q => ({ tools: TOOLS, messages: [{ role: 'system', content: SYSTEM }, { role: 'user', content: q }] });
  async function ask(q) { const r = await send({ type: 'ask', ...prompt(q) }); return { ...parse(r.text, q), tokens: r.tokens, ms: r.ms, prompt: r.prompt }; }

  function chip(label, f) { const p = document.createElement('p'), b = document.createElement('button'); p.className = 'try'; b.type = 'button'; b.textContent = label; b.addEventListener('click', () => { p.remove(); f(); }); p.append(b); log.append(p); log.scrollTop = log.scrollHeight; return p; }
  function set(on) { brain.on = on && ready; btn.textContent = brain.on ? 'Model' : 'Script'; btn.classList.toggle('lm', brain.on); btn.setAttribute('aria-label', `The agent's brain is ${brain.on ? 'a small language model' : 'a script'}. Switch`); }
  function load() {
    loading = true; A.chips(); const line = A.line('Fetching the model.', 'soft'), bar = document.createElement('progress'); bar.max = 1; line.after(bar); log.scrollTop = log.scrollHeight;
    const quit = msg => { loading = false; ready = false; bar.remove(); line.textContent = msg; if (worker) worker.terminate(); worker = null; set(false); };
    try { worker = new Worker(new URL(FILE, document.baseURI), { type: 'module' }); } catch (e) { return quit('This browser cannot run the model, so the script keeps the job.'); }
    worker.onerror = () => quit('The model could not start. Your network may block jsDelivr or Hugging Face, or the browser may be too old. The script keeps the job.');
    worker.onmessage = ({ data: d }) => {
      if (d.type === 'progress') { bar.value = d.loaded / d.total; line.textContent = d.loaded < d.total ? `${Math.round(d.loaded / 1e6)} of ${Math.round(d.total / 1e6)} MB. You can scroll around while it loads.` : 'Unpacking.'; }
      else if (d.type === 'warming') { bar.removeAttribute('value'); line.textContent = gpu ? 'Waking it up.' : 'It is reading its instructions. Without WebGPU this takes a while, but only once.'; }
      else if (d.type === 'ready') { ready = true; loading = false; bar.remove(); line.textContent = d.device === 'webgpu' ? 'Awake, on your graphics card. Ask me anything about this page.' : 'Awake, on your processor. Expect a few seconds of thinking.'; set(true); chip('Grade both brains on 24 requests', grade); }
      else if (d.type === 'answer') { wait[d.id][0](d); delete wait[d.id]; }
      else if (d.type === 'error') { if (d.id && wait[d.id]) { wait[d.id][1](new Error(d.message)); delete wait[d.id]; } else quit('The model could not be loaded: ' + d.message.slice(0, 140) + ' The script keeps the job.'); }
    };
    worker.postMessage({ type: 'load', gpu, first: prompt('hi') });
  }

  /* Both brains, same requests, graded on the action they choose. None of these appear in the prompt. */
  const T = [
    ['Find his robotics paper', 'find_papers'], ['Which papers did he write with Victor Zhong?', 'find_papers', a => /zhong/i.test(a.query)], ['What did he publish at NeurIPS in 2024?', 'find_papers', a => /neurips|2024/i.test(a.query)], ['Is there anything on clicking the right pixel?', 'find_papers'], ['找一下机器人的论文', 'find_papers'],
    ['How do I get hold of him?', 'copy_email'], ['I want to write to him', 'copy_email'], ['他的邮箱是什么', 'copy_email'],
    ['It is too bright in here', 'set_sky', a => a.mode === 'night'], ['Turn off the sun', 'set_sky', a => a.mode === 'night'], ['关灯', 'set_sky', a => a.mode === 'night'], ['Bring back the daylight', 'set_sky', a => a.mode === 'day'],
    ['Who supervised his PhD?', 'show', a => a.what === 'advisors'], ['Which companies has he been at?', 'show', a => a.what === 'internships'], ['他拿过什么奖', 'show', a => a.what === 'awards'], ['Who is the other person in the picture?', 'show', a => a.what === 'friend'],
    ['Let me see some backstroke', 'swim', a => a.stroke === 'backstroke'], ['Can the arm drop that block into the circle?', 'move_cube'], ['Where is the red hat?', 'point_at_photo'], ['Show me the numbered boxes you see', 'see_page_as', a => a.view === 'marks'],
    ['say hi', 'say'], ['How is your day going?', 'say'], ['What does he earn?', 'give_up'], ['Order me a pizza', 'give_up']
  ];
  const right = ([, tool, ok], calls) => calls.length > 0 && calls[0][0] === tool && (!ok || ok(calls[0][1]));
  async function grade() {
    if (!ready || A.busy) return; const line = A.line('Grading.', 'soft'), miss = []; let lm = 0, sc = 0, ms = 0;
    for (let i = 0; i < T.length; i++) {
      const r = await ask(T[i][0]); ms += r.ms; const a = right(T[i], r.calls) && !r.unsure, b = right(T[i], A.script(T[i][0])); lm += a; sc += b; if (!a) miss.push(`${T[i][0]}  ->  ${r.raw}`);
      line.textContent = `Request ${i + 1} of ${T.length}. Model ${lm}, script ${sc}.`; log.scrollTop = log.scrollHeight;
    }
    line.textContent = `The language model got ${lm} of ${T.length}, at ${(ms / T.length / 1000).toFixed(1)} s each. The script got ${sc}.`; line.className = 'end';
    if (miss.length) { const d = document.createElement('details'); d.innerHTML = `<summary>What the model got wrong</summary>${miss.map(m => `<p class="act">${esc(m)}</p>`).join('')}`; line.after(d); }
    brain.last = { lm, sc, ms, miss };
  }

  $('#give-brain').addEventListener('click', () => btn.click());
  btn.addEventListener('click', async () => {
    if (A.busy || loading) return; if (ready) { set(!brain.on); A.chips(); A.line(brain.on ? 'Language model on.' : 'Back to the script.', 'soft'); if (brain.on) chip('Grade both brains on 24 requests', grade); return; }
    A.chips(); try { gpu = !!(navigator.gpu && await navigator.gpu.requestAdapter()); } catch (_) { gpu = false; }
    const mb = gpu ? 210 : 400;
    A.line(`I run on a small script. I can think with a real language model instead: LFM2.5-230M by Liquid AI. It is about ${mb} MB from Hugging Face, downloaded once, and then it runs here in your browser. What you type stays on this page.`);
    if (!gpu) A.line('This browser has no WebGPU, so the file is larger and I will think slowly.', 'soft');
    chip(`Download ${mb} MB and switch`, load);
  });
  const brain = Site.brain = { on: false, ask, grade, parse, load, tests: T, get ready() { return ready; } }; set(false);
})();
