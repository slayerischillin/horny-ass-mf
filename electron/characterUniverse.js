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

function normText(s) {
  return String(s || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’`.]/g, '')
    .trim();
}

function editDist(a, b) {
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
}

function searchCharacters(pool, rawQuery, cat = 'All') {
  const q = normText(rawQuery);
  const byCat = cat && cat !== 'All' ? pool.filter((m) => m.category === cat) : pool;
  if (!q) return byCat;

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = [];

  for (const m of byCat) {
    const nameNorm = normText(m.name);
    const nameWords = nameNorm.split(/\s+/).filter(Boolean);
    const blob = normText(`${m.name} ${m.searchName || ''} ${m.title || ''} ${m.universe || ''} ${m.category || ''} ${m.vibe || ''}`);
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
  return scored.map((x) => x.m);
}

module.exports = {
  ALL_CHARACTERS,
  hydrateCharacter,
  searchCharacters
};
