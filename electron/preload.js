const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('arcforge', {
  init: () => ipcRenderer.invoke('app:init'),
  queryMothers: (payload) => ipcRenderer.invoke('mothers:query', payload),
  resolveMotherPortrait: (motherId) => ipcRenderer.invoke('mothers:resolvePortrait', motherId),
  setMotherPortrait: (payload) => ipcRenderer.invoke('mothers:setPortrait', payload),
  setCharacterTier: (payload) => ipcRenderer.invoke('mothers:setTier', payload),
  openGoogleImages: (query) => ipcRenderer.invoke('shell:openGoogleImages', query),
  checkOllama: () => ipcRenderer.invoke('ollama:status'),
  saveSettings: (payload) => ipcRenderer.invoke('settings:save', payload),

  savePersona: (persona) => ipcRenderer.invoke('persona:save', persona),
  generatePersonaAi: (concept) => ipcRenderer.invoke('persona:generateAi', concept),
  deletePersona: (id) => ipcRenderer.invoke('persona:delete', id),
  setActivePersona: (id) => ipcRenderer.invoke('persona:setActive', id),

  createChat: (payload) => ipcRenderer.invoke('chat:create', payload),
  expandSituations: (payload) => ipcRenderer.invoke('chat:expandSituations', payload),
  updateChatMeta: (payload) => ipcRenderer.invoke('chat:updateMeta', payload),
  nextDay: (chatId) => ipcRenderer.invoke('chat:nextDay', { chatId }),
  deleteChat: (id) => ipcRenderer.invoke('chat:delete', id),

  generate: (payload) => ipcRenderer.invoke('chat:generate', payload),
  abortGeneration: () => ipcRenderer.invoke('chat:abort'),
  switchVariant: (payload) => ipcRenderer.invoke('chat:switchVariant', payload),
  enhanceInput: (payload) => ipcRenderer.invoke('chat:enhanceInput', payload),
  editMessage: (payload) => ipcRenderer.invoke('chat:editMessage', payload),
  rewindTo: (payload) => ipcRenderer.invoke('chat:rewindTo', payload),

  addPin: (chatId, text) => ipcRenderer.invoke('memory:addPin', { chatId, text }),
  deleteMemoryItem: (chatId, layer, itemId) => ipcRenderer.invoke('memory:deleteItem', { chatId, layer, itemId }),
  updateWorldState: (chatId, worldState) => ipcRenderer.invoke('memory:updateWorldState', { chatId, worldState }),
  upsertRelationship: (chatId, rel) => ipcRenderer.invoke('memory:upsertRelationship', { chatId, rel }),
  addSemanticFact: (chatId, fact) => ipcRenderer.invoke('memory:addSemanticFact', { chatId, fact }),
  searchMemory: (chatId, query) => ipcRenderer.invoke('memory:search', { chatId, query }),
  extractMemoryNow: (chatId) => ipcRenderer.invoke('memory:extractNow', { chatId }),

  pickAvatarFile: (prefix) => ipcRenderer.invoke('avatar:pickFile', prefix),
  saveAvatarDataUrl: (dataUrl, prefix) => ipcRenderer.invoke('avatar:saveDataUrl', { dataUrl, prefix }),

  windowControl: (action) => ipcRenderer.invoke('window:control', action),

  onStreamEvent: (cb) => {
    const handler = (_event, data) => cb(data);
    ipcRenderer.on('chat:stream', handler);
    return () => ipcRenderer.removeListener('chat:stream', handler);
  },
  onStoreUpdated: (cb) => {
    const handler = (_event, store) => cb(store);
    ipcRenderer.on('store:updated', handler);
    return () => ipcRenderer.removeListener('store:updated', handler);
  }
});
