const fs = require('fs');
const path = require('path');
const { getAvatarsDir } = require('./storage');

const inflightMap = new Map();

function getCacheDir(app) {
  const dir = path.join(getAvatarsDir(app), 'cache');
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function findCachedFile(app, motherId) {
  const cacheDir = getCacheDir(app);
  for (const ext of ['jpg', 'jpeg', 'png', 'webp']) {
    const file = `${motherId}.${ext}`;
    const full = path.join(cacheDir, file);
    if (fs.existsSync(full) && fs.statSync(full).size > 1000) {
      return `arcforge-avatar://cache/${file}`;
    }
  }
  return '';
}

async function fetchAniListPortrait(name) {
  try {
    const res = await fetch('https://graphql.anilist.co', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        query: 'query($s:String){Character(search:$s){name{full}image{large}}}',
        variables: { s: name }
      })
    });
    if (!res.ok) return '';
    const json = await res.json();
    const img = json?.data?.Character?.image?.large || '';
    if (img && !img.includes('default.jpg')) return img;
    return '';
  } catch {
    return '';
  }
}

async function fetchJikanPortrait(name) {
  try {
    const res = await fetch(`https://api.jikan.moe/v4/characters?q=${encodeURIComponent(name)}&limit=1`);
    if (!res.ok) return '';
    const json = await res.json();
    const img = json?.data?.[0]?.images?.jpg?.image_url || json?.data?.[0]?.images?.webp?.image_url || '';
    if (img && !img.includes('questionmark')) return img;
    return '';
  } catch {
    return '';
  }
}

async function fetchWikipediaPortrait(query) {
  const headers = { 'User-Agent': 'ArcforgeWorlds/1.0 (local desktop app)' };
  try {
    const slug = encodeURIComponent(String(query).trim().replace(/\s+/g, '_'));
    const direct = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${slug}`, { headers });
    if (direct.ok) {
      const data = await direct.json();
      if (data?.thumbnail?.source && data.type !== 'disambiguation') {
        return data.thumbnail.source;
      }
    }
    // Search fallback
    const sr = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=3&format=json`,
      { headers }
    );
    if (!sr.ok) return '';
    const srJson = await sr.json();
    const hits = srJson?.query?.search || [];
    for (const hit of hits) {
      const titleSlug = encodeURIComponent(String(hit.title).replace(/\s+/g, '_'));
      const sum = await fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${titleSlug}`, { headers });
      if (sum.ok) {
        const d = await sum.json();
        if (d?.thumbnail?.source && d.type !== 'disambiguation') {
          return d.thumbnail.source;
        }
      }
    }
    return '';
  } catch {
    return '';
  }
}

async function downloadToCache(app, motherId, imageUrl) {
  if (!imageUrl || !/^https?:\/\//i.test(imageUrl)) return '';
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    const res = await fetch(imageUrl, {
      signal: controller.signal,
      headers: { 'User-Agent': 'ArcforgeWorlds/1.0' }
    });
    clearTimeout(timer);
    if (!res.ok) return '';

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    let ext = 'jpg';
    if (contentType.includes('png')) ext = 'png';
    else if (contentType.includes('webp')) ext = 'webp';
    else if (imageUrl.toLowerCase().includes('.png')) ext = 'png';
    else if (imageUrl.toLowerCase().includes('.webp')) ext = 'webp';

    const buf = Buffer.from(await res.arrayBuffer());
    if (buf.length < 800) return '';

    const cacheDir = getCacheDir(app);
    const filename = `${motherId}.${ext}`;
    fs.writeFileSync(path.join(cacheDir, filename), buf);
    return `arcforge-avatar://cache/${filename}`;
  } catch {
    return '';
  }
}

async function resolveMotherPortrait(app, mother, customOverrides = {}) {
  if (!mother) return '';
  if (customOverrides[mother.id]) return customOverrides[mother.id];

  const cached = findCachedFile(app, mother.id);
  if (cached) return cached;

  if (inflightMap.has(mother.id)) {
    return inflightMap.get(mother.id);
  }

  const job = (async () => {
    let url = '';
    const q = mother.searchName || mother.name;
    if (mother.category === 'Anime') {
      url = await fetchAniListPortrait(q);
      if (!url) {
        url = await fetchJikanPortrait(q);
      }
      if (!url) {
        url = await fetchWikipediaPortrait(`${q} ${mother.universe}`);
      }
    } else {
      url = await fetchWikipediaPortrait(q);
      if (!url && mother.universe) {
        url = await fetchWikipediaPortrait(`${q} ${mother.universe}`);
      }
    }
    if (!url) return '';
    return downloadToCache(app, mother.id, url);
  })().finally(() => {
    inflightMap.delete(mother.id);
  });

  inflightMap.set(mother.id, job);
  return job;
}

module.exports = {
  getCacheDir,
  findCachedFile,
  fetchAniListPortrait,
  fetchWikipediaPortrait,
  downloadToCache,
  resolveMotherPortrait
};
