const fs = require('fs');
const path = require('path');
const { ensureMemoryBank } = require('./memoryEngine');

function getArcforgeDir(app) {
  return path.join(app.getPath('appData'), 'Arcforge');
}

function getAvatarsDir(app) {
  return path.join(getArcforgeDir(app), 'avatars');
}

function getDbPath(app) {
  return path.join(getArcforgeDir(app), 'worlds_v2.json');
}

function createDefaultStore() {
  return {
    version: 2,
    settings: {
      endpoint: 'http://127.0.0.1:11434/v1',
      model: 'qwen2.5:7b',
      temperature: 0.85,
      autoExtractMemory: true,
      showMemoryBadges: true
    },
    activePersonaId: 'persona_default',
    motherPortraits: {},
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

function loadStore(app) {
  const dir = getArcforgeDir(app);
  const avatarsDir = getAvatarsDir(app);
  fs.mkdirSync(dir, { recursive: true });
  fs.mkdirSync(avatarsDir, { recursive: true });

  const dbPath = getDbPath(app);
  if (fs.existsSync(dbPath)) {
    try {
      const raw = fs.readFileSync(dbPath, 'utf-8');
      const parsed = JSON.parse(raw);
      const base = createDefaultStore();
      const merged = {
        ...base,
        ...parsed,
        settings: { ...base.settings, ...(parsed.settings || {}) },
        motherPortraits: parsed.motherPortraits && typeof parsed.motherPortraits === 'object' ? parsed.motherPortraits : {},
        personas: Array.isArray(parsed.personas) && parsed.personas.length > 0 ? parsed.personas : base.personas,
        chats: Array.isArray(parsed.chats) ? parsed.chats : []
      };
      for (const chat of merged.chats) {
        ensureMemoryBank(chat);
      }
      return merged;
    } catch {
      // Fall back to fresh store if corrupted
    }
  }

  // Migrate legacy Go memory.json if it exists
  const legacyPath = path.join(dir, 'memory.json');
  const store = createDefaultStore();
  if (fs.existsSync(legacyPath)) {
    try {
      const legacy = JSON.parse(fs.readFileSync(legacyPath, 'utf-8'));
      if (legacy.endpoint) store.settings.endpoint = legacy.endpoint;
      if (legacy.model) store.settings.model = legacy.model;
      if (Array.isArray(legacy.chats)) {
        store.chats = legacy.chats.map((c) => {
          const chat = {
            id: c.id || `chat_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            name: c.name || 'Imported Story',
            worldId: 'custom',
            worldName: c.world || 'Custom RPG',
            worldAvatar: '',
            narratorName: 'Story Narrator',
            narratorTraits: c.character || '',
            narratorAvatar: '',
            personaId: 'persona_default',
            personaSnapshot: c.persona || '',
            worldRules: c.character || '',
            situation: c.situation || '',
            pins: Array.isArray(c.pins) ? c.pins : [],
            messages: Array.isArray(c.messages)
              ? c.messages.map((m, idx) => ({
                  id: `msg_${Date.now()}_${idx}`,
                  role: m.role === 'user' ? 'user' : 'assistant',
                  content: m.content || '',
                  createdAt: Date.now()
                }))
              : [],
            updatedAt: Date.now()
          };
          ensureMemoryBank(chat);
          return chat;
        });
      }
    } catch {
      // Ignore invalid legacy file
    }
  }

  saveStore(app, store);
  return store;
}

function saveStore(app, store) {
  const dir = getArcforgeDir(app);
  fs.mkdirSync(dir, { recursive: true });
  const dbPath = getDbPath(app);
  const tmpPath = `${dbPath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, dbPath);
}

function saveAvatarFromDataUrl(app, dataUrl, prefix = 'avatar') {
  if (!dataUrl || typeof dataUrl !== 'string') return '';
  if (dataUrl.startsWith('arcforge-avatar://')) return dataUrl;

  const match = dataUrl.match(/^data:image\/(png|jpeg|jpg|webp|gif);base64,(.+)$/i);
  if (!match) return '';

  const ext = match[1].toLowerCase() === 'jpeg' ? 'jpg' : match[1].toLowerCase();
  const buffer = Buffer.from(match[2], 'base64');
  const filename = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const avatarsDir = getAvatarsDir(app);
  fs.mkdirSync(avatarsDir, { recursive: true });
  fs.writeFileSync(path.join(avatarsDir, filename), buffer);
  return `arcforge-avatar://${filename}`;
}

function saveAvatarFromFile(app, sourcePath, prefix = 'avatar') {
  if (!sourcePath || !fs.existsSync(sourcePath)) return '';
  const ext = (path.extname(sourcePath).slice(1) || 'png').toLowerCase();
  if (!['png', 'jpg', 'jpeg', 'webp', 'gif'].includes(ext)) return '';
  const filename = `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}.${ext}`;
  const avatarsDir = getAvatarsDir(app);
  fs.mkdirSync(avatarsDir, { recursive: true });
  fs.copyFileSync(sourcePath, path.join(avatarsDir, filename));
  return `arcforge-avatar://${filename}`;
}

module.exports = {
  getArcforgeDir,
  getAvatarsDir,
  loadStore,
  saveStore,
  saveAvatarFromDataUrl,
  saveAvatarFromFile
};
