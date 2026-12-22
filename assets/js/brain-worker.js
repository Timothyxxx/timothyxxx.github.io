/* Runs the language model off the main thread, so the page and the mouse stay smooth. */
import { AutoTokenizer, AutoModelForCausalLM } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

const ID = 'LiquidAI/LFM2.5-230M-ONNX';
let tok, model, device;

async function load() {
  const files = {}, progress_callback = p => {
    if (p.status !== 'progress' || !p.total) return; files[p.file] = [p.loaded, p.total];
    const v = Object.values(files); postMessage({ type: 'progress', loaded: v.reduce((a, b) => a + b[0], 0), total: v.reduce((a, b) => a + b[1], 0) });
  };
  let gpu = null; try { gpu = navigator.gpu && await navigator.gpu.requestAdapter(); } catch (_) { /* no WebGPU here */ }
  tok = await AutoTokenizer.from_pretrained(ID, { progress_callback });
  const open = d => AutoModelForCausalLM.from_pretrained(ID, { dtype: 'q4', device: d, progress_callback });
  device = gpu ? 'webgpu' : 'wasm';
  try { model = await open(device); } catch (e) { if (device === 'wasm') throw e; device = 'wasm'; model = await open(device); }
  await ask({ messages: [{ role: 'user', content: 'hi' }], max: 1 });   // compiles the shaders now, not on the first question
  postMessage({ type: 'ready', device });
}
async function ask({ messages, tools, max = 72 }) {
  const t0 = performance.now(), inputs = tok.apply_chat_template(messages, { tools, add_generation_prompt: true, return_dict: true });
  const n = inputs.input_ids.dims[1], out = await model.generate({ ...inputs, max_new_tokens: max, do_sample: false, repetition_penalty: 1.05 });
  return { text: tok.decode(out.slice(null, [n, null])[0], { skip_special_tokens: false }), prompt: n, tokens: out.dims[1] - n, ms: performance.now() - t0 };
}
onmessage = async ({ data }) => {
  try { if (data.type === 'load') await load(); else postMessage({ type: 'answer', id: data.id, ...(await ask(data)) }); }
  catch (e) { postMessage({ type: 'error', id: data.id, message: String(e && e.message || e) }); }
};
