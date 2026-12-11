const { MOTHERS } = require('./mothers');
const { containsBannedContent } = require('./banList');
let PORTRAIT_SEEDS = {};
try {
  PORTRAIT_SEEDS = require('./portraitSeeds.json');
} catch {}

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

const MINOR_SAFEGUARD_RE = /\b(boruto|sarada|himawari|sumire|tanjiro|nezuko|kanao|ochaco|izuku|bakugo|momo yaoyorozu|kyoka jiro|mina ashido|nejire|maki zenin|nobara|megumi|yuji itadori|yuta okkotsu|toshiro|momo hinamori|rukia|orihime|hanabi|moegi|momo ayase|aira shiratori|vamola|rikka takanashi|anya|ellie williams|x-23|moana|kim possible|uzi doorman|pomni|millie bobby|xochitl|isabela merced|rachel zegler|power|kobeni|asa mitaka|hinata hyuga|sakura haruno|ino yamanaka|tenten|carrot|rebecca|kaya|futaba|ann takamaki|makoto niijima|haru okumura|yukari takeba|gwen stacy|batgirl|terra|america chavez|ms\. marvel|astrid hofferson|marceline|flame princess|katara|toph|azula|ty lee|mai avatar)\b/i;

const MATURE_ADULT_RE = /\b(yoruichi|midnight|nemuri|rangiku|unohana|nelliel|harribel|bambietta|candice|kukaku|masaki|kanae|hikifune|senjumaru|tsunade|mei terumi|kushina|mikoto|kurenai|anko|samui|konan|nami|nico robin|boa hancock|yamato|stussy|black maria|reiju|shakuyaku|smoothie|hiyori|seiko ayase|reiko kashima|mirko|mt\. lady|lady nagant|star and stripe|inko|mitsuki bakugo|rei todoroki|fuyumi|nana shimura|makima|himeno|quanxi|mei mei|yuki tsukumo|utahime|shoko|bulma|android 18|chi-chi|vados|towa|erza|mirajane|irene belserion|vanessa enoteca|mereoleona|yor forger|fubuki|esdeath|albedo|priscilla|rias gremory|akeno|faye valentine|revy|balalaika|roberta|motoko|misato|scathach|tamamo|lisa lisa|brunhilde|atago|takao|belfast|st\. louis|bremerton|taihou|new jersey|lady dimitrescu|ada wong|jill valentine|tifa|scarlet ff7|jessie rasberry|lulu ffx|2b|a2|bayonetta|chun-li|cammy|mai shiranui|morrigan|yennefer|triss|shadowheart|karlach|minthara|malenia|ahri|evelynn|miss fortune|samira|camille|widowmaker|mercy|raiden shogun|yae miko|shenhe|yelan|rosaria|eula|lisa minci|beidou|ningguang|xianyun|dehya|kafka|black swan|acheron|himeko|jade|natasha|feixiao|zhu yuan|jane doe|tsukishiro yanagi|grace howard|rina zzz|astra yao|evelyn chevalier|burnice|caesar king|camilla|wonder woman|catwoman|harley quinn|poison ivy|power girl|zatanna|black canary|talia al ghul|black widow|scarlet witch|emma frost|psylocke|mystique|she-hulk|hela|susan storm|helen parr|elastigirl|mirage|jessica rabbit|chel|aunt cass|verosika|lilith morningstar|loona|kim kardashian|becky g|nicki minaj|ally lotti|rihanna|beyonce|cardi b|megan thee stallion|doja cat|sza|dua lipa|sabrina carpenter|karol g|ice spice|tyla|latto|shakira|jennifer lopez|anitta|sydney sweeney|margot robbie|scarlett johansson|ana de armas|salma hayek|sofia vergara|monica bellucci|megan fox|adriana lima|irina shayk|kendall jenner|kylie jenner|khloe|kourtney|aphrodite|hera|medusa|cleopatra|morgan le fay|freya)\b/i;

function isMatureCharacter(c) {
  const hay = `${c?.name || ''} ${c?.searchName || ''} ${c?.universe || ''}`;
  if (MINOR_SAFEGUARD_RE.test(hay)) return false;
  if (c?.category === 'Music & Celebs') return true;
  return MATURE_ADULT_RE.test(hay);
}

function buildAllCharacters() {
  const all = [];
  const seenNames = new Set();

  for (const m of MOTHERS) {
    if (containsBannedContent(m.name) || containsBannedContent(m.universe)) continue;
    const key = m.name.toLowerCase();
    if (seenNames.has(key)) continue;
    seenNames.add(key);
    const mature = isMatureCharacter(m);
    all.push({
      ...m,
      isCurated: true,
      isMature: mature,
      tier: mature ? 'Mature' : 'Standard',
      role: m.role || 'Character',
      searchBlob: `${m.name} ${m.title} ${m.universe} ${m.category} ${m.vibe} ${mature ? 'mature' : 'standard'}`.toLowerCase()
    });
  }

  return all;
}

const ALL_CHARACTERS = buildAllCharacters();

function hydrateCharacter(c, customPortraits = {}, cachedLookupFn = null, tierOverrides = {}, userCustomPortraits = {}) {
  const custom = userCustomPortraits?.[c.id] ? customPortraits[c.id] : '';
  const cached = custom || c.defaultAvatar || customPortraits[c.id] || PORTRAIT_SEEDS[c.id] || (cachedLookupFn ? cachedLookupFn(c.id) : '');
  const fallbackAsset = pickPortraitAsset(c);
  const minor = MINOR_SAFEGUARD_RE.test(`${c?.name || ''} ${c?.universe || ''}`);
  const ov = !minor ? tierOverrides?.[c.id] : null;
  const tier = ov === 'Mature' || ov === 'Standard' ? ov : (c.tier || (c.isMature ? 'Mature' : 'Standard'));

  return {
    id: c.id,
    name: c.name,
    searchName: c.searchName || c.name,
    title: c.title,
    universe: c.universe,
    worldId: c.worldId,
    category: c.category,
    role: c.role,
    isMature: tier === 'Mature',
    tier,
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
  const byCat = cat === 'Mature'
    ? pool.filter((m) => Boolean(m.isMature))
    : (cat && cat !== 'All' ? pool.filter((m) => m.category === cat) : pool);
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
  searchCharacters,
  MINOR_SAFEGUARD_RE
};
