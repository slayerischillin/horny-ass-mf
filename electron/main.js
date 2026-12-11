const { app, BrowserWindow, ipcMain, dialog, protocol, net, shell } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const { WORLDS } = require('./worlds');
const { ALL_CHARACTERS, hydrateCharacter, searchCharacters, MINOR_SAFEGUARD_RE } = require('./characterUniverse');
const { containsBannedContent, checkMinorSafety, checkCensorSafety } = require('./banList');
const { ensureLifeState, grantXp, advanceDay } = require('./lifeSim');
const { findCachedFile, resolveMotherPortrait, downloadToCache } = require('./portraitFetcher');
const {
  ensureMemoryBank,
  searchAllMemories,
  formatMemoryPrompt,
  buildExtractionMessages,
  mergeExtractedMemories,
  enforceNpcOnlyOutput
} = require('./memoryEngine');
const { checkOllamaStatus, streamChat, completeChat } = require('./ollamaClient');
const {
  getAvatarsDir,
  loadStore,
  saveStore,
  saveAvatarFromDataUrl,
  saveAvatarFromFile
} = require('./storage');

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'arcforge-avatar',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true
    }
  }
]);

let mainWindow = null;
let store = null;
let runtimeApiKey = '';
let activeAbortController = null;
let expandAbortController = null;

function uid(prefix) {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

function findChat(id) {
  return store.chats.find((c) => c.id === id) || null;
}

function findPersona(id) {
  return store.personas.find((p) => p.id === id) || store.personas[0] || null;
}

function notifyStore() {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('store:updated', store);
  }
}

async function runMemoryExtraction(chat) {
  if (!chat || !store.settings.autoExtractMemory) return false;
  const mb = ensureMemoryBank(chat);
  const lastIdx = mb.lastExtractedCount || 0;
  if (chat.messages.length <= lastIdx) return false;

  const sliceStart = Math.max(0, chat.messages.length - 4);
  const slice = chat.messages.slice(sliceStart);
  const extractionMsgs = buildExtractionMessages(chat, slice, sliceStart + 1);

  try {
    const raw = await completeChat({
      endpoint: store.settings.endpoint,
      model: store.settings.model,
      apiKey: runtimeApiKey,
      messages: extractionMsgs,
      temperature: 0.15
    });
    const ok = mergeExtractedMemories(chat, raw, chat.messages.length);
    if (ok) {
      saveStore(app, store);
      notifyStore();
    }
    return ok;
  } catch {
    return false;
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1420,
    height: 900,
    minWidth: 1040,
    minHeight: 680,
    backgroundColor: '#06070c',
    title: 'Arcforge Worlds',
    frame: false,
    titleBarStyle: 'hidden',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  mainWindow.loadFile(path.join(__dirname, '..', 'src', 'index.html'));
}

app.whenReady().then(() => {
  protocol.handle('arcforge-avatar', (request) => {
    const url = new URL(request.url);
    let filePath = '';
    if (url.hostname === 'cache' && url.pathname) {
      const filename = path.basename(decodeURIComponent(url.pathname));
      filePath = path.join(getAvatarsDir(app), 'cache', filename);
    } else {
      const filename = path.basename(decodeURIComponent(url.hostname || url.pathname));
      filePath = path.join(getAvatarsDir(app), filename);
    }
    if (!fs.existsSync(filePath)) {
      return new Response('Not Found', { status: 404 });
    }
    return net.fetch(pathToFileURL(filePath).toString());
  });

  store = loadStore(app);
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

ipcMain.handle('window:control', (_event, action) => {
  if (!mainWindow) return false;
  if (action === 'minimize') mainWindow.minimize();
  else if (action === 'maximize') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  } else if (action === 'close') mainWindow.close();
  return mainWindow.isMaximized();
});

ipcMain.handle('app:init', async () => {
  const ollama = await checkOllamaStatus(store.settings.endpoint, runtimeApiKey);
  if (ollama.online && ollama.models.length > 0) {
    const hasConfigured = ollama.models.some((m) => m.name === store.settings.model);
    if (!hasConfigured) {
      store.settings.model = ollama.models[0].name;
      saveStore(app, store);
    }
  }
  return { store, worlds: WORLDS, mothersCount: ALL_CHARACTERS.length, ollama };
});

let cachedShuffleOrder = null;

function getShuffledCharacters(reshuffle = false) {
  if (!cachedShuffleOrder || reshuffle) {
    const arr = [...ALL_CHARACTERS];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    cachedShuffleOrder = arr;
  }
  return cachedShuffleOrder;
}

ipcMain.handle('mothers:query', (_event, payload = {}) => {
  const q = String(payload.search || '').trim().toLowerCase();
  if (containsBannedContent(q)) {
    return { totalCatalog: ALL_CHARACTERS.length, totalMatched: 0, items: [] };
  }
  const cat = String(payload.category || 'All');
  const offset = Math.max(0, Number(payload.offset || 0));
  const limit = Math.min(120, Math.max(12, Number(payload.limit || 48)));
  const pool = payload.random && !q ? getShuffledCharacters(Boolean(payload.reshuffle)) : ALL_CHARACTERS;
  const withTier = pool.map((m) => {
    const minor = MINOR_SAFEGUARD_RE.test(`${m?.name || ''} ${m?.universe || ''}`);
    const ov = !minor ? store.tierOverrides?.[m.id] : null;
    const tier = ov === 'Mature' || ov === 'Standard' ? ov : (m.tier || (m.isMature ? 'Mature' : 'Standard'));
    return { ...m, tier, isMature: tier === 'Mature' };
  });
  const filtered = searchCharacters(withTier, q, cat);

  const page = filtered.slice(offset, offset + limit).map((m) =>
    hydrateCharacter(m, store.motherPortraits || {}, (id) => findCachedFile(app, id), store.tierOverrides || {}, store.userCustomPortraits || {})
  );

  return {
    totalCatalog: ALL_CHARACTERS.length,
    totalMatched: filtered.length,
    items: page
  };
});

ipcMain.handle('mothers:setTier', (_event, payload) => {
  const { motherId, tier } = payload || {};
  const m = ALL_CHARACTERS.find((x) => x.id === motherId);
  if (!m) throw new Error('Character not found');
  const minor = MINOR_SAFEGUARD_RE.test(`${m?.name || ''} ${m?.universe || ''}`);
  if (tier === 'Mature') {
    if (minor) throw new Error('Underage/minor characters must stay Standard.');
    if (!store.settings.uncensored) throw new Error('Mature mode requires 18+ birthday verification.');
  }
  const next = tier === 'Mature' ? 'Mature' : 'Standard';
  if (!store.tierOverrides) store.tierOverrides = {};
  store.tierOverrides[motherId] = next;
  saveStore(app, store);
  return { store, tier: next, isMature: next === 'Mature' };
});

ipcMain.handle('mothers:resolvePortrait', async (_event, motherId) => {
  const m = ALL_CHARACTERS.find((x) => x.id === motherId);
  if (!m || !m.isCurated) return '';
  return resolveMotherPortrait(app, m, store.motherPortraits || {});
});

ipcMain.handle('mothers:setPortrait', async (_event, payload) => {
  const { motherId, mode, imageUrl } = payload || {};
  const m = ALL_CHARACTERS.find((x) => x.id === motherId);
  if (!m) throw new Error('Character not found');
  if (!store.motherPortraits) store.motherPortraits = {};

  let saved = '';
  if (mode === 'pickFile') {
    const res = await dialog.showOpenDialog(mainWindow, {
      title: `Choose PFP for ${m.name}`,
      properties: ['openFile'],
      filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }]
    });
    if (res.canceled || !res.filePaths?.length) return '';
    saved = saveAvatarFromFile(app, res.filePaths[0], m.id);
  } else if (mode === 'url' && imageUrl) {
    saved = await downloadToCache(app, `${m.id}_custom_${Date.now()}`, String(imageUrl).trim());
    if (!saved) throw new Error('Could not download image from that URL.');
  }

  if (saved) {
    store.motherPortraits[m.id] = saved;
    if (!store.userCustomPortraits) store.userCustomPortraits = {};
    store.userCustomPortraits[m.id] = true;
    saveStore(app, store);
  }
  return saved;
});

ipcMain.handle('shell:openGoogleImages', async (_event, query) => {
  const url = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(String(query || '').trim())}`;
  await shell.openExternal(url);
  return true;
});

ipcMain.handle('ollama:status', async () => {
  return checkOllamaStatus(store.settings.endpoint, runtimeApiKey);
});

ipcMain.handle('settings:save', async (_event, payload) => {
  if (payload.endpoint !== undefined) store.settings.endpoint = String(payload.endpoint).trim() || 'http://127.0.0.1:11434/v1';
  if (payload.model !== undefined) store.settings.model = String(payload.model).trim() || 'qwen2.5:7b';
  if (payload.temperature !== undefined) store.settings.temperature = Number(payload.temperature) || 0.85;
  if (payload.autoExtractMemory !== undefined) store.settings.autoExtractMemory = Boolean(payload.autoExtractMemory);
  if (payload.showMemoryBadges !== undefined) store.settings.showMemoryBadges = Boolean(payload.showMemoryBadges);
  if (payload.userBirthday !== undefined && !store.settings.userBirthday) {
    const bdayStr = String(payload.userBirthday || '').trim();
    store.settings.userBirthday = bdayStr;
    if (bdayStr) {
      const dob = new Date(bdayStr);
      if (!Number.isNaN(dob.getTime())) {
        const now = new Date();
        let age = now.getFullYear() - dob.getFullYear();
        const m = now.getMonth() - dob.getMonth();
        if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
        store.settings.uncensored = age >= 18;
      } else {
        store.settings.uncensored = false;
      }
    } else {
      store.settings.uncensored = false;
    }
  }
  if (typeof payload.apiKey === 'string' && payload.apiKey.trim()) {
    runtimeApiKey = payload.apiKey.trim();
  } else if (payload.clearApiKey) {
    runtimeApiKey = '';
  }
  saveStore(app, store);
  const ollama = await checkOllamaStatus(store.settings.endpoint, runtimeApiKey);
  return { store, ollama };
});

const PERSONA_TEXT_FIELDS = [
  'title', 'pronouns', 'age', 'alignment', 'powerTier',
  'appearance', 'outfit', 'marks', 'abilities', 'fightingStyle',
  'personality', 'speechStyle', 'flaws', 'goals', 'backstory', 'secret'
];

ipcMain.handle('persona:save', (_event, persona) => {
  const cleanAvatar = persona.avatar
    ? saveAvatarFromDataUrl(app, persona.avatar, 'persona') || persona.avatar
    : '';

  if (persona.id) {
    const existing = store.personas.find((p) => p.id === persona.id);
    if (existing) {
      existing.name = String(persona.name || 'Unnamed').trim();
      for (const f of PERSONA_TEXT_FIELDS) {
        existing[f] = String(persona[f] || '');
      }
      existing.avatar = cleanAvatar;
      saveStore(app, store);
      return { store, persona: existing };
    }
  }

  const created = {
    id: uid('persona'),
    name: String(persona.name || 'Unnamed').trim(),
    avatar: cleanAvatar
  };
  for (const f of PERSONA_TEXT_FIELDS) {
    created[f] = String(persona[f] || '');
  }
  store.personas.push(created);
  store.activePersonaId = created.id;
  saveStore(app, store);
  return { store, persona: created };
});

ipcMain.handle('persona:generateAi', async (_event, concept) => {
  const seed = String(concept || '').trim();
  if (!seed) throw new Error('Enter a character concept first.');
  const raw = await completeChat({
    endpoint: store.settings.endpoint,
    model: store.settings.model,
    apiKey: runtimeApiKey,
    temperature: 0.85,
    messages: [
      {
        role: 'system',
        content:
          'You design super-advanced, deeply detailed RPG player personas. Return STRICT valid JSON only with these exact keys:\n' +
          '{\n' +
          '  "name": "character name",\n' +
          '  "title": "epithet or role (e.g. Exiled Uchiha Tactician)",\n' +
          '  "pronouns": "he/him or she/her or they/them",\n' +
          '  "age": "adult age or stage",\n' +
          '  "alignment": "e.g. Chaotic Good / Ruthless Pragmatist",\n' +
          '  "powerTier": "power rank or social status",\n' +
          '  "appearance": "vivid physical description (eyes, hair, build, aura)",\n' +
          '  "outfit": "signature clothes, armor, or luxury wear",\n' +
          '  "marks": "scars, tattoos, seals, or distinct features",\n' +
          '  "abilities": "detailed powers, skills, or talents",\n' +
          '  "fightingStyle": "tactics, weapons, or social strategy",\n' +
          '  "personality": "layered core traits and contradictions",\n' +
          '  "speechStyle": "how they talk, tone, catchphrases, silence habits",\n' +
          '  "flaws": "real vulnerabilities, blind spots, or emotional triggers",\n' +
          '  "goals": "immediate and long-term ambitions",\n' +
          '  "backstory": "rich history and family/faction ties",\n' +
          '  "secret": "a hidden truth NPCs do not know yet"\n' +
          '}'
      },
      { role: 'user', content: `Concept: ${seed}` }
    ]
  });
  const cleaned = String(raw || '').replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
  const s = cleaned.indexOf('{');
  const e = cleaned.lastIndexOf('}');
  if (s === -1 || e <= s) throw new Error('Could not parse AI persona JSON.');
  return JSON.parse(cleaned.slice(s, e + 1));
});

ipcMain.handle('persona:delete', (_event, id) => {
  if (store.personas.length <= 1) {
    throw new Error('You need at least one persona.');
  }
  store.personas = store.personas.filter((p) => p.id !== id);
  if (store.activePersonaId === id) {
    store.activePersonaId = store.personas[0].id;
  }
  saveStore(app, store);
  return store;
});

ipcMain.handle('persona:setActive', (_event, id) => {
  if (store.personas.some((p) => p.id === id)) {
    store.activePersonaId = id;
    saveStore(app, store);
  }
  return store;
});

ipcMain.handle('chat:expandSituations', async (_event, payload) => {
  if (containsBannedContent(`${payload.situation || ''} ${payload.worldRules || ''}`)) {
    throw new Error('This character or topic is blocked.');
  }
  const activeP = findPersona(payload.personaId || store.activePersonaId);
  const minorErr = checkCensorSafety(`${payload.situation || ''} ${payload.worldRules || ''}`, activeP, Boolean(store.settings.uncensored));
  if (minorErr) {
    throw new Error(minorErr);
  }
  if (expandAbortController) {
    expandAbortController.abort();
  }
  expandAbortController = new AbortController();
  const signal = expandAbortController.signal;

  const worldObj = WORLDS.find((w) => w.id === payload.worldId) || null;
  const seed = String(payload.situation || '').trim();
  const rules = String(payload.worldRules || '').trim();
  const worldName = worldObj ? worldObj.name : 'Custom Universe';
  const lore = worldObj ? worldObj.lorePrimer : '';

  const prompt = [
    {
      role: 'system',
      content:
        'You are a precision RPG scenario architect. Take the user\'s EXACT typed situation and expand it into 5 DIFFERENT, DETAILED starting variations in FIRST-PERSON ("I" / "my") perspective.\n' +
        'CRITICAL GROUNDING RULES:\n' +
        '1. STRICT PREMISE LOCK: Every single one of the 5 variations MUST stay directly anchored to the EXACT characters, roles, relationship, setting, and premise the user typed. Never ignore, replace, or rewrite the user\'s premise into an unrelated battle or random villain plot.\n' +
        '2. NO UNREQUESTED PLOT HIJACKING: Do NOT inject unrelated canon events (such as Aizen, Sokyoku Hill, Hollowfication, or random enemy ambushes) unless the user mentioned them in their text. Keep character personalities true to their real lore/identity.\n' +
        '3. PRESERVE EXACT ROLES: If the user specifies who is their mother, rival, mentor, etc., or what is happening right now, preserve those exact roles in all 5 options.\n' +
        '4. 5 DISTINCT ANGLES ON THE SAME PREMISE: Vary the pacing, mood, dialogue tension, setting details, or immediate turning point—all flowing naturally out of the user\'s exact words.\n' +
        '5. SHORT HOOK TAGS: loreHooks must be 3 to 4 short tags matching the user\'s scenario.\n' +
        'Return STRICT valid JSON only:\n' +
        '{\n' +
        '  "variations": [\n' +
        '    {\n' +
        '      "title": "Short dramatic title (3-6 words)",\n' +
        '      "angle": "2-3 word angle",\n' +
        '      "loreHooks": ["Short Tag 1", "Short Tag 2", "Short Tag 3"],\n' +
        '      "situation": "4 to 6 detailed first-person sentences expanding directly from the user\'s exact premise."\n' +
        '    }\n' +
        '  ]\n' +
        '}\n' +
        'Output exactly 5 distinct variations.'
    },
    {
      role: 'user',
      content:
        `Universe: ${worldName}\n` +
        (lore ? `Optional World Flavor (use ONLY if compatible with the user's premise): ${lore}\n` : '') +
        (rules ? `User Extra World Rules: ${rules}\n` : '') +
        `MANDATORY USER PREMISE (stay 100% faithful to what is written here): "${seed || 'Create 5 detailed opening situations in this universe.'}"`
    }
  ];

  const base = String(store.settings.endpoint || 'http://127.0.0.1:11434/v1').trim().replace(/\/+$/, '');
  const headers = { 'Content-Type': 'application/json' };
  if (runtimeApiKey) headers.Authorization = `Bearer ${runtimeApiKey}`;

  const res = await fetch(`${base}/chat/completions`, {
    method: 'POST',
    headers,
    signal,
    body: JSON.stringify({
      model: store.settings.model || 'qwen2.5:7b',
      messages: prompt,
      temperature: 0.85,
      stream: false
    })
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const raw = data?.choices?.[0]?.message?.content || '';

  const cleaned = String(raw || '')
    .replace(/^```(?:json)?/i, '')
    .replace(/```$/i, '')
    .trim();
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end <= start) {
    throw new Error('Could not parse situation variations from model output.');
  }
  const parsed = JSON.parse(cleaned.slice(start, end + 1));
  if (!Array.isArray(parsed.variations) || parsed.variations.length === 0) {
    throw new Error('Model returned no situation variations.');
  }
  return parsed.variations.slice(0, 5);
});

ipcMain.handle('chat:create', (_event, payload) => {
  if (containsBannedContent(`${payload.name || ''} ${payload.narratorName || ''} ${payload.situation || ''} ${payload.worldRules || ''}`)) {
    throw new Error('This character or topic is blocked.');
  }
  const activeP = findPersona(payload.personaId || store.activePersonaId);
  const minorErr = checkCensorSafety(`${payload.situation || ''} ${payload.worldRules || ''}`, activeP, Boolean(store.settings.uncensored));
  if (minorErr) {
    throw new Error(minorErr);
  }
  const worldObj = WORLDS.find((w) => w.id === payload.worldId) || null;
  const chat = {
    id: uid('story'),
    name: String(payload.name || worldObj?.name || 'Custom RPG').trim(),
    worldId: worldObj ? worldObj.id : 'custom',
    worldName: String(payload.worldName || worldObj?.name || 'Custom RPG').trim(),
    worldAvatar: payload.worldAvatar ? saveAvatarFromDataUrl(app, payload.worldAvatar, 'world') || payload.worldAvatar : '',
    narratorName: String(payload.narratorName || 'Story Narrator').trim(),
    narratorTraits: String(payload.narratorTraits || '').trim(),
    narratorAvatar: payload.narratorAvatar ? saveAvatarFromDataUrl(app, payload.narratorAvatar, 'narrator') || payload.narratorAvatar : '',
    personaId: payload.personaId || store.activePersonaId,
    personaSnapshot: String(payload.personaSnapshot || '').trim(),
    worldRules: String(payload.worldRules || '').trim(),
    situation: String(payload.situation || '').trim(),
    tier: payload.tier === 'Mature' && store.settings.uncensored ? 'Mature' : 'Standard',
    textingMode: payload.textingMode !== false,
    messages: [],
    createdAt: Date.now(),
    updatedAt: Date.now()
  };
  ensureMemoryBank(chat);
  ensureLifeState(chat);
  store.chats.unshift(chat);
  saveStore(app, store);
  return { store, chat };
});

ipcMain.handle('chat:updateMeta', (_event, payload) => {
  const chat = findChat(payload.id);
  if (!chat) throw new Error('Story not found');
  if (payload.name !== undefined) chat.name = String(payload.name).trim() || chat.name;
  if (payload.narratorName !== undefined) chat.narratorName = String(payload.narratorName).trim() || 'Story Narrator';
  if (payload.narratorTraits !== undefined) chat.narratorTraits = String(payload.narratorTraits);
  if (payload.worldRules !== undefined) chat.worldRules = String(payload.worldRules);
  if (payload.situation !== undefined) chat.situation = String(payload.situation);
  if (payload.personaId !== undefined) chat.personaId = payload.personaId;
  if (payload.personaSnapshot !== undefined) chat.personaSnapshot = String(payload.personaSnapshot);
  if (payload.textingMode !== undefined) chat.textingMode = Boolean(payload.textingMode);
  if (payload.tier !== undefined) chat.tier = payload.tier === 'Mature' && store.settings.uncensored ? 'Mature' : 'Standard';
  if (payload.narratorAvatar !== undefined) {
    chat.narratorAvatar = payload.narratorAvatar
      ? saveAvatarFromDataUrl(app, payload.narratorAvatar, 'narrator') || payload.narratorAvatar
      : '';
  }
  if (payload.worldAvatar !== undefined) {
    chat.worldAvatar = payload.worldAvatar
      ? saveAvatarFromDataUrl(app, payload.worldAvatar, 'world') || payload.worldAvatar
      : '';
  }
  chat.updatedAt = Date.now();
  saveStore(app, store);
  return { store, chat };
});

ipcMain.handle('chat:nextDay', (_event, payload) => {
  const chat = findChat(payload?.chatId);
  if (!chat) throw new Error('Story not found.');
  const result = advanceDay(chat);
  chat.updatedAt = Date.now();
  saveStore(app, store);
  broadcastStore();
  return { chat, ...result };
});

ipcMain.handle('chat:delete', (_event, id) => {
  store.chats = store.chats.filter((c) => c.id !== id);
  saveStore(app, store);
  return store;
});

ipcMain.handle('chat:abort', () => {
  if (activeAbortController) {
    activeAbortController.abort();
    activeAbortController = null;
  }
  return true;
});

ipcMain.handle('chat:switchVariant', (_event, { chatId, messageId, delta }) => {
  const chat = findChat(chatId);
  if (!chat) throw new Error('Story not found.');
  const msg = chat.messages.find((m) => m.id === messageId);
  if (!msg || !Array.isArray(msg.variants) || msg.variants.length < 2) return { store, chat };
  const len = msg.variants.length;
  const next = ((msg.variantIndex || 0) + delta + len) % len;
  msg.variantIndex = next;
  msg.content = msg.variants[next];
  saveStore(app, store);
  return { store, chat };
});

ipcMain.handle('chat:enhanceInput', async (_event, { chatId, text }) => {
  const chat = findChat(chatId);
  const rawText = String(text || '').trim();
  if (!rawText) return '';
  const enhanced = await completeChat({
    endpoint: store.settings.endpoint,
    model: store.settings.model,
    apiKey: runtimeApiKey,
    temperature: 0.75,
    messages: [
      {
        role: 'system',
        content:
          'You rewrite a player roleplay action into vivid, atmospheric 2-4 sentence anime roleplay prose using *actions* and "dialogue". Keep the exact user intent and do NOT control NPCs. Output only the rewritten player action.'
      },
      {
        role: 'user',
        content: `Universe: ${chat?.worldName || 'Anime RPG'}\nDraft action: ${rawText}`
      }
    ]
  });
  return enhanced.trim() || rawText;
});

ipcMain.handle('chat:generate', async (_event, payload) => {
  const { chatId, mode, text } = payload;
  if (containsBannedContent(text || '')) {
    throw new Error('This character or topic is blocked.');
  }
  const chat = findChat(chatId);
  if (!chat) throw new Error('Story not found.');

  ensureMemoryBank(chat);
  ensureLifeState(chat);
  const worldObj = WORLDS.find((w) => w.id === chat.worldId) || null;
  const persona = findPersona(chat.personaId || store.activePersonaId);
  const minorErr = checkCensorSafety(`${chat.situation || ''} ${text || ''}`, persona, Boolean(store.settings.uncensored));
  if (minorErr) {
    throw new Error(minorErr);
  }

  let retryTargetMsg = null;
  let promptQuery = '';
  let appendTargetIndex = -1;

  if (mode === 'start') {
    if (chat.messages.length > 0) throw new Error('Story already started.');
    promptQuery = `Continue directly inside the exact situation written by the user without changing the characters, roles, setting, or plot: "${chat.situation}". Pick up right from that moment. Portray ONLY ${chat.narratorName || 'the NPCs'} and the scene. Do NOT write dialogue or actions for ${persona?.name || 'the user'}.`;
  } else if (mode === 'send') {
    const clean = String(text || '').trim();
    if (!clean) throw new Error('Message cannot be empty.');
    chat.messages.push({
      id: uid('msg'),
      role: 'user',
      content: clean,
      createdAt: Date.now()
    });
    promptQuery = clean;
  } else if (mode === 'retry') {
    if (chat.messages.length === 0) throw new Error('Nothing to regenerate.');
    const last = chat.messages[chat.messages.length - 1];
    if (last.role === 'assistant') {
      retryTargetMsg = last;
    }
    const prevUser = [...chat.messages].reverse().find((m) => m.role === 'user');
    promptQuery = prevUser
      ? prevUser.content
      : `Begin the opening scene directly in this situation: ${chat.situation}.`;
  } else if (mode === 'continue') {
    if (chat.messages.length === 0) throw new Error('Start the story first.');
    const last = chat.messages[chat.messages.length - 1];
    if (last.role === 'assistant') {
      appendTargetIndex = chat.messages.length - 1;
    }
    promptQuery = 'Continue the current scene seamlessly from where it left off, advancing NPC actions and dialogue without controlling the user.';
  } else {
    throw new Error('Unknown generation mode.');
  }

  // Temporarily exclude retryTargetMsg from prompt context during regeneration
  const originalMessages = chat.messages;
  if (retryTargetMsg) {
    chat.messages = originalMessages.slice(0, -1);
  }
  const { systemPrompt, recentMessages, verbatimCount } = formatMemoryPrompt(chat, persona, worldObj, promptQuery);
  chat.messages = originalMessages;

  const apiMessages = [{ role: 'system', content: systemPrompt }, ...recentMessages];
  if (mode === 'start' || mode === 'continue') {
    apiMessages.push({ role: 'user', content: promptQuery });
  }

  activeAbortController = new AbortController();
  const streamId = uid('stream');

  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('chat:stream', {
      type: 'start',
      streamId,
      chatId,
      mode,
      verbatimCount
    });
  }

  try {
    const generated = await streamChat({
      endpoint: store.settings.endpoint,
      model: store.settings.model,
      apiKey: runtimeApiKey,
      messages: apiMessages,
      temperature: store.settings.temperature,
      signal: activeAbortController.signal,
      onThinking: () => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('chat:stream', {
            type: 'thinking',
            streamId,
            chatId
          });
        }
      },
      onToken: (delta, full) => {
        if (mainWindow && !mainWindow.isDestroyed()) {
          mainWindow.webContents.send('chat:stream', {
            type: 'token',
            streamId,
            chatId,
            delta,
            full
          });
        }
      }
    });

    const cleanOut = enforceNpcOnlyOutput(generated, persona?.name);
    if (mode === 'retry' && retryTargetMsg) {
      if (!Array.isArray(retryTargetMsg.variants)) {
        retryTargetMsg.variants = [retryTargetMsg.content];
      }
      retryTargetMsg.variants.push(cleanOut);
      retryTargetMsg.variantIndex = retryTargetMsg.variants.length - 1;
      retryTargetMsg.content = cleanOut;
      retryTargetMsg.updatedAt = Date.now();
    } else if (mode === 'continue' && appendTargetIndex >= 0) {
      const prev = chat.messages[appendTargetIndex].content;
      const merged = `${prev}\n\n${cleanOut}`;
      chat.messages[appendTargetIndex].content = merged;
      if (Array.isArray(chat.messages[appendTargetIndex].variants)) {
        const idx = chat.messages[appendTargetIndex].variantIndex || 0;
        chat.messages[appendTargetIndex].variants[idx] = merged;
      }
      chat.messages[appendTargetIndex].updatedAt = Date.now();
    } else {
      chat.messages.push({
        id: uid('msg'),
        role: 'assistant',
        content: cleanOut,
        variants: [cleanOut],
        variantIndex: 0,
        createdAt: Date.now()
      });
    }

    chat.updatedAt = Date.now();
    saveStore(app, store);

    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('chat:stream', { type: 'done', streamId, chatId });
    }

    runMemoryExtraction(chat);

    return { store, chat, verbatimCount };
  } catch (err) {
    if (err.name === 'AbortError') {
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.webContents.send('chat:stream', { type: 'aborted', streamId, chatId });
      }
      saveStore(app, store);
      return { store, chat, aborted: true };
    }
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.webContents.send('chat:stream', { type: 'error', streamId, chatId, error: err.message });
    }
    throw err;
  } finally {
    activeAbortController = null;
  }
});

ipcMain.handle('chat:editMessage', (_event, { chatId, messageId, content }) => {
  const chat = findChat(chatId);
  if (!chat) throw new Error('Story not found.');
  const msg = chat.messages.find((m) => m.id === messageId);
  if (!msg) throw new Error('Message not found.');
  const clean = String(content || '').trim();
  msg.content = clean;
  if (Array.isArray(msg.variants)) {
    msg.variants[msg.variantIndex || 0] = clean;
  }
  msg.updatedAt = Date.now();
  chat.updatedAt = Date.now();
  saveStore(app, store);
  return { store, chat };
});

ipcMain.handle('chat:rewindTo', (_event, { chatId, messageId }) => {
  const chat = findChat(chatId);
  if (!chat) throw new Error('Story not found.');
  const idx = chat.messages.findIndex((m) => m.id === messageId);
  if (idx === -1) throw new Error('Message not found.');
  chat.messages = chat.messages.slice(0, idx + 1);
  chat.updatedAt = Date.now();
  saveStore(app, store);
  return { store, chat };
});

ipcMain.handle('memory:addPin', (_event, { chatId, text }) => {
  const chat = findChat(chatId);
  if (!chat) throw new Error('Story not found.');
  const mb = ensureMemoryBank(chat);
  const clean = String(text || '').trim();
  if (!clean) throw new Error('Pinned memory cannot be empty.');
  mb.pinned.unshift({ id: uid('pin'), text: clean, createdAt: Date.now() });
  saveStore(app, store);
  return { store, chat };
});

ipcMain.handle('memory:addSemanticFact', (_event, { chatId, fact }) => {
  const chat = findChat(chatId);
  if (!chat) throw new Error('Story not found.');
  const mb = ensureMemoryBank(chat);
  mb.semantic.unshift({
    id: uid('sem'),
    category: String(fact.category || 'Lore').trim(),
    key: String(fact.key || 'Fact').trim(),
    value: String(fact.value || '').trim(),
    msgIndex: chat.messages.length,
    createdAt: Date.now()
  });
  saveStore(app, store);
  return { store, chat };
});

ipcMain.handle('memory:upsertRelationship', (_event, { chatId, rel }) => {
  const chat = findChat(chatId);
  if (!chat) throw new Error('Story not found.');
  const mb = ensureMemoryBank(chat);
  const charName = String(rel.character || '').trim();
  if (!charName) throw new Error('Character name required.');
  const existing = mb.relationships.find((r) => r.character.toLowerCase() === charName.toLowerCase());
  const trust = Math.max(0, Math.min(100, Number(rel.trust ?? 50)));
  if (existing) {
    existing.stance = String(rel.stance || existing.stance || 'Neutral').trim();
    existing.trust = trust;
    existing.notes = String(rel.notes || '').trim();
    existing.updatedAt = Date.now();
  } else {
    mb.relationships.push({
      id: uid('rel'),
      character: charName,
      stance: String(rel.stance || 'Neutral').trim(),
      trust,
      notes: String(rel.notes || '').trim(),
      updatedAt: Date.now()
    });
  }
  saveStore(app, store);
  return { store, chat };
});

ipcMain.handle('memory:updateWorldState', (_event, { chatId, worldState }) => {
  const chat = findChat(chatId);
  if (!chat) throw new Error('Story not found.');
  const mb = ensureMemoryBank(chat);
  mb.worldState = { ...mb.worldState, ...worldState };
  saveStore(app, store);
  return { store, chat };
});

ipcMain.handle('memory:deleteItem', (_event, { chatId, layer, itemId }) => {
  const chat = findChat(chatId);
  if (!chat) throw new Error('Story not found.');
  const mb = ensureMemoryBank(chat);
  if (['pinned', 'episodic', 'semantic', 'relationships'].includes(layer)) {
    mb[layer] = mb[layer].filter((item) => item.id !== itemId);
    saveStore(app, store);
  }
  return { store, chat };
});

ipcMain.handle('memory:search', (_event, { chatId, query }) => {
  const chat = findChat(chatId);
  if (!chat) throw new Error('Story not found.');
  return searchAllMemories(chat, query);
});

ipcMain.handle('memory:extractNow', async (_event, { chatId }) => {
  const chat = findChat(chatId);
  if (!chat) throw new Error('Story not found.');
  const mb = ensureMemoryBank(chat);
  mb.lastExtractedCount = Math.max(0, chat.messages.length - 4);
  const ok = await runMemoryExtraction(chat);
  return { ok, store, chat };
});

ipcMain.handle('avatar:pickFile', async (_event, prefix) => {
  const res = await dialog.showOpenDialog(mainWindow, {
    title: 'Choose Profile Picture (PFP)',
    properties: ['openFile'],
    filters: [{ name: 'Images', extensions: ['png', 'jpg', 'jpeg', 'webp', 'gif'] }]
  });
  if (res.canceled || !res.filePaths || res.filePaths.length === 0) return null;
  return saveAvatarFromFile(app, res.filePaths[0], prefix || 'pfp');
});

ipcMain.handle('avatar:saveDataUrl', (_event, { dataUrl, prefix }) => {
  return saveAvatarFromDataUrl(app, dataUrl, prefix || 'pfp');
});
