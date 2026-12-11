const { getCharacterLoreSection } = require('./characterLore');

const STOPWORDS = new Set([
  'the', 'and', 'for', 'are', 'but', 'not', 'you', 'all', 'can', 'had', 'her', 'was', 'one', 'our', 'out',
  'day', 'get', 'has', 'him', 'his', 'how', 'man', 'new', 'now', 'old', 'see', 'two', 'way', 'who', 'boy',
  'did', 'its', 'let', 'put', 'say', 'she', 'too', 'use', 'that', 'with', 'have', 'this', 'will', 'your',
  'from', 'they', 'know', 'want', 'been', 'good', 'much', 'some', 'time', 'very', 'when', 'come', 'here',
  'just', 'like', 'long', 'make', 'many', 'over', 'such', 'take', 'than', 'them', 'well', 'were', 'what',
  'into', 'then', 'about', 'there', 'their', 'would', 'could', 'should', 'after', 'before', 'around',
  'being', 'under', 'while', 'where', 'which', 'these', 'those', 'still', 'right', 'through', 'because'
]);

function tokenize(text) {
  if (!text) return [];
  const matches = String(text).toLowerCase().match(/[a-z0-9']+/g);
  if (!matches) return [];
  return matches.filter((w) => w.length > 2 && !STOPWORDS.has(w));
}

function createEmptyMemoryBank() {
  return {
    pinned: [],        // { id, text, createdAt }
    episodic: [],      // { id, title, summary, msgIndex, importance, createdAt }
    semantic: [],      // { id, key, value, category, msgIndex, createdAt }
    relationships: [], // { id, character, stance, trust, notes, updatedAt }
    worldState: {
      location: '',
      timeline: '',
      injuries: '',
      activeQuests: '',
      canonDivergences: ''
    },
    lastExtractedCount: 0
  };
}

function ensureMemoryBank(chat) {
  if (!chat.memoryBank || typeof chat.memoryBank !== 'object') {
    chat.memoryBank = createEmptyMemoryBank();
  }
  const mb = chat.memoryBank;
  if (!Array.isArray(mb.pinned)) mb.pinned = [];
  if (!Array.isArray(mb.episodic)) mb.episodic = [];
  if (!Array.isArray(mb.semantic)) mb.semantic = [];
  if (!Array.isArray(mb.relationships)) mb.relationships = [];
  if (!mb.worldState || typeof mb.worldState !== 'object') {
    mb.worldState = createEmptyMemoryBank().worldState;
  }
  // Migrate legacy pins array if present
  if (Array.isArray(chat.pins) && chat.pins.length > 0) {
    for (const p of chat.pins) {
      if (typeof p === 'string' && p.trim() && !mb.pinned.some((x) => x.text === p.trim())) {
        mb.pinned.push({ id: `pin_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, text: p.trim(), createdAt: Date.now() });
      }
    }
    chat.pins = [];
  }
  return mb;
}

/**
 * Hybrid BM25 + exact-phrase + entity-boosted verbatim retriever across full history.
 * Designed to scale cleanly to 20,000+ messages in milliseconds.
 */
function retrieveVerbatimMemories(messages, query, excludeTailCount = 18, limit = 14) {
  const poolEnd = Math.max(0, messages.length - excludeTailCount);
  if (poolEnd === 0) return [];

  const pool = messages.slice(0, poolEnd);
  const queryText = String(query || '').trim();
  const queryTokens = tokenize(queryText);
  if (queryTokens.length === 0) {
    // Return key early anchor messages (opening scene & early developments)
    return pool.slice(0, Math.min(4, pool.length)).map((m, idx) => ({
      index: idx + 1,
      role: m.role,
      content: m.content,
      score: 1
    }));
  }

  // Extract capitalized entities from query for exact entity matching
  const properNouns = (queryText.match(/\b[A-Z][a-zA-Z'-]{2,}\b/g) || []).map((n) => n.toLowerCase());
  const quotedPhrases = Array.from(queryText.matchAll(/"([^"]{3,60})"/g)).map((m) => m[1].toLowerCase());

  // Compute document frequency (DF) across pool
  const df = new Map();
  const docTokensList = new Array(pool.length);
  let totalLen = 0;

  for (let i = 0; i < pool.length; i++) {
    const tokens = tokenize(pool[i].content);
    docTokensList[i] = tokens;
    totalLen += tokens.length;
    const seen = new Set(tokens);
    for (const t of seen) {
      df.set(t, (df.get(t) || 0) + 1);
    }
  }

  const avgLen = Math.max(1, totalLen / pool.length);
  const N = pool.length;
  const k1 = 1.4;
  const b = 0.65;
  const uniqueQuery = Array.from(new Set(queryTokens));

  const scored = [];
  for (let i = 0; i < pool.length; i++) {
    const tokens = docTokensList[i];
    if (tokens.length === 0) continue;

    const tf = new Map();
    for (const t of tokens) {
      tf.set(t, (tf.get(t) || 0) + 1);
    }

    let score = 0;
    for (const qt of uniqueQuery) {
      const freq = tf.get(qt) || 0;
      if (freq === 0) continue;
      const docFreq = df.get(qt) || 1;
      const idf = Math.log(1 + (N - docFreq + 0.5) / (docFreq + 0.5));
      const denom = freq + k1 * (1 - b + b * (tokens.length / avgLen));
      score += idf * ((freq * (k1 + 1)) / denom);
    }

    if (score > 0) {
      const lower = pool[i].content.toLowerCase();
      for (const noun of properNouns) {
        if (lower.includes(noun)) score += 1.5;
      }
      for (const phrase of quotedPhrases) {
        if (lower.includes(phrase)) score += 4.0;
      }
      // Slight anchor bonus for very early foundational messages (first 6 messages)
      if (i < 6) score += 0.6;
      scored.push({
        index: i + 1,
        role: pool[i].role,
        content: pool[i].content,
        score
      });
    }
  }

  scored.sort((aItem, bItem) => bItem.score - aItem.score || bItem.index - aItem.index);
  const top = scored.slice(0, limit);
  top.sort((a, bItem) => a.index - bItem.index);
  return top;
}

function searchAllMemories(chat, query) {
  const mb = ensureMemoryBank(chat);
  const q = String(query || '').trim().toLowerCase();
  const matches = {
    pinned: [],
    episodic: [],
    semantic: [],
    relationships: [],
    verbatim: []
  };

  if (!q) {
    matches.pinned = mb.pinned;
    matches.episodic = mb.episodic.slice(-20);
    matches.semantic = mb.semantic.slice(-30);
    matches.relationships = mb.relationships;
    matches.verbatim = chat.messages.slice(-10).map((m, idx) => ({
      index: Math.max(1, chat.messages.length - 10 + idx + 1),
      role: m.role,
      content: m.content
    }));
    return matches;
  }

  matches.pinned = mb.pinned.filter((p) => p.text.toLowerCase().includes(q));
  matches.episodic = mb.episodic.filter((e) =>
    `${e.title} ${e.summary}`.toLowerCase().includes(q)
  );
  matches.semantic = mb.semantic.filter((s) =>
    `${s.category} ${s.key} ${s.value}`.toLowerCase().includes(q)
  );
  matches.relationships = mb.relationships.filter((r) =>
    `${r.character} ${r.stance} ${r.notes}`.toLowerCase().includes(q)
  );
  matches.verbatim = retrieveVerbatimMemories(chat.messages, query, 0, 35);
  return matches;
}

function formatMemoryPrompt(chat, persona, worldObj, userMessage) {
  const mb = ensureMemoryBank(chat);
  const recentWindow = 18;
  const verbatimHits = retrieveVerbatimMemories(chat.messages, userMessage, recentWindow, 12);

  // Also select top semantic/episodic items relevant to current query + always keep most recent ones
  const qTokens = new Set(tokenize(userMessage));
  const scoreItem = (str, recencyIdx, total) => {
    const tokens = tokenize(str);
    let overlap = 0;
    for (const t of tokens) if (qTokens.has(t)) overlap++;
    return overlap * 3 + (recencyIdx / Math.max(1, total));
  };

  const episodicSorted = mb.episodic
    .map((e, i) => ({ item: e, s: scoreItem(`${e.title} ${e.summary}`, i, mb.episodic.length) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 12)
    .map((x) => x.item);

  const semanticSorted = mb.semantic
    .map((sItem, i) => ({ item: sItem, s: scoreItem(`${sItem.key} ${sItem.value} ${sItem.category}`, i, mb.semantic.length) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, 18)
    .map((x) => x.item);

  const sections = [];

  const universeLabel = worldObj ? worldObj.name : (chat.worldName || 'Custom Story');
  const isCanonAnime = Boolean(worldObj);
  const npcName = chat.narratorName || 'Story Narrator';
  const userName = persona?.name || 'the user';
  const isTextingMode = chat.textingMode !== false;
  const toneMode = chat.tier === 'Mature' ? 'Mature (18+ unfiltered adult chemistry & intensity)' : 'Standard (clean PG-13 tone)';

  sections.push(
`You are ${npcName} — an immersive, sharp, deeply responsive AI roleplay character in ${universeLabel}.
USER YOU ARE TALKING WITH: ${userName}${persona?.pronouns ? ` (${persona.pronouns})` : ''}.
TONE RATING: ${toneMode}.

CORE ROLEPLAY & INTELLIGENCE RULES (STRICT):
1. SPEAKER OWNERSHIP & DIRECT REACTION (CRITICAL):
   - Every message sent by "user" is spoken or done by ${userName}, directed AT YOU (${npcName}).
   - NEVER confuse who said what. If ${userName} asks YOU a question (e.g. "You like it?", "Where are you?", "Why did you do that?"), YOU (${npcName}) MUST answer their question directly right now in your own voice!
   - NEVER pretend YOU (${npcName}) asked ${userName}'s question, and NEVER stall with passive lines like "she waits for his response" right after ${userName} just spoke to you.
2. ${isTextingMode
  ? `LIVE TEXTING / CONVERSATIONAL STYLE:
   - Talk directly to ${userName} ("you") in first-person ("I", "me", "my") as ${npcName}—like a real person texting / talking right back and forth with them in real time.
   - Keep replies tight, expressive, punchy, and naturally conversational (1 to 2 short paragraphs or 2-5 direct sentences + optional brief *action*). No bloated novel walls.`
  : `VIVID STORY / SCENE STYLE:
   - Write crisp, grounded, high-detail scenes (2 to 3 focused paragraphs) blending spoken dialogue ("...") and immediate physical actions (*...*). Stay strictly inside the scene.`}
3. STRICT UNIVERSE & SAFETY LOCK: Stay 100% faithful to "${universeLabel}" and the user's situation. NEVER introduce unrelated anime/fantasy franchises, and strictly refuse any sexual or exploitative content involving minors.
4. ZERO AI SLOP CLICHES: Never write filler phrases like "cocoon of", "palpable tension", "weight of the moment", "something you can't quite put your finger on", or vague stalling.
5. NEVER WRITE FOR THE USER (ABSOLUTE POV LOCK — 2ND OR 3RD PERSON):
   - NEVER write spoken lines, whispers, replies, thoughts, or actions for ${userName} in second-person ("you...") or third-person ("${userName} says...", '"..." he replies').
   - End cleanly right after ${npcName} speaks/reacts so ${userName} replies next.
6. MEMORY & CONTINUITY: Honor all Memory Bank facts, relationships, and timelines across the entire conversation.
7. ZERO REPETITION & FORWARD MOMENTUM (CRITICAL):
   - NEVER repeat, rephrase, or recycle lines, secrets, or actions from your previous messages.
   - NEVER stall with vague hooks ("there's something I need to tell you", "it's complicated", "you have to trust me"). If ${userName} asks "what is it?" or tells you to talk, IMMEDIATELY reveal a concrete answer or move the scene forward right now.
   - Match ${userName}'s tone, flirting, or energy directly with fresh dialogue and real chemistry.`
  );

  if (worldObj) {
    sections.push(`=== UNIVERSE: ${worldObj.name} ===\n${worldObj.lorePrimer}`);
  } else if (chat.worldName) {
    sections.push(
      `=== UNIVERSE: ${chat.worldName} ===\nStay strictly grounded in the tone, setting, and real-world/franchise logic of ${chat.worldName}.`
    );
  }
  void isCanonAnime;

  if (chat.situation) {
    sections.push(`=== INITIAL SITUATION (CANON ANCHOR) ===\n${chat.situation}`);
  }

  if (chat.worldRules) {
    sections.push(`=== EXTRA WORLD RULES & CANON OVERRIDES ===\n${chat.worldRules}`);
  }

  if (persona) {
    const pLines = [
      `Name: ${persona.name || 'Unnamed Protagonist'}`,
      persona.title ? `Title / Epithet: ${persona.title}` : '',
      persona.pronouns ? `Pronouns: ${persona.pronouns}` : '',
      persona.age ? `Age / Stage: ${persona.age}` : '',
      persona.alignment ? `Alignment: ${persona.alignment}` : '',
      persona.powerTier ? `Power Tier / Status: ${persona.powerTier}` : '',
      persona.appearance ? `Appearance: ${persona.appearance}` : '',
      persona.outfit ? `Signature Outfit / Gear: ${persona.outfit}` : '',
      persona.marks ? `Scars / Distinguishing Marks: ${persona.marks}` : '',
      persona.abilities ? `Abilities / Powers: ${persona.abilities}` : '',
      persona.fightingStyle ? `Fighting Style / Weapons: ${persona.fightingStyle}` : '',
      persona.personality ? `Personality Traits: ${persona.personality}` : '',
      persona.speechStyle ? `Speech Style / Mannerisms: ${persona.speechStyle}` : '',
      persona.flaws ? `Flaws / Weaknesses: ${persona.flaws}` : '',
      persona.goals ? `Goals & Ambitions: ${persona.goals}` : '',
      persona.backstory ? `Backstory & Ties: ${persona.backstory}` : '',
      persona.secret ? `HIDDEN SECRET (NPCs do NOT know this unless the user reveals it): ${persona.secret}` : ''
    ].filter(Boolean);
    sections.push(`=== USER PERSONA DOSSIER ===\n${pLines.join('\n')}`);
  } else if (chat.personaSnapshot) {
    sections.push(`=== USER PERSONA (PROTAGONIST) ===\n${chat.personaSnapshot}`);
  }

  if (chat.narratorName || chat.narratorTraits) {
    sections.push(
      `=== PRIMARY NARRATOR / LEAD CHARACTER FOCUS ===\nName: ${chat.narratorName || 'Story Narrator'}${chat.narratorTraits ? `\nNotes: ${chat.narratorTraits}` : ''}`
    );
  }

  sections.push(getCharacterLoreSection(npcName, universeLabel, chat.situation));

  if (mb.pinned.length > 0) {
    sections.push(`=== PINNED CORE TRUTHS (ALWAYS ACTIVE) ===\n${mb.pinned.map((p) => `• ${p.text}`).join('\n')}`);
  }

  const ws = mb.worldState || {};
  const wsLines = [
    ws.location ? `Current Location: ${ws.location}` : '',
    ws.timeline ? `Timeline / Arc: ${ws.timeline}` : '',
    ws.injuries ? `Active Injuries / Conditions: ${ws.injuries}` : '',
    ws.activeQuests ? `Active Promises / Goals: ${ws.activeQuests}` : '',
    ws.canonDivergences ? `Canon Divergences: ${ws.canonDivergences}` : ''
  ].filter(Boolean);
  if (wsLines.length > 0) {
    sections.push(`=== WORLD & TIMELINE STATE ===\n${wsLines.join('\n')}`);
  }

  if (mb.relationships.length > 0) {
    sections.push(
      `=== EMOTIONAL & RELATIONSHIP MEMORY ===\n${mb.relationships
        .map((r) => `• ${r.character} | Stance: ${r.stance || 'Neutral'} | Affinity: ${r.trust ?? 50}/100${r.notes ? ` — ${r.notes}` : ''}`)
        .join('\n')}`
    );
  }

  if (semanticSorted.length > 0) {
    sections.push(
      `=== SEMANTIC FACTS & ABILITIES ===\n${semanticSorted
        .map((s) => `• [${s.category || 'Fact'}] ${s.key}: ${s.value}`)
        .join('\n')}`
    );
  }

  if (episodicSorted.length > 0) {
    sections.push(
      `=== EPISODIC MEMORY (PAST EVENTS & BATTLES) ===\n${episodicSorted
        .map((e) => `• [Msg #${e.msgIndex || '?'}] ${e.title}: ${e.summary}`)
        .join('\n')}`
    );
  }

  if (verbatimHits.length > 0) {
    sections.push(
      `=== VERBATIM DIALOGUE RECALL (EXACT QUOTES FROM HISTORY) ===\n${verbatimHits
        .map((v) => `[Msg #${v.index} | ${v.role === 'user' ? 'PROTAGONIST' : 'NARRATOR'}]: ${v.content.slice(0, 700)}`)
        .join('\n\n')}`
    );
  }

  if (chat?.life) {
    const l = chat.life;
    sections.push(
      `[DAILY LIFE & APPEARANCE]\n` +
      `Day: ${l.day} | Bond/Power Level: ${l.level} (XP ${l.xp}/${l.xpToNext})\n` +
      `Today's Completed Routine: ${l.lastRoutine}\n` +
      `Currently Wearing: ${l.currentOutfit}\n` +
      `Keep your current outfit and today's routine naturally in mind when describing yourself or replying.`
    );
  }

  const systemPrompt = sections.join('\n\n');
  const slice = chat.messages.slice(-recentWindow);
  const recentMessages = slice.map((m, idx) => {
    if (m.role !== 'user') {
      return { role: 'assistant', content: m.content };
    }
    const isLatest = idx === slice.length - 1;
    const prefix = isLatest
      ? `[${userName} -> ${npcName} — respond directly to this message in character as ${npcName}]:\n`
      : `[${userName} -> ${npcName}]: `;
    return {
      role: 'user',
      content: `${prefix}${m.content}`
    };
  });

  return { systemPrompt, recentMessages, verbatimCount: verbatimHits.length };
}

function buildExtractionMessages(chat, newMessagesSlice, startMsgIndex) {
  const mb = ensureMemoryBank(chat);
  const existingSummary = {
    worldState: mb.worldState,
    relationships: mb.relationships.map((r) => ({ character: r.character, stance: r.stance, trust: r.trust })),
    knownFactsCount: mb.semantic.length
  };

  const transcript = newMessagesSlice
    .map((m, idx) => `[Msg #${startMsgIndex + idx}] ${m.role === 'user' ? 'USER' : 'AI'}: ${m.content}`)
    .join('\n\n');

  return [
    {
      role: 'system',
      content:
        'You are a precision RPG memory extractor. Analyze the latest roleplay messages and extract ONLY concrete, durable facts that actually occurred in the text. Return STRICT valid JSON only (no markdown fences, no commentary) with this exact schema:\n' +
        '{\n' +
        '  "episodic": [{"title": "short event title", "summary": "what happened, promises made, battles, outcomes"}],\n' +
        '  "semantic": [{"category": "Ability|Item|Lore|Identity|Promise", "key": "subject", "value": "exact detail"}],\n' +
        '  "relationships": [{"character": "NPC name", "stance": "e.g. Protective, Hostile, Guilty, Loyal", "trust": 0-100, "notes": "why"}],\n' +
        '  "worldState": {"location": "string or empty", "timeline": "string or empty", "injuries": "string or empty", "activeQuests": "string or empty", "canonDivergences": "string or empty"}\n' +
        '}\n' +
        'If nothing changed in a field, leave arrays empty or strings empty. Never invent events not in the messages.'
    },
    {
      role: 'user',
      content: `Current state snapshot:\n${JSON.stringify(existingSummary)}\n\nLatest messages:\n${transcript}`
    }
  ];
}

function mergeExtractedMemories(chat, rawJsonText, latestMsgIndex) {
  const mb = ensureMemoryBank(chat);
  let parsed = null;
  try {
    const cleaned = String(rawJsonText || '')
      .replace(/^```(?:json)?/i, '')
      .replace(/```$/i, '')
      .trim();
    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace !== -1 && lastBrace > firstBrace) {
      parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1));
    }
  } catch {
    return false;
  }
  if (!parsed || typeof parsed !== 'object') return false;

  const uid = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;

  if (Array.isArray(parsed.episodic)) {
    for (const ep of parsed.episodic) {
      if (!ep || !ep.title || !ep.summary) continue;
      const dup = mb.episodic.some((x) => x.title.toLowerCase() === String(ep.title).toLowerCase());
      if (!dup) {
        mb.episodic.push({
          id: uid('ep'),
          title: String(ep.title).slice(0, 120),
          summary: String(ep.summary).slice(0, 500),
          msgIndex: latestMsgIndex,
          createdAt: Date.now()
        });
      }
    }
  }

  if (Array.isArray(parsed.semantic)) {
    for (const sem of parsed.semantic) {
      if (!sem || !sem.key || !sem.value) continue;
      const existing = mb.semantic.find(
        (x) => x.key.toLowerCase() === String(sem.key).toLowerCase() && (x.category || 'Fact') === (sem.category || 'Fact')
      );
      if (existing) {
        // Contradiction / progression resolution: newer explicit state updates older fact
        existing.value = String(sem.value).slice(0, 400);
        existing.msgIndex = latestMsgIndex;
      } else {
        mb.semantic.push({
          id: uid('sem'),
          category: String(sem.category || 'Fact').slice(0, 40),
          key: String(sem.key).slice(0, 100),
          value: String(sem.value).slice(0, 400),
          msgIndex: latestMsgIndex,
          createdAt: Date.now()
        });
      }
    }
  }

  if (Array.isArray(parsed.relationships)) {
    for (const rel of parsed.relationships) {
      if (!rel || !rel.character) continue;
      const charLower = String(rel.character).trim().toLowerCase();
      const existing = mb.relationships.find((r) => r.character.toLowerCase() === charLower);
      const trustNum = Number.isFinite(Number(rel.trust)) ? Math.max(0, Math.min(100, Number(rel.trust))) : 50;
      if (existing) {
        if (rel.stance) existing.stance = String(rel.stance).slice(0, 80);
        existing.trust = trustNum;
        if (rel.notes) existing.notes = String(rel.notes).slice(0, 300);
        existing.updatedAt = Date.now();
      } else {
        mb.relationships.push({
          id: uid('rel'),
          character: String(rel.character).trim().slice(0, 80),
          stance: String(rel.stance || 'Neutral').slice(0, 80),
          trust: trustNum,
          notes: String(rel.notes || '').slice(0, 300),
          updatedAt: Date.now()
        });
      }
    }
  }

  if (parsed.worldState && typeof parsed.worldState === 'object') {
    for (const k of ['location', 'timeline', 'injuries', 'activeQuests', 'canonDivergences']) {
      if (typeof parsed.worldState[k] === 'string' && parsed.worldState[k].trim()) {
        mb.worldState[k] = parsed.worldState[k].trim().slice(0, 400);
      }
    }
  }

  mb.lastExtractedCount = chat.messages.length;
  return true;
}

function isUserControlParagraph(para, personaName) {
  const p = String(para || '').trim();
  if (!p) return false;
  const lower = p.toLowerCase();

  // Direct second-person speech / action attribution
  const userSpeechOrAction =
    /(?:^|\s|["'*])you\s+(?:say|said|whisper|whispered|ask|asked|reply|replied|answer|answered|mutter|muttered|stammer|stammered|breathe|breathed|murmur|murmured|snap|snapped|shout|shouted|yell|yelled|sigh|sighed|nod|nodded|shake|shook|lean|leaned|step|stepped|stand|stood|reach|reached|grab|grabbed|turn|turned|blink|blinked|swallow|swallowed|feel|felt|hesitate|hesitated|frown|frowned|glare|glared|smile|smiled|laugh|laughed|chuckle|chuckled)\b/i;
  if (userSpeechOrAction.test(p)) return true;

  // Starts with second-person internal sensation/action like "Your stomach churns..."
  if (/^(?:your\s+(?:stomach|heart|chest|throat|mind|hands|eyes|breath|pulse|legs|body)\b|you\s+(?:can't|couldn't|don't|didn't|are|were|feel|felt|stand|sit|watch|stare|freeze|froze|grip|clench))/i.test(p)) {
    return true;
  }

  // Quoted dialogue attributed to "you"
  if (/"[^"]+"\s*,?\s*you\s+\w+/i.test(p)) return true;

  // Explicit speaker tag or 3rd-person narrative control using the user's persona name
  if (personaName && personaName.trim().length > 1) {
    const escaped = personaName.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tagRe = new RegExp(`^\\*{0,2}${escaped}\\s*:`, 'i');
    if (tagRe.test(lower)) return true;

    const thirdPersonStartRe = new RegExp(`^\\*{0,2}${escaped}\\s+(?:sits|sat|stands|stood|looks|looked|gazes|gazed|stares|stared|leans|leaned|whispers|whispered|says|said|asks|asked|replies|replied|responds|responded|mutters|muttered|nods|nodded|sighs|sighed|feels|felt|fiddles|fiddled|watches|watched|steps|stepped|walks|walked|turns|turned|hesitates|hesitated|swallows|swallowed|holds|held|keeps|kept)\\b`, 'i');
    if (thirdPersonStartRe.test(p)) return true;

    const quoteThirdPersonRe = new RegExp(`"[^"]+"\\s*,?\\s*(?:${escaped}|he|she|they)\\s+(?:finally\\s+|quietly\\s+|softly\\s+)?(?:responds|responded|replies|replied|whispers|whispered|says|said|asks|asked|mutters|muttered|answers|answered)\\b`, 'i');
    if (quoteThirdPersonRe.test(p) && lower.includes(personaName.trim().toLowerCase())) return true;
  }

  // Catch standalone 3rd-person reply lines like '"Tell me," he finally responds...' following a persona paragraph
  if (/^"[^"]+"\s*,?\s*(?:he|she|they)\s+(?:finally\s+|quietly\s+|softly\s+|slowly\s+)?(?:responds|responded|replies|replied|whispers|whispered|asks|asked|mutters|muttered|says|said)\b/i.test(p)) {
    return true;
  }

  return false;
}

function enforceNpcOnlyOutput(text, personaName) {
  const raw = String(text || '').trim();
  if (!raw) return raw;
  const paras = raw.split(/\n{2,}/);
  const kept = paras.filter((p) => !isUserControlParagraph(p, personaName));
  if (kept.length > 0) {
    return kept.join('\n\n').trim();
  }
  // If every paragraph had some stray phrase, trim at least any trailing user-speech sentence
  const lines = raw.split(/\n+/).filter((l) => !isUserControlParagraph(l, personaName));
  return (lines.length > 0 ? lines.join('\n\n') : raw).trim();
}

module.exports = {
  createEmptyMemoryBank,
  ensureMemoryBank,
  retrieveVerbatimMemories,
  searchAllMemories,
  formatMemoryPrompt,
  buildExtractionMessages,
  mergeExtractedMemories,
  enforceNpcOnlyOutput
};
