function normalizeBaseUrl(endpoint) {
  return String(endpoint || 'http://127.0.0.1:11434/v1').trim().replace(/\/+$/, '');
}

function getOllamaRoot(endpoint) {
  const base = normalizeBaseUrl(endpoint);
  return base.replace(/\/v1$/i, '');
}

async function checkOllamaStatus(endpoint, apiKey = '') {
  const base = normalizeBaseUrl(endpoint);
  if (base.includes('text.pollinations.ai')) {
    return {
      online: true,
      models: [{ name: 'openai' }, { name: 'mistral' }, { name: 'llama' }],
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
  const isPollinations = base.includes('text.pollinations.ai');
  const targetUrl = isPollinations ? 'https://text.pollinations.ai/openai' : `${base}/chat/completions`;
  const headers = { 'Content-Type': 'application/json' };
  if (!isPollinations && apiKey && apiKey.trim()) {
    headers.Authorization = `Bearer ${apiKey.trim()}`;
  }

  const reqBody = {
    model: isPollinations ? (['openai', 'mistral', 'llama'].includes(model) ? model : 'openai') : (model || 'qwen2.5:7b'),
    messages,
    temperature,
    stream: !isPollinations
  };
  if (!isPollinations) {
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
