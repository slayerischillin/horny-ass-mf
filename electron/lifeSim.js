// Character-aware Day, Level, Routine, and Daily Outfit Simulation Engine

const CHARACTER_OUTFITS = {
  yoruichi: [
    'sleek black compression leggings, a cropped backless halter top, and gold wrist cuffs',
    'high-waisted dark athletic leggings, an open-shoulder orange zip hoodie, and bandages',
    'form-fitting midnight-blue yoga leggings, a midriff-baring sleeveless turtleneck, and ankle wraps',
    'fitted charcoal leggings, a revealing side-slit kimono-style crop top, and gold hairpins',
    'dark stirrup leggings, a low-cut black sports bra under a loose mesh jacket, and combat sandals'
  ],
  stealth_agile: [
    'a fitted dark bodysuit with thigh-high wraps and a cropped tactical vest',
    'sleek obsidian leggings, a sleeveless high-collar crop top, and fingerless gloves',
    'matte-black cargo joggers, a strapped harness top, and silent-step boots',
    'a dark asymmetric tunic with side slits, fitted leggings, and wrapped forearms'
  ],
  warrior_royalty: [
    'a tailored white-and-gold haori over fitted dark hakama and a sash',
    'an armored shoulder-guard mantle over a sleek crimson tunic and leather boots',
    'a crisp high-collar captain coat draped over a fitted sleeveless undershirt',
    'regal navy-and-silver duelists attire with a belted waist and knee-high boots'
  ],
  goth_occult: [
    'a lace-trimmed black corset top, pleated mini-skirt, and thigh-high stockings',
    'an oversized dark knit sweater slipping off one shoulder, fishnets, and platform boots',
    'a velvet choker,crimson-lined trench coat, and fitted leather pants',
    'a sleek dark slip dress with silver chains and a cropped leather jacket'
  ],
  modern_casual: [
    'an oversized graphic tee, fitted denim shorts, and clean white sneakers',
    'a soft cropped cardigan, high-waisted pleated skirt, and knee socks',
    'a fitted ribbed tank top, baggy cargo pants, and a layered silver necklace',
    'a cozy off-shoulder sweater, dark skinny jeans, and ankle boots'
  ]
};

const CHARACTER_ROUTINES = {
  yoruichi: [
    'Dawn flash-step sprints across the rooftops, a long stretch in the sun, and a fresh shower',
    'Morning agility drills in the training grounds, cat-form nap on a warm wall, and evening tea',
    'High-speed shunpo sparring, soaking in the hot springs, and prowling the district',
    'Stealth reconnaissance over the skyline, afternoon lounging, and sharpening instincts'
  ],
  stealth_agile: [
    'Pre-dawn blade & footwork drills, cold-water wash, and gear inspection',
    'Rooftop parkour conditioning, meditation, and evening shadow-step practice',
    'Target-tracking exercises, weapon maintenance, and a quick power nap'
  ],
  warrior_royalty: [
    'Morning sword forms in the courtyard, tactical briefing, and armor polish',
    'Endurance sparring, reviewing squad dispatches, and evening tea ceremony',
    'Aura/reiatsu conditioning, patrol duty, and quiet reflection'
  ],
  goth_occult: [
    'Late-morning coffee, tarot & grimoire study, and curating today’s aesthetic',
    'Afternoon walk through the quietest streets, ritual prep, and midnight music',
    'Sketching sigils, lounging by the window, and evening prowling'
  ],
  modern_casual: [
    'Morning skincare & coffee, checking messages, and picking out today’s fit',
    'Light workout, grabbing iced matcha, and relaxing with music',
    'Tidying up the room, afternoon errands, and unwinding before tonight'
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

function pickFromPool(pool, seedNum) {
  if (!pool || pool.length === 0) return '';
  return pool[Math.abs(seedNum) % pool.length];
}

function hashStr(str) {
  let h = 0;
  for (let i = 0; i < str.length; i += 1) {
    h = ((h << 5) - h + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

function ensureLifeState(chat) {
  if (!chat.life || typeof chat.life !== 'object') {
    const arch = detectArchetype(chat);
    const seed = hashStr(chat.id || chat.narratorName || 'char');
    const outfit = pickFromPool(CHARACTER_OUTFITS[arch], seed);
    const routine = pickFromPool(CHARACTER_ROUTINES[arch], seed);
    chat.life = {
      day: 1,
      level: 1,
      xp: 0,
      xpToNext: 100,
      archetype: arch,
      currentOutfit: outfit,
      lastRoutine: routine,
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
  const outfitPool = CHARACTER_OUTFITS[arch] || CHARACTER_OUTFITS.modern_casual;
  const routinePool = CHARACTER_ROUTINES[arch] || CHARACTER_ROUTINES.modern_casual;

  let nextOutfit = pickFromPool(outfitPool, seed + life.day);
  if (outfitPool.length > 1 && nextOutfit === life.currentOutfit) {
    nextOutfit = pickFromPool(outfitPool, seed + life.day + 1);
  }
  life.currentOutfit = nextOutfit;
  life.lastRoutine = pickFromPool(routinePool, seed + life.day);
  life.routineDoneToday = true;

  const { leveledUp } = grantXp(chat, 35);
  const charName = chat.narratorName || chat.name || 'Character';
  const bannerText = `${charName} finished their routine. Their new clothes are ${life.currentOutfit}.`;

  return {
    life,
    leveledUp,
    bannerText
  };
}

module.exports = {
  ensureLifeState,
  grantXp,
  advanceDay
};
