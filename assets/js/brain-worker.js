/* Runs the language model off the main thread, so the page and the mouse stay smooth.

   A model this small is bad at being told what to do, but good at judging how natural a sentence sounds. So it is
   never asked "which action?". For every action it gets a list of things people say when they want it, and the
   question is how likely the visitor's words are to come next. The likeliest list wins. (Noisy channel, few-shot.) */
import { AutoTokenizer, AutoModelForCausalLM, DynamicCache, Tensor } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

const ID = 'LiquidAI/LFM2.5-230M-ONNX';
let tok, model; const lists = {};

const row = a => new Tensor('int64', BigInt64Array.from(a, BigInt), [1, a.length]);
const ids = t => tok(t, { add_special_tokens: false }).input_ids.tolist()[0].map(Number);
function logp(data, at, V, token) {   // log-probability of one token, from one row of raw scores
  let m = -Infinity, z = 0; for (let j = at; j < at + V; j++) if (data[j] > m) m = data[j];
  for (let j = at; j < at + V; j++) z += Math.exp(data[j] - m);
  return data[at + token] - m - Math.log(z);
}
const rename = n => n.replace('present_conv', 'past_conv').replace(/^present(?=\.)/, 'past_key_values');

/* Read one list and keep the model's state after it, so no question has to read it again. */
async function read(text) {
  const a = [tok.bos_token_id, ...ids(text)], out = await model({ input_ids: row(a), attention_mask: row(a.map(() => 1)) });
  const [, t, V] = out.logits.dims, last = Float32Array.from(out.logits.data.subarray((t - 1) * V, t * V)), state = {};
  for (const k in out) if (k.startsWith('present')) state[rename(k)] = out[k];
  return { n: a.length, last, state };
}
async function weigh(q, set = 'actions') {
  const b = ids(q + '\n'), t0 = performance.now(), scores = [];
  for (const l of lists[set]) {
    let s = logp(l.last, 0, l.last.length, b[0]);
    if (b.length > 1) {
      const c = b.slice(0, -1), out = await model({ input_ids: row(c), attention_mask: row(Array(l.n + c.length).fill(1)), past_key_values: new DynamicCache({ ...l.state }) }), V = out.logits.dims[2];
      for (let i = 0; i < c.length; i++) s += logp(out.logits.data, i * V, V, b[i + 1]);
      for (const k in out) if (k.startsWith('present') && out[k].location === 'gpu-buffer') out[k].dispose();
    }
    scores.push(s);
  }
  return { scores, ms: performance.now() - t0 };
}
async function chat(messages) {
  const inputs = tok.apply_chat_template(messages, { add_generation_prompt: true, return_dict: true }), n = inputs.input_ids.dims[1];
  const out = await model.generate({ ...inputs, max_new_tokens: 32, do_sample: false, repetition_penalty: 1.05 });
  return { text: tok.decode(out.slice(null, [n, null])[0], { skip_special_tokens: true }) };
}
async function load({ gpu, sets }) {
  const files = {}, progress_callback = p => {
    if (p.status !== 'progress' || !p.total) return; files[p.file] = [p.loaded, p.total];
    const v = Object.values(files); postMessage({ type: 'progress', loaded: v.reduce((a, b) => a + b[0], 0), total: v.reduce((a, b) => a + b[1], 0) });
  };
  tok = await AutoTokenizer.from_pretrained(ID, { progress_callback });
  // The q4 file keeps its embeddings in 4 bits, which only the WebGPU runtime can read. The processor needs the larger q4f32 file.
  model = await AutoModelForCausalLM.from_pretrained(ID, gpu ? { dtype: 'q4', device: 'webgpu', progress_callback }
    : { model_file_name: 'model_q4f32', dtype: 'fp32', use_external_data_format: true, device: 'wasm', progress_callback });
  const all = Object.entries(sets).flatMap(([k, v]) => { lists[k] = []; return v.map(t => [k, t]); });
  for (const [i, [k, t]] of all.entries()) { postMessage({ type: 'reading', i, n: all.length }); lists[k].push(await read(t)); }
  await weigh('hi'); postMessage({ type: 'ready' });
}
let turn = Promise.resolve();   // one thing at a time
onmessage = ({ data }) => { turn = turn.then(async () => {
  try { if (data.type === 'load') await load(data); else postMessage({ type: 'answer', id: data.id, ...(data.type === 'weigh' ? await weigh(data.q, data.set) : await chat(data.messages)) }); }
  catch (e) { postMessage({ type: 'error', id: data.id, message: String(e && e.message || e) }); }
}); };
