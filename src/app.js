const $ = (id) => document.getElementById(id);

const state = {
  store: null,
  worlds: [],
  ollama: { online: false, models: [] },
  activeChatId: null,
  viewMode: 'explore',
  mothersCount: 844,
  motherSearch: '',
  motherCategory: 'All',
  motherOffset: 0,
  motherItems: [],
  motherTotalMatched: 0,
  isGenerating: false,
  streamDraft: null, // { chatId, text, thinking, renderedLen }
  drawerOpen: false,
  drawerTab: 'state',
  searchQuery: '',
  selectedWorldId: 'naruto',
  draftWorldPfp: '',
  draftNarratorPfp: '',
  editPersonaId: null,
  draftPersonaPfp: '',
  editCastWorldPfp: '',
  editCastNarratorPfp: '',
  editingMessageId: null
};

function showError(msg) {
  if (!msg) {
    $('errorStrip').hidden = true;
    return;
  }
  $('errorText').textContent = String(msg);
  $('errorStrip').hidden = false;
}

function getActiveChat() {
  return state.store?.chats.find((c) => c.id === state.activeChatId) || null;
}

function getPersona(id) {
  if (!state.store) return null;
  return state.store.personas.find((p) => p.id === id) || state.store.personas[0] || null;
}

function getWorld(worldId) {
  return state.worlds.find((w) => w.id === worldId) || null;
}

function getWorldCover(worldId) {
  const w = getWorld(worldId);
  return w?.cover || 'assets/worlds/custom.jpg';
}

function renderAvatar(el, imgUrl, fallbackText) {
  el.replaceChildren();
  if (imgUrl) {
    const img = document.createElement('img');
    img.src = imgUrl;
    img.alt = fallbackText || 'Avatar';
    el.appendChild(img);
  } else {
    el.textContent = (fallbackText || '✦').slice(0, 2).toUpperCase();
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function formatRoleplayText(text) {
  const raw = String(text || '');
  const tokenRegex = /(\*\*[^*]+?\*\*|\*[^*\n]+?\*|"[^"\n]+?")/g;
  let out = '';
  let lastIndex = 0;

  for (const match of raw.matchAll(tokenRegex)) {
    if (match.index > lastIndex) {
      out += escapeHtml(raw.slice(lastIndex, match.index));
    }
    const tok = match[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      out += `<span class="rp-speaker">${escapeHtml(tok.slice(2, -2))}</span>`;
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      out += `<span class="rp-action">${escapeHtml(tok)}</span>`;
    } else if (tok.startsWith('"') && tok.endsWith('"')) {
      out += `<span class="rp-quote">${escapeHtml(tok)}</span>`;
    } else {
      out += escapeHtml(tok);
    }
    lastIndex = match.index + tok.length;
  }

  if (lastIndex < raw.length) {
    out += escapeHtml(raw.slice(lastIndex));
  }
  return out;
}

function formatStreamingHtml(fullText) {
  if (!fullText) return '';
  const formatted = formatRoleplayText(fullText);
  // Wrap the final trailing text chunk (outside HTML tags) for smooth token fade-in
  const lastTagEnd = formatted.lastIndexOf('>');
  const prefix = lastTagEnd >= 0 ? formatted.slice(0, lastTagEnd + 1) : '';
  const tail = lastTagEnd >= 0 ? formatted.slice(lastTagEnd + 1) : formatted;
  const splitIdx = Math.max(0, tail.length - 18);
  const tailHead = tail.slice(0, splitIdx);
  const tailFresh = tail.slice(splitIdx);
  return `${prefix}${tailHead}<span class="stream-chunk">${tailFresh}</span><span class="stream-cursor"></span>`;
}

function speakText(text) {
  if (!window.speechSynthesis) return;
  window.speechSynthesis.cancel();
  const clean = String(text || '').replace(/\*[^*]+\*/g, '').replace(/\*\*/g, '').trim();
  if (!clean) return;
  const utter = new SpeechSynthesisUtterance(clean);
  utter.rate = 1.02;
  window.speechSynthesis.speak(utter);
}

function renderOllamaHeader() {
  const pill = $('ollamaPill');
  const label = $('ollamaLabel');
  const select = $('quickModelSelect');

  pill.classList.toggle('online', Boolean(state.ollama?.online));
  if (state.ollama?.online) {
    label.textContent = `Ollama Ready (${state.ollama.models.length} models)`;
  } else {
    label.textContent = 'Ollama Offline';
  }

  select.replaceChildren();
  const models = state.ollama?.models || [];
  const currentModel = state.store?.settings?.model || 'qwen2.5:7b';

  if (models.length === 0) {
    const opt = document.createElement('option');
    opt.value = currentModel;
    opt.textContent = currentModel;
    select.appendChild(opt);
  } else {
    let found = false;
    for (const m of models) {
      const opt = document.createElement('option');
      opt.value = m.name;
      opt.textContent = m.parameterSize ? `${m.name} (${m.parameterSize})` : m.name;
      if (m.name === currentModel) {
        opt.selected = true;
        found = true;
      }
      select.appendChild(opt);
    }
    if (!found) {
      const opt = document.createElement('option');
      opt.value = currentModel;
      opt.textContent = currentModel;
      opt.selected = true;
      select.prepend(opt);
    }
  }
}

function renderSidebar() {
  const list = $('storyList');
  list.replaceChildren();

  for (const c of state.store.chats) {
    const btn = document.createElement('button');
    btn.className = 'story-item' + (c.id === state.activeChatId ? ' active' : '');
    btn.onclick = () => {
      if (state.isGenerating) return;
      state.activeChatId = c.id;
      renderAll();
    };

    const av = document.createElement('div');
    av.className = 'avatar sm';
    renderAvatar(av, c.worldAvatar || getWorldCover(c.worldId), c.name.slice(0, 1));

    const meta = document.createElement('div');
    meta.className = 'story-item-meta';

    const title = document.createElement('div');
    title.className = 'story-item-title';
    title.textContent = c.name;

    const sub = document.createElement('div');
    sub.className = 'story-item-sub';
    sub.textContent = `${c.worldName} · ${c.messages.length} msgs`;

    meta.append(title, sub);
    const delBtn = document.createElement('button');
    delBtn.className = 'story-item-del';
    delBtn.type = 'button';
    delBtn.title = 'Delete story';
    delBtn.textContent = '✕';
    delBtn.onclick = async (e) => {
      e.stopPropagation();
      if (state.isGenerating) return;
      if (confirm(`Delete "${c.name}"?`)) {
        state.store = await window.arcforge.deleteChat(c.id);
        if (state.activeChatId === c.id) state.activeChatId = null;
        renderAll();
      }
    };
    btn.append(av, meta, delBtn);
    list.appendChild(btn);
  }

  $('navExplore').classList.toggle('active', !state.activeChatId && state.viewMode === 'explore');
  $('navPersonas').classList.toggle('active', !state.activeChatId && state.viewMode === 'personas');

  const persona = getPersona(state.store.activePersonaId);
  if (persona) {
    $('sidebarPersonaName').textContent = persona.name;
    renderAvatar($('sidebarPersonaAvatar'), persona.avatar, persona.name.slice(0, 1));
  }
}

function renderWorldsGrid() {
  const grid = $('worldsGrid');
  grid.replaceChildren();

  const q = state.searchQuery.trim().toLowerCase();
  const filtered = state.worlds.filter((w) => {
    if (!q) return true;
    const hay = `${w.name} ${w.description} ${w.tagline} ${(w.tags || []).join(' ')}`.toLowerCase();
    return hay.includes(q);
  });

  filtered.forEach((w, idx) => {
    const card = document.createElement('div');
    card.className = 'swerve-card';
    card.style.animationDelay = `${idx * 35}ms`;
    const tagsHtml = (w.tags || []).slice(0, 2).map((t) => `<span class="swerve-tag">${escapeHtml(t)}</span>`).join('');
    card.innerHTML = `
      <div class="swerve-card-media">
        <div class="swerve-card-visual">
          <img src="${escapeHtml(w.cover)}" alt="${escapeHtml(w.name)}" />
        </div>
        <div class="swerve-card-scrim"></div>
      </div>
      <div class="swerve-card-info">
        <div class="swerve-card-meta"><span>${escapeHtml(w.badge)}</span><span>/ ${escapeHtml(w.category)}</span></div>
        <h3 class="swerve-card-title">${escapeHtml(w.name)}</h3>
        <p class="swerve-card-desc">${escapeHtml(w.description)}</p>
        <div class="swerve-card-tags">${tagsHtml}</div>
      </div>
      <div class="swerve-card-preview">
        <div class="swerve-preview-head">
          <span class="swerve-preview-universe">${escapeHtml(w.category)}</span>
        </div>
        <h3 class="swerve-preview-title">${escapeHtml(w.name)}</h3>
        <p class="swerve-preview-desc">${escapeHtml(w.description)}</p>
        <div class="swerve-preview-actions">
          <span class="swerve-hover-btn primary">Name Situation</span>
        </div>
      </div>
    `;
    card.onclick = () => openCreateDialog(w.id);
    grid.appendChild(card);
  });

  if (!q || 'custom rpg original'.includes(q)) {
    const custom = document.createElement('div');
    custom.className = 'swerve-card';
    custom.style.animationDelay = `${filtered.length * 35}ms`;
    custom.innerHTML = `
      <div class="swerve-card-media">
        <div class="swerve-card-visual">
          <img src="assets/worlds/custom.jpg" alt="Custom RPG" />
        </div>
        <div class="swerve-card-scrim"></div>
      </div>
      <div class="swerve-card-info">
        <div class="swerve-card-meta"><span>ORIGINAL</span><span>/ Unlimited</span></div>
        <h3 class="swerve-card-title">Custom RPG</h3>
        <p class="swerve-card-desc">Create any anime crossover, original fantasy realm, or custom scenario from scratch.</p>
        <div class="swerve-card-tags"><span class="swerve-tag">Original</span><span class="swerve-tag">Custom Lore</span></div>
      </div>
      <div class="swerve-card-preview">
        <div class="swerve-preview-head">
          <span class="swerve-preview-universe">Unlimited Local</span>
        </div>
        <h3 class="swerve-preview-title">Custom RPG</h3>
        <p class="swerve-preview-desc">Create any anime crossover, original fantasy realm, or custom scenario from scratch with full persona control.</p>
        <div class="swerve-preview-actions">
          <span class="swerve-hover-btn primary">Build Universe</span>
        </div>
      </div>
    `;
    custom.onclick = () => openCreateDialog('custom');
    grid.appendChild(custom);
  }
}

function renderPersonasView() {
  const grid = $('personasGrid');
  if (!grid || !state.store) return;
  grid.replaceChildren();
  for (const p of state.store.personas) {
    const isActive = p.id === state.store.activePersonaId;
    const card = document.createElement('div');
    card.className = 'persona-card' + (isActive ? ' active' : '');

    const head = document.createElement('div');
    head.className = 'persona-card-head';
    const av = document.createElement('div');
    av.className = 'avatar round';
    renderAvatar(av, p.avatar, p.name.slice(0, 2));

    const meta = document.createElement('div');
    meta.style.cssText = 'min-width:0;flex:1;';
    const subParts = [p.title, p.powerTier, p.alignment].filter(Boolean).join(' · ') || p.abilities || 'Super-Advanced Persona';
    meta.innerHTML = `<strong style="display:block;font-size:15px;">${escapeHtml(p.name)}</strong><div class="muted">${escapeHtml(subParts)}</div>`;
    head.append(av, meta);
    if (isActive) {
      const badge = document.createElement('span');
      badge.className = 'persona-active-badge';
      badge.textContent = 'Active';
      head.appendChild(badge);
    }

    const body = document.createElement('div');
    body.className = 'muted';
    body.style.lineHeight = '1.5';
    body.textContent = [p.abilities, p.personality, p.speechStyle, p.secret ? 'Secret: ' + p.secret : ''].filter(Boolean).join(' · ') || 'Click Edit to customize appearance, outfit, powers, speech style, flaws, and hidden secrets.';

    const actions = document.createElement('div');
    actions.style.cssText = 'display:flex;gap:8px;margin-top:auto;padding-top:4px;';

    const actBtn = document.createElement('button');
    actBtn.className = 'btn ' + (isActive ? '' : 'primary');
    actBtn.textContent = isActive ? 'Active' : 'Use Persona';
    actBtn.disabled = isActive;
    actBtn.onclick = async () => {
      state.store = await window.arcforge.setActivePersona(p.id);
      renderAll();
    };

    const editBtn = document.createElement('button');
    editBtn.className = 'btn';
    editBtn.textContent = 'Edit';
    editBtn.onclick = () => openPersonaDialog(p.id);

    actions.append(actBtn, editBtn);
    card.append(head, body, actions);
    grid.appendChild(card);
  }
}

function renderLifeSimBanner(chat) {
  const banner = document.getElementById('lifeSimBanner');
  const badge = document.getElementById('lifeSimBadge');
  const textEl = document.getElementById('lifeSimText');
  if (!banner || !badge || !textEl) return;

  if (!chat || !chat.life) {
    banner.hidden = true;
    return;
  }
  const l = chat.life;
  const charName = chat.narratorName || chat.name || 'Character';
  badge.textContent = `Day ${l.day} · Lv ${l.level} (${l.xp}/${l.xpToNext} XP)`;
  textEl.textContent = `${charName} finished their routine. Their new clothes are ${l.currentOutfit}.`;
  banner.hidden = false;
}

function renderChat() {
  const chat = getActiveChat();
  const shell = document.querySelector('.app-shell');
  if (shell) shell.classList.toggle('in-chat', Boolean(chat));
  document.body.classList.toggle('in-chat', Boolean(chat));
  if (!chat) {
    document.body.classList.remove('keyboard-open');
    if (shell) {
      shell.style.top = '';
      shell.style.bottom = '';
      shell.style.height = '';
    }
    $('chatView')?.classList.remove('tools-open');
    document.querySelector('.chat-composer')?.classList.remove('tools-open', 'is-generating');
  }

  $('exploreView').hidden = Boolean(chat) || state.viewMode !== 'explore';
  $('personasView').hidden = Boolean(chat) || state.viewMode !== 'personas';
  $('chatView').hidden = !chat;

  if ($('mNavExplore')) $('mNavExplore').classList.toggle('active', !chat && state.viewMode === 'explore');
  if ($('mNavPersonas')) $('mNavPersonas').classList.toggle('active', !chat && state.viewMode === 'personas');
  if ($('mNavChats')) $('mNavChats').classList.toggle('active', Boolean(chat));

  if (!chat) {
    $('memoryDrawer').hidden = true;
    if (state.viewMode === 'personas') renderPersonasView();
    return;
  }

  const worldCover = getWorldCover(chat.worldId);
  const persona = getPersona(chat.personaId || state.store.activePersonaId);
  if ($('chatPersonaLabel')) {
    $('chatPersonaLabel').textContent = persona?.name || 'Persona';
  }
  const backdropUrl = chat.worldAvatar || worldCover;

  $('chatBackdrop').style.backgroundImage = `url('${backdropUrl}')`;
  renderAvatar($('chatWorldAvatar'), chat.worldAvatar || worldCover, chat.name.slice(0, 1));
  renderLifeSimBanner(chat);
  $('chatTitle').textContent = chat.name;
  $('chatSubtitle').textContent = `${chat.worldName} · ${chat.messages.length} messages · Narrator: ${chat.narratorName || 'Story Narrator'}`;

  const isTexting = chat.textingMode !== false;
  if ($('textingModeBtn')) {
    $('textingModeBtn').textContent = isTexting ? 'Texting Mode: ON' : 'Texting Mode: OFF';
    $('textingModeBtn').classList.toggle('active', isTexting);
  }
  const chatTierBtn = $('chatTierBtn');
  if (chatTierBtn) {
    const curTier = chat.tier === 'Mature' ? 'Mature' : 'Standard';
    chatTierBtn.textContent = curTier;
    chatTierBtn.classList.toggle('tier-mature-btn', curTier === 'Mature');
    chatTierBtn.classList.toggle('tier-standard-btn', curTier !== 'Mature');
  }
  if ($('messageInput')) {
    const mobileView = window.innerWidth <= 820;
    $('messageInput').placeholder = mobileView
      ? (isTexting ? `Message ${chat.narratorName || ''}...` : 'Action or dialogue...')
      : (isTexting
        ? `Text ${chat.narratorName || 'character'}... (Enter to send, Shift+Enter for new line)`
        : 'Describe your action or dialogue... (Enter to send, Shift+Enter for new line)');
  }

  const container = $('chatMessages');
  container.replaceChildren();

  // Situation anchor card
  const sitCard = document.createElement('div');
  sitCard.className = 'situation-card';
  const sitHead = document.createElement('div');
  sitHead.className = 'situation-card-head';
  const sitLabel = document.createElement('small');
  sitLabel.textContent = 'SITUATION ANCHOR';
  sitHead.appendChild(sitLabel);

  if (chat.messages.length === 0 && !state.isGenerating) {
    const startBtn = document.createElement('button');
    startBtn.className = 'btn primary';
    startBtn.textContent = 'Generate Opening Scene →';
    startBtn.onclick = () => runGeneration('start', '');
    sitHead.appendChild(startBtn);
  }
  const sitBody = document.createElement('p');
  sitBody.textContent = chat.situation || 'Freeform roleplay session';
  sitCard.append(sitHead, sitBody);
  container.appendChild(sitCard);

  // Messages
  chat.messages.forEach((m, idx) => {
    const isReplacingInRetry =
      state.isGenerating &&
      state.streamDraft?.chatId === chat.id &&
      state.streamDraft?.mode === 'retry' &&
      idx === chat.messages.length - 1 &&
      m.role === 'assistant';
    if (isReplacingInRetry) return;

    const row = document.createElement('div');
    row.className = 'msg-row ' + (m.role === 'user' ? 'user' : 'assistant');

    const av = document.createElement('div');
    av.className = 'avatar round';
    if (m.role === 'user') {
      renderAvatar(av, persona?.avatar || '', persona?.name?.slice(0, 1) || 'U');
    } else {
      renderAvatar(av, chat.narratorAvatar || chat.worldAvatar || worldCover, (chat.narratorName || 'N').slice(0, 1));
    }

    const col = document.createElement('div');
    col.className = 'msg-col';

    const head = document.createElement('div');
    head.className = 'msg-header';
    const who = document.createElement('strong');
    who.textContent = m.role === 'user' ? (persona?.name || 'You') : (chat.narratorName || 'Story Narrator');
    const num = document.createElement('span');
    num.textContent = `#${idx + 1}`;
    head.append(who, num);

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.innerHTML = formatRoleplayText(m.content);

    const footer = document.createElement('div');
    footer.className = 'msg-footer';

    // Swipe variant bar for regenerated takes
    if (m.role === 'assistant' && Array.isArray(m.variants) && m.variants.length > 1) {
      const swipe = document.createElement('div');
      swipe.className = 'swipe-bar';
      const prevBtn = document.createElement('button');
      prevBtn.className = 'swipe-btn';
      prevBtn.textContent = '‹';
      prevBtn.onclick = async () => {
        const res = await window.arcforge.switchVariant({ chatId: chat.id, messageId: m.id, delta: -1 });
        state.store = res.store;
        renderChat();
      };
      const counter = document.createElement('span');
      counter.textContent = `${(m.variantIndex || 0) + 1} / ${m.variants.length}`;
      const nextBtn = document.createElement('button');
      nextBtn.className = 'swipe-btn';
      nextBtn.textContent = '›';
      nextBtn.onclick = async () => {
        const res = await window.arcforge.switchVariant({ chatId: chat.id, messageId: m.id, delta: 1 });
        state.store = res.store;
        renderChat();
      };
      swipe.append(prevBtn, counter, nextBtn);
      footer.appendChild(swipe);
    }

    const actions = document.createElement('div');
    actions.className = 'msg-actions';

    if (m.role === 'assistant') {
      const speakBtn = document.createElement('button');
      speakBtn.className = 'msg-mini-btn';
      speakBtn.textContent = 'Speak';
      speakBtn.onclick = () => speakText(m.content);
      actions.appendChild(speakBtn);
    }

    const editBtn = document.createElement('button');
    editBtn.className = 'msg-mini-btn';
    editBtn.textContent = 'Edit';
    editBtn.onclick = () => openEditMessage(m);

    const pinBtn = document.createElement('button');
    pinBtn.className = 'msg-mini-btn';
    pinBtn.textContent = 'Pin';
    pinBtn.onclick = async () => {
      const res = await window.arcforge.addPin(chat.id, m.content.slice(0, 220));
      state.store = res.store;
      renderDrawer();
    };

    const rewindBtn = document.createElement('button');
    rewindBtn.className = 'msg-mini-btn';
    rewindBtn.textContent = 'Rewind';
    rewindBtn.onclick = async () => {
      if (state.isGenerating) return;
      if (confirm(`Rewind story back to message #${idx + 1}? Later messages will be removed.`)) {
        const res = await window.arcforge.rewindTo({ chatId: chat.id, messageId: m.id });
        state.store = res.store;
        renderAll();
      }
    };

    actions.append(editBtn, pinBtn, rewindBtn);
    footer.appendChild(actions);
    bubble.addEventListener('click', (e) => {
      if (window.innerWidth > 820 || e.target.closest('button')) return;
      row.classList.toggle('msg-active');
    });
    col.append(head, bubble, footer);
    row.append(av, col);
    container.appendChild(row);
  });

  // Optimistic instant user text bubble so your sent text shows up immediately like messaging
  if (state.streamDraft && state.streamDraft.chatId === chat.id && state.streamDraft.mode === 'send' && state.streamDraft.userText) {
    const uRow = document.createElement('div');
    uRow.className = 'msg-row user';

    const uAv = document.createElement('div');
    uAv.className = 'avatar round';
    renderAvatar(uAv, persona?.avatar || '', persona?.name?.slice(0, 1) || 'U');

    const uCol = document.createElement('div');
    uCol.className = 'msg-col';

    const uHead = document.createElement('div');
    uHead.className = 'msg-header';
    const uWho = document.createElement('strong');
    uWho.textContent = persona?.name || 'You';
    const uTag = document.createElement('span');
    uTag.textContent = 'Sent';
    uHead.append(uWho, uTag);

    const uBubble = document.createElement('div');
    uBubble.className = 'msg-bubble';
    uBubble.innerHTML = formatRoleplayText(state.streamDraft.userText);

    uCol.append(uHead, uBubble);
    uRow.append(uAv, uCol);
    container.appendChild(uRow);
  }

  // Live streaming bubble with smooth animated text generation
  if (state.streamDraft && state.streamDraft.chatId === chat.id) {
    const row = document.createElement('div');
    row.className = 'msg-row assistant';

    const av = document.createElement('div');
    av.className = 'avatar round streaming-ring';
    renderAvatar(av, chat.narratorAvatar || chat.worldAvatar || worldCover, (chat.narratorName || 'N').slice(0, 1));

    const col = document.createElement('div');
    col.className = 'msg-col';

    const head = document.createElement('div');
    head.className = 'msg-header';
    head.innerHTML = `<strong>${escapeHtml(chat.narratorName || 'Story Narrator')}</strong><span id="liveStreamPhase">${state.streamDraft.thinking ? 'checking memories…' : 'typing…'}</span>`;

    const bubble = document.createElement('div');
    bubble.className = 'msg-bubble';
    bubble.id = 'liveStreamBubble';
    if (state.streamDraft.text) {
      bubble.innerHTML = formatStreamingHtml(state.streamDraft.text);
    } else {
      bubble.innerHTML = `<span class="weaving-loader"><span class="orb-dots"><span></span><span></span><span></span></span><span>${state.streamDraft.thinking ? 'Checking memory vault…' : 'Typing…'}</span></span>`;
    }

    col.append(head, bubble);
    row.append(av, col);
    container.appendChild(row);
  }

  container.scrollTop = container.scrollHeight;

  $('sendBtn').disabled = state.isGenerating;
  $('enhanceBtn').disabled = state.isGenerating;
  $('retryBtn').disabled = state.isGenerating || chat.messages.length === 0;
  $('continueBtn').disabled = state.isGenerating || chat.messages.length === 0;
  $('stopBtn').hidden = !state.isGenerating;
  document.querySelector('.chat-composer')?.classList.toggle('is-generating', state.isGenerating);
  $('memoryDrawer').hidden = !state.drawerOpen;
  if (state.drawerOpen) renderDrawer();
}

function renderDrawer() {
  const chat = getActiveChat();
  if (!chat || !state.drawerOpen) return;

  const mb = chat.memoryBank || { pinned: [], episodic: [], semantic: [], relationships: [], worldState: {} };
  $('vaultCountLabel').textContent = `${mb.pinned.length} pins · ${mb.relationships.length} NPCs · ${mb.episodic.length + mb.semantic.length} memories`;

  document.querySelectorAll('.drawer-tab').forEach((t) => {
    t.classList.toggle('active', t.dataset.tab === state.drawerTab);
  });

  const body = $('drawerBody');
  body.replaceChildren();

  if (state.drawerTab === 'state') {
    const pinWrap = document.createElement('div');
    pinWrap.className = 'mem-card';
    pinWrap.innerHTML = `
      <div class="mem-card-head"><span class="mem-tag">Pinned Core Truths</span></div>
      <div style="display:flex;gap:6px;margin-bottom:8px;">
        <input class="input" id="vaultPinInput" placeholder="Always remember fact…" style="padding:7px 9px;" />
        <button class="btn primary" id="vaultAddPinBtn">Add</button>
      </div>
      <div id="vaultPinsList" style="display:flex;flex-direction:column;gap:6px;"></div>
    `;
    body.appendChild(pinWrap);

    const pinsList = pinWrap.querySelector('#vaultPinsList');
    if (mb.pinned.length === 0) {
      pinsList.innerHTML = '<div class="muted">No pinned truths yet. Pin promises, powers, or secrets so they never drift.</div>';
    } else {
      for (const p of mb.pinned) {
        const item = document.createElement('div');
        item.style.cssText = 'display:flex;justify-content:space-between;gap:8px;align-items:flex-start;font-size:12.5px;padding:6px 8px;background:#080a13;border-radius:8px;';
        const span = document.createElement('span');
        span.textContent = p.text;
        const del = document.createElement('button');
        del.className = 'msg-mini-btn';
        del.textContent = '✕';
        del.onclick = async () => {
          const res = await window.arcforge.deleteMemoryItem(chat.id, 'pinned', p.id);
          state.store = res.store;
          renderDrawer();
        };
        item.append(span, del);
        pinsList.appendChild(item);
      }
    }
    pinWrap.querySelector('#vaultAddPinBtn').onclick = async () => {
      const val = pinWrap.querySelector('#vaultPinInput').value.trim();
      if (!val) return;
      const res = await window.arcforge.addPin(chat.id, val);
      state.store = res.store;
      renderDrawer();
    };

    const ws = mb.worldState || {};
    const wsCard = document.createElement('div');
    wsCard.className = 'mem-card';
    wsCard.innerHTML = `
      <div class="mem-card-head"><span class="mem-tag">World & Timeline State</span></div>
      <label class="field-label" style="margin-top:6px;">Current Location</label>
      <input class="input" id="wsLocation" value="${escapeHtml(ws.location || '')}" placeholder="e.g. Hidden Leaf Village Gates" />
      <label class="field-label">Timeline / Arc</label>
      <input class="input" id="wsTimeline" value="${escapeHtml(ws.timeline || '')}" placeholder="e.g. 3 years post-War AU" />
      <label class="field-label">Active Injuries / Conditions</label>
      <input class="input" id="wsInjuries" value="${escapeHtml(ws.injuries || '')}" placeholder="e.g. Fractured ribs, cursed seal" />
      <label class="field-label">Active Promises / Quests</label>
      <input class="input" id="wsQuests" value="${escapeHtml(ws.activeQuests || '')}" placeholder="e.g. Swore to protect Himawari" />
      <label class="field-label">Canon Divergences</label>
      <input class="input" id="wsCanon" value="${escapeHtml(ws.canonDivergences || '')}" placeholder="e.g. Naruto neglected family" />
      <button class="btn primary" id="saveWsBtn" style="margin-top:10px;width:100%;justify-content:center;">Save World State</button>
    `;
    body.appendChild(wsCard);
    wsCard.querySelector('#saveWsBtn').onclick = async () => {
      const res = await window.arcforge.updateWorldState(chat.id, {
        location: wsCard.querySelector('#wsLocation').value,
        timeline: wsCard.querySelector('#wsTimeline').value,
        injuries: wsCard.querySelector('#wsInjuries').value,
        activeQuests: wsCard.querySelector('#wsQuests').value,
        canonDivergences: wsCard.querySelector('#wsCanon').value
      });
      state.store = res.store;
      renderDrawer();
    };
  } else if (state.drawerTab === 'relations') {
    const addCard = document.createElement('div');
    addCard.className = 'mem-card';
    addCard.innerHTML = `
      <div class="mem-card-head"><span class="mem-tag">Add / Update NPC Bond</span></div>
      <input class="input" id="relChar" placeholder="Character name (e.g. Hinata Hyuga)" style="margin-bottom:6px;" />
      <div style="display:flex;gap:6px;margin-bottom:6px;">
        <input class="input" id="relStance" placeholder="Stance (Protective, Bitter…)" />
        <input class="input" id="relTrust" type="number" min="0" max="100" value="60" style="width:80px;" />
      </div>
      <input class="input" id="relNotes" placeholder="Relationship notes / history…" style="margin-bottom:8px;" />
      <button class="btn primary" id="addRelBtn" style="width:100%;justify-content:center;">Save Relationship</button>
    `;
    body.appendChild(addCard);
    addCard.querySelector('#addRelBtn').onclick = async () => {
      const character = addCard.querySelector('#relChar').value.trim();
      if (!character) return;
      const res = await window.arcforge.upsertRelationship(chat.id, {
        character,
        stance: addCard.querySelector('#relStance').value.trim() || 'Neutral',
        trust: Number(addCard.querySelector('#relTrust').value || 50),
        notes: addCard.querySelector('#relNotes').value.trim()
      });
      state.store = res.store;
      renderDrawer();
    };

    if (mb.relationships.length === 0) {
      const empty = document.createElement('div');
      empty.className = 'muted';
      empty.textContent = 'No tracked NPC relationships yet. They auto-extract as your story unfolds, or add one above.';
      body.appendChild(empty);
    }

    for (const r of mb.relationships) {
      const card = document.createElement('div');
      card.className = 'mem-card';
      card.innerHTML = `
        <div class="mem-card-head">
          <strong>${escapeHtml(r.character)}</strong>
          <div style="display:flex;align-items:center;gap:6px;">
            <span class="mem-tag">${escapeHtml(r.stance || 'Neutral')}</span>
            <button class="msg-mini-btn">✕</button>
          </div>
        </div>
        <div class="affinity-bar"><div class="affinity-fill" style="width:${Math.max(0, Math.min(100, r.trust ?? 50))}%"></div></div>
        <div class="muted">Affinity: ${r.trust ?? 50}/100${r.notes ? ` — ${escapeHtml(r.notes)}` : ''}</div>
      `;
      card.querySelector('button').onclick = async () => {
        const res = await window.arcforge.deleteMemoryItem(chat.id, 'relationships', r.id);
        state.store = res.store;
        renderDrawer();
      };
      body.appendChild(card);
    }
  } else if (state.drawerTab === 'episodes') {
    const ctrl = document.createElement('div');
    ctrl.className = 'mem-card';
    ctrl.innerHTML = `
      <div class="mem-card-head"><span class="mem-tag">Auto-Extraction</span></div>
      <p class="muted" style="margin:0 0 8px;">Scan recent dialogue with your local AI to extract battles, abilities, and plot facts.</p>
      <button class="btn primary" id="extractNowBtn" style="width:100%;justify-content:center;">Extract Memories Now</button>
    `;
    body.appendChild(ctrl);
    ctrl.querySelector('#extractNowBtn').onclick = async () => {
      const btn = ctrl.querySelector('#extractNowBtn');
      btn.disabled = true;
      btn.textContent = 'Extracting…';
      const res = await window.arcforge.extractMemoryNow(chat.id);
      state.store = res.store;
      renderDrawer();
    };

    const addFact = document.createElement('div');
    addFact.className = 'mem-card';
    addFact.innerHTML = `
      <div class="mem-card-head"><span class="mem-tag">Add Semantic Fact</span></div>
      <div style="display:flex;gap:6px;margin-bottom:6px;">
        <input class="input" id="factCat" placeholder="Category (Ability, Item…)" />
        <input class="input" id="factKey" placeholder="Subject" />
      </div>
      <input class="input" id="factVal" placeholder="Exact detail…" style="margin-bottom:8px;" />
      <button class="btn" id="addFactBtn" style="width:100%;justify-content:center;">Save Fact</button>
    `;
    body.appendChild(addFact);
    addFact.querySelector('#addFactBtn').onclick = async () => {
      const key = addFact.querySelector('#factKey').value.trim();
      const value = addFact.querySelector('#factVal').value.trim();
      if (!key || !value) return;
      const res = await window.arcforge.addSemanticFact(chat.id, {
        category: addFact.querySelector('#factCat').value.trim() || 'Lore',
        key,
        value
      });
      state.store = res.store;
      renderDrawer();
    };

    for (const s of mb.semantic) {
      const c = document.createElement('div');
      c.className = 'mem-card';
      c.innerHTML = `
        <div class="mem-card-head">
          <span class="mem-tag">${escapeHtml(s.category || 'Fact')}</span>
          <button class="msg-mini-btn">✕</button>
        </div>
        <strong>${escapeHtml(s.key)}</strong>
        <div class="muted" style="margin-top:3px;">${escapeHtml(s.value)}</div>
      `;
      c.querySelector('button').onclick = async () => {
        const res = await window.arcforge.deleteMemoryItem(chat.id, 'semantic', s.id);
        state.store = res.store;
        renderDrawer();
      };
      body.appendChild(c);
    }

    for (const e of mb.episodic) {
      const c = document.createElement('div');
      c.className = 'mem-card';
      c.innerHTML = `
        <div class="mem-card-head">
          <span class="mem-tag">Episode · Msg #${e.msgIndex || '?'}</span>
          <button class="msg-mini-btn">✕</button>
        </div>
        <strong>${escapeHtml(e.title)}</strong>
        <div class="muted" style="margin-top:3px;">${escapeHtml(e.summary)}</div>
      `;
      c.querySelector('button').onclick = async () => {
        const res = await window.arcforge.deleteMemoryItem(chat.id, 'episodic', e.id);
        state.store = res.store;
        renderDrawer();
      };
      body.appendChild(c);
    }
  } else if (state.drawerTab === 'recall') {
    const searchBox = document.createElement('div');
    searchBox.className = 'mem-card';
    searchBox.innerHTML = `
      <div class="mem-card-head"><span class="mem-tag">Verbatim Full-History Search</span></div>
      <div style="display:flex;gap:6px;">
        <input class="input" id="verbatimQuery" placeholder="Search names, quotes, battles…" />
        <button class="btn primary" id="runVerbatimBtn">Search</button>
      </div>
      <div id="verbatimResults" style="display:flex;flex-direction:column;gap:8px;margin-top:10px;"></div>
    `;
    body.appendChild(searchBox);

    const doSearch = async () => {
      const q = searchBox.querySelector('#verbatimQuery').value;
      const res = await window.arcforge.searchMemory(chat.id, q);
      const out = searchBox.querySelector('#verbatimResults');
      out.replaceChildren();
      if (!res.verbatim || res.verbatim.length === 0) {
        out.innerHTML = '<div class="muted">No matching historical dialogue found.</div>';
        return;
      }
      for (const hit of res.verbatim) {
        const item = document.createElement('div');
        item.style.cssText = 'padding:8px;border-radius:9px;background:#080a13;border:1px solid rgba(255,255,255,0.06);font-size:12px;';
        item.innerHTML = `<strong>Msg #${hit.index} (${hit.role === 'user' ? 'YOU' : 'AI'})</strong><div class="muted" style="margin-top:4px;white-space:pre-wrap;">${escapeHtml(hit.content.slice(0, 350))}</div>`;
        out.appendChild(item);
      }
    };
    searchBox.querySelector('#runVerbatimBtn').onclick = doSearch;
    doSearch();
  }
}

function renderAll() {
  renderOllamaHeader();
  renderSidebar();
  renderChat();
}

function openCreateDialog(worldId) {
  if (state.isGenerating) return;
  state.selectedWorldId = worldId;
  const w = getWorld(worldId);

  $('createWorldBadge').textContent = w ? w.badge : 'ORIGINAL UNIVERSE';
  $('createModalTitle').textContent = w ? w.name : 'Custom RPG';
  $('createModalDesc').textContent = w ? w.description : 'Create any original universe, anime crossover, or custom scenario.';
  $('createName').value = w ? w.name : '';
  $('createSituation').value = '';
  delete $('createSituation').dataset.fromVariation;
  state.rawTypedSituation = '';
  $('createSituation').placeholder = w
    ? w.situationPlaceholder
    : 'E.g. Hinata is my mother, my deadbeat father is Naruto. I return to the Hidden Leaf after three years.';
  $('createWorldRules').value = '';
  $('createNarratorName').value = 'Story Narrator';
  $('situationVariations').hidden = true;
  $('situationVariations').replaceChildren();
  state.draftWorldPfp = '';
  state.draftNarratorPfp = '';
  state.draftMotherId = '';
  if ($('createTierSelect')) $('createTierSelect').value = 'Standard';

  const fallbackCover = w ? w.cover : 'assets/worlds/custom.jpg';
  renderAvatar($('createWorldPfpPreview'), fallbackCover, w?.symbol || '✦');
  renderAvatar($('createNarratorPfpPreview'), fallbackCover, '✦');

  const chips = $('situationChips');
  chips.replaceChildren();
  const chipList = w?.defaultChips || [
    'Late-night hangout where an unexpected twist pulls the two of you close together.'
  ];
  for (const cText of chipList) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-btn';
    b.textContent = cText;
    b.onclick = () => {
      $('createSituation').value = cText;
      triggerExpandSituations();
    };
    chips.appendChild(b);
  }

  const sel = $('createPersonaSelect');
  sel.replaceChildren();
  for (const p of state.store.personas) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    if (p.id === state.store.activePersonaId) opt.selected = true;
    sel.appendChild(opt);
  }

  $('createDialog').showModal();
}

async function runGeneration(mode, text) {
  const chat = getActiveChat();
  if (!chat || state.isGenerating) return;
  showError('');
  state.isGenerating = true;
  state.streamDraft = { chatId: chat.id, mode, userText: text || '', text: '', thinking: false, renderedLen: 0 };
  $('chatStatus').textContent = 'Typing…';
  renderChat();

  try {
    const res = await window.arcforge.generate({ chatId: chat.id, mode, text });
    if (res?.store) state.store = res.store;
    if (res?.verbatimCount > 0) {
      $('chatStatus').textContent = `Recall synced (${res.verbatimCount} quotes)`;
    } else {
      $('chatStatus').textContent = 'Saved locally';
    }
  } catch (err) {
    showError(err.message || 'Generation failed.');
    $('chatStatus').textContent = 'Error';
  } finally {
    state.isGenerating = false;
    state.streamDraft = null;
    renderAll();
  }
}

const PERSONA_FIELD_MAP = [
  ['pName', 'name'],
  ['pTitle', 'title'],
  ['pPronouns', 'pronouns'],
  ['pAge', 'age'],
  ['pAlignment', 'alignment'],
  ['pPowerTier', 'powerTier'],
  ['pAppearance', 'appearance'],
  ['pOutfit', 'outfit'],
  ['pMarks', 'marks'],
  ['pAbilities', 'abilities'],
  ['pFightingStyle', 'fightingStyle'],
  ['pPersonality', 'personality'],
  ['pSpeechStyle', 'speechStyle'],
  ['pFlaws', 'flaws'],
  ['pGoals', 'goals'],
  ['pBackstory', 'backstory'],
  ['pSecret', 'secret']
];

function fillPersonaForm(p) {
  for (const [elId, key] of PERSONA_FIELD_MAP) {
    if ($(elId)) $(elId).value = p?.[key] || '';
  }
}

function readPersonaForm() {
  const out = {};
  for (const [elId, key] of PERSONA_FIELD_MAP) {
    out[key] = $(elId) ? $(elId).value.trim() : '';
  }
  return out;
}

const PERSONA_ARCHETYPES = {
  civilian: {
    label: 'Civilian',
    fields: {
      title: 'Everyday Civilian',
      alignment: 'Neutral Good',
      powerTier: 'Civilian',
      abilities: 'Street smarts, situational awareness, quick thinking under pressure',
      fightingStyle: 'Self-defense, improvising escape routes, talking down threats',
      personality: 'Observant, grounded, protective of loved ones',
      speechStyle: 'Natural, candid, down-to-earth, asks practical questions',
      flaws: 'No supernatural powers, fragile compared to heavy hitters',
      goals: 'Survive the chaos, protect family and friends, build a normal life',
      secret: 'Knows more about what happens in the streets than anyone suspects.'
    },
    subOptions: [
      { label: 'Ordinary Student', fields: { title: 'High School Student', powerTier: 'Civilian', personality: 'Observant, adaptable, tries to keep a low profile', goals: 'Keep grades up, survive supernatural trouble, protect close friends' } },
      { label: 'Street Hustler', fields: { title: 'Neighborhood Hustler', alignment: 'Chaotic Neutral', powerTier: 'Civilian', abilities: 'Street connections, bartering, spotting danger early', personality: 'Resourceful, sharp-tongued, streetwise', flaws: 'Always chasing a quick payday, trusts too few people' } },
      { label: 'Rich Heir / Heiress', fields: { title: 'Prominent Heir', alignment: 'True Neutral', powerTier: 'Civilian', abilities: 'Wealth influence, private connections, polished etiquette', personality: 'Composed, used to luxury, secretly bored of gilded cages' } },
      { label: 'Bystander Witness', fields: { title: 'Wrong-Place Witness', powerTier: 'Civilian', personality: 'Cautious, alert, trapped in events above their pay grade', secret: 'Saw something no normal civilian was ever meant to witness.' } },
      { label: 'Secret Civilian', fields: { title: 'Hidden Power Civilian', powerTier: 'Civilian', abilities: 'Suppressed high-tier instincts hidden behind a normal routine', secret: 'Intentionally hides terrifying strength to live like an ordinary civilian.' } }
    ]
  },
  coward: {
    label: 'Coward',
    fields: {
      title: 'Reluctant Survivor',
      alignment: 'True Neutral',
      powerTier: 'Coward',
      abilities: 'Hyper-acute danger sense, insane running speed, uncanny survival luck',
      fightingStyle: 'Tactical retreat, dodging, hiding, desperate bursts when cornered',
      personality: 'Jumpy, anxious, melodramatic, secretly loyal when cornered',
      speechStyle: 'Nervous stammering, panicked whispers, rapid reality checks',
      flaws: 'Freezes or runs at the first sign of lethal danger, chronic self-doubt',
      goals: 'Stay alive, avoid deadly fights, prove they are not completely useless',
      secret: 'Panics constantly, yet somehow refuses to leave someone behind when it matters.'
    },
    subOptions: [
      { label: 'Panicked Runner', fields: { title: 'Olympic-Speed Escapee', personality: 'Terrified, loud when startled, expert at vanishing first', flaws: 'Bolts before checking who else is in the room' } },
      { label: 'Cunning Opportunist', fields: { title: 'Clever Survivor', alignment: 'Chaotic Neutral', personality: 'Cowardly in fair fights, ruthless when setting traps or fleeing', abilities: 'Misdirection, bluffing, dirty tricks' } },
      { label: 'Secretly OP Coward', fields: { title: 'Awakened Coward', powerTier: 'Coward (Awakened)', personality: 'Terrified of pain until pushed past breaking point', secret: 'Only fights at full terrifying strength when unconscious or out of options.' } },
      { label: 'Paranoid Lookout', fields: { title: 'Danger-Sense Lookout', personality: 'Hyper-vigilant, suspicious of every shadow, trusts exit doors most', abilities: 'Spotting ambushes seconds before anyone else' } },
      { label: 'Reluctant Companion', fields: { title: 'Dragged-Along Coward', personality: 'Complains nonstop about danger yet still follows closely behind', goals: 'Keep everyone safe mostly so they do not have to fight alone' } }
    ]
  },
  shy: {
    label: 'Shy',
    fields: {
      title: 'Soft-Spoken Outsider',
      alignment: 'Neutral Good',
      powerTier: 'Shy',
      abilities: 'Quiet observation, emotional intuition, surprising hidden composure',
      fightingStyle: 'Cautious defensive spacing, sudden burst when protecting someone',
      personality: 'Gentle, introverted, easily flustered, fiercely loyal once comfortable',
      speechStyle: 'Soft-spoken, hesitant, trails off nervously, avoids direct compliments',
      flaws: 'Avoids confrontation, struggles to say no, shuts down under harsh attention',
      goals: 'Find someone safe to trust, gain confidence, stop hiding behind others',
      secret: 'Notices every tiny detail in the room while pretending not to look.'
    },
    subOptions: [
      { label: 'Flustered Wallflower', fields: { title: 'Quiet Wallflower', personality: 'Shy, blushes easily, awkward around bold personalities', speechStyle: 'Soft-spoken, stammers when teased, speaks clearly only in private' } },
      { label: 'Quiet Protector', fields: { title: 'Silent Guardian', personality: 'Shy in conversation, unexpectedly brave when an ally is hurt', fightingStyle: 'Defensive counters and stepping in silently' } },
      { label: 'Shy Prodigy', fields: { title: 'Hidden Genius', abilities: 'Prodigy-level precision suppressed by intense stage fright', flaws: 'Doubts their own overwhelming talent' } },
      { label: 'Soft-Spoken Healer', fields: { title: 'Gentle Support', abilities: 'First aid, calm presence, soothing nerves after battle', personality: 'Empathetic, shy, happiest helping from the sidelines' } },
      { label: 'Anxious Apprentice', fields: { title: 'Nervous Trainee', personality: 'Over-apologetic, eager to please, terrified of disappointing mentors', goals: 'Earn genuine approval without breaking down' } }
    ]
  },
  hero: {
    label: 'Hero',
    fields: {
      title: 'Frontline Hero',
      alignment: 'Lawful Good',
      powerTier: 'Hero',
      abilities: 'Unbreakable willpower, crisis reflexes, commanding frontline presence',
      fightingStyle: 'Direct assault, shielding allies, turning impossible odds around',
      personality: 'Courageous, selfless, determined, protective under pressure',
      speechStyle: 'Steady, confident, reassuring toward allies and firm to threats',
      flaws: 'Reckless self-sacrifice, refuses to retreat even when outmatched',
      goals: 'Defend the innocent, stand firm against rising threats, save everyone',
      secret: 'Carries quiet exhaustion beneath their unshakable heroic smile.'
    },
    subOptions: [
      { label: 'Rookie Hero', fields: { title: 'Rising Rookie', powerTier: 'Hero (Rookie)', personality: 'Idealistic, bold, learns the hard way mid-battle', flaws: 'Charges in faster than experience justifies' } },
      { label: 'S-Rank Champion', fields: { title: 'No. 1 Vanguard', powerTier: 'S-Rank Hero', abilities: 'Overwhelming combat mastery, legendary stamina', personality: 'Calm under apocalypse-level pressure, inspires crowds' } },
      { label: 'Hashira / Captain', fields: { title: 'Elite Pillar', powerTier: 'Hashira / Captain', fightingStyle: 'Mastered swordsmanship / elemental techniques', personality: 'Disciplined, duty-bound, relentlessly protective' } },
      { label: 'Vigilante Savior', fields: { title: 'Shadow Hero', alignment: 'Chaotic Good', powerTier: 'Hero (Vigilante)', personality: 'Saves people off the record without seeking credit or fame' } },
      { label: 'Reluctant Chosen', fields: { title: 'Burdened Hero', powerTier: 'Hero', personality: 'Never asked for responsibility, still steps in every time someone cries for help' } }
    ]
  },
  antihero: {
    label: 'Anti-Hero',
    fields: {
      title: 'Ruthless Protector',
      alignment: 'Anti-Hero',
      powerTier: 'Anti-Hero',
      abilities: 'Lethal efficiency, tactical ruthlessness, intimidation',
      fightingStyle: 'Clean, decisive strikes with zero hesitation',
      personality: 'Stoic, cynical, fiercely protective of a select few',
      speechStyle: 'Dry sarcasm, clipped orders, blunt truths',
      flaws: 'Trust issues, pushes allies away, crosses moral lines without blinking',
      goals: 'Finish threats permanently and protect their own circle at any cost',
      secret: 'Would burn down an entire organization to keep one person safe.'
    },
    subOptions: [
      { label: 'Mercenary Protector', fields: { title: 'Hired Gun', alignment: 'Chaotic Neutral', personality: 'Pretends to care only about payment while taking losses personally' } },
      { label: 'Vengeful Ex-Hero', fields: { title: 'Fallen Vanguard', personality: 'Disillusioned with rules, dispenses harsh justice alone' } },
      { label: 'Cold Tactician', fields: { title: 'Shadow Strategist', fightingStyle: 'Precision ambushes, traps, exploiting enemy arrogance' } }
    ]
  },
  villain: {
    label: 'Villain',
    fields: {
      title: 'Calculated Threat',
      alignment: 'Villain',
      powerTier: 'Villain',
      abilities: 'Intimidating aura, manipulative charm, devastating combat arts',
      fightingStyle: 'Overwhelming pressure, psychological warfare',
      personality: 'Ambitious, composed, charismatic, unapologetic',
      speechStyle: 'Smooth, commanding, calmly mocking',
      flaws: 'Arrogance, obsession with control, underestimates emotional bonds',
      goals: 'Seize power, shatter corrupt hierarchies, bend the world to their will',
      secret: 'Harbors a specific soft spot they violently refuse to admit.'
    },
    subOptions: [
      { label: 'Charismatic Mastermind', fields: { title: 'Syndicate Mastermind', abilities: 'Social engineering, blackmail networks, lethal bodyguards' } },
      { label: 'Unchained Destroyer', fields: { title: 'Disaster-Class Villain', alignment: 'Chaotic Evil', powerTier: 'S-Rank Villain', personality: 'Thrives on chaos and testing strong opponents' } },
      { label: 'Obsessive Rival', fields: { title: 'Dark Counterpart', personality: 'Fixated on outmatching one specific person' } }
    ]
  },
  prodigy: {
    label: 'S-Rank Prodigy',
    fields: {
      title: 'Generational Prodigy',
      alignment: 'Chaotic Neutral',
      powerTier: 'S-Rank',
      abilities: 'Instant technique replication, monstrous reserves, razor-sharp instincts',
      fightingStyle: 'Effortless counters, overwhelming speed and precision',
      personality: 'Effortlessly confident, observant, rarely rattled',
      speechStyle: 'Calm, slightly teasing, unbothered',
      flaws: 'Boredom in weak fights, reckless overconfidence',
      goals: 'Break past every ceiling and find an equal match',
      secret: 'Still holds back most of their true ceiling in public.'
    },
    subOptions: [
      { label: 'Lazy Genius', fields: { title: 'Effortless Genius', personality: 'Looks sleepy and unmotivated until a real threat appears' } },
      { label: 'Clan Heir', fields: { title: 'Bloodline Prodigy', personality: 'Raised under crushing expectations, acts aloof to mask pressure' } }
    ]
  },
  rogue: {
    label: 'Rogue / Outlaw',
    fields: {
      title: 'Wanted Drifter',
      alignment: 'Chaotic Neutral',
      powerTier: 'Rogue',
      abilities: 'Stealth, escape artistry, black-market intel, improvisation',
      fightingStyle: 'Dirty street brawling, blades, mobility, hit-and-run',
      personality: 'Independent, witty, guarded, fiercely loyal if earned',
      speechStyle: 'Casual, sharp-witted, deflects serious questions with humor',
      flaws: 'Never stays in one place, haunted by past bounties or betrayals',
      goals: 'Stay free, settle old scores, keep moving ahead of pursuers',
      secret: 'Left a high-ranking life behind after discovering a rotten truth.'
    },
    subOptions: [
      { label: 'Missing-Nin / Deserter', fields: { title: 'Exiled Operative', powerTier: 'Rogue A-Rank', secret: 'Fled their faction to protect someone innocent.' } },
      { label: 'Sky Pirate / Smuggler', fields: { title: 'Bold Smuggler', personality: 'Cocky, reckless gambler with a heart hidden beneath swagger' } }
    ]
  }
};

function syncPersonaFieldChips() {
  document.querySelectorAll('[data-field-chips]').forEach((row) => {
    const input = $(row.dataset.fieldChips);
    const val = (input?.value || '').trim().toLowerCase();
    const parts = val.split(',').map((s) => s.trim()).filter(Boolean);
    const mode = row.dataset.mode || 'set';
    row.querySelectorAll('.chip-btn').forEach((btn) => {
      const targetVal = (btn.dataset.val || '').trim().toLowerCase();
      const active = mode === 'append' ? parts.includes(targetVal) : val === targetVal;
      btn.classList.toggle('active', Boolean(targetVal && active));
    });
  });
}

function renderPersonaSubOptions(archKey, activeSubIdx = null) {
  const arch = PERSONA_ARCHETYPES[archKey];
  document.querySelectorAll('#personaArchetypeBtns .chip-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.archetype === archKey);
  });
  const label = $('personaSubOptionsLabel');
  const box = $('personaSubOptionsBtns');
  if (!label || !box) return;
  box.replaceChildren();
  if (!arch) {
    label.textContent = 'Other Options (select Civilian, Coward, Shy, or Hero above):';
    return;
  }
  label.textContent = `Other options for ${arch.label}:`;
  (arch.subOptions || []).forEach((sub, idx) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip-btn' + (activeSubIdx === idx ? ' active' : '');
    b.textContent = sub.label;
    b.onclick = () => {
      applyPersonaArchetype(archKey, idx);
    };
    box.appendChild(b);
  });
}

function applyPersonaArchetype(archKey, subIdx = null) {
  const arch = PERSONA_ARCHETYPES[archKey];
  if (!arch) return;
  state.activeArchetype = archKey;
  const sub = subIdx !== null ? arch.subOptions?.[subIdx] : null;
  const merged = { ...(arch.fields || {}), ...(sub?.fields || {}) };
  const fieldIds = {
    title: 'pTitle',
    alignment: 'pAlignment',
    powerTier: 'pPowerTier',
    abilities: 'pAbilities',
    fightingStyle: 'pFightingStyle',
    personality: 'pPersonality',
    speechStyle: 'pSpeechStyle',
    flaws: 'pFlaws',
    goals: 'pGoals',
    secret: 'pSecret'
  };
  for (const [k, elId] of Object.entries(fieldIds)) {
    if (merged[k] !== undefined && $(elId)) {
      $(elId).value = merged[k];
    }
  }
  renderPersonaSubOptions(archKey, subIdx);
  syncPersonaFieldChips();
}

function openPersonaDialog(targetId) {
  const isNew = targetId === 'NEW';
  const p = isNew ? null : getPersona(targetId || state.store.activePersonaId);
  state.editPersonaId = p ? p.id : null;
  state.draftPersonaPfp = p?.avatar || '';
  if ($('personaDialogTitle')) {
    $('personaDialogTitle').textContent = isNew ? 'Create Super-Advanced Persona' : 'Edit Super-Advanced Persona';
  }
  if ($('pAiConcept')) $('pAiConcept').value = '';

  const pills = $('personaPills');
  pills.replaceChildren();
  for (const item of state.store.personas) {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn' + (item.id === state.editPersonaId ? ' primary' : '');
    b.textContent = item.name;
    b.onclick = () => openPersonaDialog(item.id);
    pills.appendChild(b);
  }

  fillPersonaForm(p);
  const tierLower = String(p?.powerTier || '').toLowerCase();
  const matchedArch = Object.keys(PERSONA_ARCHETYPES).find((k) => tierLower.includes(k)) || 'civilian';
  state.activeArchetype = matchedArch;
  renderPersonaSubOptions(matchedArch, null);
  syncPersonaFieldChips();
  renderAvatar($('personaPfpPreview'), state.draftPersonaPfp, (p?.name || 'N').slice(0, 1));
  $('deletePersonaBtn').disabled = state.store.personas.length <= 1 || !state.editPersonaId;

  if (!$('personaDialog').open) $('personaDialog').showModal();
}

function openCastDialog() {
  const chat = getActiveChat();
  if (!chat) return;
  const fallbackCover = getWorldCover(chat.worldId);
  state.editCastWorldPfp = chat.worldAvatar || '';
  state.editCastNarratorPfp = chat.narratorAvatar || '';
  renderAvatar($('editWorldPfpPreview'), state.editCastWorldPfp || fallbackCover, 'W');
  renderAvatar($('editNarratorPfpPreview'), state.editCastNarratorPfp || fallbackCover, 'N');
  $('editStoryName').value = chat.name;
  $('editNarratorName').value = chat.narratorName || 'Story Narrator';
  $('editStorySituation').value = chat.situation || '';
  $('editStoryRules').value = chat.worldRules || '';

  const sel = $('editStoryPersonaSelect');
  sel.replaceChildren();
  for (const p of state.store.personas) {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = p.name;
    if (p.id === (chat.personaId || state.store.activePersonaId)) opt.selected = true;
    sel.appendChild(opt);
  }
  $('castDialog').showModal();
}

function openEditMessage(msg) {
  state.editingMessageId = msg.id;
  $('editMsgTextarea').value = msg.content;
  $('editMsgDialog').showModal();
}

function openSettingsDialog() {
  const s = state.store.settings;
  $('setEndpoint').value = s.endpoint;
  $('setModel').value = s.model;
  $('setTemp').value = s.temperature ?? 0.85;
  $('tempVal').textContent = $('setTemp').value;
  $('setApiKey').value = '';
  $('setAutoExtract').checked = s.autoExtractMemory !== false;
  $('settingsDialog').showModal();
}

// Event bindings
$('minBtn').onclick = () => window.arcforge.windowControl('minimize');
$('maxBtn').onclick = () => window.arcforge.windowControl('maximize');
$('closeBtn').onclick = () => window.arcforge.windowControl('close');

$('navExplore').onclick = () => {
  if (state.isGenerating) return;
  state.activeChatId = null;
  state.viewMode = 'explore';
  renderAll();
};
$('navPersonas').onclick = () => {
  if (state.isGenerating) return;
  state.activeChatId = null;
  state.viewMode = 'personas';
  renderAll();
};
$('studioCreatePersonaBtn').onclick = () => openPersonaDialog('NEW');
$('createModalNewPersonaBtn').onclick = () => openPersonaDialog('NEW');
$('chatPersonaBtn').onclick = () => {
  const chat = getActiveChat();
  openPersonaDialog(chat?.personaId || state.store.activePersonaId);
};
$('navCustomRpg').onclick = () => openCreateDialog('custom');
$('heroQuickStartBtn').onclick = () => openCreateDialog('naruto');
$('shuffleExploreBtn').onclick = () => loadExploreCharacters(true, true);
$('heroPersonaBtn').onclick = () => $('navPersonas').click();
function syncSearchClearBtn() {
  const clearBtn = $('clearSearchBtn');
  if (clearBtn) clearBtn.hidden = !String($('worldSearchInput')?.value || '').trim();
}

async function executeExploreSearch(scrollToResults = false) {
  const inp = $('worldSearchInput');
  state.searchQuery = inp ? inp.value : '';
  state.motherSearch = state.searchQuery;
  syncSearchClearBtn();
  renderWorldsGrid();
  await loadExploreCharacters(true, false);
  if (scrollToResults) {
    if (inp) inp.blur();
    setTimeout(() => {
      const ev = $('exploreView');
      const anchor = $('exploreResultsAnchor') || $('exploreCharsGrid');
      if (ev && anchor) {
        ev.scrollTo({ top: Math.max(0, anchor.offsetTop - 12), behavior: 'smooth' });
      }
    }, 90);
  }
}

$('worldSearchBtn').onclick = () => executeExploreSearch(true);
if ($('clearSearchBtn')) {
  $('clearSearchBtn').onclick = () => {
    if ($('worldSearchInput')) $('worldSearchInput').value = '';
    state.motherCategory = 'All';
    document.querySelectorAll('#exploreCategoryTabs .swerve-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.cat === 'All');
    });
    executeExploreSearch(false);
  };
}
document.querySelectorAll('#exploreCategoryTabs .swerve-tab').forEach((tab) => {
  tab.onclick = () => {
    state.motherCategory = tab.dataset.cat || 'All';
    document.querySelectorAll('#exploreCategoryTabs .swerve-tab').forEach((t) => {
      t.classList.toggle('active', t === tab);
    });
    loadExploreCharacters(true, false);
  };
});
$('dismissErrorBtn').onclick = () => showError('');

let exploreQuerySeq = 0;
async function loadExploreCharacters(reset = true, reshuffle = false) {
  const seq = ++exploreQuerySeq;
  if (reset) {
    state.motherOffset = 0;
    state.motherItems = [];
  }
  const hasQuery = Boolean(String(state.motherSearch || '').trim());
  const res = await window.arcforge.queryMothers({
    search: state.motherSearch,
    category: state.motherCategory || 'All',
    random: !hasQuery,
    reshuffle,
    offset: state.motherOffset,
    limit: 36
  });
  if (seq !== exploreQuerySeq) return;
  state.mothersCount = res.totalCatalog;
  state.motherTotalMatched = res.totalMatched;
  state.motherItems = reset ? res.items : [...state.motherItems, ...res.items];
  state.motherOffset = state.motherItems.length;
  renderExploreCharacters();
}

const portraitQueue = [];
let portraitWorkers = 0;
let currentPfpMother = null;

function enqueuePortrait(mother, crestEl) {
  if (!mother.portraitPending) return;
  portraitQueue.push({ mother, crestEl });
  pumpPortraitQueue();
}

function setMediaPortrait(mediaEl, imgUrl, initials, accent) {
  let visual = mediaEl.querySelector('.swerve-card-visual');
  if (!visual) {
    visual = document.createElement('div');
    visual.className = 'swerve-card-visual';
    visual.style.cssText = 'width:100%;height:100%;';
    mediaEl.prepend(visual);
  }
  visual.replaceChildren();
  if (imgUrl) {
    const img = document.createElement('img');
    img.referrerPolicy = 'no-referrer';
    img.src = imgUrl;
    img.alt = initials || 'Portrait';
    img.onerror = () => {
      visual.replaceChildren();
      const fb = document.createElement('div');
      fb.className = 'swerve-card-fallback';
      fb.style.background = `linear-gradient(145deg, ${accent || '#f06e4f'}55, #14141b 85%)`;
      fb.textContent = initials || 'M';
      visual.appendChild(fb);
    };
    visual.appendChild(img);
  } else {
    const fb = document.createElement('div');
    fb.className = 'swerve-card-fallback';
    fb.style.background = `linear-gradient(145deg, ${accent || '#f06e4f'}55, #14141b 85%)`;
    fb.textContent = initials || 'M';
    visual.appendChild(fb);
  }
}

function pumpPortraitQueue() {
  while (portraitWorkers < 8 && portraitQueue.length > 0) {
    const job = portraitQueue.shift();
    if (!job || !job.mother.portraitPending) continue;
    portraitWorkers++;
    if (job.crestEl) job.crestEl.classList.add('is-loading');
    window.arcforge
      .resolveMotherPortrait(job.mother.id)
      .then((url) => {
        job.mother.portraitPending = false;
        if (url) {
          job.mother.avatar = url;
          if (job.crestEl && job.crestEl.isConnected) {
            const initials = job.mother.name.split(' ').slice(0, 2).map((s) => s[0] || '').join('').toUpperCase();
            setMediaPortrait(job.crestEl, url, initials, job.mother.accent);
          }
        }
      })
      .catch(() => {
        job.mother.portraitPending = false;
      })
      .finally(() => {
        if (job.crestEl) job.crestEl.classList.remove('is-loading');
        portraitWorkers--;
        pumpPortraitQueue();
      });
  }
}

const motherObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        motherObserver.unobserve(entry.target);
        const motherId = entry.target.dataset.motherId;
        const m = state.motherItems.find((x) => x.id === motherId);
        const mediaEl = entry.target.querySelector('.swerve-card-media');
        if (m && mediaEl && m.portraitPending) {
          enqueuePortrait(m, mediaEl);
        }
      }
    }
  },
  { rootMargin: '180px' }
);

const MINOR_SAFEGUARD_RE = /\b(boruto|sarada|himawari|sumire|tanjiro|nezuko|kanao|ochaco|izuku|bakugo|momo yaoyorozu|kyoka jiro|mina ashido|nejire|maki zenin|nobara|megumi|yuji itadori|yuta okkotsu|toshiro|momo hinamori|rukia|orihime|hanabi|moegi|momo ayase|aira shiratori|vamola|rika takanashi|rikka takanashi|anya|ellie williams|x-23|moana|kim possible|uzi doorman|pomni|millie bobby|xochitl|isabela merced|rachel zegler)\b/i;

function canUseAdultSearchStyle(m) {
  if (!state.store?.settings?.uncensored) return false;
  const hay = `${m?.name || ''} ${m?.universe || ''}`;
  return !MINOR_SAFEGUARD_RE.test(hay);
}

async function fetchPortraitGalleryOptions(m) {
  const q = String(m?.searchName || m?.name || '').trim();
  if (!q) return [];
  const urls = [];
  const pushUrl = (u) => {
    if (u && typeof u === 'string' && !urls.includes(u)) urls.push(u);
  };
  if (m?.avatar) pushUrl(m.avatar);

  const tasks = [];
  if (m?.category === 'Anime') {
    tasks.push(
      fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: 'query($s:String){Page(perPage:6){characters(search:$s){image{large}}}}',
          variables: { s: q }
        })
      }).then((r) => r.ok ? r.json() : null).then((j) => {
        for (const c of (j?.data?.Page?.characters || [])) {
          const img = c?.image?.large;
          if (img && !img.includes('default.jpg')) pushUrl(img);
        }
      }).catch(() => {})
    );
    tasks.push(
      fetch(`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(q)}&limit=6`)
        .then((r) => r.ok ? r.json() : null)
        .then((j) => {
          for (const c of (j?.data || [])) {
            const img = c?.images?.jpg?.image_url || c?.images?.webp?.image_url;
            if (img && !img.includes('questionmark')) pushUrl(img);
          }
        }).catch(() => {})
    );
  }
  if (m?.category === 'Music & Celebs') {
    tasks.push(
      fetch(`https://api.deezer.com/search/artist?q=${encodeURIComponent(q)}&limit=4`)
        .then((r) => r.ok ? r.json() : null)
        .then((j) => {
          for (const a of (j?.data || [])) {
            const pic = a?.picture_xl || a?.picture_big;
            if (pic && !pic.includes('artist//')) pushUrl(pic);
          }
        }).catch(() => {})
    );
  }
  tasks.push(
    fetch(`https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url|mime&iiurlwidth=500&origin=*&format=json`)
      .then((r) => r.ok ? r.json() : null)
      .then((j) => {
        const pages = Object.values(j?.query?.pages || {});
        for (const p of pages) {
          const info = p?.imageinfo?.[0];
          if (info?.thumburl && (!info.mime || info.mime.startsWith('image/'))) pushUrl(info.thumburl);
        }
      }).catch(() => {})
  );

  await Promise.race([Promise.allSettled(tasks), new Promise((r) => setTimeout(r, 3500))]);
  return urls.slice(0, 9);
}

async function applyPickedMotherPortrait(m, crestEl, imageUrl) {
  let url = imageUrl;
  if (!m.isCustomChat && !m.isDraftCreate) {
    url = await window.arcforge.setMotherPortrait({ motherId: m.id, mode: 'url', imageUrl }) || imageUrl;
  }
  if (!url) return;
  m.avatar = url;
  const initials = m.name.split(' ').slice(0, 2).map((s) => s[0] || '').join('').toUpperCase();
  renderAvatar($('motherPfpPreview'), url, initials);
  if (m.isDraftCreate || $('createDialog')?.open) {
    state.draftNarratorPfp = url;
    state.draftWorldPfp = url;
    if ($('createNarratorPfpPreview')) renderAvatar($('createNarratorPfpPreview'), url, initials);
    if ($('createWorldPfpPreview')) renderAvatar($('createWorldPfpPreview'), url, initials);
  }
  if (crestEl) setMediaPortrait(crestEl, url, initials, m.accent);
  document.querySelectorAll(`.swerve-card[data-mother-id="${m.id}"] .swerve-card-media`).forEach((el) => {
    setMediaPortrait(el, url, initials, m.accent);
  });
  const activeChat = getActiveChat();
  if (activeChat && (m.isCustomChat || (activeChat.narratorName || '').toLowerCase() === (m.name || '').toLowerCase())) {
    const upd = await window.arcforge.updateChatMeta({ id: activeChat.id, narratorAvatar: url, worldAvatar: url });
    if (upd?.store) state.store = upd.store;
    renderAll();
  }
  $('motherPfpDialog').close();
}

function openMotherPfpModal(m, crestEl) {
  currentPfpMother = { m, crestEl };
  $('motherPfpTitle').textContent = `Pick PFP for ${m.name}`;
  $('motherPfpUrlInput').value = '';
  const styleWrap = $('motherGoogleStyleWrap');
  const styleSel = $('motherGoogleStyleSelect');
  if (styleWrap && styleSel) {
    const allowed = canUseAdultSearchStyle(m);
    styleWrap.hidden = !allowed;
    if (!allowed) styleSel.value = '';
  }
  renderAvatar($('motherPfpPreview'), m.avatar || '', m.name.slice(0, 2));

  const grid = $('motherPfpOptionsGrid');
  const statusEl = $('motherPfpGalleryStatus');
  if (grid && statusEl) {
    grid.replaceChildren();
    statusEl.textContent = 'Finding portraits…';
    fetchPortraitGalleryOptions(m).then((urls) => {
      if (!currentPfpMother || currentPfpMother.m.id !== m.id) return;
      grid.replaceChildren();
      if (urls.length === 0) {
        statusEl.textContent = 'Use Search Google or Upload Photo below';
        return;
      }
      statusEl.textContent = `Tap any portrait (${urls.length} found)`;
      for (const u of urls) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pfp-option-btn' + (u === m.avatar ? ' selected' : '');
        const img = document.createElement('img');
        img.src = u;
        img.alt = m.name;
        img.onerror = () => btn.remove();
        btn.appendChild(img);
        btn.onclick = async () => {
          btn.disabled = true;
          try {
            await applyPickedMotherPortrait(m, crestEl, u);
          } catch (err) {
            alert(err.message || 'Could not apply portrait.');
          } finally {
            btn.disabled = false;
          }
        };
        grid.appendChild(btn);
      }
    });
  }

  $('motherPfpDialog').showModal();
}

$('motherOpenGoogleBtn').onclick = () => {
  if (!currentPfpMother) return;
  const { m } = currentPfpMother;
  const style = canUseAdultSearchStyle(m) ? ($('motherGoogleStyleSelect')?.value || '').trim() : '';
  const query = style ? `${m.name} ${m.universe} ${style}` : `${m.name} ${m.universe}`;
  window.arcforge.openGoogleImages(query);
};

$('motherUploadPfpBtn').onclick = async () => {
  if (!currentPfpMother) return;
  const { m, crestEl } = currentPfpMother;
  const url = m.isCustomChat
    ? await window.arcforge.pickAvatarFile('narrator')
    : await window.arcforge.setMotherPortrait({ motherId: m.id, mode: 'pickFile' });
  if (url) {
    await applyPickedMotherPortrait(m, crestEl, url);
  }
};

$('saveMotherPfpUrlBtn').onclick = async () => {
  if (!currentPfpMother) return;
  const { m, crestEl } = currentPfpMother;
  const imageUrl = $('motherPfpUrlInput').value.trim();
  if (!imageUrl) {
    $('motherPfpDialog').close();
    return;
  }
  $('saveMotherPfpUrlBtn').disabled = true;
  $('saveMotherPfpUrlBtn').textContent = 'Saving…';
  try {
    await applyPickedMotherPortrait(m, crestEl, imageUrl);
  } catch (err) {
    alert(err.message || 'Could not load image from that URL.');
  } finally {
    $('saveMotherPfpUrlBtn').disabled = false;
    $('saveMotherPfpUrlBtn').textContent = 'Save PFP';
  }
};

$('cancelMotherPfpBtn').onclick = () => $('motherPfpDialog').close();

function buildSwerveMotherCard(m, idx = 0) {
  const card = document.createElement('div');
  card.className = 'swerve-card';
  card.dataset.motherId = m.id;
  card.style.animationDelay = `${Math.min(idx, 12) * 28}ms`;

  const initials = m.name
    .split(' ')
    .slice(0, 2)
    .map((s) => s[0] || '')
    .join('')
    .toUpperCase();

  const tierClass = m.isMature ? 'mature' : 'standard';
  const tierLabel = m.isMature ? 'Mature' : 'Standard';

  card.innerHTML = `
    <div class="swerve-card-media">
      <button type="button" class="card-tier-badge ${tierClass}" data-act="tier" title="Tap to switch Mature / Standard">${tierLabel}</button>
      <div class="swerve-card-scrim"></div>
    </div>
    <div class="swerve-card-info">
      <div class="swerve-card-meta"><span>${escapeHtml(m.universe)}</span><span>/ Local</span></div>
      <h3 class="swerve-card-title">${escapeHtml(m.title)}</h3>
      <p class="swerve-card-desc">${escapeHtml(m.situation)}</p>
      <div class="swerve-card-tags">
        <span class="swerve-tag">${escapeHtml(m.category)}</span>
        <span class="swerve-tag">${escapeHtml(m.role || 'Character')}</span>
      </div>
    </div>
    <div class="swerve-card-preview">
      <div class="swerve-preview-head">
        <span class="swerve-preview-universe">${escapeHtml(m.universe)}</span>
        <div class="swerve-preview-tools">
          <span class="card-tier-pill ${tierClass}" style="cursor:pointer;" title="Click to switch Mature / Standard">${tierLabel}</span>
          <button class="swerve-icon-pill" type="button" data-act="google" title="Search Web Images">Web</button>
        </div>
      </div>
      <h3 class="swerve-preview-title">${escapeHtml(m.title)}</h3>
      <p class="swerve-preview-desc">${escapeHtml(m.situation)}</p>
      <div class="swerve-preview-actions">
        <button class="swerve-hover-btn" type="button" data-act="custom">5 Paths</button>
        <button class="swerve-hover-btn primary" type="button" data-act="quick">Play</button>
      </div>
    </div>
  `;

  const mediaEl = card.querySelector('.swerve-card-media');
  setMediaPortrait(mediaEl, m.avatar || '', initials || 'M', m.accent);
  if (m.portraitPending) {
    motherObserver.observe(card);
  }

  const tierBadge = card.querySelector('[data-act="tier"]');
  const tierPill = card.querySelector('.card-tier-pill');
  const toggleCardTier = async (e) => {
    e.stopPropagation();
    const nextTier = m.isMature ? 'Standard' : 'Mature';
    try {
      const res = await window.arcforge.setCharacterTier({ motherId: m.id, tier: nextTier });
      if (res?.store) state.store = res.store;
      const applied = res?.tier || nextTier;
      m.tier = applied;
      m.isMature = applied === 'Mature';
      const nextClass = m.isMature ? 'mature' : 'standard';
      if (tierBadge) {
        tierBadge.className = `card-tier-badge ${nextClass}`;
        tierBadge.textContent = applied;
      }
      if (tierPill) {
        tierPill.className = `card-tier-pill ${nextClass}`;
        tierPill.textContent = applied;
      }
    } catch (err) {
      showError(err?.message || 'Cannot switch tier.');
    }
  };
  if (tierBadge) tierBadge.onclick = toggleCardTier;
  if (tierPill) tierPill.onclick = toggleCardTier;

  card.querySelector('[data-act="google"]').onclick = (e) => {
    e.stopPropagation();
    window.arcforge.openGoogleImages(`${m.name} ${m.universe}`);
  };

  const openCustom = () => {
    openCreateDialog(m.worldId || 'custom');
    state.draftMotherId = m.id;
    $('createName').value = m.title;
    $('createNarratorName').value = m.name;
    $('createSituation').value = m.situation;
    if ($('createTierSelect')) {
      $('createTierSelect').value = m.isMature ? 'Mature' : 'Standard';
    }
    if (m.avatar) {
      state.draftNarratorPfp = m.avatar;
      state.draftWorldPfp = m.avatar;
      renderAvatar($('createNarratorPfpPreview'), m.avatar, initials);
      renderAvatar($('createWorldPfpPreview'), m.avatar, initials);
    }
    triggerExpandSituations();
  };

  const quickPlay = async () => {
    if (state.isGenerating) return;
    try {
      const worldObj = getWorld(m.worldId);
      let momAvatar = m.avatar || '';
      if (!momAvatar) {
        momAvatar = await window.arcforge.resolveMotherPortrait(m.id).catch(() => '');
      }
      const res = await window.arcforge.createChat({
        name: m.title,
        motherId: m.id,
        tier: m.isMature ? 'Mature' : 'Standard',
        worldId: worldObj ? worldObj.id : 'custom',
        worldName: worldObj ? worldObj.name : m.universe,
        worldAvatar: momAvatar,
        narratorName: m.name,
        narratorAvatar: momAvatar,
        personaId: state.store.activePersonaId,
        worldRules: `Stay completely faithful to ${m.universe} lore and ${m.name}'s canon personality.`,
        situation: m.situation
      });
      state.store = res.store;
      state.activeChatId = res.chat.id;
      renderAll();
      await runGeneration('start', '');
    } catch (err) {
      showError(err.message || 'Could not start chat.');
    }
  };

  card.querySelector('[data-act="custom"]').onclick = (e) => {
    e.stopPropagation();
    openCustom();
  };
  card.querySelector('[data-act="quick"]').onclick = (e) => {
    e.stopPropagation();
    quickPlay();
  };
  card.onclick = openCustom;
  return card;
}

function renderExploreCharacters() {
  const grid = $('exploreCharsGrid');
  if (!grid) return;
  motherObserver.disconnect();
  portraitQueue.length = 0;
  grid.replaceChildren();
  if ($('exploreCharCount')) {
    const qLabel = String(state.motherSearch || '').trim();
    const catLabel = state.motherCategory && state.motherCategory !== 'All' ? state.motherCategory : '';
    if (qLabel || catLabel) {
      $('exploreCharCount').textContent = `${state.motherTotalMatched} matches${qLabel ? ` for "${qLabel}"` : ''}${catLabel ? ` in ${catLabel}` : ''}`;
    } else {
      $('exploreCharCount').textContent = `Showing ${state.motherItems.length} of ${state.motherTotalMatched} randomized characters`;
    }
  }

  if (state.motherItems.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'mem-card';
    empty.style.gridColumn = '1 / -1';
    empty.innerHTML = `<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;"><span>No characters matched "${escapeHtml(state.motherSearch || state.motherCategory)}".</span><button class="btn primary" type="button" id="emptyResetSearchBtn">Reset Search</button></div>`;
    grid.appendChild(empty);
    const rBtn = $('emptyResetSearchBtn');
    if (rBtn) rBtn.onclick = () => $('clearSearchBtn')?.click();
    $('loadMoreMothersBtn').hidden = true;
    return;
  }

  state.motherItems.forEach((m, idx) => {
    grid.appendChild(buildSwerveMotherCard(m, idx));
  });

  $('loadMoreMothersBtn').hidden = state.motherItems.length >= state.motherTotalMatched;
}

$('loadMoreMothersBtn').onclick = async () => {
  const btn = $('loadMoreMothersBtn');
  const prevCount = state.motherItems.length;
  btn.disabled = true;
  btn.textContent = 'Loading more…';
  try {
    await loadExploreCharacters(false, false);
    const added = state.motherItems.slice(prevCount);
    await preloadItemsPortraits(added, (done, total) => {
      btn.textContent = `Loading portraits (${done}/${total})…`;
    }, 5000);
  } finally {
    btn.disabled = false;
    btn.textContent = 'Load More';
  }
};

let exploreSearchTimer = null;
$('worldSearchInput').addEventListener('input', (e) => {
  state.searchQuery = e.target.value;
  state.motherSearch = state.searchQuery;
  syncSearchClearBtn();
  renderWorldsGrid();
  clearTimeout(exploreSearchTimer);
  exploreSearchTimer = setTimeout(() => loadExploreCharacters(true, false), 140);
});
$('worldSearchInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    clearTimeout(exploreSearchTimer);
    executeExploreSearch(true);
  }
});
$('worldSearchInput').addEventListener('search', () => {
  clearTimeout(exploreSearchTimer);
  executeExploreSearch(false);
});

// Prevent iOS pinch-to-zoom gestures inside WKWebView
['gesturestart', 'gesturechange', 'gestureend'].forEach((evt) => {
  document.addEventListener(evt, (e) => e.preventDefault(), { passive: false });
});

let expandDebounceTimer = null;
let expandRequestSeq = 0;

async function triggerExpandSituations() {
  clearTimeout(expandDebounceTimer);
  const seq = ++expandRequestSeq;
  const btn = $('expandSituationsBtn');
  const box = $('situationVariations');
  const seed = $('createSituation').value.trim();
  const rules = $('createWorldRules').value.trim();

  btn.disabled = true;
  btn.textContent = 'Generating 5 lore situations…';
  box.hidden = false;
  box.innerHTML = `
    <div class="mem-card" style="display:flex;align-items:center;gap:10px;">
      <span class="orb-dots"><span></span><span></span><span></span></span>
      <span class="muted">Expanding your premise into 5 detailed scenarios using ${escapeHtml(getWorld(state.selectedWorldId)?.name || 'canon')} lore…</span>
    </div>
  `;

  try {
    const variations = await window.arcforge.expandSituations({
      worldId: state.selectedWorldId,
      situation: seed,
      worldRules: rules
    });
    if (seq !== expandRequestSeq) return;
    box.replaceChildren();
    variations.forEach((v, idx) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'variation-card';
      card.style.animationDelay = `${idx * 50}ms`;
      const hooksHtml = Array.isArray(v.loreHooks)
        ? v.loreHooks.map((h) => `<span class="world-tag">${escapeHtml(h)}</span>`).join('')
        : '';
      card.innerHTML = `
        <div class="variation-head">
          <strong>${idx + 1}. ${escapeHtml(v.title || 'Scenario')}</strong>
          <span class="variation-angle">${escapeHtml(v.angle || 'Lore Path')}</span>
        </div>
        <div class="variation-text">${escapeHtml(v.situation || '')}</div>
        <div class="variation-hooks">${hooksHtml}</div>
      `;
      card.onclick = () => {
        clearTimeout(expandDebounceTimer);
        box.querySelectorAll('.variation-card').forEach((c) => c.classList.remove('selected'));
        card.classList.add('selected');
        $('createSituation').value = v.situation || '';
        $('createSituation').dataset.fromVariation = '1';
        if (v.title && (!$('createName').value.trim() || $('createName').value.startsWith(getWorld(state.selectedWorldId)?.name || ''))) {
          $('createName').value = `${getWorld(state.selectedWorldId)?.name || 'RPG'} — ${v.title}`;
        }
      };
      box.appendChild(card);
    });
  } catch (err) {
    if (seq !== expandRequestSeq) return;
    if (String(err.message || '').includes('abort')) return;
    box.innerHTML = `<div class="mem-card" style="color:#fda4af;">Failed to generate variations: ${escapeHtml(err.message)}</div>`;
  } finally {
    if (seq === expandRequestSeq) {
      btn.disabled = false;
      btn.textContent = 'Generate 5 Detailed Lore Situations';
    }
  }
}

$('expandSituationsBtn').onclick = () => triggerExpandSituations();
$('goWithFlowBtn').onclick = () => launchStoryFromModal(true);
$('createSituation').addEventListener('input', () => {
  clearTimeout(expandDebounceTimer);
  delete $('createSituation').dataset.fromVariation;
  state.rawTypedSituation = $('createSituation').value;
  const val = $('createSituation').value.trim();
  if (val.length >= 15) {
    expandDebounceTimer = setTimeout(() => {
      triggerExpandSituations();
    }, 1500);
  }
});

$('ollamaPill').onclick = async () => {
  state.ollama = await window.arcforge.checkOllama();
  renderOllamaHeader();
  if (!state.ollama.online) {
    const ep = state.store?.settings?.endpoint || 'http://127.0.0.1:11434/v1';
    const isMobileEnv = window.innerWidth <= 820 || !navigator.userAgent.includes('Electron');
    if (isMobileEnv) {
      showError(`Cannot reach ${ep}. On iPhone, pick PC Wi-Fi (10.0.0.9) or Groq/OpenRouter in Settings.`);
      $('openSettingsBtn')?.click();
    } else {
      showError(`AI endpoint is offline (${ep}). Start Ollama or check Settings.`);
    }
  }
};

document.querySelectorAll('[data-endpoint-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const ep = btn.dataset.endpointPreset || '';
    const md = btn.dataset.modelPreset || '';
    if (ep && $('setEndpoint')) $('setEndpoint').value = ep;
    if (md && $('setModel')) $('setModel').value = md;
  });
});

$('quickModelSelect').onchange = async (e) => {
  const res = await window.arcforge.saveSettings({ model: e.target.value });
  state.store = res.store;
  state.ollama = res.ollama;
  renderOllamaHeader();
};

$('pickWorldPfpBtn').onclick = async () => {
  const url = await window.arcforge.pickAvatarFile('world');
  if (url) {
    state.draftWorldPfp = url;
    renderAvatar($('createWorldPfpPreview'), url, 'W');
  }
};
$('clearWorldPfpBtn').onclick = () => {
  state.draftWorldPfp = '';
  renderAvatar($('createWorldPfpPreview'), getWorldCover(state.selectedWorldId), '✦');
};
$('pickNarratorPfpBtn').onclick = async () => {
  const url = await window.arcforge.pickAvatarFile('narrator');
  if (url) {
    state.draftNarratorPfp = url;
    renderAvatar($('createNarratorPfpPreview'), url, 'N');
  }
};
$('clearNarratorPfpBtn').onclick = () => {
  state.draftNarratorPfp = '';
  renderAvatar($('createNarratorPfpPreview'), getWorldCover(state.selectedWorldId), '✦');
};

async function launchStoryFromModal(useRawTyped = false) {
  clearTimeout(expandDebounceTimer);
  expandRequestSeq++;
  const box = $('situationVariations');
  if (useRawTyped) {
    if ($('createSituation').dataset.fromVariation === '1' && String(state.rawTypedSituation || '').trim()) {
      $('createSituation').value = state.rawTypedSituation;
      delete $('createSituation').dataset.fromVariation;
    }
    if (box) {
      box.querySelectorAll('.variation-card').forEach((c) => c.classList.remove('selected'));
      box.hidden = true;
    }
  }
  const w = getWorld(state.selectedWorldId);
  const narratorInput = $('createNarratorName').value.trim();
  const name = $('createName').value.trim() || narratorInput || w?.name || 'Custom Story';
  const situation = $('createSituation').value.trim();
  if (!situation) {
    alert('Describe the situation you want to continue with.');
    return;
  }
  $('beginStoryBtn').disabled = true;
  if ($('goWithFlowBtn')) $('goWithFlowBtn').disabled = true;
  try {
    const res = await window.arcforge.createChat({
      name,
      motherId: state.draftMotherId || '',
      tier: $('createTierSelect')?.value || 'Standard',
      worldId: w ? w.id : 'custom',
      worldName: w ? w.name : 'Custom RPG',
      worldAvatar: state.draftWorldPfp,
      narratorName: narratorInput || 'Story Narrator',
      narratorAvatar: state.draftNarratorPfp,
      personaId: $('createPersonaSelect').value,
      worldRules: $('createWorldRules').value.trim(),
      situation,
      textingMode: true
    });
    state.store = res.store;
    state.activeChatId = res.chat.id;
    $('createDialog').close();
    renderAll();
    await runGeneration('start', '');
  } catch (err) {
    alert(err.message || 'Could not start story.');
  } finally {
    $('beginStoryBtn').disabled = false;
    if ($('goWithFlowBtn')) $('goWithFlowBtn').disabled = false;
  }
}

$('cancelCreateBtn').onclick = () => $('createDialog').close();
$('beginStoryBtn').onclick = () => launchStoryFromModal(false);

// Chat Actions
if ($('chatTierBtn')) {
  $('chatTierBtn').onclick = async () => {
    const chat = getActiveChat();
    if (!chat || state.isGenerating) return;
    const nextTier = chat.tier === 'Mature' ? 'Standard' : 'Mature';
    try {
      const res = await window.arcforge.updateChatMeta({ id: chat.id, tier: nextTier });
      if (res?.store) state.store = res.store;
      renderChat();
    } catch (err) {
      showError(err?.message || 'Cannot change content tier.');
    }
  };
}
if ($('textingModeBtn')) {
  $('textingModeBtn').onclick = async () => {
    const chat = getActiveChat();
    if (!chat || state.isGenerating) return;
    const nextVal = !(chat.textingMode !== false);
    const res = await window.arcforge.updateChatMeta({ id: chat.id, textingMode: nextVal });
    state.store = res.store;
    renderChat();
  };
}
$('sendBtn').onclick = () => {
  const val = $('messageInput').value.trim();
  if (!val || state.isGenerating) return;
  $('messageInput').value = '';
  runGeneration('send', val);
};
$('messageInput').addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault();
    $('sendBtn').click();
  }
});
function syncMobileViewport() {
  if (window.innerWidth > 820) return;
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  document.body.scrollTop = 0;
  const work = document.querySelector('.workspace');
  const pane = document.querySelector('.center-pane');
  const cv = $('chatView');
  if (work) work.scrollTop = 0;
  if (pane) pane.scrollTop = 0;
  if (cv) cv.scrollTop = 0;

  const shell = document.querySelector('.app-shell');
  if (!shell) return;
  const vv = window.visualViewport;
  if (!vv) return;

  const kbOpen = vv.height < window.innerHeight - 90 || (document.activeElement === $('messageInput') && vv.height < window.innerHeight * 0.86);
  document.body.classList.toggle('keyboard-open', kbOpen);

  if (document.body.classList.contains('in-chat')) {
    if (kbOpen) {
      shell.style.top = `${Math.max(0, vv.offsetTop)}px`;
      shell.style.bottom = 'auto';
      shell.style.height = `${Math.max(240, vv.height)}px`;
    } else {
      shell.style.top = '';
      shell.style.bottom = '';
      shell.style.height = '';
    }
  } else {
    shell.style.top = '';
    shell.style.bottom = '';
    const barH = document.querySelector('.titlebar')?.getBoundingClientRect().height || 0;
    shell.style.height = kbOpen ? `${Math.max(240, vv.height - barH)}px` : '';
  }
  if ($('chatMessages')) $('chatMessages').scrollTop = $('chatMessages').scrollHeight;
}

if ($('mobileChatMoreBtn')) {
  $('mobileChatMoreBtn').onclick = (e) => {
    e.stopPropagation();
    $('chatView')?.classList.toggle('tools-open');
  };
}
if ($('mobileComposerMoreBtn')) {
  $('mobileComposerMoreBtn').onclick = (e) => {
    e.stopPropagation();
    document.querySelector('.chat-composer')?.classList.toggle('tools-open');
    syncMobileViewport();
  };
}
$('messageInput').addEventListener('focus', () => {
  syncMobileViewport();
  setTimeout(syncMobileViewport, 80);
  setTimeout(syncMobileViewport, 280);
});
$('messageInput').addEventListener('blur', () => {
  setTimeout(syncMobileViewport, 60);
  setTimeout(syncMobileViewport, 260);
});
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', syncMobileViewport);
  window.visualViewport.addEventListener('scroll', syncMobileViewport);
}
$('enhanceBtn').onclick = async () => {
  const chat = getActiveChat();
  const raw = $('messageInput').value.trim();
  if (!chat || !raw || state.isGenerating) return;
  $('enhanceBtn').disabled = true;
  $('chatStatus').textContent = 'Enhancing…';
  try {
    const enhanced = await window.arcforge.enhanceInput({ chatId: chat.id, text: raw });
    if (enhanced) $('messageInput').value = enhanced;
    $('chatStatus').textContent = 'Enhanced';
  } catch (err) {
    showError(err.message);
  } finally {
    $('enhanceBtn').disabled = false;
  }
};
$('retryBtn').onclick = () => runGeneration('retry', '');
$('continueBtn').onclick = () => runGeneration('continue', '');
$('stopBtn').onclick = () => window.arcforge.abortGeneration();

$('pinMemoryBtn').onclick = async () => {
  const chat = getActiveChat();
  if (!chat) return;
  const fact = prompt('Pin an absolute fact, promise, injury, or relationship:');
  if (fact && fact.trim()) {
    const res = await window.arcforge.addPin(chat.id, fact.trim());
    state.store = res.store;
    if (state.drawerOpen) renderDrawer();
  }
};

$('deleteStoryBtn').onclick = async () => {
  const chat = getActiveChat();
  if (!chat || state.isGenerating) return;
  if (confirm(`Permanently delete "${chat.name}" and all its memories?`)) {
    state.store = await window.arcforge.deleteChat(chat.id);
    state.activeChatId = null;
    state.drawerOpen = false;
    renderAll();
  }
};

$('toggleMemoryBtn').onclick = () => {
  state.drawerOpen = !state.drawerOpen;
  renderChat();
};
$('closeDrawerBtn').onclick = () => {
  state.drawerOpen = false;
  renderChat();
};
document.querySelectorAll('.drawer-tab').forEach((btn) => {
  btn.onclick = () => {
    state.drawerTab = btn.dataset.tab;
    renderDrawer();
  };
});

// Persona modal events
$('openPersonaBtn').onclick = () => openPersonaDialog();
$('closePersonaBtn').onclick = () => $('personaDialog').close();
$('newPersonaBtn').onclick = () => {
  openPersonaDialog('NEW');
};

document.querySelectorAll('#personaArchetypeBtns .chip-btn').forEach((btn) => {
  btn.onclick = () => applyPersonaArchetype(btn.dataset.archetype, null);
});

document.querySelectorAll('[data-field-chips]').forEach((row) => {
  const input = $(row.dataset.fieldChips);
  const mode = row.dataset.mode || 'set';
  if (input) {
    input.addEventListener('input', syncPersonaFieldChips);
  }
  row.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.onclick = () => {
      if (!input) return;
      const val = (btn.dataset.val || '').trim();
      if (btn.dataset.syncArch && PERSONA_ARCHETYPES[btn.dataset.syncArch]) {
        applyPersonaArchetype(btn.dataset.syncArch, null);
        input.value = val;
        syncPersonaFieldChips();
        return;
      }
      if (mode === 'append') {
        const list = input.value.split(',').map((s) => s.trim()).filter(Boolean);
        const idx = list.findIndex((x) => x.toLowerCase() === val.toLowerCase());
        if (idx >= 0) list.splice(idx, 1);
        else list.push(val);
        input.value = list.join(', ');
      } else {
        input.value = val;
      }
      syncPersonaFieldChips();
    };
  });
});
$('pAiFillBtn').onclick = async () => {
  const concept = $('pAiConcept').value.trim();
  if (!concept) return alert('Enter a short concept first!');
  const btn = $('pAiFillBtn');
  btn.disabled = true;
  btn.textContent = 'Generating…';
  try {
    const generated = await window.arcforge.generatePersonaAi(concept);
    fillPersonaForm(generated);
    syncPersonaFieldChips();
    renderAvatar($('personaPfpPreview'), state.draftPersonaPfp, (generated.name || 'P').slice(0, 1));
  } catch (err) {
    alert(err.message || 'Could not auto-fill persona.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Auto-Fill Fields';
  }
};
$('pickPersonaPfpBtn').onclick = async () => {
  const url = await window.arcforge.pickAvatarFile('persona');
  if (url) {
    state.draftPersonaPfp = url;
    renderAvatar($('personaPfpPreview'), url, 'P');
  }
};
$('clearPersonaPfpBtn').onclick = () => {
  state.draftPersonaPfp = '';
  renderAvatar($('personaPfpPreview'), '', ($('pName').value || 'P').slice(0, 1));
};
$('savePersonaBtn').onclick = async () => {
  const form = readPersonaForm();
  if (!form.name) return alert('Persona name is required.');
  try {
    const res = await window.arcforge.savePersona({
      id: state.editPersonaId,
      ...form,
      avatar: state.draftPersonaPfp
    });
    state.store = await window.arcforge.setActivePersona(res.persona.id);
    const activeChat = getActiveChat();
    if (activeChat) {
      const updated = await window.arcforge.updateChatMeta({ id: activeChat.id, personaId: res.persona.id });
      state.store = updated.store;
    }
    if ($('createDialog').open) {
      const sel = $('createPersonaSelect');
      sel.replaceChildren();
      for (const item of state.store.personas) {
        const opt = document.createElement('option');
        opt.value = item.id;
        opt.textContent = item.name;
        if (item.id === res.persona.id) opt.selected = true;
        sel.appendChild(opt);
      }
    }
    $('personaDialog').close();
    renderAll();
  } catch (err) {
    alert(err.message || 'Could not save persona.');
  }
};
$('deletePersonaBtn').onclick = async () => {
  if (!state.editPersonaId) return;
  if (confirm('Delete this persona?')) {
    try {
      state.store = await window.arcforge.deletePersona(state.editPersonaId);
      openPersonaDialog();
      renderAll();
    } catch (err) {
      alert(err.message || 'Could not delete persona.');
    }
  }
};

// Cast modal events
$('editCastBtn').onclick = openCastDialog;
$('cancelCastBtn').onclick = () => $('castDialog').close();
$('editPickWorldPfpBtn').onclick = async () => {
  const url = await window.arcforge.pickAvatarFile('world');
  if (url) {
    state.editCastWorldPfp = url;
    renderAvatar($('editWorldPfpPreview'), url, 'W');
  }
};
$('editPickNarratorPfpBtn').onclick = async () => {
  const url = await window.arcforge.pickAvatarFile('narrator');
  if (url) {
    state.editCastNarratorPfp = url;
    renderAvatar($('editNarratorPfpPreview'), url, 'N');
  }
};
$('saveCastBtn').onclick = async () => {
  const chat = getActiveChat();
  if (!chat) return;
  const res = await window.arcforge.updateChatMeta({
    id: chat.id,
    name: $('editStoryName').value.trim(),
    narratorName: $('editNarratorName').value.trim(),
    personaId: $('editStoryPersonaSelect').value,
    situation: $('editStorySituation').value.trim(),
    worldRules: $('editStoryRules').value.trim(),
    worldAvatar: state.editCastWorldPfp,
    narratorAvatar: state.editCastNarratorPfp
  });
  state.store = res.store;
  $('castDialog').close();
  renderAll();
};

// Settings modal events
$('openSettingsBtn').onclick = openSettingsDialog;
$('cancelSettingsBtn').onclick = () => $('settingsDialog').close();
$('setTemp').oninput = (e) => { $('tempVal').textContent = e.target.value; };
$('saveSettingsBtn').onclick = async () => {
  const btn = $('saveSettingsBtn');
  btn.disabled = true;
  try {
    const res = await window.arcforge.saveSettings({
      endpoint: $('setEndpoint').value.trim(),
      model: $('setModel').value.trim(),
      temperature: Number($('setTemp').value),
      apiKey: $('setApiKey').value.trim(),
      autoExtractMemory: $('setAutoExtract').checked
    });
    state.store = res.store;
    state.ollama = res.ollama;
    $('settingsDialog').close();
    renderAll();
  } catch (err) {
    alert(err.message || 'Could not save settings.');
  } finally {
    btn.disabled = false;
  }
};

// Edit message modal
$('cancelEditMsgBtn').onclick = () => $('editMsgDialog').close();
$('saveEditMsgBtn').onclick = async () => {
  const chat = getActiveChat();
  if (!chat || !state.editingMessageId) return;
  const res = await window.arcforge.editMessage({
    chatId: chat.id,
    messageId: state.editingMessageId,
    content: $('editMsgTextarea').value
  });
  state.store = res.store;
  $('editMsgDialog').close();
  renderAll();
};

// Live animated streaming listener
let streamRaf = null;
window.arcforge.onStreamEvent((evt) => {
  if (!state.streamDraft || evt.chatId !== state.streamDraft.chatId) return;
  if (evt.type === 'status') {
    const phase = $('liveStreamPhase');
    if (phase && evt.statusText) phase.textContent = evt.statusText;
    const status = $('chatStatus');
    if (status && evt.statusText) status.textContent = evt.statusText;
  } else if (evt.type === 'thinking') {
    state.streamDraft.thinking = true;
    const phase = $('liveStreamPhase');
    if (phase) phase.textContent = 'checking memories…';
  } else if (evt.type === 'token') {
    state.streamDraft.thinking = false;
    state.streamDraft.text = evt.full;
    if (!streamRaf) {
      streamRaf = requestAnimationFrame(() => {
        streamRaf = null;
        if (!state.streamDraft) return;
        const phase = $('liveStreamPhase');
        if (phase) phase.textContent = 'typing…';
        const bubble = $('liveStreamBubble');
        if (bubble) {
          bubble.innerHTML = formatStreamingHtml(state.streamDraft.text);
          const container = $('chatMessages');
          container.scrollTop = container.scrollHeight;
        }
      });
    }
  }
});

window.arcforge.onStoreUpdated((updatedStore) => {
  state.store = updatedStore;
  if (state.drawerOpen) renderDrawer();
});

function initBirthdayGate(store) {
  const dlg = document.getElementById('birthdayGateDialog');
  const input = document.getElementById('birthdayGateInput');
  const errEl = document.getElementById('birthdayGateError');
  const submitBtn = document.getElementById('submitBirthdayGateBtn');
  if (!dlg || !input || !submitBtn) return;

  const todayStr = new Date().toISOString().split('T')[0];
  input.max = todayStr;
  if (store?.settings?.userBirthday) {
    input.value = store.settings.userBirthday;
  }

  dlg.addEventListener('cancel', (e) => {
    if (!state.store?.settings?.userBirthday) {
      e.preventDefault();
    }
  });

  submitBtn.addEventListener('click', async () => {
    const val = String(input.value || '').trim();
    if (!val) {
      if (errEl) {
        errEl.textContent = 'Please enter your birthday.';
        errEl.style.display = 'block';
      }
      return;
    }
    const dob = new Date(val);
    if (Number.isNaN(dob.getTime()) || dob > new Date()) {
      if (errEl) {
        errEl.textContent = 'Please enter a valid past date.';
        errEl.style.display = 'block';
      }
      return;
    }
    if (errEl) errEl.style.display = 'none';
    submitBtn.disabled = true;
    try {
      const res = await window.arcforge.saveSettings({ userBirthday: val });
      if (res?.store) state.store = res.store;
      dlg.close();
    } catch (err) {
      if (errEl) {
        errEl.textContent = err.message || 'Failed to save birthday.';
        errEl.style.display = 'block';
      }
    } finally {
      submitBtn.disabled = false;
    }
  });

  if (!store?.settings?.userBirthday && !dlg.open) {
    dlg.showModal();
  }
}

function initLifeSimControls() {
  const btn = document.getElementById('nextDayBtn');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    const chat = getActiveChat();
    if (!chat) return;
    btn.disabled = true;
    try {
      const res = await window.arcforge.nextDay(chat.id);
      if (res?.store) state.store = res.store;
      if (res?.chat) {
        renderLifeSimBanner(res.chat);
      }
    } catch (err) {
      showError(err.message || 'Failed to advance day.');
    } finally {
      btn.disabled = false;
    }
  });
}

function setMobileDrawer(open) {
  const sidebar = document.getElementById('appSidebar');
  const backdrop = document.getElementById('mobileSidebarBackdrop');
  if (!sidebar || !backdrop) return;
  sidebar.classList.toggle('mobile-open', Boolean(open));
  backdrop.hidden = !open;
}

function initMobileNav() {
  const dismissibleDialogs = ['createDialog', 'personaDialog', 'castDialog', 'settingsDialog', 'motherPfpDialog', 'editMsgDialog'];
  for (const dlgId of dismissibleDialogs) {
    const dlg = document.getElementById(dlgId);
    if (!dlg || dlg.dataset.closeWired) continue;
    dlg.dataset.closeWired = '1';

    if (!dlg.querySelector('.modal-close-bar')) {
      const bar = document.createElement('div');
      bar.className = 'modal-close-bar';
      const xBtn = document.createElement('button');
      xBtn.type = 'button';
      xBtn.className = 'modal-x-btn';
      xBtn.setAttribute('aria-label', 'Close modal');
      xBtn.textContent = '✕ Close';
      xBtn.addEventListener('click', () => dlg.close());
      bar.appendChild(xBtn);
      dlg.prepend(bar);
    }

    dlg.addEventListener('click', (e) => {
      if (e.target !== dlg || (e.clientX === 0 && e.clientY === 0)) return;
      const rect = dlg.getBoundingClientRect();
      const inside = e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom;
      if (!inside) dlg.close();
    });

    new MutationObserver(() => {
      if (dlg.open) dlg.scrollTop = 0;
    }).observe(dlg, { attributes: true, attributeFilter: ['open'] });
  }

  const menuBtn = document.getElementById('mobileMenuBtn');
  const backdrop = document.getElementById('mobileSidebarBackdrop');
  const sidebar = document.getElementById('appSidebar');
  const backBtn = document.getElementById('mobileChatBackBtn');

  if (menuBtn) {
    menuBtn.addEventListener('click', () => {
      const isOpen = sidebar?.classList.contains('mobile-open');
      setMobileDrawer(!isOpen);
    });
  }
  if (backdrop) {
    backdrop.addEventListener('click', () => setMobileDrawer(false));
  }
  if (sidebar) {
    sidebar.addEventListener('click', (e) => {
      if (e.target.closest('.nav-btn, .story-item, .persona-card-mini')) {
        setMobileDrawer(false);
      }
    });
  }
  if (backBtn) {
    backBtn.addEventListener('click', () => {
      state.activeChatId = null;
      state.viewMode = 'explore';
      renderAll();
    });
  }

  if ($('createPickGalleryPfpBtn')) {
    $('createPickGalleryPfpBtn').onclick = async () => {
      const charName = ($('createNarratorName')?.value || $('createName')?.value || '').trim();
      if (!charName) return alert('Enter a character name first.');
      let match = state.motherItems.find((x) => (x.name || '').toLowerCase() === charName.toLowerCase());
      if (!match) {
        const res = await window.arcforge.queryMothers({ search: charName, limit: 12 }).catch(() => null);
        match = (res?.items || []).find((x) => (x.name || '').toLowerCase() === charName.toLowerCase());
      }
      const target = match || {
        id: 'draft_narrator',
        name: charName,
        universe: getWorld(state.selectedWorldId)?.name || '',
        category: 'All',
        avatar: state.draftNarratorPfp || '',
        isDraftCreate: true
      };
      openMotherPfpModal(target, null);
    };
  }

  const chatAv = document.getElementById('chatWorldAvatar');
  if (chatAv) {
    chatAv.style.cursor = 'pointer';
    chatAv.title = 'Tap to pick character PFP';
    chatAv.addEventListener('click', async () => {
      const chat = getActiveChat();
      if (!chat) return;
      const charName = chat.narratorName || chat.name || 'Character';
      let match = state.motherItems.find((x) => (x.name || '').toLowerCase() === charName.toLowerCase());
      if (!match) {
        const res = await window.arcforge.queryMothers({ search: charName, limit: 12 }).catch(() => null);
        match = (res?.items || []).find((x) => (x.name || '').toLowerCase() === charName.toLowerCase());
      }
      const target = match || {
        id: chat.id,
        name: charName,
        universe: chat.worldName || '',
        category: 'All',
        avatar: chat.narratorAvatar || chat.worldAvatar || '',
        isCustomChat: true
      };
      openMotherPfpModal(target, null);
    });
  }

  const mExplore = document.getElementById('mNavExplore');
  const mChats = document.getElementById('mNavChats');
  const mCreate = document.getElementById('mNavCreate');
  const mPersonas = document.getElementById('mNavPersonas');
  const mSettings = document.getElementById('mNavSettings');

  if (mExplore) mExplore.addEventListener('click', () => { setMobileDrawer(false); $('navExplore')?.click(); });
  if (mChats) mChats.addEventListener('click', () => {
    const isOpen = sidebar?.classList.contains('mobile-open');
    setMobileDrawer(!isOpen);
  });
  if (mCreate) mCreate.addEventListener('click', () => { setMobileDrawer(false); $('navCustomRpg')?.click(); });
  if (mPersonas) mPersonas.addEventListener('click', () => { setMobileDrawer(false); $('navPersonas')?.click(); });
  if (mSettings) mSettings.addEventListener('click', () => { setMobileDrawer(false); $('openSettingsBtn')?.click(); });
}

let splashTargetPct = 10;
let splashCurrentPct = 0;
let splashParticleRaf = null;
let splashPctRaf = null;

function startSplashEffects() {
  const canvas = document.getElementById('splashParticles');
  if (canvas && !splashParticleRaf) {
    const ctx = canvas.getContext('2d');
    const resize = () => {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    };
    resize();
    const sparks = Array.from({ length: 42 }, () => ({
      x: Math.random() * canvas.width,
      y: Math.random() * canvas.height,
      r: 1.2 + Math.random() * 2.4,
      vy: 0.45 + Math.random() * 1.15,
      vx: (Math.random() - 0.5) * 0.4,
      a: 0.25 + Math.random() * 0.65,
      c: Math.random() > 0.45 ? '240,110,79' : '217,70,239'
    }));
    const tick = () => {
      const splash = document.getElementById('appSplashScreen');
      if (!splash || splash.classList.contains('is-done')) {
        splashParticleRaf = null;
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (const s of sparks) {
        s.y -= s.vy;
        s.x += s.vx;
        if (s.y < -10) { s.y = canvas.height + 10; s.x = Math.random() * canvas.width; }
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(${s.c},${s.a})`;
        ctx.shadowBlur = 10;
        ctx.shadowColor = `rgba(${s.c},0.85)`;
        ctx.fill();
      }
      splashParticleRaf = requestAnimationFrame(tick);
    };
    splashParticleRaf = requestAnimationFrame(tick);
  }
  if (!splashPctRaf) {
    const stepPct = () => {
      const splash = document.getElementById('appSplashScreen');
      if (!splash || splash.classList.contains('is-done')) {
        splashPctRaf = null;
        return;
      }
      if (splashCurrentPct < splashTargetPct) {
        splashCurrentPct += Math.max(0.8, (splashTargetPct - splashCurrentPct) * 0.14);
        if (splashTargetPct - splashCurrentPct < 0.6) splashCurrentPct = splashTargetPct;
        const val = Math.min(100, Math.round(splashCurrentPct));
        const fill = document.getElementById('splashBarFill');
        const pctEl = document.getElementById('splashPct');
        if (fill) fill.style.width = `${val}%`;
        if (pctEl) pctEl.textContent = `${val}%`;
      }
      splashPctRaf = requestAnimationFrame(stepPct);
    };
    splashPctRaf = requestAnimationFrame(stepPct);
  }
}

function setSplashProgress(pct, label) {
  splashTargetPct = Math.max(splashTargetPct, Math.min(100, Math.round(pct)));
  const txt = document.getElementById('splashStatus');
  if (txt && label) txt.textContent = label;
}

function hideSplashScreen() {
  const splash = document.getElementById('appSplashScreen');
  if (!splash) return;
  setSplashProgress(100, 'Ready — All portraits loaded');
  setTimeout(() => {
    splash.classList.add('is-done');
  }, 380);
}

function preloadImageUrl(url) {
  return new Promise((resolve) => {
    if (!url) return resolve();
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    const done = () => resolve();
    img.onload = done;
    img.onerror = done;
    img.src = url;
    setTimeout(done, 2500);
  });
}

async function preloadItemsPortraits(items, onProgress = null, maxWaitMs = 6000) {
  if (!items || items.length === 0) return;
  let doneCount = 0;
  const total = items.length;

  const runWorker = async (m) => {
    try {
      let url = m.avatar || '';
      if (m.portraitPending) {
        url = await window.arcforge.resolveMotherPortrait(m.id);
        m.portraitPending = false;
        if (url) {
          m.avatar = url;
          const card = document.querySelector(`.swerve-card[data-mother-id="${m.id}"] .swerve-card-media`);
          if (card) {
            const initials = m.name.split(' ').slice(0, 2).map((s) => s[0] || '').join('').toUpperCase();
            setMediaPortrait(card, url, initials, m.accent);
          }
        }
      }
      if (url) await preloadImageUrl(url);
    } catch {}
    doneCount += 1;
    if (onProgress) onProgress(doneCount, total);
  };

  const queue = [...items];
  const workers = Array.from({ length: 10 }, async () => {
    while (queue.length > 0) {
      const item = queue.shift();
      if (item) await runWorker(item);
    }
  });

  const capTimeout = new Promise((resolve) => setTimeout(resolve, maxWaitMs));
  await Promise.race([Promise.all(workers), capTimeout]);
}

async function preloadInitialPortraits() {
  const items = state.motherItems.slice(0, 36);
  const minDelay = new Promise((resolve) => setTimeout(resolve, 2100));
  await Promise.all([
    minDelay,
    preloadItemsPortraits(items, (doneCount, total) => {
      setSplashProgress(
        35 + Math.round((doneCount / total) * 63),
        `Loading portraits (${doneCount}/${total})…`
      );
    }, 8500)
  ]);
}

async function preloadAllCatalogBackground() {
  try {
    const res = await window.arcforge.queryMothers({ limit: 120, offset: 0, random: false });
    const total = res?.totalCatalog || 900;
    const allPending = [];
    for (let off = 0; off < total; off += 120) {
      const page = await window.arcforge.queryMothers({ limit: 120, offset: off, random: false });
      for (const m of (page?.items || [])) {
        if (m.portraitPending) allPending.push(m);
      }
    }
    const workers = Array.from({ length: 4 }, async () => {
      while (allPending.length > 0) {
        const m = allPending.shift();
        if (!m) break;
        try {
          const url = await window.arcforge.resolveMotherPortrait(m.id);
          if (url) {
            m.avatar = url;
            m.portraitPending = false;
            const card = document.querySelector(`.swerve-card[data-mother-id="${m.id}"] .swerve-card-media`);
            if (card) {
              const initials = m.name.split(' ').slice(0, 2).map((s) => s[0] || '').join('').toUpperCase();
              setMediaPortrait(card, url, initials, m.accent);
            }
          }
        } catch {}
        await new Promise((r) => setTimeout(r, 120));
      }
    });
    await Promise.all(workers);
  } catch {}
}

// Boot
startSplashEffects();
setSplashProgress(18, 'Connecting to engine…');
window.arcforge.init().then(async ({ store, worlds, mothersCount, ollama }) => {
  state.store = store;
  state.worlds = worlds;
  state.mothersCount = mothersCount || 823;
  state.ollama = ollama;
  setSplashProgress(36, 'Loading character catalog…');
  renderWorldsGrid();
  renderAll();
  initLifeSimControls();
  initMobileNav();
  await loadExploreCharacters(true, true);
  setSplashProgress(48, 'Preloading portraits…');
  await preloadInitialPortraits();
  hideSplashScreen();
  initBirthdayGate(store);
  setTimeout(() => { preloadAllCatalogBackground(); }, 600);
}).catch((err) => {
  hideSplashScreen();
  showError(err.message || 'Failed to initialize Arcforge Worlds.');
});
