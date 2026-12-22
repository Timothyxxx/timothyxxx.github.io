/* Runs the language model off the main thread, so the page and the mouse stay smooth. */
import { AutoTokenizer, AutoModelForCausalLM, DynamicCache } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

const ID = 'LiquidAI/LFM2.5-230M-ONNX';
let tok, model, device;

async function load(gpu, first) {
  const files = {}, progress_callback = p => {
    if (p.status !== 'progress' || !p.total) return; files[p.file] = [p.loaded, p.total];
    const v = Object.values(files); postMessage({ type: 'progress', loaded: v.reduce((a, b) => a + b[0], 0), total: v.reduce((a, b) => a + b[1], 0) });
  };
  tok = await AutoTokenizer.from_pretrained(ID, { progress_callback });
  // The q4 file keeps its embeddings in 4 bits, which only the WebGPU runtime can read. The processor needs the larger q4f32 file.
  device = gpu ? 'webgpu' : 'wasm';
  model = await AutoModelForCausalLM.from_pretrained(ID, gpu ? { dtype: 'q4', device, progress_callback }
    : { model_file_name: 'model_q4f32', dtype: 'fp32', use_external_data_format: true, device, progress_callback });
  postMessage({ type: 'warming' });
  await ask({ ...first, max: 1 });   // compiles the shaders and reads the instructions now, not on the first question
  postMessage({ type: 'ready', device });
}
const encode = (messages, tools, add_generation_prompt) => tok.apply_chat_template(messages, { tools, add_generation_prompt, return_dict: true });
/* On a processor, reading the instructions takes far longer than answering. So they are read once, and every
   question continues from that state. A graphics card reads them in a blink and doesn't need this. */
let kept = {};
async function instructions(messages, tools, inputs) {
  const key = JSON.stringify([messages, tools]);
  if (kept.key !== key) {
    const p = encode(messages, tools, false), out = await model.generate({ ...p, max_new_tokens: 1, do_sample: false, return_dict_in_generate: true });
    kept = { key, ids: p.input_ids.tolist()[0], state: out.past_key_values };
  }
  const ids = inputs.input_ids.tolist()[0], n = kept.ids.length;
  return kept.state.get_seq_length() === n && ids.length > n && kept.ids.every((x, i) => x === ids[i]) ? new DynamicCache({ ...kept.state }) : null;
}
async function ask({ messages, tools, max = 72 }) {
  const inputs = encode(messages, tools, true), state = device === 'wasm' && messages.length > 1 ? await instructions(messages.slice(0, -1), tools, inputs) : null, t0 = performance.now();
  const n = inputs.input_ids.dims[1], out = await model.generate({ ...inputs, ...(state ? { past_key_values: state } : {}), max_new_tokens: max, do_sample: false, repetition_penalty: 1.05 });
  return { text: tok.decode(out.slice(null, [n, null])[0], { skip_special_tokens: false }), prompt: n, reused: !!state, tokens: out.dims[1] - n, ms: performance.now() - t0 };
}
onmessage = async ({ data }) => {
  try { if (data.type === 'load') await load(data.gpu, data.first); else postMessage({ type: 'answer', id: data.id, ...(await ask(data)) }); }
  catch (e) { postMessage({ type: 'error', id: data.id, message: String(e && e.message || e) }); }
};
