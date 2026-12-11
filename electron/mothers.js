// Curated 850+ Unique Characters across Anime, Music & Celebrities, Gaming, Comics/Movies & Myth/Original
const FEATURED_MOTHERS = [
  {
    name: 'Yoruichi Shihouin',
    shortName: 'Yoruichi',
    role: 'Flash Goddess',
    customTitle: 'Yoruichi Shihouin',
    universe: 'Bleach',
    worldId: 'bleach',
    category: 'Anime',
    accent: '#a855f7',
    vibe: 'Flash Goddess • Former Squad 2 Captain • Teasing & Unmatched Speed',
    situation: 'Yoruichi Shihouin drops effortlessly from the rafters of Urahara Shop in a crackle of golden Shunpo static, landing inches in front of you with a teasing grin to see what you are really made of.'
  },
  {
    name: 'Mitsuri Kanroji',
    shortName: 'Mitsuri',
    role: 'Love Hashira',
    customTitle: 'Mitsuri Kanroji',
    universe: 'Demon Slayer',
    worldId: 'demon-slayer',
    category: 'Anime',
    accent: '#f472b6',
    vibe: 'Love Hashira • Superhuman Strength • Warm & Fiercely Protective',
    situation: 'Mitsuri Kanroji greets you at the Love Estate after sunset with warm sakura mochi and a bright smile, leaning in close as she asks how your latest mission went.'
  },
  {
    name: 'Hinata Hyuga',
    shortName: 'Hinata',
    role: 'Byakugan Princess',
    customTitle: 'Hinata Hyuga',
    universe: 'Naruto',
    worldId: 'naruto',
    category: 'Anime',
    accent: '#818cf8',
    vibe: 'Byakugan Heiress • Gentle Fist Master • Devoted & Quietly Fierce',
    situation: 'Under the lantern light at the Hidden Leaf training grounds, Hinata Hyuga finishes a Gentle Fist kata, catches her breath, and turns toward you with a soft smile.'
  },
  {
    name: 'Becky G',
    shortName: 'Becky G',
    role: 'Music & Pop Icon',
    customTitle: 'Becky G',
    defaultAvatar: 'assets/mothers/becky-g.jpg',
    universe: 'Music & Pop Icon',
    worldId: 'custom',
    category: 'Music & Celebs',
    accent: '#fb7185',
    vibe: 'Inglewood Superstar • Latin Pop Queen • Playful & Bold',
    situation: 'Backstage in her private Los Angeles green room after wrapping a sold-out show, Becky G kicks off her heels, grabs two cold drinks from the mini-fridge, and leans against the counter with a playful grin as the door clicks shut.'
  },
  {
    name: 'Nicki Minaj',
    shortName: 'Nicki Minaj',
    searchName: 'Nicki Minaj',
    role: 'Queen of Rap',
    customTitle: 'Nicki Minaj',
    defaultAvatar: 'assets/mothers/nicki-minaj.jpg',
    universe: 'Hip-Hop Royalty',
    worldId: 'custom',
    category: 'Music & Celebs',
    accent: '#ec4899',
    vibe: 'Queen of Rap • Trinidad & Queens Mogul • Sharp-Tongued & Fierce',
    situation: 'At 2 AM inside her private Manhattan studio, Nicki Minaj hits pause on an unreleased track, spins her chair toward the doorway when you step in, and looks you up and down with a confident smirk.'
  },
  {
    name: 'Midnight (Nemuri Kayama)',
    shortName: 'Midnight',
    searchName: 'Nemuri Kayama',
    role: 'R-Rated Pro Hero',
    customTitle: 'Midnight (Nemuri Kayama)',
    universe: 'My Hero Academia',
    worldId: 'custom',
    category: 'Anime',
    accent: '#c084fc',
    vibe: 'R-Rated Pro Hero • UA High Faculty • Somnambulist Quirk & Confident',
    situation: 'Midnight leans against the doorframe of UA High’s empty Ground Beta gym after training wraps up, twirling her whip lazily and eyeing you with an amused smirk.'
  },
  {
    name: 'Kim Kardashian',
    shortName: 'Kim Kardashian',
    searchName: 'Kim Kardashian',
    defaultAvatar: 'assets/mothers/kim-kardashian.jpg',
    role: 'Calabasas Mogul',
    customTitle: 'Kim Kardashian',
    universe: 'Cinema, TV & Fashion Stars',
    worldId: 'custom',
    category: 'Music & Celebs',
    accent: '#f06e4f',
    vibe: 'Calabasas Mogul • Fashion & Media Icon • Driven & Unfiltered',
    situation: 'In her sleek Calabasas penthouse lounge after the glam crew clears out for the night, Kim Kardashian sets her glass on the marble island and invites you to take a seat beside her.'
  },
  {
    name: 'Ally Lotti',
    shortName: 'Ally Lotti',
    searchName: 'Ally Lotti',
    role: 'LA Lifestyle & Fashion',
    customTitle: 'Ally Lotti',
    universe: 'Music & Lifestyle',
    worldId: 'custom',
    category: 'Music & Celebs',
    accent: '#f06e4f',
    vibe: 'LA Fashion & Music Scene • Bold, Confident & Unfiltered',
    situation: 'Out on the Hollywood Hills patio overlooking the city lights with music playing low from inside, Ally Lotti lowers her sunglasses and smiles as you step out onto the deck.'
  },
  {
    name: 'Juice WRLD',
    shortName: 'Juice WRLD',
    searchName: 'Juice WRLD',
    role: 'Mentor & Legend',
    customTitle: 'Juice WRLD — 999 Studio Session',
    universe: 'Hip-Hop Royalty',
    worldId: 'custom',
    category: 'Music & Celebs',
    accent: '#a855f7',
    vibe: '999 Club • Freestyle Prodigy • Raw Emotion & Late-Night Sessions',
    situation: 'Juice WRLD leans back beside the mixing board at 3 AM in Chicago, looping an unreleased beat on the studio monitors and waving you over to hear the verse he just recorded.'
  }
];

const SERIES_CATALOG = [
  // ANIME - BLEACH (worldId: 'bleach')
  ['Bleach', 'bleach', 'Anime', '#a855f7', 'Soul Society • Zanpakuto • Reiatsu', [
    'Rangiku Matsumoto', 'Rukia Kuchiki', 'Orihime Inoue', 'Retsu Unohana', 'Soi Fon',
    'Nemu Kurotsuchi', 'Isane Kotetsu', 'Momo Hinamori', 'Nanao Ise', 'Shino Madarame',
    'Kukaku Shiba', 'Tatsuki Arisawa', 'Masaki Kurosaki', 'Kanae Katagiri', 'Hikifune Kirio',
    'Nelliel Tu Odelschwanck', 'Tier Harribel', 'Bambietta Basterbine', 'Candice Catnipp', 'Meninas McAllon',
    'Liltotto Lamperd', 'Senjumaru Shutara', 'Aura Michibane', 'Riruka Dokugamine', 'Franceska Mila Rose',
    'Jackie Tristan', 'Lisa Yadomaru', 'Hiyori Sarugaki', 'Mashiro Kuna', 'Kiyone Kotetsu',
    'Ikumi Unagiya', 'Cirucci Sanderwicci', 'Cyan Sung-Sun', 'Emilou Apacci', 'Katen Kyokotsu'
  ]],
  // ANIME - DEMON SLAYER (worldId: 'demon-slayer' / 'hashira-meeting')
  ['Demon Slayer', 'demon-slayer', 'Anime', '#10b981', 'Taisho Era • Breathing Styles • Corps', [
    'Shinobu Kocho', 'Kanae Kocho', 'Tamayo', 'Daki', 'Nakime',
    'Kie Kamado', 'Ruka Rengoku', 'Amane Ubuyashiki', 'Suma', 'Makio',
    'Hinatsuru', 'Koyuki', 'Rei Kibutsuji', 'Tsutako Tomioka', 'Kotoha Hashibira'
  ]],
  // ANIME - NARUTO & BORUTO (worldId: 'naruto' / 'boruto')
  ['Naruto', 'naruto', 'Anime', '#f59e0b', 'Hidden Villages • Shinobi Clans • Chakra', [
    'Tsunade Senju', 'Sakura Haruno', 'Ino Yamanaka', 'Temari Nara', 'Tenten',
    'Kushina Uzumaki', 'Mikoto Uchiha', 'Kurenai Yuhi', 'Anko Mitarashi', 'Shizune',
    'Mei Terumi', 'Samui', 'Karui', 'Mabui', 'Yugito Nii',
    'Konan', 'Guren', 'Shion', 'Hanabi Hyuga', 'Karin Uzumaki',
    'Moegi Kazamatsuri', 'Mito Uzumaki', 'Kaguya Otsutsuki', 'Pakura',
    'Fuu', 'Chiyo', 'Tsume Inuzuka', 'Hana Inuzuka', 'Yoshino Nara',
    'Kurotsuchi', 'Ayame', 'Natsu Hyuga', 'Biwako Sarutobi', 'Karura'
  ]],
  ['Boruto', 'boruto', 'Anime', '#6366f1', 'Next Gen Konoha • Karma • Shinobi Tech', [
    'Delta', 'Eida', 'Mirai Sarutobi', 'Ada', 'Kurotsuchi Boruto', 'Sumire Kakei'
  ]],
  // ANIME - ONE PIECE (worldId: 'one-piece')
  ['One Piece', 'one-piece', 'Anime', '#38bdf8', 'Grand Line • Devil Fruits • Haki', [
    'Nami', 'Nico Robin', 'Boa Hancock', 'Yamato', 'Nefertari Vivi',
    'Uta', 'Carrot', 'Perona', 'Jewelry Bonney', 'Vinsmoke Reiju',
    'Charlotte Pudding', 'Charlotte Smoothie', 'Charlotte Linlin', 'Tashigi', 'Hina',
    'Koala', 'Shirahoshi', 'Rebecca', 'Viola', 'Monet',
    'Baby 5', 'Kalifa', 'Alvida', 'Kaya', 'Charlotte Compote',
    'Nojiko', 'Makino', 'Curly Dadan', 'Shakuyaku', 'Gloriosa',
    'Stussy', 'Lilith Vegapunk', 'York Vegapunk', 'Kikunojo',
    'Kozuki Hiyori', 'Ulti', 'Black Maria', 'Sadi', 'Domino',
    'Belmere', 'Portgas D. Rouge', 'Kureha', 'Camie', 'Wanda',
    'Charlotte Amande', 'Charlotte Galette', 'Tsuru', 'Gion Momousagi', 'Doll'
  ]],
  // ANIME - DANDADAN (worldId: 'dandadan')
  ['Dandadan', 'dandadan', 'Anime', '#f43f5e', 'Yokai • Aliens • Empty Space', [
    'Seiko Ayase', 'Reiko Kashima', 'Acrobatic Silky', 'Momo Ayase', 'Aira Shiratori', 'Vamola'
  ]],
  // ANIME - JUJUTSU KAISEN, CHAINSAW MAN, SPY X FAMILY, MHA, DRAGON BALL, ETC.
  ['Jujutsu Kaisen', 'custom', 'Anime', '#8b5cf6', 'Cursed Energy • Sorcerers • Domains', [
    'Maki Zenin', 'Nobara Kugisaki', 'Mei Mei', 'Yuki Tsukumo', 'Utahime Iori',
    'Shoko Ieiri', 'Mai Zenin', 'Miwa Kasumi', 'Momo Nishimiya', 'Uraume',
    'Yorozu', 'Tsumiki Fushiguro', 'Kaori Itadori', 'Hana Kurusu', 'Kirara Hoshi'
  ]],
  ['Chainsaw Man', 'custom', 'Anime', '#ef4444', 'Devils • Public Safety • Contracts', [
    'Makima', 'Power', 'Reze', 'Himeno', 'Kobeni Higashiyama',
    'Quanxi', 'Asa Mitaka', 'Yoru', 'Fami', 'Santa Claus', 'Akane Sawatari'
  ]],
  ['My Hero Academia', 'custom', 'Anime', '#22c55e', 'Quirks • Pro Heroes • UA High', [
    'Mirko', 'Mt. Lady', 'Lady Nagant', 'Star and Stripe', 'Inko Midoriya',
    'Mitsuki Bakugo', 'Rei Todoroki', 'Fuyumi Todoroki', 'Ryukyu', 'Bubble Girl',
    'Mandalay', 'Pixie-Bob', 'Ragdoll', 'Burnin', 'Nana Shimura',
    'Nejire Hado', 'Momo Yaoyorozu', 'Ochaco Uraraka', 'Kyoka Jiro', 'Mina Ashido'
  ]],
  ['Dragon Ball', 'custom', 'Anime', '#f97316', 'Saiyans • Ki • Capsule Corp', [
    'Bulma Briefs', 'Android 18', 'Chi-Chi', 'Videl Satan', 'Caulifla',
    'Kale', 'Kefla', 'Vados', 'Mai', 'Towa', 'Cheelai', 'Launch', 'Gine', 'Chronoa'
  ]],
  ['Fairy Tail & Black Clover', 'custom', 'Anime', '#fb923c', 'Guilds • Grimoires • Magic', [
    'Erza Scarlet', 'Lucy Heartfilia', 'Mirajane Strauss', 'Juvia Lockser',
    'Cana Alberona', 'Levy McGarden', 'Brandish', 'Irene Belserion', 'Noelle Silva',
    'Vanessa Enoteca', 'Mereoleona Vermillion', 'Charlotte Roselei', 'Mimosa Vermillion', 'Nero Secre'
  ]],
  ['Classic & Modern Anime', 'custom', 'Anime', '#c084fc', 'Iconic Anime Universes', [
    'Yor Forger', 'Tatsumaki', 'Fubuki', 'Mizuki', 'Esdeath',
    'Akame', 'Leone', 'Mine', 'Zero Two', 'Asuna Yuuki',
    'Sinon', 'Alice Zuberg', 'Albedo', 'Shalltear Bloodfallen', 'Rem',
    'Ram', 'Emilia', 'Priscilla Barielle', 'Crusch Karsten', 'Frieren',
    'Fern', 'Serie', 'Ubel', 'Marin Kitagawa', 'Mai Sakurajima',
    'Kaguya Shinomiya', 'Chika Fujiwara', 'Ai Hayasaka', 'Ai Hoshino',
    'Kana Arima', 'Akane Kurokawa', 'Rias Gremory', 'Akeno Himejima', 'Xenovia Quarta',
    'Asia Argento', 'Mikasa Ackerman', 'Annie Leonhart', 'Historia Reiss',
    'Sasha Braus', 'Hange Zoe', 'Pieck Finger', 'Faye Valentine', 'Revy',
    'Balalaika', 'Roberta', 'Motoko Kusanagi', 'Misato Katsuragi', 'Asuka Langley',
    'Rei Ayanami', 'C.C.', 'Kallen Stadtfeld', 'Saber Artoria', 'Rin Tohsaka',
    'Sakura Matou', 'Ishtar', 'Medusa Rider', 'Jeanne d’Arc', 'Scathach',
    'Tamamo-no-Mae', 'Mash Kyrielight', 'Violet Evergarden', 'Kurumi Tokisaki', 'Tohka Yatogami',
    'Raphtalia', 'Malty Melromarc', 'Roxy Migurdia', 'Eris Boreas Greyrat', 'Sylphiette',
    'Ghislaine Dedoldia', 'Marcille Donato', 'Maomao', 'Chisato Nishikigi', 'Takina Inoue',
    'Lucy Kushinada', 'Rebecca Cyberpunk', 'Kiwi Cyberpunk', 'Satsuki Kiryuin', 'Ryuko Matoi',
    'Yoko Littner', 'Nia Teppelin', 'Winry Rockbell', 'Riza Hawkeye', 'Olivier Armstrong',
    'Lust', 'Izumi Curtis', 'Biscuit Krueger', 'Machi Komacine', 'Shizuku Murasaki',
    'Neferpitou', 'Pakunoda', 'Android 21', 'Hestia', 'Ais Wallenstein',
    'Freya', 'Ryu Lion', 'Haruhime', 'Nana Osaki', 'Yuno Gasai',
    'Rikka Takanashi', 'Holo', 'Chise Hatori', 'Vivy',
    'Lisa Lisa', 'Hermes Costello', 'Foo Fighters', 'Brunhilde', 'Aphrodite RoR',
    'Takao Azur Lane', 'Atago Azur Lane', 'Belfast Azur Lane', 'St. Louis Azur Lane',
    'Bremerton Azur Lane', 'Taihou Azur Lane', 'Enterprise Azur Lane', 'New Jersey Azur Lane'
  ]],

  // MUSIC & CELEBRITIES (worldId: 'custom')
  ['Pop, R&B & Hip-Hop Icons', 'custom', 'Music & Celebs', '#ec4899', 'Recording Studios • World Tours • Spotlight', [
    'Rihanna', 'Beyoncé', 'Ariana Grande', 'Taylor Swift', 'Cardi B',
    'Megan Thee Stallion', 'Doja Cat', 'SZA', 'Dua Lipa', 'Billie Eilish',
    'Sabrina Carpenter', 'Olivia Rodrigo', 'Karol G', 'Rosalía', 'Shakira',
    'Selena Gomez', 'Katy Perry', 'Lady Gaga', 'Miley Cyrus', 'Ice Spice',
    'Latto', 'GloRilla', 'Tyla', 'Camila Cabello', 'Kali Uchis',
    'Halsey', 'Lana Del Rey', 'Kehlani', 'Summer Walker', 'Jhené Aiko',
    'Chloe Bailey', 'Halle Bailey', 'Tinashe', 'Madison Beer', 'Tate McRae',
    'Charli XCX', 'Chappell Roan', 'Sexyy Red', 'Saweetie',
    'Coi Leray', 'City Girls JT', 'Yung Miami', 'Flo Milli', 'Normani',
    'Ciara', 'Alicia Keys', 'Mariah Carey', 'Kehlani Parrish', 'Nelly Furtado',
    'Gwen Stefani', 'Fergie', 'Avril Lavigne', 'Hayley Williams', 'Adele',
    'Demi Lovato', 'Bebe Rexha', 'Ava Max', 'Zara Larsson', 'Anne-Marie',
    'Ellie Goulding', 'Florence Welch', 'Grimes', 'FKA twigs', 'Kacey Musgraves',
    'Carrie Underwood', 'Dolly Parton', 'Shania Twain', 'Kylie Minogue', 'Jennifer Lopez',
    'Anitta', 'Natti Natasha', 'Young Miko', 'Maria Becerra', 'Tini',
    'Aitana', 'Bad Gyal', 'Thalía', 'Paulina Rubio', 'Gloria Trevi',
    'Sade', 'Aaliyah', 'Lauryn Hill', 'Erykah Badu', 'Missy Elliott',
    'Toni Braxton', 'Janet Jackson', 'Ashanti', 'Brandy', 'Monica',
    'Keyshia Cole', 'Kelis', 'Tems', 'Ayra Starr', 'Shenseea',
    'Jorja Smith', 'Victoria Monét', 'Coco Jones', 'Doechii', 'BIA',
    'Rubi Rose', 'Kash Doll', 'Tori Kelly', 'JoJo', 'Keri Hilson',
    'Cassie Ventura', 'Mýa', 'Amerie', 'Fantasia', 'Tamia',
    'Snoh Aalegra', 'Sabrina Claudio', 'Paloma Mami', 'Nathy Peluso', 'Emilia Mernes',
    'Nicki Nicole', 'Cazzu', 'Danna Paola', 'Belinda', 'Kenia OS',
    'Ivy Queen', 'Tokischa', 'Ado', 'LiSA',
    'Yoasobi Ikura', 'Utada Hikaru', 'Kyary Pamyu Pamyu', 'Aimer'
  ]],
  ['Cinema, TV & Fashion Stars', 'custom', 'Music & Celebs', '#f43f5e', 'Hollywood • Red Carpets • Backstage', [
    'Zendaya', 'Jenna Ortega', 'Sydney Sweeney', 'Margot Robbie', 'Scarlett Johansson',
    'Elizabeth Olsen', 'Florence Pugh', 'Anya Taylor-Joy', 'Ana de Armas', 'Gal Gadot',
    'Anne Hathaway', 'Emma Stone', 'Emma Watson', 'Natalie Portman', 'Angelina Jolie',
    'Salma Hayek', 'Sofia Vergara', 'Penélope Cruz', 'Monica Bellucci', 'Charlize Theron',
    'Nicole Kidman', 'Jennifer Aniston', 'Courteney Cox', 'Sandra Bullock', 'Halle Berry',
    'Zoe Saldana', 'Lupita Nyong’o', 'Keke Palmer', 'Janelle Monáe', 'Tessa Thompson',
    'Hailee Steinfeld', 'Millie Bobby Brown', 'Maya Hawke', 'Lily-Rose Depp',
    'Bella Hadid', 'Gigi Hadid', 'Kendall Jenner', 'Kylie Jenner', 'Kim Kardashian',
    'Khloé Kardashian', 'Kourtney Kardashian', 'Adriana Lima', 'Irina Shayk', 'Gisele Bündchen',
    'Naomi Campbell', 'Cara Delevingne', 'Rihanna Fenty', 'Phoebe Tonkin', 'Nina Dobrev',
    'Blake Lively', 'Leighton Meester', 'Rachel McAdams', 'Amanda Seyfried', 'Megan Fox',
    'Jessica Alba', 'Eva Mendes', 'Eiza González', 'Melissa Barrera', 'Xochitl Gomez',
    'Isabela Merced', 'Rachel Zegler', 'Elle Fanning', 'Dakota Fanning', 'Saoirse Ronan',
    'Emilia Clarke', 'Sophie Turner', 'Maisie Williams', 'Lena Headey', 'Gwendoline Christie',
    'Rebecca Ferguson', 'Jessica Chastain', 'Amy Adams', 'Emily Blunt', 'Keira Knightley',
    'Daisy Ridley', 'Karen Gillan', 'Pom Klementieff', 'Brie Larson', 'Evangeline Lilly'
  ]],

  // GAMING (worldId: 'custom')
  ['Gaming Icons', 'custom', 'Gaming', '#38bdf8', 'Arcades • Boss Arenas • RPG Realms', [
    'Lady Dimitrescu', 'Ada Wong', 'Jill Valentine', 'Claire Redfield', 'Rebecca Chambers',
    'Tifa Lockhart', 'Aerith Gainsborough', 'Yuffie Kisaragi', 'Lightning Farron', 'Yuna',
    '2B', 'A2', 'Commander White', 'Bayonetta', 'Jeanne Umbra',
    'Samus Aran', 'Princess Zelda', 'Midna', 'Urbosa', 'Rosalina',
    'Princess Peach', 'Daisy', 'Pauline', 'Chun-Li', 'Cammy White',
    'Juri Han', 'Sakura Kasugano', 'Mai Shiranui', 'Kula Diamond', 'Angel KOF',
    'Kasumi DOA', 'Ayane', 'Morrigan Aensland', 'Felicia Darkstalkers', 'Kitana',
    'Mileena', 'Jade MK', 'Sonya Blade', 'Sindel', 'Lara Croft',
    'Aloy', 'Ellie Williams', 'Triss Merigold', 'Yennefer of Vengerberg', 'Ciri',
    'Shadowheart', 'Karlach', 'Lae’zel', 'Minthara', 'Malenia',
    'Ranni the Witch', 'Melina Elden Ring', 'Marika', 'Lady Maria', 'Plain Doll',
    'Fire Keeper', 'Ahri', 'Lux', 'Jinx', 'Vi',
    'Caitlyn Kiramman', 'Mel Medarda', 'Evelynn', 'Miss Fortune', 'Akali',
    'Kai’Sa', 'Irelia', 'Katarina', 'Morgana', 'Seraphine',
    'Widowmaker', 'Mercy', 'Kiriko', 'D.Va', 'Tracer',
    'Ashe Overwatch', 'Sombra', 'Brigitte', 'Pharah', 'Symmetra',
    'Juno Overwatch', 'Viper Valorant', 'Jett', 'Sage', 'Reyna',
    'Killjoy', 'Fade', 'Raze', 'Neon', 'Clove',
    'Raiden Shogun', 'Yae Miko', 'Hu Tao', 'Ganyu', 'Keqing',
    'Arlecchino', 'Furina', 'Navia', 'Clorinde', 'Shenhe',
    'Eula', 'Jean Gunnhildr', 'Lisa Minci', 'Beidou', 'Ningguang',
    'Yelan', 'Rosaria', 'Xianyun', 'Dehya', 'Candace Genshin',
    'Kafka Honkai', 'Black Swan', 'Acheron', 'Jingliu', 'Himeko',
    'Jade Honkai', 'Natasha Honkai', 'Feixiao', 'Lingsha',
    'March 7th', 'Bronya Rand', 'Seele', 'Ruan Mei', 'Firefly',
    'Ellen Joe', 'Zhu Yuan', 'Jane Doe ZZZ', 'Nicole Demara', 'Miyabi',
    'Tsukishiro Yanagi', 'Grace Howard', 'Rina ZZZ', 'Astra Yao', 'Evelyn Chevalier', 'Burnice White', 'Caesar King',
    'Scarlet FF7', 'Jessie Rasberry', 'Lulu FFX', 'Samira', 'Camille', 'Ana Amari', 'Moira Overwatch',
    'Kyoko Kirigiri', 'Junko Enoshima', 'Miu Iruma', 'Maki Harukawa', 'Kaede Akamatsu',
    'Makoto Niijima', 'Ann Takamaki', 'Futaba Sakura', 'Haru Okumura', 'Takemi Tae',
    'Kawakami Sadayo', 'Mitsuru Kirijo', 'Aigis', 'Yukari Takeba', 'Cortana',
    'Chell', 'GLaDOS', 'Monika DDLC', 'Rouge the Bat', 'Blaze the Cat',
    'Pyra', 'Mythra', 'Palutena', 'Byleth', 'Edelgard',
    'Dorothea', 'Camilla', 'Lucina', 'Corrin', 'Lyn',
    'Shantae', 'Madeline Celeste', 'Hornet Hollow Knight'
  ]],

  // COMICS, MOVIES, ANIMATION & MYTH (worldId: 'custom')
  ['Comics, Movies & Animation', 'custom', 'Comics & Movies', '#f59e0b', 'Multiverse • Gotham • Superheroes • Animated', [
    'Wonder Woman', 'Catwoman', 'Harley Quinn', 'Poison Ivy', 'Batgirl',
    'Supergirl', 'Power Girl', 'Zatanna', 'Black Canary', 'Starfire',
    'Raven', 'Terra', 'Talia al Ghul', 'Lois Lane', 'Mera',
    'Black Widow', 'Scarlet Witch', 'Jean Grey', 'Storm', 'Rogue',
    'Emma Frost', 'Psylocke', 'Magik', 'X-23', 'Mystique',
    'Mary Jane Watson', 'Gwen Stacy', 'Black Cat', 'Silk', 'Jessica Drew',
    'She-Hulk', 'Captain Marvel', 'Gamora', 'Nebula', 'Mantis',
    'Hela', 'Valkyrie', 'Susan Storm', 'Ms. Marvel', 'America Chavez',
    'Shego', 'Kim Possible', 'Daphne Blake', 'Velma Dinkley', 'Hex Girl Thorn',
    'Helen Parr Elastigirl', 'Mirage', 'Jessica Rabbit', 'Esmeralda', 'Megara',
    'Kida Nedakh', 'Chel El Dorado', 'Mulan', 'Tiana', 'Elsa',
    'Anna', 'Rapunzel', 'Moana', 'Nani Pelekai',
    'Aunt Cass', 'GoGo Tomago', 'Honey Lemon', 'Mavis Dracula', 'Eris Sinbad',
    'Astrid Hofferson', 'Charmcaster', 'Marceline', 'Princess Bubblegum',
    'Flame Princess', 'Pearl Steven Universe', 'Garnet', 'Amethyst', 'Rose Quartz',
    'Lapis Lazuli', 'Peridot', 'Katara', 'Toph Beifong', 'Azula',
    'Ty Lee', 'Mai Avatar', 'Suki', 'Korra', 'Asami Sato',
    'Lin Beifong', 'Kuvira', 'Princess Peach Mario', 'Rosalina Mario', 'Vi Arcane',
    'Charlie Morningstar', 'Vaggie', 'Carmilla Carmine', 'Velvette', 'Rosie Hazbin',
    'Lute', 'Sera', 'Lilith Morningstar', 'Loona Helluva', 'Millie',
    'Verosika Mayday', 'Stella Goetia', 'Beelzebub Queen', 'Uzi Doorman',
    'V Murder Drones', 'J Murder Drones', 'Pomni', 'Ragatha', 'Gangle'
  ]],
  ['Mythology & Legends', 'custom', 'Myth & Legends', '#14b8a6', 'Mythic Queens • Legends • History', [
    'Athena', 'Aphrodite', 'Artemis', 'Hera', 'Persephone',
    'Medusa', 'Circe', 'Freya Norse', 'Valkyrie Brynhildr', 'Amaterasu',
    'Izanami', 'Kitsune Tamamo', 'Cleopatra', 'Joan of Arc', 'Morgan le Fay',
    'Guinevere'
  ]]
];

const ICONIC_CHARACTERS_CATALOG = [
  ['Jujutsu Kaisen', 'custom', 'Anime', '#8b5cf6', 'Icon', 'Cursed Energy • Domain Expansion', [
    'Satoru Gojo', 'Ryomen Sukuna', 'Suguru Geto', 'Toji Fushiguro', 'Yuta Okkotsu', 'Kento Nanami', 'Megumi Fushiguro', 'Yuji Itadori'
  ]],
  ['Naruto', 'naruto', 'Anime', '#f59e0b', 'Icon', 'Hidden Leaf • Shinobi Legend', [
    'Naruto Uzumaki', 'Sasuke Uchiha', 'Kakashi Hatake', 'Itachi Uchiha', 'Minato Namikaze', 'Madara Uchiha', 'Pain Nagato', 'Gaara'
  ]],
  ['One Piece', 'one-piece', 'Anime', '#38bdf8', 'Icon', 'Grand Line • Pirates & Emperors', [
    'Monkey D. Luffy', 'Roronoa Zoro', 'Sanji', 'Shanks', 'Portgas D. Ace', 'Trafalgar Law', 'Dracule Mihawk', 'Sabo'
  ]],
  ['Bleach', 'bleach', 'Anime', '#a855f7', 'Icon', 'Soul Society • Zanpakuto • Bankai', [
    'Ichigo Kurosaki', 'Sosuke Aizen', 'Kenpachi Zaraki', 'Byakuya Kuchiki', 'Ulquiorra Cifer', 'Grimmjow Jaegerjaquez', 'Kisuke Urahara', 'Toshiro Hitsugaya'
  ]],
  ['Demon Slayer', 'demon-slayer', 'Anime', '#10b981', 'Icon', 'Taisho Era • Hashira & Kizuki', [
    'Tanjiro Kamado', 'Giyu Tomioka', 'Kyojuro Rengoku', 'Sanemi Shinazugawa', 'Tengen Uzui', 'Muzan Kibutsuji', 'Kokushibo', 'Akaza'
  ]],
  ['Dandadan', 'dandadan', 'Anime', '#f43f5e', 'Icon', 'Occult • Yokai • Empty Space', [
    'Okarun', 'Jiji Enjoji'
  ]],
  ['Hip-Hop & R&B Legends', 'custom', 'Music & Celebs', '#ec4899', 'Artist', 'Studio Sessions • World Tours', [
    'Travis Scott', 'Future', 'Kendrick Lamar', 'Playboi Carti', '21 Savage', 'The Weeknd', 'Frank Ocean', 'Bad Bunny', 'Drake', 'A$AP Rocky', 'Lil Uzi Vert', 'Don Toliver', 'Metro Boomin', 'Gunna', 'Young Thug'
  ]],
  ['Gaming & Multiverse Icons', 'custom', 'Gaming', '#38bdf8', 'Icon', 'Action • RPG • Multiverse', [
    'Dante Sparda', 'Vergil Sparda', 'Leon S. Kennedy', 'Kratos', 'Geralt of Rivia', 'Cloud Strife', 'Sephiroth', 'Batman', 'Spider-Man', 'Deadpool', 'Wolverine', 'Darth Vader'
  ]]
];

function buildMotherCatalog() {
  const seen = new Set();
  const list = [];
  const BUNDLED_DEFAULT_AVATARS = {
    'momo ayase': 'assets/mothers/momo-ayase.jpg'
  };

  const pushEntry = (entry) => {
    const key = entry.name.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    const id = 'mom_' + key.replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    list.push({ id, ...entry });
  };

  for (const f of FEATURED_MOTHERS) {
    pushEntry({
      name: f.name,
      searchName: f.searchName || f.name,
      defaultAvatar: f.defaultAvatar || '',
      role: f.role || 'Character',
      title: f.customTitle || f.name,
      universe: f.universe,
      worldId: f.worldId,
      category: f.category,
      accent: f.accent,
      vibe: f.vibe,
      situation: f.situation
    });
  }

  for (const [universe, worldId, category, accent, vibe, names] of SERIES_CATALOG) {
    for (const rawName of names) {
      const cleanName = String(rawName).trim();
      if (!cleanName) continue;
      pushEntry({
        name: cleanName,
        searchName: cleanName,
        defaultAvatar: BUNDLED_DEFAULT_AVATARS[cleanName.toLowerCase()] || '',
        role: 'Character',
        title: cleanName,
        universe,
        worldId,
        category,
        accent,
        vibe: `${universe} · ${vibe}`,
        situation: `You cross paths with ${cleanName} inside the ${universe} world during a quiet, charged moment. They turn their full attention toward you, curious what you are going to say or do next.`
      });
    }
  }

  for (const [universe, worldId, category, accent, role, vibe, names] of ICONIC_CHARACTERS_CATALOG) {
    for (const rawName of names) {
      const cleanName = String(rawName).trim();
      if (!cleanName) continue;
      pushEntry({
        name: cleanName,
        searchName: cleanName,
        role,
        title: cleanName,
        universe,
        worldId,
        category,
        accent,
        vibe: `${universe} · ${vibe}`,
        situation: `You cross paths with ${cleanName} (${universe}) at a pivotal moment where tension, reputation, and unspoken motives collide.`
      });
    }
  }

  return list;
}

const MOTHERS = buildMotherCatalog();

module.exports = { MOTHERS };
