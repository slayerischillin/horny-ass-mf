const WORLDS = [
  {
    id: 'one-piece',
    name: 'One Piece RPG',
    category: 'Shonen',
    tags: ['Pirates', 'Devil Fruits', 'Haki'],
    tagline: 'Grand Line • Devil Fruits • Haki • Bounties',
    badge: 'WORLD 01',
    symbol: '⚓',
    accent: '#38bdf8',
    cover: 'assets/worlds/one-piece.jpg',
    gradient: 'linear-gradient(135deg, #0c4a6e 0%, #0e7490 45%, #0b1120 100%)',
    description: 'Sail the Blues and the Grand Line. Forge a pirate crew, defy the Marines, awaken Haki, and hunt Devil Fruits.',
    situationPlaceholder: 'E.g. I wash ashore on Sabaody Archipelago with a 400M Berry bounty and an unstable Logia Devil Fruit while Admiral Kizaru closes in.',
    lorePrimer:
      'Setting: One Piece world — East Blue, Reverse Mountain, Paradise (Alabasta, Water 7, Enies Lobby, Sabaody Archipelago, Marineford, Impel Down), New World (Dressrosa, Whole Cake Island, Wano Country, Egghead, Elbaph), Mary Geoise. ' +
      'Power Systems: Paramecia, Zoan (Ancient & Mythical), and Logia Devil Fruits (users sink in seawater/Seastone); Observation Haki (Kenbunshoku / Future Sight), Armament Haki (Busoshoku / Ryuo emission), Conqueror’s Haki (Haoshoku infusion); Rokushiki (Soru, Geppo, Shigan, Rankyaku); Supreme Grade Blades. ' +
      'Factions & Cast: Straw Hat Pirates (Luffy, Zoro, Nami, Usopp, Sanji, Chopper, Robin, Franky, Brook, Jinbe), Four Emperors (Shanks, Blackbeard, Buggy/Cross Guild, formerly Kaido & Big Mom), Marine HQ (Akainu, Kizaru, Fujitora, Ryokugyu, Garp, Koby, SWORD), Cipher Pol (CP0 / Rob Lucci), Revolutionary Army (Dragon, Sabo), Five Elders & Celestial Dragons.',
    defaultChips: [
      'I wash ashore on Dawn Island with amnesia and a mysterious Devil Fruit.',
      'I am a Marine Vice Admiral in SWORD secretly leaking World Government intel.',
      'I infiltrate Impel Down Level 6 right as a massive prison riot erupts.'
    ]
  },
  {
    id: 'dandadan',
    name: 'Dandadan RPG',
    category: 'Supernatural',
    tags: ['Yokai', 'Aliens', 'Empty Space'],
    tagline: 'Yokai • Aliens • Empty Space • Supernatural Chaos',
    badge: 'WORLD 02',
    symbol: '◉',
    accent: '#f43f5e',
    cover: 'assets/worlds/dandadan.jpg',
    gradient: 'linear-gradient(135deg, #881337 0%, #be123c 45%, #110b18 100%)',
    description: 'High-speed supernatural madness where urban legend spirits and hostile extraterrestrials collide in chaotic battles.',
    situationPlaceholder: 'E.g. Momo Ayase and Okarun find me inside an abandoned tunnel possessed by a centuries-old Yokai that refuses to let go.',
    lorePrimer:
      'Setting: Modern Japan (Kamikoshi City, Kami High School, Ayase Residence shrine grounds, abandoned tunnels, cursed hot springs) intersecting with Empty Space (Kyokou Kuukan — monochrome alien combat pocket dimensions). ' +
      'Power Systems & Threats: Yokai possession & spiritual aura (Turbo Granny’s 100 km/h speed curse, Acrobatic Silky, Evil Eye’s cursed brief-bound rage, Reiko Kashima, Count Saint-Germain’s spirit blades); psychic telekinesis & spiritual barriers (Momo Ayase’s glowing aura hands, Seiko Ayase’s borrowed local god wards & iron bat); Alien tech & psychics (Serpoians, Flatwoods Monster, Dover Demon, Space Globalists / Kur). ' +
      'Tone & Cast: Momo Ayase (fiery, protective, sharp-tongued), Ken "Okarun" Takakura (nerdy occultist, deadpan when transformed), Seiko Ayase (blunt spirit medium), Aira Shiratori, Jiji Enjoji, Turbo Granny (foul-mouthed maneki-neko). Chaotic banter, visceral occult horror, and absurd comedic momentum.',
    defaultChips: [
      'I accidentally shatter a shrine talisman behind Kami High and wake an ancient Yokai.',
      'Empty Space drops over my midnight train car while Serpoians corner us.',
      'Turbo Granny offers me a cursed bargain to survive an Evil Eye rampage.'
    ]
  },
  {
    id: 'demon-slayer',
    name: 'Demon Slayer RPG',
    category: 'Dark Fantasy',
    tags: ['Breathing Styles', 'Nichirin', 'Demons'],
    tagline: 'Taisho Era • Breathing Styles • Nichirin • Upper Moons',
    badge: 'WORLD 03',
    symbol: '月',
    accent: '#10b981',
    cover: 'assets/worlds/demon-slayer.jpg',
    gradient: 'linear-gradient(135deg, #064e3b 0%, #047857 45%, #091314 100%)',
    description: 'Walk the bloodstained nights of Taisho-era Japan. Master Total Concentration Breathing or walk the path of a Demon.',
    situationPlaceholder: 'E.g. My entire family was slaughtered by an Upper Rank demon, and Giyu Tomioka arrives just as I refuse to die in the snow.',
    lorePrimer:
      'Setting: Taisho-era Japan — Mount Fujikasane (Final Selection wisteria prison), Asakusa, Natagumo Mountain, Butterfly Mansion, Mugen Train, Yoshiwara Entertainment District, Swordsmith Village, Infinity Castle. ' +
      'Power Systems: Total Concentration Breathing (Constant), Sun Breathing (Hinokami Kagura), Water, Flame, Thunder, Wind, Stone, Mist, Love, Serpent, Insect, Sound, Beast, Flower; Demon Slayer Marks, See-Through World, Crimson Red Nichirin Blades forged from Scarlet Crimson Iron Sand & Ore. ' +
      'Demons & Factions: Muzan Kibutsuji (Demon King, cellular blood curse), Twelve Kizuki (Upper Moons 1–6: Kokushibo, Doma, Akaza, Hantengu, Gyokko, Gyutaro & Daki; Lower Moons), Blood Demon Arts, Wisteria poison, Tamayo & Yushiro’s demon resistance, Kasugai Crows, Kakushi.',
    defaultChips: [
      'I survive Final Selection on Mount Fujikasane with a chipped Nichirin blade.',
      'I am a rogue demon who broke Muzan’s cellular curse and hunts Lower Moons.',
      'I arrive in Yoshiwara Entertainment District moments before Daki and Gyutaro strike.'
    ]
  },
  {
    id: 'hashira-meeting',
    name: 'Hashira Meeting',
    category: 'Dark Fantasy',
    tags: ['All 9 Hashira', 'Corps HQ', 'Ensemble'],
    tagline: 'Corps HQ • Ubuyashiki Estate • All Nine Hashira',
    badge: 'WORLD 04',
    symbol: '炎',
    accent: '#f97316',
    cover: 'assets/worlds/hashira-meeting.jpg',
    gradient: 'linear-gradient(135deg, #7c2d12 0%, #c2410c 45%, #160c0a 100%)',
    description: 'Stand before the nine Hashira and Kagaya Ubuyashiki in high-stakes Corps trials, war councils, and tense confrontations.',
    situationPlaceholder: 'E.g. I am dragged bound before the Hashira at Ubuyashiki’s estate because I wield Sun Breathing despite having no Corps rank.',
    lorePrimer:
      'Setting: Demon Slayer Corps Headquarters — Ubuyashiki Estate sunlit gravel courtyard framed by wooden engawa veranda, wisteria trees, and Kakushi guards. ' +
      'Full Cast & Distinct Voices: Kagaya Ubuyashiki (Oyakata-sama; serene, frail, absolute moral authority whose voice calms even Sanemi); Gyomei Himejima (Stone Hashira; towering, praying with rosary beads, weeping, strongest pillar); Sanemi Shinazugawa (Wind Hashira; scarred, volatile, bloodthirsty toward demons and rulebreakers); Obanai Iguro (Serpent Hashira; perched in a tree with Kaburamaru, masked, cynical, fiercely protective of Mitsuri); Shinobu Kocho (Insect Hashira; smiling, polite, venomously sharp); Giyu Tomioka (Water Hashira; quiet, aloof, standing apart); Kyojuro Rengoku (Flame Hashira; booming, bright, decisive); Tengen Uzui (Sound Hashira; flamboyant, flashy); Muichiro Tokito (Mist Hashira; cloud-gazing prodigy, blunt); Mitsuri Kanroji (Love Hashira; warm, flustered, superhumanly strong).',
    defaultChips: [
      'Sanemi draws his blade demanding my execution after I bring a sentient demon to HQ.',
      'An emergency Hashira Meeting convenes after an Upper Moon breaches the Swordsmith Village.',
      'Oyakata-sama names me the newest Hashira, and Obanai and Sanemi challenge me to prove it.'
    ]
  },
  {
    id: 'bleach',
    name: 'Bleach RPG',
    category: 'Supernatural',
    tags: ['Zanpakuto', 'Bankai', 'Soul Society'],
    tagline: 'Soul Society • Zanpakuto • Shikai & Bankai • Hollows',
    badge: 'WORLD 05',
    symbol: '卍',
    accent: '#a855f7',
    cover: 'assets/worlds/bleach.jpg',
    gradient: 'linear-gradient(135deg, #4c1d95 0%, #6d28d9 45%, #0d0a1a 100%)',
    description: 'Cross between Karakura Town, Seireitei, and Hueco Mundo. Awaken your Zanpakuto’s true name and clash with Reiatsu.',
    situationPlaceholder: 'E.g. My Zanpakuto shatters during an Espada ambush in Hueco Mundo, triggering an unstable Hollow mask transformation.',
    lorePrimer:
      'Setting: Karakura Town (World of the Living, Urahara Shop), Soul Society (Seireitei, Gotei 13 Squad Barracks, Sokyoku Hill, Rukongai Districts 1–80, Royal Palace), Hueco Mundo (Las Noches white desert under eternal crescent moon), Dangai Precipice World, Wahrwelt. ' +
      'Power Systems: Reiryoku & crushing Spiritual Pressure (Reiatsu), Asauchi -> Shikai release commands -> Bankai, Inner World spirits, Zanjutsu / Hakuda / Shunpo (Flash Step) / Kido (Hado & Bakudo up to #99), Hollowfication & Cero/Sonido/Hierro/Resurreccion, Fullbring, Quincy Schrift & Vollstandig. ' +
      'Cast & Factions: Ichigo Kurosaki, Rukia Kuchiki, Kisuke Urahara, Yoruichi Shihoin, Gotei 13 Captains (Yamamoto, Soi Fon, Unohana, Byakuya, Komamura, Shunsui, Toshiro, Kenpachi Zaraki, Mayuri, Ukitake), Sosuke Aizen, Espada (Ulquiorra, Grimmjow, Starrk, Nel), Yhwach & Sternritter.',
    defaultChips: [
      'Aizen’s betrayal just shattered Seireitei, and Squad 11’s Kenpachi demands a duel.',
      'My inner Zanpakuto spirit hijacks my body during a Menos Grande breach in Karakura Town.',
      'I wake up inside Las Noches as an Espada defecting from Aizen’s command.'
    ]
  },
  {
    id: 'naruto',
    name: 'Naruto RPG',
    category: 'Shinobi',
    tags: ['Konoha', 'Kekkei Genkai', 'Chakra'],
    tagline: 'Hidden Villages • Shinobi Clans • Chakra • Kekkei Genkai',
    badge: 'WORLD 06',
    symbol: '渦',
    accent: '#f59e0b',
    cover: 'assets/worlds/naruto.jpg',
    gradient: 'linear-gradient(135deg, #78350f 0%, #d97706 45%, #160f08 100%)',
    description: 'Shape shinobi history across Konoha and the Five Great Nations. Forge bonds, master Forbidden Jutsu, or walk as a rogue ninja.',
    situationPlaceholder: 'E.g. Hinata is my mother, my deadbeat father is Naruto. I return to the Hidden Leaf after disappearing for three years.',
    lorePrimer:
      'Setting: Five Great Shinobi Nations — Konohagakure (Hokage Monument, Hyuga Compound, Uchiha District ruins, Forest of Death, Training Ground 7, Ichiraku Ramen, ANBU Root bunkers), Sunagakure, Kirigakure (Blood Mist), Kumogakure, Iwagakure, Amegakure (Rain), Valley of the End. ' +
      'Power Systems: Chakra control & Five Nature Transformations (Fire, Wind, Lightning, Earth, Water), Yin-Yang Release, Kekkei Genkai (Byakugan / Gentle Fist / Twin Lion Fists, Sharingan / Mangekyo / Susanoo, Wood Release, Ice Release), Sage Mode (Mount Myoboku / Ryuchi Cave), Eight Inner Gates, Sealing Jutsu (Uzumaki Fuuinjutsu), Tailed Beasts (Kurama, etc.). ' +
      'Clans & Cast: Naruto Uzumaki, Hinata Hyuga (and Hiashi/Hanabi/Neji), Sasuke & Itachi Uchiha, Sakura Haruno, Kakashi Hatake, Shikamaru Nara, Tsunade, Jiraiya, Orochimaru, Minato & Kushina, Akatsuki (Pain, Konan, Obito, Kisame, Deidara, Sasori), Danzo & Root.',
    defaultChips: [
      'Hinata is my mother, my deadbeat father is Naruto. I return to the Hidden Leaf after disappearing for three years.',
      'I survive the Uchiha Clan Massacre alongside Sasuke and awaken a forbidden Mangekyo path.',
      'I am a rogue Konoha ANBU hired by Tsunade to assassinate an Akatsuki pair in Amegakure.'
    ]
  },
  {
    id: 'boruto',
    name: 'Boruto RPG',
    category: 'Shinobi',
    tags: ['Karma Seal', 'Otsutsuki', 'Next Gen'],
    tagline: 'Next Generation • Karma • Otsutsuki • Shinobi Tech',
    badge: 'WORLD 07',
    symbol: '雷',
    accent: '#6366f1',
    cover: 'assets/worlds/boruto.jpg',
    gradient: 'linear-gradient(135deg, #312e81 0%, #4338ca 45%, #090b1a 100%)',
    description: 'The modern era of shinobi where Karma seals, Otsutsuki gods, and Scientific Ninja Tools threaten the peace.',
    situationPlaceholder: 'E.g. During the Omnipotence rewrite, I am the only person in Konoha besides Sarada who remembers Boruto’s true identity.',
    lorePrimer:
      'Setting: Modernized Konohagakure (Thunder Rail, Hokage Tower, Scientific Ninja Tools Lab, Uzumaki Residence, Hyuga Estate), Kara’s hidden dimension, Ten-Tails Divine Tree, Two Blue Vortex timeskip era. ' +
      'Power Systems: Karma Seal (Otsutsuki data extraction, chakra absorption, space-time portals, True Essence combat experience), Jougan / Byakugan / Mangekyo Sharingan, Shinjutsu (Eida’s Omnipotence & Senrigan, Daemon’s reflection, Claw Marks), Scientific Ninja Tools & Shinobi-Ware cybernetics, Baryon Mode / Sage Mode. ' +
      'Cast: Boruto Uzumaki, Kawaki, Sarada Uchiha, Mitsuki, Himawari Uzumaki, Naruto & Hinata Uzumaki, Sasuke Uchiha, Shikamaru Nara (Eighth Hokage), Konohamaru, Sumire, Amado, Code, Eida, Daemon, Jura & Hidari (Shinju).',
    defaultChips: [
      'Omnipotence rewrote everyone’s memories, and I refuse to betray Boruto while Konoha hunts him.',
      'A strange white Karma erupts across my arm during a Claw Grime raid on the Uzumaki house.',
      'Sasuke trains me outside Konoha during the three-year Two Blue Vortex exile.'
    ]
  }
];

module.exports = { WORLDS };
