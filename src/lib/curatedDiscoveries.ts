import type { UiLang } from './i18n';

export interface CuratedDiscovery {
  id: string;
  familyId: string;
  name: string;
  title: Record<UiLang, string>;
  region: Record<UiLang, string>;
  fact: Record<UiLang, string>;
}

export const CURATED_DISCOVERIES: CuratedDiscovery[] = [
  {
    id: 'cusc1236',
    familyId: 'quec1387',
    name: 'Cusco Quechua',
    title: {
      en: 'Cusco Quechua',
      es: 'Quechua cusqueño',
      ru: 'Кечуа куско',
    },
    region: {
      en: 'Peru · Andes',
      es: 'Perú · Andes',
      ru: 'Перу · Анды',
    },
    fact: {
      en: 'Direct heir of the imperial Inca language, still thriving in Andean communities across southern Peru.',
      es: 'Heredero directo de la lengua imperial de los incas, aún vivo en comunidades andinas del sur del Perú.',
      ru: 'Прямой наследник имперского языка инков, который до сих пор живёт в андских общинах на юге Перу.',
    },
  },
  {
    id: 'stan1288',
    familyId: 'indo1319',
    name: 'Spanish',
    title: {
      en: 'Spanish',
      es: 'Español',
      ru: 'Испанский',
    },
    region: {
      en: 'Eurasia · Americas',
      es: 'Eurasia · América',
      ru: 'Евразия · Америка',
    },
    fact: {
      en: 'A Romance branch of a vast family that shares deep roots with languages as distant as Hindi and Russian.',
      es: 'Pertenece a la rama romance de una gran familia que comparte raíz con lenguas tan lejanas como el hindi o el ruso.',
      ru: 'Романская ветвь огромной семьи, делящая глубокие корни с такими далёкими языками, как хинди и русский.',
    },
  },
  {
    id: 'russ1263',
    familyId: 'indo1319',
    name: 'Russian',
    title: {
      en: 'Russian',
      es: 'Ruso',
      ru: 'Русский',
    },
    region: {
      en: 'Eurasia · Eastern Europe',
      es: 'Eurasia · Europa Oriental',
      ru: 'Евразия · Восточная Европа',
    },
    fact: {
      en: 'The largest Slavic language, tracing back through Balto-Slavic to the same Indo-European trunk as Spanish, English, and Persian.',
      es: 'La mayor lengua eslava; conecta a través de la rama baltoeslava con el mismo tronco indoeuropeo que el español, el inglés y el persa.',
      ru: 'Крупнейший славянский язык: через балто-славянскую ветвь он восходит к тому же индоевропейскому стволу, что испанский, английский и фарси.',
    },
  },
  {
    id: 'kett1243',
    familyId: 'yeni1252',
    name: 'Ket',
    title: {
      en: 'Ket',
      es: 'Ket',
      ru: 'Кетский',
    },
    region: {
      en: 'Siberia · Yenisei River',
      es: 'Siberia · Río Yeniséi',
      ru: 'Сибирь · Река Енисей',
    },
    fact: {
      en: 'The last surviving member of the Yeniseian family in central Siberia, famous for its complex tonal system and verb morphology.',
      es: 'Última lengua viva de la familia yenisea en Siberia central, célebre por sus tonos y su compleja morfología verbal.',
      ru: 'Последний живой представитель енисейской семьи в Центральной Сибири, знаменитый тоновой системой и сложнейшей глагольной морфологией.',
    },
  },
  {
    id: 'basq1248',
    familyId: 'basq1248',
    name: 'Basque',
    title: {
      en: 'Basque',
      es: 'Euskera',
      ru: 'Баскский',
    },
    region: {
      en: 'Europe · Pyrenees',
      es: 'Europa · Pirineos',
      ru: 'Европа · Пиренеи',
    },
    fact: {
      en: 'Western Europe’s sole surviving language isolate, with no proven relatives anywhere on Earth.',
      es: 'Es la única lengua aislada viva de Europa occidental: no tiene parentesco demostrado con ningún otro idioma del planeta.',
      ru: 'Единственный сохранившийся язык-изолят Западной Европы: доказанных родственников у него нет нигде в мире.',
    },
  },
  {
    id: 'hawa1245',
    familyId: 'aust1307',
    name: 'Hawaiian',
    title: {
      en: 'Hawaiian',
      es: 'Hawaiano',
      ru: 'Гавайский',
    },
    region: {
      en: 'Papunesia · Hawaii',
      es: 'Papunesia · Hawái',
      ru: 'Папунезия · Гавайи',
    },
    fact: {
      en: 'Born from centuries of Polynesian ocean voyaging, building its entire sound system from just thirteen phonemes.',
      es: 'Nació de siglos de navegación oceánica polinesia y construye todo su universo sonoro con apenas trece fonemas.',
      ru: 'Рождённый веками полинезийских морских плаваний, он строит всю звуковую систему всего на тринадцати фонемах.',
    },
  },
  {
    id: 'plat1254',
    familyId: 'aust1307',
    name: 'Plateau Malagasy',
    title: {
      en: 'Plateau Malagasy',
      es: 'Malgache',
      ru: 'Малагасийский',
    },
    region: {
      en: 'Madagascar',
      es: 'Madagascar',
      ru: 'Мадагаскар',
    },
    fact: {
      en: 'Though spoken off Africa’s coast, it is a close cousin of languages in Borneo and Hawaii after an epic Indian Ocean voyage.',
      es: 'Aunque se habla frente a África, es prima hermana de las lenguas de Borneo y Hawái tras una travesía épica por el océano Índico.',
      ru: 'Хотя на нём говорят у берегов Африки, он близкий родственник языков Борнео и Гавайев после великого плавания через Индийский океан.',
    },
  },
  {
    id: 'pira1253',
    familyId: 'pira1253',
    name: 'Pirahã',
    title: {
      en: 'Pirahã',
      es: 'Pirahã',
      ru: 'Пираха',
    },
    region: {
      en: 'Brazil · Amazon',
      es: 'Brasil · Amazonas',
      ru: 'Бразилия · Амазония',
    },
    fact: {
      en: 'An isolate of the Maici River famous in linguistics for its whistled speech and lack of exact number words.',
      es: 'Aislada del río Maici, fascina a la lingüística por sus tonos silbados y la ausencia de palabras exactas para números.',
      ru: 'Язык-изолят с реки Майси, прославившийся в лингвистике свистящей речью и отсутствием точных числительных.',
    },
  },
  {
    id: 'ship1254',
    familyId: 'pano1259',
    name: 'Shipibo-Conibo',
    title: {
      en: 'Shipibo-Conibo',
      es: 'Shipibo-konibo',
      ru: 'Шипибо-конибо',
    },
    region: {
      en: 'Peru · Ucayali',
      es: 'Perú · Ucayali',
      ru: 'Перу · Укаяли',
    },
    fact: {
      en: 'One of Peru’s major Amazonian languages, celebrated for the sung geometry of its traditional kené designs.',
      es: 'Una de las grandes lenguas amazónicas del Perú, célebre por la geometría cantada de sus diseños kené.',
      ru: 'Один из крупнейших амазонских языков Перу, известный традиционной «поющей» геометрией орнаментов кене.',
    },
  },
  {
    id: 'asha1243',
    familyId: 'araw1281',
    name: 'Asháninka',
    title: {
      en: 'Asháninka',
      es: 'Asháninka',
      ru: 'Ашанинка',
    },
    region: {
      en: 'Peru · Central Forest',
      es: 'Perú · Selva Central',
      ru: 'Перу · Центральная сельва',
    },
    fact: {
      en: 'The largest Arawakan language in the Peruvian Amazon, related to languages across the Caribbean and South America.',
      es: 'Es la lengua arahuaca con más hablantes de la Amazonía peruana, emparentada con idiomas del Caribe y los Andes orientales.',
      ru: 'Самый крупный аравакский язык перуанской Амазонии, родственный языкам Карибского бассейна и Южной Америки.',
    },
  },
  {
    id: 'cent2142',
    familyId: 'ayma1253',
    name: 'Central Aymara',
    title: {
      en: 'Central Aymara',
      es: 'Aimara central',
      ru: 'Центральный аймара',
    },
    region: {
      en: 'Peru · Bolivia',
      es: 'Perú · Bolivia',
      ru: 'Перу · Боливия',
    },
    fact: {
      en: 'In its view of time, the past lies in front of your eyes because it is known, while the future stays behind you.',
      es: 'En su visión del tiempo, el pasado está delante de los ojos porque ya se conoce y el futuro permanece detrás.',
      ru: 'В картине мира аймара прошлое находится перед глазами, потому что оно известно, а будущее скрыто за спиной.',
    },
  },
  {
    id: 'para1311',
    familyId: 'tupi1275',
    name: 'Paraguayan Guaraní',
    title: {
      en: 'Paraguayan Guaraní',
      es: 'Guaraní paraguayo',
      ru: 'Парагвайский гуарани',
    },
    region: {
      en: 'South America · Paraguay',
      es: 'Sudamérica · Paraguay',
      ru: 'Южная Америка · Парагвай',
    },
    fact: {
      en: 'The only Indigenous language in the Americas holding official status and spoken by most of its nation’s population.',
      es: 'Es la única lengua indígena de América que es idioma oficial y hablado por la mayoría de la población de su país.',
      ru: 'Единственный коренной язык Америки с государственным статусом, на котором говорит большинство населения страны.',
    },
  },
  {
    id: 'mapu1245',
    familyId: 'arau1255',
    name: 'Mapudungun',
    title: {
      en: 'Mapudungun',
      es: 'Mapudungun',
      ru: 'Мапудунгун',
    },
    region: {
      en: 'Chile · Argentina',
      es: 'Chile · Argentina',
      ru: 'Чили · Аргентина',
    },
    fact: {
      en: 'Its name literally means “language of the earth,” anchoring the Araucanian family in the far south of the Americas.',
      es: 'Su nombre significa literalmente «la lengua de la tierra» y lidera la pequeña familia araucana en el extremo sur.',
      ru: 'Его название буквально означает «язык земли» — он возглавляет арауканскую семью на крайнем юге Америки.',
    },
  },
  {
    id: 'clas1250',
    familyId: 'utoa1244',
    name: 'Classical Nahuatl',
    title: {
      en: 'Classical Nahuatl',
      es: 'Náhuatl clásico',
      ru: 'Классический науатль',
    },
    region: {
      en: 'Mesoamerica · Mexico',
      es: 'Mesoamérica · México',
      ru: 'Мезоамерика · Мексика',
    },
    fact: {
      en: 'Language of the Aztec Empire, giving the world everyday words like chocolate, tomato, avocado, and coyote.',
      es: 'Lengua del antiguo imperio mexica; nos regaló palabras cotidianas como chocolate, tomate, aguacate y coyote.',
      ru: 'Язык империи ацтеков, подаривший миру привычные слова «шоколад», «томат», «авокадо» и «койот».',
    },
  },
  {
    id: 'yuca1254',
    familyId: 'maya1287',
    name: 'Yucatec Maya',
    title: {
      en: 'Yucatec Maya',
      es: 'Maya yucateco',
      ru: 'Юкатекский майя',
    },
    region: {
      en: 'Mexico · Belize',
      es: 'México · Belice',
      ru: 'Мексика · Белиз',
    },
    fact: {
      en: 'Direct descendant of a civilization that invented the only full logo-syllabic writing system in the pre-Columbian Americas.',
      es: 'Heredera directa de una civilización que desarrolló el único sistema de escritura completamente logo-silábico de América.',
      ru: 'Прямой потомок языка цивилизации, создавшей единственную полную лого-силлабическую письменность доколумбовой Америки.',
    },
  },
  {
    id: 'nucl1643',
    familyId: 'japo1237',
    name: 'Japanese',
    title: {
      en: 'Japanese',
      es: 'Japonés',
      ru: 'Японский',
    },
    region: {
      en: 'Eurasia · Japan',
      es: 'Eurasia · Japón',
      ru: 'Евразия · Япония',
    },
    fact: {
      en: 'Not related to Chinese despite borrowing its script: together with the Ryukyuan languages it forms its own Japonic family.',
      es: 'No es pariente del chino aunque adopte sus caracteres: forma junto a las lenguas ryukyuenses su propia familia japónica.',
      ru: 'Не родственник китайскому, несмотря на заимствованные иероглифы: вместе с рюкюскими языками образует японо-рюкюскую семью.',
    },
  },
  {
    id: 'swah1253',
    familyId: 'atla1278',
    name: 'Swahili',
    title: {
      en: 'Swahili',
      es: 'Suajili',
      ru: 'Суахили',
    },
    region: {
      en: 'East Africa',
      es: 'África Oriental',
      ru: 'Восточная Африка',
    },
    fact: {
      en: 'A Bantu language of the Indian Ocean coast serving as a cultural bridge for tens of millions across East Africa.',
      es: 'Lengua bantú del océano Índico que funciona como puente cultural entre decenas de millones de hablantes en África.',
      ru: 'Язык банту с побережья Индийского океана, служащий культурным мостом для десятков миллионов жителей Восточной Африки.',
    },
  },
  {
    id: 'xhos1239',
    familyId: 'atla1278',
    name: 'Xhosa',
    title: {
      en: 'Xhosa',
      es: 'Xhosa',
      ru: 'Коса',
    },
    region: {
      en: 'South Africa',
      es: 'Sudáfrica',
      ru: 'Южная Африка',
    },
    fact: {
      en: 'Renowned for three series of click consonants adopted through centuries of contact with Khoisan-speaking neighbors.',
      es: 'Famosa por incorporar tres tipos de consonantes de clic heredadas por contacto secular con pueblos joisán.',
      ru: 'Знаменит тремя рядами щёлкающих согласных, усвоенных за века контактов с койсанскими соседями.',
    },
  },
  {
    id: 'nucl1302',
    familyId: 'kart1248',
    name: 'Georgian',
    title: {
      en: 'Georgian',
      es: 'Georgiano',
      ru: 'Грузинский',
    },
    region: {
      en: 'Caucasus · Georgia',
      es: 'Cáucaso · Georgia',
      ru: 'Кавказ · Грузия',
    },
    fact: {
      en: 'Written in one of the world’s few unique native alphabets, leading the ancient Kartvelian family of the Caucasus.',
      es: 'Conserva uno de los catorce alfabetos propios del mundo y encabeza la milenaria familia kartveliana del Cáucaso.',
      ru: 'Обладает одним из немногих самобытных алфавитов мира и возглавляет древнюю картвельскую семью Кавказа.',
    },
  },
  {
    id: 'nava1243',
    familyId: 'atha1245',
    name: 'Navajo',
    title: {
      en: 'Navajo',
      es: 'Navajo',
      ru: 'Навахо',
    },
    region: {
      en: 'North America',
      es: 'Norteamérica',
      ru: 'Северная Америка',
    },
    fact: {
      en: 'Its remarkable tonal and verbal complexity enabled World War II Code Talkers to build an unbreakable spoken code.',
      es: 'Su extraordinaria complejidad tonal y verbal permitió a los «code talkers» crear un código indescifrable en el siglo XX.',
      ru: 'Его сложная тоновая и глагольная система позволила радистам-шифровальщикам создать нераскрытый голосовой код в XX веке.',
    },
  },
  {
    id: 'finn1318',
    familyId: 'ural1272',
    name: 'Finnish',
    title: {
      en: 'Finnish',
      es: 'Finés',
      ru: 'Финский',
    },
    region: {
      en: 'Eurasia · Finland',
      es: 'Eurasia · Finlandia',
      ru: 'Евразия · Финляндия',
    },
    fact: {
      en: 'Despite being spoken in northern Europe, it is unrelated to Swedish or Spanish: it belongs to the Uralic family.',
      es: 'Pese a hablarse en pleno norte de Europa, no tiene parentesco con el sueco ni el español: pertenece al árbol urálico.',
      ru: 'Несмотря на распространение на севере Европы, он не родственник шведскому или русскому: это ветвь уральской семьи.',
    },
  },
  {
    id: 'sume1241',
    familyId: 'sume1241',
    name: 'Sumerian',
    title: {
      en: 'Sumerian',
      es: 'Sumerio',
      ru: 'Шумерский',
    },
    region: {
      en: 'Ancient Mesopotamia',
      es: 'Mesopotamia antigua',
      ru: 'Древняя Месопотамия',
    },
    fact: {
      en: 'Humanity’s earliest documented written language — and an enduring isolate with no known descendants.',
      es: 'Es la lengua escrita más antigua documentada de la humanidad y un enigma aislado sin descendientes conocidos.',
      ru: 'Древнейший засвидетельствованный письменный язык человечества — и загадочный изолят без известных потомков.',
    },
  },
  {
    id: 'icel1247',
    familyId: 'indo1319',
    name: 'Icelandic',
    title: {
      en: 'Icelandic',
      es: 'Islandés',
      ru: 'Исландский',
    },
    region: {
      en: 'Eurasia · Iceland',
      es: 'Eurasia · Islandia',
      ru: 'Евразия · Исландия',
    },
    fact: {
      en: 'Thanks to island isolation, modern Icelanders can still read medieval sagas written nearly a thousand years ago.',
      es: 'Gracias a su aislamiento insular, los islandeses aún pueden leer sagas medievales escritas hace casi mil años.',
      ru: 'Благодаря островной изоляции современные исландцы до сих пор читают средневековые саги почти тысячелетней давности.',
    },
  },
  {
    id: 'mand1415',
    familyId: 'sino1245',
    name: 'Mandarin Chinese',
    title: {
      en: 'Mandarin Chinese',
      es: 'Chino mandarín',
      ru: 'Китайский (путунхуа)',
    },
    region: {
      en: 'Eurasia · China',
      es: 'Eurasia · China',
      ru: 'Евразия · Китай',
    },
    fact: {
      en: 'Part of the vast Sino-Tibetan family, distinguishing entire meanings through the melody of four syllable tones.',
      es: 'Parte de la gran familia sino-tibetana, distingue significados enteros mediante la melodía de cuatro tonos silábicos.',
      ru: 'Часть огромной сино-тибетской семьи: различает значения слов с помощью мелодии четырёх слоговых тонов.',
    },
  },
];
