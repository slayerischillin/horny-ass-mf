/* Standalone Mobile / iOS / PWA runtime bridge when running outside Electron */
(function () {
  if (window.arcforge) return;

  const STORAGE_KEY = 'arcforge_mobile_store_v1';
  const API_KEY_STORAGE = 'arcforge_mobile_api_key_v1';
  const OTA_CATALOG_KEY = 'arcforge_ota_catalog_v1';
  const OTA_CATALOG_URL = 'https://raw.githubusercontent.com/slayerischillin/horny-ass-mf/main/src/mobile-catalog.json';
  const DEFAULT_PC_LAN_ENDPOINT = 'http://10.0.0.9:11434/v1';
  const FREE_CLOUD_ENDPOINT = 'https://text.pollinations.ai/openai';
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
    { id: 'openai', provider: 'pollinations', url: FREE_CLOUD_ENDPOINT, model: 'openai' }
  ];
  const FREE_CLOUD_MODELS = [
    { name: 'auto' },
    { name: 'aihorde' },
    { name: 'DeepSeek-V4.1-Flash-1017' },
    { name: 'Mistral-Small-3.2-24B-Instruct-2506' },
    { name: 'Meta-Llama-3_3-70B-Instruct' },
    { name: 'Qwen3.8-27B' },
    { name: 'openai' }
  ];
  let freeRouteCursor = 0;
  const routeCooldownUntil = new Map();
  let cachedHordeModels = { ts: 0, models: [] };

  function isFreeCloudEndpoint(endpoint) {
    const base = String(endpoint || FREE_CLOUD_ENDPOINT).trim().toLowerCase();
    return base.includes('text.pollinations.ai') || base.includes('kepler.ai.cloud.ovh.net') || base === 'free-cloud';
  }

  let CATALOG = window.__ARCFORGE_CATALOG__ || { worlds: [], characters: [], canonProfiles: {}, universeLore: {} };
  try {
    const otaRaw = localStorage.getItem(OTA_CATALOG_KEY);
    if (otaRaw) {
      const otaParsed = JSON.parse(otaRaw);
      if (Array.isArray(otaParsed?.characters) && otaParsed.characters.length > 0) {
        CATALOG = otaParsed;
      }
    }
  } catch {}
  let WORLDS = CATALOG.worlds || [];
  let ALL_CHARACTERS = CATALOG.characters || [];

  async function syncOtaCatalog() {
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 5000);
      const res = await fetch(`${OTA_CATALOG_URL}?t=${Date.now()}`, { signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) return false;
      const fresh = await res.json();
      if (Array.isArray(fresh?.characters) && fresh.characters.length > 0) {
        CATALOG = fresh;
        WORLDS = fresh.worlds || WORLDS;
        ALL_CHARACTERS = fresh.characters;
        cachedShuffled = null;
        try { localStorage.setItem(OTA_CATALOG_KEY, JSON.stringify(fresh)); } catch {}
        return true;
      }
    } catch {}
    return false;
  }

  const streamListeners = new Set();
  const storeListeners = new Set();
  let activeAbortController = null;
  let cachedShuffled = null;

  function uid(prefix) {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function createDefaultStore() {
    const isMobileDevice = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
    return {
      version: 2,
      settings: {
        endpoint: isMobileDevice ? FREE_CLOUD_ENDPOINT : 'http://127.0.0.1:11434/v1',
        model: isMobileDevice ? 'auto' : 'qwen2.5:7b',
        temperature: 0.85,
        autoExtractMemory: true,
        showMemoryBadges: true,
        userBirthday: '',
        uncensored: false
      },
      activePersonaId: 'persona_default',
      motherPortraits: {},
      userCustomPortraits: {},
      tierOverrides: {},
      personas: [
        {
          id: 'persona_default',
          name: 'Wanderer',
          title: 'Unbound Traveler',
          pronouns: 'they/them',
          age: 'Adult',
          alignment: 'Chaotic Neutral',
          powerTier: 'Adaptive',
          appearance: '',
          outfit: '',
          marks: '',
          abilities: '',
          fightingStyle: '',
          personality: '',
          speechStyle: '',
          flaws: '',
          goals: '',
          backstory: '',
          secret: '',
          avatar: ''
        }
      ],
      chats: []
    };
  }

  function loadStore() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const base = createDefaultStore();
        const mergedSettings = { ...base.settings, ...(parsed.settings || {}) };
        if (isFreeCloudEndpoint(mergedSettings.endpoint)) {
          const validFree = new Set(FREE_CLOUD_MODELS.map((m) => m.name));
          if (!mergedSettings.model || ['openai', 'mistral', 'llama'].includes(mergedSettings.model) || !validFree.has(mergedSettings.model)) {
            mergedSettings.model = 'auto';
          }
        }
        return {
          ...base,
          ...parsed,
          settings: mergedSettings,
          motherPortraits: parsed.motherPortraits || {},
          userCustomPortraits: parsed.userCustomPortraits || {},
          tierOverrides: parsed.tierOverrides || {},
          personas: Array.isArray(parsed.personas) && parsed.personas.length ? parsed.personas : base.personas,
          chats: Array.isArray(parsed.chats) ? parsed.chats : []
        };
      }
    } catch {
      // ignore corrupted storage
    }
    return createDefaultStore();
  }

  let store = loadStore();

  function saveStore() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // ignore quota errors
    }
    for (const cb of storeListeners) {
      try { cb(store); } catch {}
    }
  }

  function emitStream(evt) {
    for (const cb of streamListeners) {
      try { cb(evt); } catch {}
    }
  }

  // Safety checks mirroring electron/banList.js
  const EXPLICIT_RX = [
    /\b(cock|dick|pussy|cunt|clit|cum|jizz|semen|blowjob|handjob|titjob|deepthroat|fuck(?:ing|ed|s)?|sucking\s+(?:my|his|her|their|off|it)|suck\s+(?:my|his|her|their|it)\b|masturbat|orgasm|intercourse|vaginal|anal\s+sex|penetrat|ejaculat|erection|horny|penis|vagina|genitals|veiny\s+member)\b/i
  ];
  function isMinorAge(ageStr) {
    const s = String(ageStr || '').trim().toLowerCase();
    if (!s) return false;
    const nums = s.match(/\d+/g);
    if (nums && nums.length > 0) {
      const first = parseInt(nums[0], 10);
      return !Number.isNaN(first) && first > 0 && first < 18;
    }
    return /\b(child|kid|minor|underage|toddler|infant|preteen|middle school|freshman)\b/.test(s);
  }
  function containsExplicitSexualContent(text) {
    const str = String(text || '');
    return Boolean(str && EXPLICIT_RX.some((rx) => rx.test(str)));
  }
  function checkCensorSafety(text, persona, uncensored) {
    if (persona && isMinorAge(persona.age) && containsExplicitSexualContent(text)) {
      return 'Explicit sexual content is not allowed with a persona under age 18.';
    }
    if (!uncensored && containsExplicitSexualContent(text)) {
      return 'Explicit sexual content is disabled for users under 18.';
    }
    return null;
  }

  // Life Simulation mirroring electron/lifeSim.js
  const CHAR_OUTFITS = {
    yoruichi: [
      'sleek black compression leggings, a cropped backless halter top, and gold wrist cuffs',
      'high-waisted dark athletic leggings, an open-shoulder orange zip hoodie, and bandages',
      'form-fitting midnight-blue yoga leggings, a midriff-baring sleeveless turtleneck, and ankle wraps',
      'fitted charcoal leggings, a revealing side-slit kimono-style crop top, and gold hairpins'
    ],
    stealth_agile: [
      'a fitted dark bodysuit with thigh-high wraps and a cropped tactical vest',
      'sleek obsidian leggings, a sleeveless high-collar crop top, and fingerless gloves',
      'matte-black cargo joggers, a strapped harness top, and silent-step boots'
    ],
    warrior_royalty: [
      'a tailored white-and-gold haori over fitted dark hakama and a sash',
      'an armored shoulder-guard mantle over a sleek crimson tunic and leather boots',
      'a crisp high-collar captain coat draped over a fitted sleeveless undershirt'
    ],
    goth_occult: [
      'a lace-trimmed black corset top, pleated mini-skirt, and thigh-high stockings',
      'an oversized dark knit sweater slipping off one shoulder, fishnets, and platform boots',
      'a sleek dark slip dress with silver chains and a cropped leather jacket'
    ],
    modern_casual: [
      'an oversized graphic tee, fitted denim shorts, and clean white sneakers',
      'a soft cropped cardigan, high-waisted pleated skirt, and knee socks',
      'a fitted ribbed tank top, baggy cargo pants, and a layered silver necklace'
    ]
  };
  const CHAR_ROUTINES = {
    yoruichi: [
      'Dawn flash-step sprints across the rooftops, a long stretch in the sun, and a fresh shower',
      'Morning agility drills in the training grounds, cat-form nap on a warm wall, and evening tea',
      'High-speed shunpo sparring, soaking in the hot springs, and prowling the district'
    ],
    stealth_agile: [
      'Pre-dawn blade & footwork drills, cold-water wash, and gear inspection',
      'Rooftop parkour conditioning, meditation, and evening shadow-step practice'
    ],
    warrior_royalty: [
      'Morning sword forms in the courtyard, tactical briefing, and armor polish',
      'Endurance sparring, reviewing squad dispatches, and evening tea ceremony'
    ],
    goth_occult: [
      'Late-morning coffee, tarot & grimoire study, and curating today’s aesthetic',
      'Afternoon walk through the quietest streets, ritual prep, and midnight music'
    ],
    modern_casual: [
      'Morning skincare & coffee, checking messages, and picking out today’s fit',
      'Light workout, grabbing iced matcha, and relaxing with music'
    ]
  };

  function detectArchetype(chat) {
    const hay = `${chat?.narratorName || ''} ${chat?.name || ''} ${chat?.worldName || ''} ${chat?.situation || ''} ${chat?.worldRules || ''}`.toLowerCase();
    if (/\byoruichi\b/.test(hay)) return 'yoruichi';
    if (/\b(shinobi|ninja|assassin|rogue|stealth|shunpo|shadow|kunai|anbu)\b/.test(hay)) return 'stealth_agile';
    if (/\b(captain|hashira|knight|sword|soul society|bleach|demon slayer|paladin|samurai|commander)\b/.test(hay)) return 'warrior_royalty';
    if (/\b(devil|demon|vampire|witch|goth|chainsaw|occult|curse|jujutsu|dark)\b/.test(hay)) return 'goth_occult';
    return 'modern_casual';
  }
  function hashStr(str) {
    let h = 0;
    for (let i = 0; i < str.length; i += 1) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return Math.abs(h);
  }
  function ensureLifeState(chat) {
    if (!chat.life) {
      const arch = detectArchetype(chat);
      const seed = hashStr(chat.id || chat.narratorName || 'char');
      chat.life = {
        day: 1,
        level: 1,
        xp: 0,
        xpToNext: 100,
        archetype: arch,
        currentOutfit: CHAR_OUTFITS[arch][seed % CHAR_OUTFITS[arch].length],
        lastRoutine: CHAR_ROUTINES[arch][seed % CHAR_ROUTINES[arch].length],
        routineDoneToday: true
      };
    }
    return chat.life;
  }
  function grantXp(chat, amount = 15) {
    const life = ensureLifeState(chat);
    life.xp += amount;
    let leveledUp = false;
    while (life.xp >= life.xpToNext) {
      life.xp -= life.xpToNext;
      life.level += 1;
      life.xpToNext = Math.round(life.xpToNext * 1.35);
      leveledUp = true;
    }
    return { life, leveledUp };
  }
  function advanceDay(chat) {
    const life = ensureLifeState(chat);
    life.day += 1;
    const arch = detectArchetype(chat);
    life.archetype = arch;
    const seed = hashStr(`${chat.id || 'c'}-${life.day}`);
    const outfits = CHAR_OUTFITS[arch];
    const routines = CHAR_ROUTINES[arch];
    let nextOutfit = outfits[(seed + life.day) % outfits.length];
    if (outfits.length > 1 && nextOutfit === life.currentOutfit) {
      nextOutfit = outfits[(seed + life.day + 1) % outfits.length];
    }
    life.currentOutfit = nextOutfit;
    life.lastRoutine = routines[(seed + life.day) % routines.length];
    const { leveledUp } = grantXp(chat, 35);
    const charName = chat.narratorName || chat.name || 'Character';
    return {
      life,
      leveledUp,
      bannerText: `${charName} finished their routine. Their new clothes are ${life.currentOutfit}.`
    };
  }

  function ensureMemoryBank(chat) {
    if (!chat.memory || typeof chat.memory !== 'object') {
      chat.memory = {};
    }
    const m = chat.memory;
    if (!Array.isArray(m.pinned)) m.pinned = Array.isArray(m.pinnedFacts) ? m.pinnedFacts : [];
    if (!Array.isArray(m.semantic)) m.semantic = Array.isArray(m.semanticFacts) ? m.semanticFacts : [];
    if (!Array.isArray(m.episodic)) m.episodic = Array.isArray(m.episodicSummaries) ? m.episodicSummaries : [];
    if (!Array.isArray(m.relationships)) m.relationships = [];
    if (!m.worldState || typeof m.worldState !== 'object') {
      m.worldState = { location: '', timeline: '', injuries: '', activeQuests: '', canonDivergences: '' };
    }
    return m;
  }

  function findChat(id) {
    return store.chats.find((c) => c.id === id) || null;
  }
  function findPersona(id) {
    return store.personas.find((p) => p.id === id) || store.personas[0] || null;
  }

  async function checkOllamaStatus(endpoint) {
    const base = String(endpoint || FREE_CLOUD_ENDPOINT).trim().replace(/\/+$/, '');
    if (isFreeCloudEndpoint(base)) {
      return { online: true, models: FREE_CLOUD_MODELS, error: null };
    }
    const root = base.replace(/\/v1$/i, '');
    const apiKey = localStorage.getItem(API_KEY_STORAGE) || '';
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 3000);
      const res = await fetch(`${root}/api/tags`, { signal: ctrl.signal });
      clearTimeout(t);
      if (res.ok) {
        const data = await res.json();
        const models = Array.isArray(data.models) ? data.models.map((m) => ({ name: m.name || m.model })) : [];
        return { online: true, models, error: null };
      }
    } catch {}
    try {
      const ctrl = new AbortController();
      const t = setTimeout(() => ctrl.abort(), 4000);
      const headers = {};
      if (apiKey.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`;
      const res = await fetch(`${base}/models`, { headers, signal: ctrl.signal });
      clearTimeout(t);
      if (!res.ok) return { online: false, models: [], error: `HTTP ${res.status}` };
      const data = await res.json();
      const list = Array.isArray(data.data) ? data.data : Array.isArray(data.models) ? data.models : [];
      const models = list.map((m) => ({ name: m.id || m.name || m.model })).filter((m) => m.name);
      return { online: true, models, error: null };
    } catch (err) {
      return { online: false, models: [], error: err.message || 'Endpoint offline' };
    }
  }

  function buildCharacterLoreBlock(charName, worldName, situation) {
    const canonMap = CATALOG.canonProfiles || {};
    const uniMap = CATALOG.universeLore || {};
    const key = String(charName || '').trim().toLowerCase();
    const charEntry = ALL_CHARACTERS.find((c) => String(c.name || '').toLowerCase() === key || String(c.searchName || '').toLowerCase() === key) || null;
    const profile = canonMap[key] || (charEntry?.searchName ? canonMap[charEntry.searchName.toLowerCase()] : null) || null;
    const uniKey = String(charEntry?.universe || worldName || '').toLowerCase();
    let uniLore = uniMap[uniKey] || '';
    if (!uniLore) {
      for (const [k, v] of Object.entries(uniMap)) {
        if (uniKey.includes(k) || (charEntry?.category || '').toLowerCase().includes(k)) { uniLore = v; break; }
      }
    }
    const lines = [`=== CANON CHARACTER LORE & PERSONALITY LOCK: ${charName} ===`];
    if (charEntry) {
      lines.push(`Origin / Universe: ${charEntry.universe} (${charEntry.category})`);
      if (charEntry.vibe) lines.push(`Core Vibe: ${charEntry.vibe}`);
    }
    if (uniLore) lines.push(`Universe Rules: ${uniLore}`);
    if (profile) {
      lines.push(`Canon Personality: ${profile.personality}`);
      lines.push(`Voice & Speech Style: ${profile.voice}`);
      lines.push(`Canon Facts & Powers: ${profile.canon}`);
    } else {
      lines.push(`Canon Personality: Embody ${charName}'s exact canon personality, humor, powers, and chemistry from ${charEntry?.universe || worldName || 'their universe'}. Never act generic or unnecessarily strict unless canonically strict.`);
    }
    if (situation) lines.push(`Current Scene Anchor: ${situation}`);
    return lines.join('\n');
  }

  const MINOR_CHAR_RE = /\b(boruto|sarada|himawari|sumire|tanjiro|nezuko|kanao|ochaco|izuku|bakugo|momo yaoyorozu|kyoka jiro|mina ashido|nejire|maki zenin|nobara|megumi|yuji itadori|yuta okkotsu|toshiro|momo hinamori|rukia|orihime|hanabi|moegi|momo ayase|aira shiratori|vamola|rikka takanashi|anya|ellie williams|x-23|moana|kim possible|uzi doorman|pomni|millie bobby|xochitl|isabela merced|rachel zegler|power|kobeni|asa mitaka|hinata hyuga|sakura haruno|ino yamanaka|tenten|carrot|rebecca|kaya|futaba|ann takamaki|makoto niijima|haru okumura|yukari takeba|gwen stacy|batgirl|terra|america chavez|ms\. marvel|astrid hofferson|marceline|flame princess|katara|toph|azula|ty lee|mai avatar)\b/i;
  function isMinorChar(m) {
    return MINOR_CHAR_RE.test(`${m?.name || ''} ${m?.universe || ''}`);
  }
  function effectiveTier(m) {
    if (isMinorChar(m)) return 'Standard';
    const ov = store.tierOverrides?.[m.id];
    if (ov === 'Mature' || ov === 'Standard') return ov;
    return m.isMature ? 'Mature' : 'Standard';
  }
  function effectiveAvatar(m) {
    if (store.userCustomPortraits?.[m.id] && store.motherPortraits?.[m.id]) {
      return store.motherPortraits[m.id];
    }
    if (m.avatar && String(m.avatar).startsWith('assets/mothers/')) {
      return m.avatar;
    }
    return store.motherPortraits?.[m.id] || m.avatar;
  }

  function buildSystemPrompt(chat, persona, worldObj) {
    const charName = chat.narratorName || chat.name || 'Character';
    const life = ensureLifeState(chat);
    const isTexting = chat.textingMode !== false;
    const toneMode = chat.tier === 'Mature' && store.settings.uncensored ? 'Mature (18+ unfiltered adult chemistry & intensity)' : 'Standard (clean PG-13 tone)';
    const pInfo = persona ? `${persona.name} (${persona.pronouns || 'they/them'}, ${persona.age || 'Adult'})` : 'User';
    const parts = [
      `You are roleplaying as ${charName} in ${worldObj?.name || chat.worldName || 'this universe'}.`,
      `User Persona: ${pInfo}.`,
      `Tone Rating: ${toneMode}.`,
      buildCharacterLoreBlock(charName, worldObj?.name || chat.worldName, chat.situation),
      chat.worldRules ? `World Rules: ${chat.worldRules}` : '',
      `[DAILY LIFE & APPEARANCE]\nDay: ${life.day} | Level: ${life.level}\nToday's Routine: ${life.lastRoutine}\nCurrently Wearing: ${life.currentOutfit}`,
      `RULES (STRICT):\n- NEVER repeat or rephrase lines from your earlier messages.\n- NEVER stall with vague cliffhangers ("there's something I need to tell you", "trust me"). Answer questions directly and move the scene forward.\n- Match ${persona?.name || 'the user'}'s exact tone and energy with real personality.`,
      isTexting
        ? `Respond in Texting Mode as ${charName} — direct, natural chat messages as if texting on a phone. Never write dialogue or actions for ${persona?.name || 'the user'}.`
        : `Respond in vivid third-person narrative as ${charName} and NPCs only. Never control ${persona?.name || 'the user'}.`
    ];
    return parts.filter(Boolean).join('\n\n');
  }

  function normalizeApiMessages(rawMessages, fallbackSituation = 'Continue the scene.') {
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
        if (prev && prev.role === role) {
          prev.content = `${prev.content}\n\n${content}`;
        } else {
          convo.push({ role, content });
        }
      }
    }
    if (convo.length > 0 && convo[0].role === 'assistant') {
      convo.unshift({ role: 'user', content: `Scene setup: ${fallbackSituation}` });
    }
    const out = [];
    if (sysParts.length > 0) out.push({ role: 'system', content: sysParts.join('\n\n') });
    return [...out, ...convo];
  }

  function cleanModelOutput(text) {
    return String(text || '')
      .replace(/<think>[\s\S]*?<\/think>/gi, '')
      .replace(/^<think>[\s\S]*/i, '')
      .trim();
  }

  function buildInstantCanonOpener(chat, persona, worldObj) {
    const charName = chat.narratorName || chat.name || 'Character';
    const userName = persona?.name && persona.name !== 'Wanderer' ? persona.name : 'you';
    const life = ensureLifeState(chat);
    const isTexting = chat.textingMode !== false;
    const key = String(charName).trim().toLowerCase();
    const charEntry = ALL_CHARACTERS.find((c) => String(c.name || '').toLowerCase() === key || String(c.searchName || '').toLowerCase() === key) || null;
    const sit = String(chat.situation || '').trim().replace(/\.$/, '');
    const sceneLine = sit || `Settling into ${worldObj?.name || chat.worldName || 'a quiet moment'}`;
    const hasClothing = /\b(wear|wearing|dressed|bikini|lingerie|shorts|leggings|bodysuit|skirt|dress|pajamas|crop top|outfit)\b/i.test(sceneLine);
    const outfitTag = hasClothing ? '' : `, dressed in ${life.currentOutfit}`;
    const isPlayful = /playful|flirt|teas|bold|confident|mischievous|sultry/i.test(`${charEntry?.vibe || ''} ${sit}`);

    if (isTexting) {
      const hook = isPlayful
        ? `Hey ${userName}. Tell me you're not actually busy tonight, because I'm wide awake.`
        : `Hey ${userName}. Glad you finally reached out — what's on your mind right now?`;
      return `*${sceneLine}${outfitTag}.*\n\n${hook}`;
    }
    return `*${sceneLine}${outfitTag}.* ${charName} glances over at ${userName}, holding the moment. "Well? Don't just stand there — start talking."`;
  }

  function parseRetryWaitMs(status, bodyText, provider) {
    const m = String(bodyText || '').match(/retry\s+after\s+(\d+)\s*s/i);
    if (m) return (parseInt(m[1], 10) + 1) * 1000;
    if (provider === 'pollinations' && status === 402) return 46000;
    if (provider === 'ovh' && status === 429) return 60000;
    if (status === 429) return 15000;
    return 12000;
  }

  async function sleepWithAbort(ms, signal) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError');
    await new Promise((resolve, reject) => {
      const t = setTimeout(() => {
        if (signal && onAbort) signal.removeEventListener('abort', onAbort);
        resolve();
      }, ms);
      const onAbort = () => {
        clearTimeout(t);
        reject(new DOMException('Aborted', 'AbortError'));
      };
      if (signal) signal.addEventListener('abort', onAbort, { once: true });
    });
  }

  function buildFreeCloudOrder(preferredModel) {
    const ovhRoutes = FREE_CLOUD_ROUTES.filter((r) => r.provider === 'ovh');
    const otherRoutes = FREE_CLOUD_ROUTES.filter((r) => r.provider !== 'ovh');
    const n = ovhRoutes.length;
    const startIdx = freeRouteCursor % n;
    freeRouteCursor = (freeRouteCursor + 1) % n;
    const orderedOvh = [];
    for (let i = 0; i < n; i += 1) {
      orderedOvh.push(ovhRoutes[(startIdx + i) % n]);
    }
    const ordered = [...orderedOvh, ...otherRoutes];
    if (preferredModel && preferredModel !== 'auto') {
      const matchIdx = ordered.findIndex((r) => r.id === preferredModel);
      if (matchIdx > 0) {
        const [picked] = ordered.splice(matchIdx, 1);
        ordered.unshift(picked);
      }
    }
    return ordered;
  }

  function formatChatMlForHorde(normalizedMsgs) {
    const sys = normalizedMsgs.find((m) => m.role === 'system')?.content || '';
    const trimmedSys = sys.length > 2200 ? sys.slice(0, 2200) : sys;
    const turns = normalizedMsgs.filter((m) => m.role !== 'system').slice(-10);
    let body = trimmedSys ? `<|im_start|>system\n${trimmedSys}<|im_end|>\n` : '';
    const kept = [];
    let totalLen = body.length;
    for (let i = turns.length - 1; i >= 0; i -= 1) {
      const block = `<|im_start|>${turns[i].role}\n${turns[i].content}<|im_end|>\n`;
      if (kept.length > 0 && totalLen + block.length > 5200) break;
      kept.unshift(block);
      totalLen += block.length;
    }
    return `${body}${kept.join('')}<|im_start|>assistant\n`;
  }

  async function getTopHordeModels(signal) {
    const now = Date.now();
    if (cachedHordeModels.models.length > 0 && now - cachedHordeModels.ts < 30000) {
      return cachedHordeModels.models;
    }
    try {
      const res = await fetch(`${HORDE_BASE_URL}/status/models?type=text`, { signal });
      if (res.ok) {
        const list = await res.json();
        const tinyRx = /(270m|1\.7b|0\.5b|e2b|nano)/i;
        const goodRpRx = /(heretic|skyfall|cydonia|qwen|llama|mistral|hermes|deepseek|gemma|wayfarer|mythomax|apertus)/i;
        const candidates = (Array.isArray(list) ? list : [])
          .filter((m) => Number(m?.count || 0) >= 1 && !tinyRx.test(String(m?.name || '')))
          .sort((a, b) => {
            const aEta = Number(a?.eta ?? 999);
            const bEta = Number(b?.eta ?? 999);
            const aFast = aEta <= 15 ? 1 : 0;
            const bFast = bEta <= 15 ? 1 : 0;
            if (aFast !== bFast) return bFast - aFast;
            const aPref = goodRpRx.test(a.name) ? 1 : 0;
            const bPref = goodRpRx.test(b.name) ? 1 : 0;
            if (aPref !== bPref) return bPref - aPref;
            if (aEta !== bEta) return aEta - bEta;
            return Number(b?.performance || 0) - Number(a?.performance || 0);
          })
          .slice(0, 8)
          .map((m) => String(m.name || '').trim())
          .filter(Boolean);
        if (candidates.length > 0) {
          cachedHordeModels = { ts: now, models: candidates };
          return candidates;
        }
      }
    } catch {}
    return [];
  }

  async function invokeHordeRoute(normalizedMsgs, temperature, signal, onToken, onStatus) {
    if (onStatus) onStatus('Connecting to uncensored cloud RP…');
    const models = await getTopHordeModels(signal);
    const prompt = formatChatMlForHorde(normalizedMsgs);
    const body = {
      prompt,
      params: {
        max_length: 280,
        max_context_length: 2048,
        temperature: Math.min(1.2, Math.max(0.4, temperature)),
        top_p: 0.92,
        rep_pen: 1.12,
        stop_sequence: ['<|im_end|>', '<|im_start|>', '<|eot_id|>', '</s>']
      }
    };
    if (models.length > 0) body.models = models;

    const sub = await fetch(`${HORDE_BASE_URL}/generate/text/async`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: '0000000000',
        'Client-Agent': 'ArcforgeWorlds:1.0:anon'
      },
      signal,
      body: JSON.stringify(body)
    });
    if (!sub.ok) {
      const txt = await sub.text().catch(() => '');
      const err = new Error(`Horde HTTP ${sub.status}: ${txt.slice(0, 180) || sub.statusText}`);
      err.status = sub.status;
      err.bodyText = txt;
      throw err;
    }
    const sj = await sub.json();
    if (!sj?.id) throw new Error('Horde did not return a job ID');

    const deadline = Date.now() + 35000;
    while (Date.now() < deadline) {
      await sleepWithAbort(1000, signal);
      const stRes = await fetch(`${HORDE_BASE_URL}/generate/text/status/${sj.id}`, { signal });
      if (!stRes.ok) continue;
      const st = await stRes.json();
      if (st.done) {
        const rawText = st.generations?.[0]?.text || '';
        const clean = cleanModelOutput(rawText).replace(/(<\|im_end\|>|<\|im_start\|>|<\|eot_id\|>|<\/s>)/gi, '').trim();
        if (!clean) throw new Error('Horde returned an empty response');
        if (onToken) onToken(clean, clean);
        return clean;
      }
      if (st.faulted) throw new Error('Horde worker faulted');
      if (onStatus) {
        onStatus(st.queue_position > 0 ? `Waiting in RP queue (#${st.queue_position})…` : `Typing reply (${st.wait_time || 3}s)…`);
      }
    }
    throw new Error('Horde response timed out');
  }

  async function invokeSingleRoute(route, normalizedMsgs, temperature, apiKey, signal, onToken, onThinking) {
    const headers = { 'Content-Type': 'application/json' };
    if (route.headers) Object.assign(headers, route.headers);
    if (route.auth && apiKey.trim()) headers.Authorization = `Bearer ${apiKey.trim()}`;

    const payloadBody = {
      model: route.model,
      messages: normalizedMsgs,
      temperature,
      stream: Boolean(route.stream)
    };
    if (route.maxTokens) payloadBody.max_tokens = route.maxTokens;
    if (route.penalties) {
      payloadBody.frequency_penalty = 0.55;
      payloadBody.presence_penalty = 0.45;
    }

    const res = await fetch(route.url, {
      method: 'POST',
      headers,
      signal,
      body: JSON.stringify(payloadBody)
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => '');
      const err = new Error(`HTTP ${res.status}: ${txt.slice(0, 220) || res.statusText}`);
      err.status = res.status;
      err.bodyText = txt;
      throw err;
    }

    const ctype = (res.headers.get('content-type') || '').toLowerCase();
    if (!route.stream || !res.body || !res.body.getReader || ctype.includes('application/json')) {
      const data = await res.json();
      const rawContent = data?.choices?.[0]?.message?.content || data?.message?.content || '';
      const content = cleanModelOutput(rawContent);
      if (!content) throw new Error('Empty model response');
      if (onToken) onToken(content, content);
      return content;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let buf = '';
    let full = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      const lines = buf.split(/\r?\n/);
      buf = lines.pop() || '';
      for (const raw of lines) {
        const line = raw.trim();
        if (!line || !line.startsWith('data:')) continue;
        const payload = line.slice(5).trim();
        if (payload === '[DONE]') continue;
        try {
          const parsed = JSON.parse(payload);
          const choice = parsed?.choices?.[0];
          const reasoning = choice?.delta?.reasoning ?? choice?.delta?.thinking ?? '';
          if (reasoning && onThinking) onThinking();
          const delta = choice?.delta?.content ?? choice?.message?.content ?? '';
          if (delta) {
            full += delta;
            if (onToken) onToken(delta, cleanModelOutput(full));
          }
        } catch {}
      }
    }
    const cleanFull = cleanModelOutput(full);
    if (!cleanFull) throw new Error('Empty model response');
    return cleanFull;
  }

  async function streamCompletion(messages, onToken, onThinking, signal, onStatus, fallbackSituation = '') {
    const base = String(store.settings.endpoint || FREE_CLOUD_ENDPOINT).trim().replace(/\/+$/, '');
    const apiKey = localStorage.getItem(API_KEY_STORAGE) || '';
    const temp = Number(store.settings.temperature) || 0.85;
    const normalizedMsgs = normalizeApiMessages(messages, fallbackSituation);

    if (isFreeCloudEndpoint(base) && !apiKey.trim()) {
      const pref = String(store.settings.model || 'auto').trim();
      const routes = buildFreeCloudOrder(pref);
      let lastErr = null;

      for (let pass = 0; pass < 2; pass += 1) {
        const now = Date.now();
        let attempted = 0;
        let soonestWaitMs = Infinity;

        for (const r of routes) {
          const cd = routeCooldownUntil.get(r.provider === 'ovh' ? 'ovh_group' : r.id) || 0;
          if (cd > now) {
            soonestWaitMs = Math.min(soonestWaitMs, cd - now);
            continue;
          }
          attempted += 1;
          try {
            if (r.provider === 'horde') {
              return await invokeHordeRoute(normalizedMsgs, temp, signal, onToken, onStatus);
            }
            if (onStatus && attempted > 1) onStatus(`Switching to ${r.model}…`);
            return await invokeSingleRoute(
              { url: r.url, model: r.model, stream: false, maxTokens: 700 },
              normalizedMsgs,
              temp,
              '',
              signal,
              onToken,
              onThinking
            );
          } catch (err) {
            if (err?.name === 'AbortError') throw err;
            lastErr = err;
            const st = Number(err?.status || 0);
            if (st === 402 || st === 429 || st === 503 || st >= 500 || !st) {
              const waitMs = parseRetryWaitMs(st, err?.bodyText, r.provider);
              const cdKey = r.provider === 'ovh' ? 'ovh_group' : r.id;
              routeCooldownUntil.set(cdKey, Date.now() + waitMs);
              soonestWaitMs = Math.min(soonestWaitMs, waitMs);
            }
          }
        }

        if (pass === 0 && soonestWaitMs <= 20000) {
          let left = Math.max(1, Math.ceil(soonestWaitMs / 1000));
          while (left > 0) {
            if (onStatus) onStatus(`Free cloud busy, retrying in ${left}s…`);
            await sleepWithAbort(1000, signal);
            left -= 1;
          }
          continue;
        }
        break;
      }

      throw new Error(
        `Free cloud is temporarily rate-limited (${lastErr?.message || 'busy'}). ` +
        `Wait ~15 seconds and tap Send or Regenerate, or add a free Groq/OpenRouter key in Settings for instant replies.`
      );
    }

    const targetUrl = isFreeCloudEndpoint(base) ? FREE_CLOUD_ENDPOINT : `${base}/chat/completions`;
    try {
      return await invokeSingleRoute(
        {
          url: targetUrl,
          model: store.settings.model || 'qwen2.5:7b',
          auth: true,
          stream: !isFreeCloudEndpoint(base),
          penalties: !isFreeCloudEndpoint(base)
        },
        normalizedMsgs,
        temp,
        apiKey,
        signal,
        onToken,
        onThinking
      );
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      if (err?.status) {
        throw new Error(`Model API error (HTTP ${err.status}): ${String(err.message).replace(/^HTTP \d+:\s*/, '').slice(0, 180)}`);
      }
      throw new Error(
        `Cannot reach AI server at ${targetUrl} (${err?.message || 'Load failed'}). ` +
        `Open Settings and tap "Free Cloud (Zero Setup)" or verify your PC endpoint.`
      );
    }
  }

  window.arcforge = {
    init: async () => {
      // Clear stale auto-cached URLs for characters that now ship bundled local photos
      let purged = false;
      for (const c of ALL_CHARACTERS) {
        if (c.avatar && String(c.avatar).startsWith('assets/mothers/') && !store.userCustomPortraits?.[c.id] && store.motherPortraits?.[c.id]) {
          delete store.motherPortraits[c.id];
          purged = true;
        }
      }
      if (purged) saveStore();
      syncOtaCatalog().then((updated) => {
        if (updated) {
          for (const cb of storeListeners) {
            try { cb(store); } catch {}
          }
        }
      });
      const isMobileDevice = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent || '');
      let ollama = await checkOllamaStatus(store.settings.endpoint);
      if (!ollama.online && isMobileDevice) {
        const lanCheck = await checkOllamaStatus(DEFAULT_PC_LAN_ENDPOINT);
        if (lanCheck.online) {
          store.settings.endpoint = DEFAULT_PC_LAN_ENDPOINT;
          saveStore();
          ollama = lanCheck;
        } else {
          store.settings.endpoint = FREE_CLOUD_ENDPOINT;
          store.settings.model = 'auto';
          saveStore();
          ollama = { online: true, models: FREE_CLOUD_MODELS, error: null };
        }
      }
      return { store, worlds: WORLDS, mothersCount: ALL_CHARACTERS.length, ollama };
    },
    queryMothers: async (payload = {}) => {
      const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/['’`.]/g, '').trim();
      const editDist = (a, b) => {
        if (Math.abs(a.length - b.length) > 2) return 99;
        const dp = Array.from({ length: a.length + 1 }, (_, i) => i);
        for (let j = 1; j <= b.length; j += 1) {
          let prev = dp[0];
          dp[0] = j;
          for (let i = 1; i <= a.length; i += 1) {
            const tmp = dp[i];
            dp[i] = a[i - 1] === b[j - 1] ? prev : 1 + Math.min(prev, dp[i], dp[i - 1]);
            prev = tmp;
          }
        }
        return dp[a.length];
      };

      const q = norm(payload.search || '');
      const cat = String(payload.category || 'All');
      const offset = Math.max(0, Number(payload.offset || 0));
      const limit = Math.min(120, Math.max(12, Number(payload.limit || 48)));
      if (payload.random && !q && (!cachedShuffled || payload.reshuffle)) {
        cachedShuffled = [...ALL_CHARACTERS].sort(() => Math.random() - 0.5);
      }
      const pool = payload.random && !q ? (cachedShuffled || ALL_CHARACTERS) : ALL_CHARACTERS;
      const withTier = pool.map((m) => {
        const t = effectiveTier(m);
        return { ...m, tier: t, isMature: t === 'Mature', avatar: effectiveAvatar(m) };
      });
      const byCat = cat === 'Mature'
        ? withTier.filter((m) => m.isMature)
        : (cat !== 'All' ? withTier.filter((m) => m.category === cat) : withTier);

      let filtered = byCat;
      if (q) {
        const tokens = q.split(/\s+/).filter(Boolean);
        const scored = [];
        for (const m of byCat) {
          const nameNorm = norm(m.name);
          const nameWords = nameNorm.split(/\s+/).filter(Boolean);
          const blob = norm(`${m.name} ${m.searchName || ''} ${m.title || ''} ${m.universe || ''} ${m.category || ''} ${m.vibe || ''}`);
          const blobWords = blob.split(/\s+/).filter(Boolean);

          let score = 0;
          if (nameNorm === q) score = 1000;
          else if (nameNorm.startsWith(q)) score = 600;
          else if (tokens.every((t) => nameWords.some((w) => w.startsWith(t)))) score = 350;
          else if (tokens.every((t) => blob.includes(t))) score = 150;
          else {
            const fuzzyAll = tokens.every((t) => {
              if (blob.includes(t)) return true;
              if (t.length < 3) return false;
              const maxD = t.length >= 6 ? 2 : 1;
              return blobWords.some((w) => editDist(t, w.slice(0, t.length + maxD)) <= maxD || editDist(t, w) <= maxD);
            });
            if (fuzzyAll) score = 45;
          }
          if (score > 0) scored.push({ m, score });
        }
        scored.sort((a, b) => b.score - a.score);
        filtered = scored.map((x) => x.m);
      }

      const items = filtered.slice(offset, offset + limit).map((m) => ({
        ...m,
        avatar: effectiveAvatar(m)
      }));
      return { totalCatalog: ALL_CHARACTERS.length, totalMatched: filtered.length, items };
    },
    setCharacterTier: async ({ motherId, tier }) => {
      const m = ALL_CHARACTERS.find((x) => x.id === motherId);
      if (!m) throw new Error('Character not found.');
      if (tier === 'Mature') {
        if (isMinorChar(m)) throw new Error('Underage/minor characters must stay Standard.');
        if (!store.settings.uncensored) throw new Error('Mature mode requires 18+ birthday verification.');
      }
      const next = tier === 'Mature' ? 'Mature' : 'Standard';
      if (!store.tierOverrides) store.tierOverrides = {};
      store.tierOverrides[motherId] = next;
      saveStore();
      return { store, tier: next, isMature: next === 'Mature' };
    },
    resolveMotherPortrait: async (id) => {
      if (store.motherPortraits?.[id]) return store.motherPortraits[id];
      const m = ALL_CHARACTERS.find((x) => x.id === id);
      if (!m) return '';
      const q = String(m.searchName || m.name || '')
        .replace(/\s+(Overwatch|Valorant|Honkai|ZZZ|Elden Ring|MK|KOF|DOA|FF7|FFX|Mario|Arcane|Hazbin|Helluva|Hollow Knight|Celeste|DDLC|Darkstalkers|Genshin|Azur Lane|Murder Drones|Cyberpunk|Avatar|Steven Universe|RoR|Norse)$/i, '')
        .trim();
      let url = '';

      const fandomMap = {
        'Bleach': 'bleach.fandom.com',
        'Demon Slayer': 'kimetsu-no-yaiba.fandom.com',
        'Naruto': 'naruto.fandom.com',
        'Boruto': 'naruto.fandom.com',
        'One Piece': 'onepiece.fandom.com',
        'Dandadan': 'dandadan.fandom.com',
        'Jujutsu Kaisen': 'jujutsu-kaisen.fandom.com',
        'Chainsaw Man': 'chainsaw-man.fandom.com',
        'My Hero Academia': 'myheroacademia.fandom.com',
        'Dragon Ball': 'dragonball.fandom.com',
        'Fairy Tail & Black Clover': 'fairytail.fandom.com'
      };
      const fDom = fandomMap[m.universe];
      if (fDom) {
        try {
          const r = await fetch(`https://${fDom}/api.php?action=query&titles=${encodeURIComponent(q)}&redirects=1&prop=pageimages&piprop=thumbnail&pithumbsize=500&origin=*&format=json`);
          if (r.ok) {
            const j = await r.json();
            const p = Object.values(j?.query?.pages || {})[0];
            if (p?.thumbnail?.source && !p.thumbnail.source.includes('Site-logo')) url = p.thumbnail.source;
          }
        } catch {}
      }

      if (!url && (m.category === 'Anime' || m.category === 'Gaming')) {
        try {
          const r = await fetch('https://graphql.anilist.co', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              query: 'query($s:String){Page(perPage:1){characters(search:$s){image{large}}}}',
              variables: { s: q }
            })
          });
          if (r.ok) {
            const j = await r.json();
            const img = j?.data?.Page?.characters?.[0]?.image?.large || '';
            if (img && !img.includes('default.jpg')) url = img;
          }
        } catch {}
        if (!url) {
          try {
            const r = await fetch(`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(q)}&limit=1`);
            if (r.ok) {
              const j = await r.json();
              const img = j?.data?.[0]?.images?.jpg?.image_url || '';
              if (img && !img.includes('questionmark')) url = img;
            }
          } catch {}
        }
      }
      if (!url && m.category === 'Music & Celebs') {
        try {
          const r = await fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(q)}&limit=3`);
          if (r.ok) {
            const j = await r.json();
            const target = q.toLowerCase();
            const match = (j?.data || []).find((a) => String(a.name || '').trim().toLowerCase() === target);
            const pic = match?.picture_xl || match?.picture_big || '';
            if (pic && !pic.includes('artist//')) url = pic;
          }
        } catch {}
      }
      if (!url) {
        try {
          const r = await fetch(
            `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=2&prop=pageimages&piprop=thumbnail&pithumbsize=500&origin=*&format=json`
          );
          if (r.ok) {
            const j = await r.json();
            const pages = Object.values(j?.query?.pages || {}).sort((a, b) => (a.index || 99) - (b.index || 99));
            for (const p of pages) {
              if (p?.thumbnail?.source) { url = p.thumbnail.source; break; }
            }
          }
        } catch {}
      }
      if (!url) {
        try {
          const r = await fetch(
            `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&gsrlimit=3&prop=imageinfo&iiprop=url|mime&iiurlwidth=500&origin=*&format=json`
          );
          if (r.ok) {
            const j = await r.json();
            for (const p of Object.values(j?.query?.pages || {})) {
              const info = p?.imageinfo?.[0];
              if (info?.thumburl && (!info.mime || info.mime.startsWith('image/'))) {
                url = info.thumburl;
                break;
              }
            }
          }
        } catch {}
      }
      if (url) {
        store.motherPortraits[id] = url;
        saveStore();
      }
      return url;
    },
    setMotherPortrait: async ({ motherId, mode, imageUrl }) => {
      let saved = '';
      if (mode === 'pickFile') {
        saved = await window.arcforge.pickAvatarFile('pfp');
      } else if (imageUrl) {
        saved = String(imageUrl).trim();
      }
      if (saved) {
        if (!store.userCustomPortraits) store.userCustomPortraits = {};
        store.motherPortraits[motherId] = saved;
        store.userCustomPortraits[motherId] = true;
        saveStore();
      }
      return store.motherPortraits[motherId] || '';
    },
    openGoogleImages: async (query) => {
      const url = `https://www.google.com/search?tbm=isch&q=${encodeURIComponent(String(query || '').trim())}`;
      const win = window.open(url, '_blank');
      if (!win) {
        const a = document.createElement('a');
        a.href = url;
        a.target = '_blank';
        a.rel = 'noopener noreferrer';
        document.body.appendChild(a);
        a.click();
        a.remove();
      }
      return true;
    },
    checkOllama: async () => checkOllamaStatus(store.settings.endpoint),
    saveSettings: async (payload = {}) => {
      if (payload.endpoint !== undefined) store.settings.endpoint = String(payload.endpoint).trim() || 'http://127.0.0.1:11434/v1';
      if (payload.model !== undefined) store.settings.model = String(payload.model).trim() || 'qwen2.5:7b';
      if (isFreeCloudEndpoint(store.settings.endpoint)) {
        const validFree = new Set(FREE_CLOUD_MODELS.map((m) => m.name));
        if (!validFree.has(store.settings.model)) store.settings.model = 'auto';
      }
      if (payload.temperature !== undefined) store.settings.temperature = Number(payload.temperature) || 0.85;
      if (payload.autoExtractMemory !== undefined) store.settings.autoExtractMemory = Boolean(payload.autoExtractMemory);
      if (payload.showMemoryBadges !== undefined) store.settings.showMemoryBadges = Boolean(payload.showMemoryBadges);
      if (payload.userBirthday !== undefined && !store.settings.userBirthday) {
        const bdayStr = String(payload.userBirthday || '').trim();
        store.settings.userBirthday = bdayStr;
        const dob = new Date(bdayStr);
        if (bdayStr && !Number.isNaN(dob.getTime())) {
          const now = new Date();
          let age = now.getFullYear() - dob.getFullYear();
          const m = now.getMonth() - dob.getMonth();
          if (m < 0 || (m === 0 && now.getDate() < dob.getDate())) age -= 1;
          store.settings.uncensored = age >= 18;
        } else {
          store.settings.uncensored = false;
        }
      }
      if (typeof payload.apiKey === 'string' && payload.apiKey.trim()) {
        localStorage.setItem(API_KEY_STORAGE, payload.apiKey.trim());
      } else if (payload.clearApiKey) {
        localStorage.removeItem(API_KEY_STORAGE);
      }
      saveStore();
      const ollama = await checkOllamaStatus(store.settings.endpoint);
      return { store, ollama };
    },
    savePersona: async (persona) => {
      const idx = store.personas.findIndex((p) => p.id === persona.id);
      const saved = { ...persona, id: persona.id || uid('persona') };
      if (idx >= 0) store.personas[idx] = saved;
      else store.personas.push(saved);
      store.activePersonaId = saved.id;
      saveStore();
      return { store, persona: saved };
    },
    generatePersonaAi: async (concept) => {
      const seed = String(concept || '').trim();
      if (!seed) throw new Error('Enter a character concept first.');
      const raw = await streamCompletion([
        {
          role: 'system',
          content:
            'You design super-advanced, deeply detailed RPG player personas. Return STRICT valid JSON only with these exact keys:\n' +
            '{"name":"","title":"","pronouns":"","age":"Adult","alignment":"","powerTier":"","appearance":"","outfit":"","marks":"","abilities":"","fightingStyle":"","personality":"","speechStyle":"","flaws":"","goals":"","backstory":"","secret":""}'
        },
        { role: 'user', content: `Concept: ${seed}` }
      ]);
      const cleaned = String(raw || '').replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
      const s = cleaned.indexOf('{');
      const e = cleaned.lastIndexOf('}');
      if (s === -1 || e <= s) throw new Error('Could not parse AI persona JSON.');
      return JSON.parse(cleaned.slice(s, e + 1));
    },
    deletePersona: async (id) => {
      if (store.personas.length <= 1) throw new Error('Cannot delete the last persona.');
      store.personas = store.personas.filter((p) => p.id !== id);
      if (store.activePersonaId === id) store.activePersonaId = store.personas[0].id;
      saveStore();
      return store;
    },
    setActivePersona: async (id) => {
      if (store.personas.some((p) => p.id === id)) {
        store.activePersonaId = id;
        saveStore();
      }
      return store;
    },
    createChat: async (payload) => {
      const activeP = findPersona(payload.personaId || store.activePersonaId);
      const err = checkCensorSafety(`${payload.situation || ''} ${payload.worldRules || ''}`, activeP, Boolean(store.settings.uncensored));
      if (err) throw new Error(err);
      const worldObj = WORLDS.find((w) => w.id === payload.worldId) || null;
      const chat = {
        id: uid('story'),
        name: String(payload.name || worldObj?.name || 'Custom RPG').trim(),
        worldId: worldObj ? worldObj.id : 'custom',
        worldName: String(payload.worldName || worldObj?.name || 'Custom RPG').trim(),
        narratorName: String(payload.narratorName || '').trim(),
        worldAvatar: payload.worldAvatar || '',
        narratorAvatar: payload.narratorAvatar || '',
        personaId: activeP?.id || store.activePersonaId,
        situation: String(payload.situation || '').trim(),
        worldRules: String(payload.worldRules || '').trim(),
        tier: payload.tier === 'Mature' && store.settings.uncensored ? 'Mature' : 'Standard',
        textingMode: payload.textingMode !== false,
        messages: [],
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
      ensureMemoryBank(chat);
      ensureLifeState(chat);
      store.chats.unshift(chat);
      saveStore();
      return { chat, store };
    },
    expandSituations: async (payload = {}) => {
      const seed = String(payload.situation || '').trim() || 'A sudden late-night encounter sparks undeniable tension.';
      const worldName = WORLDS.find((w) => w.id === payload.worldId)?.name || 'this world';
      return [
        { title: 'Direct Continuation', angle: 'Canon Flow', situation: seed, loreHooks: [worldName, 'In-Character'] },
        { title: 'Private Moment', angle: 'Close Quarters', situation: `${seed} The door shuts behind you, leaving the two of you completely alone with zero interruptions.`, loreHooks: ['Private', '1-on-1'] },
        { title: 'Playful Challenge', angle: 'Teasing Spark', situation: `${seed} They lean in with a wicked grin and challenge you directly instead of holding back.`, loreHooks: ['Banter', 'Bold'] },
        { title: 'After Hours', angle: 'Late Night', situation: `${seed} Hours later under dim lights, the atmosphere softens into candid, unfiltered conversation.`, loreHooks: ['Late Night', 'Candid'] },
        { title: 'Unexpected Twist', angle: 'High Stakes', situation: `${seed} Right as things heat up, an unexpected complication forces the two of you to stick close.`, loreHooks: ['Action', 'Chemistry'] }
      ];
    },
    updateChatMeta: async (payload) => {
      const chat = findChat(payload.id || payload.chatId);
      if (!chat) throw new Error('Story not found.');
      if (payload.textingMode !== undefined) chat.textingMode = Boolean(payload.textingMode);
      if (payload.tier !== undefined) chat.tier = payload.tier === 'Mature' && store.settings.uncensored ? 'Mature' : 'Standard';
      if (payload.name !== undefined) chat.name = String(payload.name).trim() || chat.name;
      if (payload.narratorName !== undefined) chat.narratorName = String(payload.narratorName).trim() || 'Story Narrator';
      if (payload.narratorTraits !== undefined) chat.narratorTraits = String(payload.narratorTraits);
      if (payload.situation !== undefined) chat.situation = String(payload.situation);
      if (payload.worldRules !== undefined) chat.worldRules = String(payload.worldRules);
      if (payload.worldAvatar !== undefined) chat.worldAvatar = payload.worldAvatar;
      if (payload.narratorAvatar !== undefined) chat.narratorAvatar = payload.narratorAvatar;
      if (payload.personaId !== undefined) chat.personaId = payload.personaId;
      if (payload.personaSnapshot !== undefined) chat.personaSnapshot = String(payload.personaSnapshot);
      chat.updatedAt = Date.now();
      saveStore();
      return { chat, store };
    },
    nextDay: async ({ chatId }) => {
      const chat = findChat(chatId);
      if (!chat) throw new Error('Story not found.');
      const res = advanceDay(chat);
      chat.updatedAt = Date.now();
      saveStore();
      return { chat, store, ...res };
    },
    deleteChat: async (id) => {
      store.chats = store.chats.filter((c) => c.id !== id);
      saveStore();
      return store;
    },
    generate: async ({ chatId, mode, text }) => {
      const chat = findChat(chatId);
      if (!chat) throw new Error('Story not found.');
      ensureMemoryBank(chat);
      ensureLifeState(chat);
      if (mode === 'send' || mode === 'start') grantXp(chat, 15);
      const persona = findPersona(chat.personaId || store.activePersonaId);
      const err = checkCensorSafety(`${chat.situation || ''} ${text || ''}`, persona, Boolean(store.settings.uncensored));
      if (err) throw new Error(err);

      const worldObj = WORLDS.find((w) => w.id === chat.worldId) || null;
      let retryTargetMsg = null;
      let appendTargetIndex = -1;
      let promptQuery = String(text || '').trim();
      if (mode === 'start') {
        promptQuery = `Start directly in this situation: "${chat.situation}". Portray ONLY ${chat.narratorName || 'the character'}.`;
      } else if (mode === 'send') {
        if (!promptQuery) throw new Error('Message cannot be empty.');
        chat.messages.push({ id: uid('msg'), role: 'user', content: promptQuery, createdAt: Date.now() });
        chat.updatedAt = Date.now();
        saveStore();
      } else if (mode === 'continue') {
        if (chat.messages.length === 0) throw new Error('Start the story first.');
        const last = chat.messages[chat.messages.length - 1];
        if (last?.role === 'assistant') appendTargetIndex = chat.messages.length - 1;
        promptQuery = 'Continue seamlessly from where it left off.';
      } else if (mode === 'retry') {
        if (chat.messages.length === 0) throw new Error('Nothing to regenerate.');
        const last = chat.messages[chat.messages.length - 1];
        if (last?.role === 'assistant') retryTargetMsg = last;
        const prevUser = [...chat.messages].reverse().find((m) => m.role === 'user');
        promptQuery = prevUser ? prevUser.content : `Start in: ${chat.situation}`;
      }

      const origMsgs = chat.messages;
      const contextMsgs = retryTargetMsg ? origMsgs.slice(0, -1) : origMsgs;
      const sysPrompt = buildSystemPrompt(chat, persona, worldObj);
      const recent = contextMsgs.slice(-16).map((m) => ({ role: m.role, content: m.content }));
      const apiMessages = [{ role: 'system', content: sysPrompt }, ...recent];
      if (mode === 'start' || mode === 'continue') apiMessages.push({ role: 'user', content: promptQuery });

      activeAbortController = new AbortController();
      const streamId = uid('stream');
      emitStream({ type: 'start', streamId, chatId, mode, verbatimCount: 0 });

      try {
        const apiKey = localStorage.getItem(API_KEY_STORAGE) || '';
        const usingFreeCloud = isFreeCloudEndpoint(store.settings.endpoint) && !apiKey.trim();
        let out = '';
        if (mode === 'start' && usingFreeCloud) {
          out = buildInstantCanonOpener(chat, persona, worldObj);
          emitStream({ type: 'token', streamId, chatId, delta: out, full: out });
        } else {
          out = await streamCompletion(
            apiMessages,
            (delta, full) => emitStream({ type: 'token', streamId, chatId, delta, full }),
            () => emitStream({ type: 'thinking', streamId, chatId }),
            activeAbortController.signal,
            (statusText) => emitStream({ type: 'status', streamId, chatId, statusText }),
            chat.situation || 'Begin the scene.'
          );
        }
        if (mode === 'retry' && retryTargetMsg) {
          if (!Array.isArray(retryTargetMsg.variants)) retryTargetMsg.variants = [retryTargetMsg.content];
          retryTargetMsg.variants.push(out);
          retryTargetMsg.variantIndex = retryTargetMsg.variants.length - 1;
          retryTargetMsg.content = out;
        } else if (mode === 'continue' && appendTargetIndex >= 0) {
          const target = chat.messages[appendTargetIndex];
          const combined = `${target.content}\n\n${out}`;
          target.content = combined;
          if (!Array.isArray(target.variants)) target.variants = [combined];
          else target.variants[target.variantIndex || 0] = combined;
        } else {
          chat.messages.push({ id: uid('msg'), role: 'assistant', content: out, variants: [out], variantIndex: 0, createdAt: Date.now() });
        }
        chat.updatedAt = Date.now();
        saveStore();
        emitStream({ type: 'done', streamId, chatId });
        return { chat, store };
      } catch (e) {
        emitStream({ type: 'error', streamId, chatId, error: e.message });
        throw e;
      } finally {
        activeAbortController = null;
      }
    },
    abortGeneration: async () => {
      if (activeAbortController) activeAbortController.abort();
      return true;
    },
    switchVariant: async ({ chatId, messageId, delta }) => {
      const chat = findChat(chatId);
      const msg = chat?.messages.find((m) => m.id === messageId);
      if (msg && Array.isArray(msg.variants) && msg.variants.length > 1) {
        const len = msg.variants.length;
        const next = ((msg.variantIndex || 0) + delta + len) % len;
        msg.variantIndex = next;
        msg.content = msg.variants[next];
        saveStore();
      }
      return { chat, store };
    },
    enhanceInput: async ({ chatId, text }) => {
      const rawText = String(text || '').trim();
      if (!rawText) return '';
      const chat = findChat(chatId);
      try {
        const enhanced = await streamCompletion([
          {
            role: 'system',
            content: 'Rewrite a player roleplay action into vivid, expressive 2-3 sentence prose using *actions* and "dialogue". Keep the exact intent and do NOT control NPCs.'
          },
          { role: 'user', content: `Universe: ${chat?.worldName || 'RPG'}\nDraft: ${rawText}` }
        ]);
        return String(enhanced || '').trim() || rawText;
      } catch {
        return rawText;
      }
    },
    editMessage: async ({ chatId, messageId, content }) => {
      const chat = findChat(chatId);
      const msg = chat?.messages.find((m) => m.id === messageId);
      if (msg) {
        const clean = String(content || '').trim();
        msg.content = clean;
        if (Array.isArray(msg.variants)) msg.variants[msg.variantIndex || 0] = clean;
        msg.updatedAt = Date.now();
        chat.updatedAt = Date.now();
        saveStore();
      }
      return { chat, store };
    },
    rewindTo: async ({ chatId, messageId }) => {
      const chat = findChat(chatId);
      if (chat) {
        const idx = chat.messages.findIndex((m) => m.id === messageId);
        if (idx >= 0) chat.messages = chat.messages.slice(0, idx + 1);
        chat.updatedAt = Date.now();
        saveStore();
      }
      return { chat, store };
    },
    addPin: async (chatId, text) => {
      const chat = findChat(chatId);
      if (chat) {
        const clean = String(text || '').trim();
        if (clean) {
          ensureMemoryBank(chat).pinned.unshift({ id: uid('pin'), text: clean, createdAt: Date.now() });
          saveStore();
        }
      }
      return { store, chat };
    },
    deleteMemoryItem: async (chatId, layer, itemId) => {
      const chat = findChat(chatId);
      if (chat) {
        const mb = ensureMemoryBank(chat);
        if (['pinned', 'episodic', 'semantic', 'relationships'].includes(layer)) {
          mb[layer] = mb[layer].filter((x) => x.id !== itemId);
          saveStore();
        }
      }
      return { store, chat };
    },
    updateWorldState: async (chatId, worldState) => {
      const chat = findChat(chatId);
      if (chat) {
        const mb = ensureMemoryBank(chat);
        mb.worldState = { ...mb.worldState, ...worldState };
        saveStore();
      }
      return { store, chat };
    },
    upsertRelationship: async (chatId, rel) => {
      const chat = findChat(chatId);
      if (chat) {
        const mb = ensureMemoryBank(chat);
        const charName = String(rel.character || rel.name || '').trim();
        if (charName) {
          const existing = mb.relationships.find((r) => String(r.character || '').toLowerCase() === charName.toLowerCase());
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
          saveStore();
        }
      }
      return { store, chat };
    },
    addSemanticFact: async (chatId, fact) => {
      const chat = findChat(chatId);
      if (chat) {
        ensureMemoryBank(chat).semantic.unshift({
          id: uid('sem'),
          category: String(fact?.category || 'Lore').trim(),
          key: String(fact?.key || 'Fact').trim(),
          value: String(fact?.value || '').trim(),
          msgIndex: chat.messages.length,
          createdAt: Date.now()
        });
        saveStore();
      }
      return { store, chat };
    },
    searchMemory: async (chatId, query) => {
      const chat = findChat(chatId);
      const q = String(query || '').trim().toLowerCase();
      const hits = [];
      (chat?.messages || []).forEach((m, idx) => {
        if (!q || String(m.content || '').toLowerCase().includes(q)) {
          hits.push({ index: idx + 1, role: m.role, content: m.content });
        }
      });
      return { verbatim: hits.slice(-25).reverse() };
    },
    extractMemoryNow: async (chatId) => {
      const chat = findChat(chatId);
      if (!chat) throw new Error('Story not found.');
      const mb = ensureMemoryBank(chat);
      const slice = chat.messages.slice(-10);
      if (slice.length > 0) {
        try {
          const transcript = slice.map((m, i) => `[${i + 1}] ${m.role}: ${m.content}`).join('\n');
          const raw = await streamCompletion([
            {
              role: 'system',
              content: 'Extract concrete RPG memory JSON only: {"episodic":[{"title":"","summary":""}],"semantic":[{"category":"Ability|Item|Lore|Promise","key":"","value":""}],"relationships":[{"character":"","stance":"","trust":50,"notes":""}],"worldState":{"location":"","timeline":"","injuries":"","activeQuests":"","canonDivergences":""}}'
            },
            { role: 'user', content: transcript }
          ]);
          const cleaned = String(raw || '').replace(/^```(?:json)?/i, '').replace(/```$/i, '').trim();
          const s = cleaned.indexOf('{');
          const e = cleaned.lastIndexOf('}');
          if (s >= 0 && e > s) {
            const parsed = JSON.parse(cleaned.slice(s, e + 1));
            if (Array.isArray(parsed.episodic)) {
              for (const ep of parsed.episodic) {
                if (ep?.title && ep?.summary) mb.episodic.unshift({ id: uid('ep'), title: ep.title, summary: ep.summary, msgIndex: chat.messages.length });
              }
            }
            if (Array.isArray(parsed.semantic)) {
              for (const sf of parsed.semantic) {
                if (sf?.key && sf?.value) mb.semantic.unshift({ id: uid('sem'), category: sf.category || 'Lore', key: sf.key, value: sf.value });
              }
            }
            if (parsed.worldState && typeof parsed.worldState === 'object') {
              for (const k of ['location', 'timeline', 'injuries', 'activeQuests', 'canonDivergences']) {
                if (typeof parsed.worldState[k] === 'string' && parsed.worldState[k].trim()) {
                  mb.worldState[k] = parsed.worldState[k].trim();
                }
              }
            }
            saveStore();
          }
        } catch {}
      }
      return { ok: true, store, chat };
    },
    pickAvatarFile: async () => new Promise((resolve) => {
      const input = document.createElement('input');
      input.type = 'file';
      input.accept = 'image/*';
      input.onchange = () => {
        const file = input.files?.[0];
        if (!file) return resolve('');
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.readAsDataURL(file);
      };
      input.click();
    }),
    saveAvatarDataUrl: async (dataUrl) => dataUrl || '',
    windowControl: async () => true,
    onStreamEvent: (cb) => {
      streamListeners.add(cb);
      return () => streamListeners.delete(cb);
    },
    onStoreUpdated: (cb) => {
      storeListeners.add(cb);
      return () => storeListeners.delete(cb);
    }
  };
})();
