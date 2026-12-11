const { MOTHERS } = require('./mothers');
const { containsBannedContent } = require('./banList');

function pickPortraitAsset(c) {
  const hash = Array.from(String(c.id || c.name)).reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) >>> 0, 7);
  if (c.worldId === 'one-piece') return hash % 2 === 0 ? 'assets/portraits/p15.jpg' : 'assets/portraits/p7.jpg';
  if (c.worldId === 'naruto' || c.worldId === 'boruto') return ['assets/portraits/p2.jpg', 'assets/portraits/p12.jpg', 'assets/portraits/p13.jpg'][hash % 3];
  if (c.worldId === 'bleach') return hash % 2 === 0 ? 'assets/portraits/p11.jpg' : 'assets/portraits/p4.jpg';
  if (c.worldId === 'demon-slayer' || c.worldId === 'hashira-meeting') return ['assets/portraits/p6.jpg', 'assets/portraits/p9.jpg', 'assets/portraits/p10.jpg'][hash % 3];
  if (c.worldId === 'dandadan') return hash % 2 === 0 ? 'assets/portraits/p8.jpg' : 'assets/portraits/p3.jpg';
  if (c.category === 'Music & Celebs') return hash % 2 === 0 ? 'assets/portraits/p1.jpg' : 'assets/portraits/p14.jpg';
  if (c.category === 'Gaming') return ['assets/portraits/p3.jpg', 'assets/portraits/p4.jpg', 'assets/portraits/p5.jpg'][hash % 3];
  if (c.category === 'Comics & Movies') return ['assets/portraits/p4.jpg', 'assets/portraits/p5.jpg', 'assets/portraits/p14.jpg'][hash % 3];
  if (c.category === 'Myth & Legends') return ['assets/portraits/p5.jpg', 'assets/portraits/p6.jpg', 'assets/portraits/p14.jpg'][hash % 3];
  const all = ['p1.jpg', 'p2.jpg', 'p3.jpg', 'p4.jpg', 'p5.jpg', 'p6.jpg', 'p15.jpg'];
  return `assets/portraits/${all[hash % all.length]}`;
}

function buildAllCharacters() {
  const all = [];
  const seenNames = new Set();

  for (const m of MOTHERS) {
    if (containsBannedContent(m.name) || containsBannedContent(m.universe)) continue;
    const key = m.name.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    all.push({
      ...m,
      isCurated: true,
      role: m.role || 'Mother',
      searchBlob: `${m.name} ${m.title} ${m.universe} ${m.category} ${m.vibe}`.toLowerCase()
    });
  }

  return all;
}

const ALL_CHARACTERS = buildAllCharacters();

function hydrateCharacter(c, customPortraits = {}, cachedLookupFn = null) {
  const custom = customPortraits[c.id];
  const cached = custom || c.defaultAvatar || (cachedLookupFn ? cachedLookupFn(c.id) : '');
  const fallbackAsset = pickPortraitAsset(c);

  return {
    id: c.id,
    name: c.name,
    searchName: c.searchName || c.name,
    title: c.title,
    universe: c.universe,
    worldId: c.worldId,
    category: c.category,
    role: c.role,
    accent: c.accent,
    vibe: c.vibe,
    situation: c.situation,
    isCurated: true,
    portraitPending: Boolean(!cached),
    avatar: cached || fallbackAsset
  };
}

module.exports = {
  ALL_CHARACTERS,
  hydrateCharacter
};
