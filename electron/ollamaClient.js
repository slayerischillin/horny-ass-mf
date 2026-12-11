function normalizeBaseUrl(endpoint) {
  return String(endpoint || 'http://127.0.0.1:11434/v1').trim().replace(/\/+$/, '');
}

function getOllamaRoot(endpoint) {
  const base = normalizeBaseUrl(endpoint);
  return base.replace(/\/v1$/i, '');
}

const OVH_CLOUD_ENDPOINT = 'https://oai.endpoints.kepler.ai.cloud.ovh.net/v1/chat/completions';
const HORDE_BASE_URL = 'https://aihorde.net/api/v2';
const FREE_CLOUD_ROUTES = [
  { id: 'DeepSeek-V4.1-Flash-1017', provider: 'ovh', url: OVH_CLOUD_ENDPOINT, model: 'DeepSeek-V4.1-Flash-1017' },
  { id: 'Mistral-Small-3.2-24B-Instruct-2506', provider: 'ovh', url: OVH_CLOUD_ENDPOINT, model: 'Mistral-Small-3.2-24B-Instruct-2506' },
  { id: 'Meta-Llama-3_3-70B-Instruct', provider: 'ovh', url: OVH_CLOUD_ENDPOINT, model: 'Meta-Llama-3_3-70B-Instruct' },
  { id: 'Qwen3.8-27B', provider: 'ovh', url: OVH_CLOUD_ENDPOINT, model: 'Qwen3.8-27B' },
  { id: 'Qwen2.5-VL-72B-Instruct', provider: 'ovh', url: OVH_CLOUD_ENDPOINT, model: 'Qwen2.5-VL-72B-Instruct' },
  { id: 'laguna-xs-2.1', provider: 'ovh', url: OVH_CLOUD_ENDPOINT, model: 'laguna-xs-2.1' },
  { id: 'aihorde', provider: 'horde', url: HORDE_BASE_URL, model: 'aihorde' },
  { id: 'openai', provider: 'pollinations', url: 'https://text.pollinations.ai/openai', model: 'openai' }
];
let freeRouteIdx = 0;

async function invokeHordeDesktop(cleanMessages, temperature, signal, onToken) {
  const sys = cleanMessages.find((m) => m.role === 'system')?.content || '';
  const trimmedSys = sys.length > 2200 ? sys.slice(0, 2200) : sys;
  const turns = cleanMessages.filter((m) => m.role !== 'system').slice(-10);
  const kept = [];
  let len = trimmedSys.length;
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    const blk = `<|im_start|>${turns[i].role}\n${turns[i].content}<|im_end|>\n`;
    if (kept.length > 0 && len + blk.length > 5200) break;
    kept.unshift(blk);
    len += blk.length;
  }
  const prompt = `${trimmedSys ? `<|im_start|>system\n${trimmedSys}<|im_end|>\n` : ''}${kept.join('')}<|im_start|>assistant\n`;
  let models = [];
  try {
    const ms = await fetch(`${HORDE_BASE_URL}/status/models?type=text`, { signal }).then((r) => r.json());
    models = (Array.isArray(ms) ? ms : [])
      .filter((m) => Number(m?.count || 0) >= 1 && !/(270m|1\.7b|0\.5b|e2b|nano)/i.test(String(m?.name || '')))
      .sort((a, b) => Number(a?.eta ?? 999) - Number(b?.eta ?? 999))
      .slice(0, 8)
      .map((m) => String(m.name || '').trim())
      .filter(Boolean);
  } catch {}
  const body = {
    prompt,
    params: { max_length: 280, max_context_length: 2048, temperature: Math.min(1.2, Math.max(0.4, temperature)), top_p: 0.92, rep_pen: 1.12, stop_sequence: ['<|im_end|>', '<|im_start|>', '<|eot_id|>', '</s>'] }
  };
  if (models.length > 0) body.models = models;
  const sub = await fetch(`${HORDE_BASE_URL}/generate/text/async`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: '0000000000', 'Client-Agent': 'ArcforgeWorlds:1.0:anon' },
    signal,
    body: JSON.stringify(body)
  });
  if (!sub.ok) throw new Error(`Horde HTTP ${sub.status}`);
  const sj = await sub.json();
  if (!sj?.id) throw new Error('Horde missing job id');
  const deadline = Date.now() + 45000;
  while (Date.now() < deadline) {
    if (signal?.aborted) throw new Error('Aborted');
    await new Promise((r) => setTimeout(r, 1000));
    const st = await fetch(`${HORDE_BASE_URL}/generate/text/status/${sj.id}`, { signal }).then((r) => r.json());
    if (st?.done) {
      const clean = String(st.generations?.[0]?.text || '')
        .replace(/<think>[\s\S]*?<\/think>/gi, '')
        .replace(/^<think>[\s\S]*/i, '')
        .replace(/(<\|im_end\|>|<\|im_start\|>|<\|eot_id\|>|<\/s>)/gi, '')
        .trim();
      if (!clean) throw new Error('Horde empty output');
      if (onToken) onToken(clean, clean);
      return clean;
    }
    if (st?.faulted) throw new Error('Horde worker faulted');
  }
  throw new Error('Horde timeout');
}

function isFreeCloudEndpoint(endpoint) {
  const b = String(endpoint || '').trim().toLowerCase();
  return b.includes('text.pollinations.ai') || b.includes('kepler.ai.cloud.ovh.net');
}

function normalizeMessages(rawMessages) {
  const sysParts = [];
  const convo = [];
  for (const m of rawMessages || []) {
    const content = String(m?.content || '').trim();
    if (!content) continue;
    if (m.role === 'system') {
      sysParts.push(content);
    } else {
      const role = m.role === 'assistant' ? 'assistant' : 'user';
      const prev = convo[convo.length - 1];
      if (prev && prev.role === role) prev.content = `${prev.content}\n\n${content}`;
      else convo.push({ role, content });
    }
  }
  if (convo.length > 0 && convo[0].role === 'assistant') {
    convo.unshift({ role: 'user', content: 'Scene setup: Continue seamlessly from the opening moment.' });
  }
  const out = [];
  if (sysParts.length > 0) out.push({ role: 'system', content: sysParts.join('\n\n') });
  return [...out, ...convo];
}

async function checkOllamaStatus(endpoint, apiKey = '') {
  const base = normalizeBaseUrl(endpoint);
  if (isFreeCloudEndpoint(base)) {
    return {
      online: true,
      models: [
        { name: 'auto' },
        { name: 'aihorde' },
        { name: 'DeepSeek-V4.1-Flash-1017' },
        { name: 'Mistral-Small-3.2-24B-Instruct-2506' },
        { name: 'Meta-Llama-3_3-70B-Instruct' },
        { name: 'Qwen3.8-27B' },
        { name: 'openai' }
      ],
      error: null
    };
  }
  const root = getOllamaRoot(endpoint);
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    const res = await fetch(`${root}/api/tags`, { signal: controller.signal });
    clearTimeout(timer);
    if (res.ok) {
      const data = await res.json();
      const models = Array.isArray(data.models)
        ? data.models.map((m) => ({
            name: m.name || m.model,
            size: m.size || 0,
            parameterSize: m.details?.parameter_size || '',
            quantization: m.details?.quantization_level || ''
          }))
        : [];
      return { online: true, models, error: null };
    }
  } catch {
    // Fallback to OpenAI-compatible /models check
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const headers = {};
    if (apiKey && apiKey.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`;
    const res = await fetch(`${base}/models`, { headers, signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) {
      return { online: false, models: [], error: `HTTP ${res.status}` };
    }
    const data = await res.json();
    const list = Array.isArray(data.data) ? data.data : Array.isArray(data.models) ? data.models : [];
    const models = list.map((m) => ({ name: m.id || m.name || m.model })).filter((m) => m.name);
    return { online: true, models, error: null };
  } catch (err) {
    return { online: false, models: [], error: err.message || 'Endpoint offline' };
  }
}

async function streamChat({ endpoint, model, apiKey, messages, temperature = 0.85, onToken, onThinking, signal }) {
  const base = normalizeBaseUrl(endpoint);
  const cleanMessages = normalizeMessages(messages);
  const usingFreeCloud = isFreeCloudEndpoint(base) && !(apiKey && apiKey.trim());

  if (usingFreeCloud) {
    const startIdx = freeRouteIdx % FREE_CLOUD_ROUTES.length;
    freeRouteIdx = (freeRouteIdx + 1) % FREE_CLOUD_ROUTES.length;
    const routes = [];
    for (let i = 0; i < FREE_CLOUD_ROUTES.length; i += 1) {
      routes.push(FREE_CLOUD_ROUTES[(startIdx + i) % FREE_CLOUD_ROUTES.length]);
    }
    const prefIdx = routes.findIndex((r) => r.id === model);
    if (prefIdx > 0) routes.unshift(...routes.splice(prefIdx, 1));

    let lastErr = null;
    for (const r of routes) {
      try {
        if (r.provider === 'horde') {
          return await invokeHordeDesktop(cleanMessages, temperature, signal, onToken);
        }
        const res = await fetch(r.url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal,
          body: JSON.stringify({ model: r.model, messages: cleanMessages, temperature, max_tokens: 700, stream: false })
        });
        if (!res.ok) {
          const txt = await res.text().catch(() => '');
          throw new Error(`HTTP ${res.status}: ${txt.slice(0, 180) || res.statusText}`);
        }
        const data = await res.json();
        const content = String(data?.choices?.[0]?.message?.content || data?.message?.content || '')
          .replace(/<think>[\s\S]*?<\/think>/gi, '')
          .trim();
        if (!content) throw new Error('Empty model response');
        if (onToken) onToken(content, content);
        return content;
      } catch (err) {
        if (err?.name === 'AbortError') throw err;
        lastErr = err;
      }
    }
    throw new Error(`Free cloud rate-limited (${lastErr?.message || 'busy'}). Retry in a few seconds or switch to local Ollama.`);
  }

  const targetUrl = isFreeCloudEndpoint(base) ? 'https://text.pollinations.ai/openai' : `${base}/chat/completions`;
  const headers = { 'Content-Type': 'application/json' };
  if (!isFreeCloudEndpoint(base) && apiKey && apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }

  const reqBody = {
    model: isFreeCloudEndpoint(base) ? 'openai' : (model || 'qwen2.5:7b'),
    messages: cleanMessages,
    temperature,
    stream: !isFreeCloudEndpoint(base)
  };
  if (!isFreeCloudEndpoint(base)) {
    reqBody.frequency_penalty = 0.55;
    reqBody.presence_penalty = 0.45;
  }

  const res = await fetch(targetUrl, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify(reqBody)
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Model API error (HTTP ${res.status}): ${text.slice(0, 300) || res.statusText}`);
  }

  const ctype = (res.headers.get('content-type') || '').toLowerCase();
  if (!res.body || !res.body.getReader || ctype.includes('application/json')) {
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content || data?.message?.content || '';
    if (!String(content).trim()) throw new Error('The AI model returned an empty response.');
    if (onToken) onToken(content, content);
    return content;
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder('utf-8');
  let buffer = '';
  let fullText = '';
  let thinkingText = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() || '';

    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line || !line.startsWith('data:')) continue;
      const payload = line.slice(5).trim();
      if (payload === '[DONE]') continue;
      try {
        const parsed = JSON.parse(payload);
        const choice = parsed?.choices?.[0];
        const reasoning = choice?.delta?.reasoning ?? choice?.delta?.thinking ?? '';
        if (reasoning) {
          thinkingText += reasoning;
          if (onThinking) onThinking(reasoning, thinkingText);
        }
        const delta = choice?.delta?.content ?? choice?.message?.content ?? '';
        if (delta) {
          fullText += delta;
          if (onToken) onToken(delta, fullText);
        }
      } catch {
        // Ignore partial SSE chunk parse edge cases
      }
    }
  }

  if (!fullText.trim()) {
    throw new Error('The AI model returned an empty response.');
  }
  return fullText;
}

async function completeChat({ endpoint, model, apiKey, messages, temperature = 0.2 }) {
  const base = normalizeBaseUrl(endpoint);
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey && apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 90000);
  try {
    const res = await fetch(`${base}/chat/completions`, {
      method: 'POST',
      headers,
      signal: controller.signal,
      body: JSON.stringify({
        model: model || 'qwen2.5:7b',
        messages,
        temperature,
        stream: false
      })
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = await res.json();
    return data?.choices?.[0]?.message?.content || '';
  } finally {
    clearTimeout(timer);
  }
}

module.exports = {
  checkOllamaStatus,
  streamChat,
  completeChat
};
