/* Runs the language model off the main thread, so the page and the mouse stay smooth. */
import { AutoTokenizer, AutoModelForCausalLM } from 'https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2/dist/transformers.min.js';

const ID = 'LiquidAI/LFM2.5-230M-ONNX';
let tok, model, device;

async function load(gpu) {
  const files = {}, progress_callback = p => {
    if (p.status !== 'progress' || !p.total) return; files[p.file] = [p.loaded, p.total];
    const v = Object.values(files); postMessage({ type: 'progress', loaded: v.reduce((a, b) => a + b[0], 0), total: v.reduce((a, b) => a + b[1], 0) });
  };
  tok = await AutoTokenizer.from_pretrained(ID, { progress_callback });
  // The q4 file keeps its embeddings in 4 bits, which only the WebGPU runtime can read. The processor needs the larger q4f32 file.
  device = gpu ? 'webgpu' : 'wasm';
  model = await AutoModelForCausalLM.from_pretrained(ID, gpu ? { dtype: 'q4', device, progress_callback }
    : { model_file_name: 'model_q4f32', dtype: 'fp32', use_external_data_format: true, device, progress_callback });
  await ask({ messages: [{ role: 'user', content: 'hi' }], max: 1 });   // compiles the shaders now, not on the first question
  postMessage({ type: 'ready', device });
}
async function ask({ messages, tools, max = 72 }) {
  const t0 = performance.now(), inputs = tok.apply_chat_template(messages, { tools, add_generation_prompt: true, return_dict: true });
  const n = inputs.input_ids.dims[1], out = await model.generate({ ...inputs, max_new_tokens: max, do_sample: false, repetition_penalty: 1.05 });
  return { text: tok.decode(out.slice(null, [n, null])[0], { skip_special_tokens: false }), prompt: n, tokens: out.dims[1] - n, ms: performance.now() - t0 };
}
onmessage = async ({ data }) => {
  try { if (data.type === 'load') await load(data.gpu); else postMessage({ type: 'answer', id: data.id, ...(await ask(data)) }); }
  catch (e) { postMessage({ type: 'error', id: data.id, message: String(e && e.message || e) }); }
};
