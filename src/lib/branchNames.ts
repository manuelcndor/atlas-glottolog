/**
 * Spanish and Russian names for branches, and Spanish ones for languages called after a town, most of which Glottolog only names in English.
 *
 * Many of those names are a well-known group plus a direction ("Western Romance", "East Slavic"),
 * so they are translated piece by piece. A name with any unknown piece is left as it is: a
 * half-translated name would be worse than the original.
 */

interface Group {
  /** Feminine plural, to follow "Lenguas" */
  es: string;
  /** Plural, to go before "языки" */
  ru?: string;
  /** Names Russian does not inflect: "Языки науатль" */
  ruNoun?: string;
}

const GROUPS: Record<string, Group> = {
  'Indo-European': { es: 'indoeuropeas', ru: 'индоевропейские' },
  Romance: { es: 'romances', ru: 'романские' },
  'Ibero-Romance': { es: 'iberorromances', ru: 'иберо-романские' },
  Germanic: { es: 'germánicas', ru: 'германские' },
  'North Sea Germanic': { es: 'germánicas del mar del Norte', ru: 'североморские германские' },
  'Anglo-Frisian': { es: 'anglofrisias', ru: 'англо-фризские' },
  Anglic: { es: 'ánglicas', ru: 'английские' },
  Franconian: { es: 'francónicas', ru: 'франкские' },
  Scandinavian: { es: 'escandinavas', ru: 'скандинавские' },
  'Icelandic-Faroese': { es: 'islando-feroesas', ru: 'исландско-фарерские' },
  Slavic: { es: 'eslavas', ru: 'славянские' },
  Lechitic: { es: 'lequíticas', ru: 'лехитские' },
  'Polish-Silesian': { es: 'polaco-silesianas', ru: 'польско-силезские' },
  'Czech-Slovak': { es: 'checo-eslovacas', ru: 'чешско-словацкие' },
  'Ukrainian-Rusyn': { es: 'ucraniano-rusinas', ru: 'украинско-русинские' },
  'Macedo-Bulgarian': { es: 'macedonio-búlgaras', ru: 'македонско-болгарские' },
  Baltic: { es: 'bálticas', ru: 'балтийские' },
  Celtic: { es: 'celtas', ru: 'кельтские' },
  Brythonic: { es: 'britónicas', ru: 'бриттские' },
  Goidelic: { es: 'goidélicas', ru: 'гойдельские' },
  Occitanic: { es: 'occitanas', ru: 'окситанские' },
  Romanian: { es: 'rumanas', ru: 'румынские' },
  'Italo-Dalmatian': { es: 'italodálmatas', ru: 'итало-далматские' },
  'Gallo-Rhaetian': { es: 'galorréticas', ru: 'галло-ретийские' },
  'Graeco-Phrygian': { es: 'grecofrigias', ru: 'греко-фригийские' },
  Greek: { es: 'griegas', ru: 'греческие' },
  Armenic: { es: 'armenias', ru: 'армянские' },
  Armenian: { es: 'armenias', ru: 'армянские' },
  Iranian: { es: 'iranias', ru: 'иранские' },
  'Iranian-Nuristani': { es: 'iranio-nuristanias', ru: 'ирано-нуристанские' },
  Persian: { es: 'persas', ru: 'персидские' },
  'Indo-Aryan': { es: 'indoarias', ru: 'индоарийские' },
  Dardic: { es: 'dárdicas', ru: 'дардские' },
  Hindi: { es: 'hindi' },
  Marathi: { es: 'maratíes', ruNoun: 'маратхи' },
  Romani: { es: 'romaníes', ru: 'цыганские' },
  Finnic: { es: 'fínicas', ru: 'финские' },
  Saamic: { es: 'sami', ru: 'саамские' },
  Samoyedic: { es: 'samoyedas', ru: 'самодийские' },
  Hungaric: { es: 'húngaras', ru: 'венгерские' },
  Turkic: { es: 'túrquicas', ru: 'тюркские' },
  Oghuz: { es: 'oguz', ru: 'огузские' },
  Kipchak: { es: 'kipchak', ru: 'кыпчакские' },
  Mongolic: { es: 'mongólicas', ru: 'монгольские' },
  Tungusic: { es: 'tungúsicas', ru: 'тунгусо-маньчжурские' },
  Yeniseian: { es: 'yeniseas', ru: 'енисейские' },
  Nakh: { es: 'naj', ru: 'нахские' },
  Daghestanian: { es: 'daguestanas', ru: 'дагестанские' },
  'Chechen-Ingush': { es: 'checheno-ingusas', ru: 'чечено-ингушские' },
  'Georgian-Zan': { es: 'georgiano-zan', ru: 'грузино-занские' },
  Georgic: { es: 'geórgicas', ru: 'грузинские' },
  Semitic: { es: 'semíticas', ru: 'семитские' },
  Ethiosemitic: { es: 'etiosemíticas', ru: 'эфиосемитские' },
  Arabian: { es: 'arábigas', ru: 'аравийские' },
  Arabic: { es: 'árabes', ru: 'арабские' },
  Aramaic: { es: 'arameas', ru: 'арамейские' },
  Canaanite: { es: 'cananeas', ru: 'ханаанейские' },
  Hebrewic: { es: 'hebreas', ru: 'еврейские' },
  Chadic: { es: 'chádicas', ru: 'чадские' },
  Cushitic: { es: 'cusíticas', ru: 'кушитские' },
  Berber: { es: 'bereberes', ru: 'берберские' },
  Sudanic: { es: 'sudánicas', ru: 'суданские' },
  Nilotic: { es: 'nilóticas', ru: 'нилотские' },
  Nubian: { es: 'nubias', ru: 'нубийские' },
  Bantu: { es: 'bantúes' },
  Bantoid: { es: 'bantoides', ru: 'бантоидные' },
  'Savanna Bantu': { es: 'bantúes de la sabana' },
  'Coastal Bantu': { es: 'bantúes costeras' },
  'Benue-Congo': { es: 'benue-congo', ru: 'бенуэ-конголезские' },
  'Volta-Congo': { es: 'volta-congo', ru: 'вольта-конголезские' },
  Sinitic: { es: 'siníticas', ru: 'китайские' },
  Chinese: { es: 'chinas', ru: 'китайские' },
  Mandarinic: { es: 'mandarínicas', ru: 'мандаринские' },
  Tibetan: { es: 'tibetanas', ru: 'тибетские' },
  Karenic: { es: 'karénicas', ru: 'каренские' },
  Hmongic: { es: 'hmónguicas', ruNoun: 'мяо' },
  Japanesic: { es: 'japonesas', ru: 'японские' },
  Vietic: { es: 'viéticas', ru: 'вьетские' },
  Tai: { es: 'tai', ru: 'тайские' },
  Dravidian: { es: 'dravídicas', ru: 'дравидийские' },
  'Malayo-Polynesian': { es: 'malayo-polinesias', ru: 'малайско-полинезийские' },
  Malayic: { es: 'malayas', ru: 'малайские' },
  Malay: { es: 'malayas', ru: 'малайские' },
  Philippine: { es: 'filipinas', ru: 'филиппинские' },
  Oceanic: { es: 'oceánicas', ru: 'океанийские' },
  Pacific: { es: 'del Pacífico' },
  Melanesian: { es: 'melanesias', ru: 'меланезийские' },
  Micronesian: { es: 'micronesias', ru: 'микронезийские' },
  Polynesian: { es: 'polinesias', ru: 'полинезийские' },
  Caledonian: { es: 'caledonias' },
  'New Caledonian': { es: 'neocaledonias', ru: 'новокаледонские' },
  Maoric: { es: 'maoríes', ru: 'маорийские' },
  Malagasic: { es: 'malgaches', ru: 'малагасийские' },
  Celebic: { es: 'celébicas' },
  'Pama-Nyungan': { es: 'pama-ñunganas', ruNoun: 'пама-ньюнга' },
  Quechua: { es: 'quechuas', ru: 'кечуанские' },
  Aymara: { es: 'aimaras', ru: 'аймарские' },
  Tupian: { es: 'tupíes', ruNoun: 'тупи' },
  'Tupi-Guarani': { es: 'tupí-guaraníes', ruNoun: 'тупи-гуарани' },
  Guarani: { es: 'guaraníes' },
  Arawakan: { es: 'arahuacas', ru: 'аравакские' },
  Maipuran: { es: 'maipureanas', ru: 'майпурские' },
  Cariban: { es: 'caribes', ru: 'карибские' },
  Panoan: { es: 'panos', ru: 'паноанские' },
  Tucanoan: { es: 'tucanas', ru: 'туканские' },
  Chibchan: { es: 'chibchas', ru: 'чибчанские' },
  Mayan: { es: 'mayas', ru: 'майяские' },
  Yucatecan: { es: 'yucatecas', ru: 'юкатекские' },
  Quichean: { es: 'quicheanas', ru: 'кичеанские' },
  Mamean: { es: 'mameanas', ru: 'мамеанские' },
  'Uto-Aztecan': { es: 'utoaztecas', ru: 'юто-ацтекские' },
  Nahuatl: { es: 'nahuas', ruNoun: 'науатль' },
  Otomanguean: { es: 'otomangues', ru: 'ото-мангские' },
  Zapotec: { es: 'zapotecas', ru: 'сапотекские' },
  Zapotecan: { es: 'zapotecanas', ru: 'сапотекские' },
  Mixtec: { es: 'mixtecas', ru: 'миштекские' },
  Mixtecan: { es: 'mixtecanas', ru: 'миштекские' },
  Totonacan: { es: 'totonacas', ru: 'тотонакские' },
  Chinantec: { es: 'chinantecas', ru: 'чинантекские' },
  Algonquian: { es: 'algonquinas', ru: 'алгонкинские' },
  Athabaskan: { es: 'atabascanas', ru: 'атабаскские' },
  'Athabaskan-Eyak': { es: 'atabasco-eyak', ru: 'атабаскско-эякские' },
  'Athabaskan-Eyak-Tlingit': { es: 'atabasco-eyak-tlingit', ru: 'атабаскско-эякско-тлинкитские' },
  Apachean: { es: 'apacheanas', ru: 'апачские' },
  Salish: { es: 'salish', ru: 'салишские' },
};

/** Groups named after a place or a people, which Spanish uses as a plain noun: "Mandé occidental" */
const NOUNS: Record<string, string> = {
  Mande: 'Mandé',
  Gur: 'Gur',
  Kru: 'Kru',
  Atlantic: 'Atlántico',
  Kainji: 'Kainji',
  Luzon: 'Luzón',
  Vanuatu: 'Vanuatu',
  Malakula: 'Malakula',
  Borneo: 'Borneo',
  Sulawesi: 'Célebes',
  Halmahera: 'Halmahera',
  Barito: 'Barito',
  Sepik: 'Sepik',
  Tano: 'Tano',
  Huon: 'Huon',
  Torricelli: 'Torricelli',
};

/** [Spanish singular, Spanish plural, Russian prefix] */
const QUALIFIERS: Record<string, [string, string, string?]> = {
  North: ['septentrional', 'septentrionales', 'северно'],
  Northern: ['septentrional', 'septentrionales', 'северно'],
  South: ['meridional', 'meridionales', 'южно'],
  Southern: ['meridional', 'meridionales', 'южно'],
  East: ['oriental', 'orientales', 'восточно'],
  Eastern: ['oriental', 'orientales', 'восточно'],
  West: ['occidental', 'occidentales', 'западно'],
  Western: ['occidental', 'occidentales', 'западно'],
  Central: ['central', 'centrales', 'центрально'],
  Northwest: ['noroccidental', 'noroccidentales', 'северо-западные '],
  Northwestern: ['noroccidental', 'noroccidentales', 'северо-западные '],
  Northeast: ['nororiental', 'nororientales', 'северо-восточные '],
  Northeastern: ['nororiental', 'nororientales', 'северо-восточные '],
  Southwest: ['suroccidental', 'suroccidentales', 'юго-западные '],
  Southwestern: ['suroccidental', 'suroccidentales', 'юго-западные '],
  Southeast: ['suroriental', 'surorientales', 'юго-восточные '],
  Southeastern: ['suroriental', 'surorientales', 'юго-восточные '],
  'North-Central': ['centroseptentrional', 'centroseptentrionales'],
  'South-Central': ['centromeridional', 'centromeridionales'],
  'East-Central': ['centrooriental', 'centroorientales'],
  'Central-Eastern': ['centrooriental', 'centroorientales'],
  'West-Central': ['centrooccidental', 'centrooccidentales'],
  'Central-Western': ['centrooccidental', 'centrooccidentales'],
  'Central-Southern': ['centromeridional', 'centromeridionales'],
  Nuclear: ['nuclear', 'nucleares', 'ядерные '],
  Core: ['nuclear', 'nucleares', 'ядерные '],
  Insular: ['insular', 'insulares', 'островные '],
  Continental: ['continental', 'continentales', 'континентальные '],
  Classical: ['clásico', 'clásicas', 'классические '],
  Modern: ['moderno', 'modernas', 'современные '],
  'Middle-Modern': ['medio y moderno', 'medias y modernas'],
  'Old-Modern': ['antiguo y moderno', 'antiguas y modernas'],
  Coastal: ['costero', 'costeras', 'прибрежные '],
  Peripheral: ['periférico', 'periféricas', 'периферийные '],
  Upper: ['superior', 'superiores'],
  Lower: ['inferior', 'inferiores'],
};

/** Names the rules above cannot build, mostly on the way to the best-known languages */
const WHOLE: Record<string, [es: string, ru?: string]> = {
  'Latino-Faliscan': ['Lenguas latino-faliscas', 'Латино-фалискские языки'],
  Latinic: ['Latín y sus descendientes', 'Латинский и его потомки'],
  'Imperial Latin': ['Latín imperial y sus descendientes', 'Имперская латынь и её потомки'],
  'Italo-Western Romance': ['Lenguas romances italo-occidentales', 'Итало-западные романские языки'],
  'Shifted Western Romance': ['Lenguas romances occidentales innovadoras'],
  'Southwestern Shifted Romance': ['Lenguas romances del suroeste', 'Юго-западные романские языки'],
  'Northwestern Shifted Romance': ['Lenguas romances del noroeste', 'Северо-западные романские языки'],
  'Galician Romance': ['Lenguas galaicoportuguesas', 'Галисийско-португальские языки'],
  'Macro-Portuguese': ['Portugués y sus variedades', 'Португальский и его разновидности'],
  'Later Anglic': ['Inglés y sus parientes cercanos', 'Английский и близкие языки'],
  'Middle-Modern English': ['Inglés medio y moderno', 'Средне- и новоанглийский'],
  'Macro-English': ['Inglés y sus variedades', 'Английский и его разновидности'],
  'High German': ['Alto alemán', 'Верхненемецкие языки'],
  'Upper German': ['Alemánico y bávaro', 'Южнонемецкие языки'],
  'Middle-Modern High German': ['Alto alemán medio y moderno', 'Средне- и нововерхненемецкий'],
  'Modern High German': ['Alto alemán moderno', 'Нововерхненемецкий'],
  Oil: ['Lenguas de oïl', 'Языки ойль'],
  'Central Oil': ['Lenguas de oïl centrales', 'Центральные языки ойль'],
  'Macro-French': ['Francés y sus variedades', 'Французский и его разновидности'],
  'Circum-Caribbean French': ['Criollos franceses del Caribe', 'Французские креольские языки Карибов'],
  'Guinea Coast Creole English': ['Criollos ingleses de la costa de Guinea'],
  'Italian Romance': ['Lenguas romances de Italia', 'Романские языки Италии'],
  'Central Italian Romance': ['Lenguas romances del centro de Italia', 'Центральноитальянские языки'],
  'Macro-Dutch': ['Neerlandés y sus variedades', 'Нидерландский и его разновидности'],
  'South Dravidian I': ['Lenguas dravídicas meridionales I', 'Южнодравидийские языки I'],
  'South Dravidian II': ['Lenguas dravídicas meridionales II', 'Южнодравидийские языки II'],
  'Eastern-Western Armenian': ['Armenio oriental y occidental', 'Восточно- и западноармянский'],
  'Indo-Aryan Central zone': ['Lenguas indoarias centrales', 'Центральные индоарийские языки'],
  'Indo-Aryan Eastern zone': ['Lenguas indoarias orientales', 'Восточные индоарийские языки'],
  'Indo-Aryan Southern zone': ['Lenguas indoarias meridionales', 'Южные индоарийские языки'],
  'Common Turkic': ['Lenguas túrquicas comunes', 'Общетюркские языки'],
  Bolgar: ['Lenguas búlgaras túrquicas', 'Булгарские языки'],
  'Cuscan Quechua': ['Quechua cusqueño y afines', 'Кусканские кечуанские языки'],
  'Ayacuchan Quechua': ['Quechua ayacuchano y afines', 'Аякучанские кечуанские языки'],
  'Bolivian-Argentinian Quechua': ['Quechua boliviano-argentino', 'Боливийско-аргентинский кечуа'],
  'South Bolivian-Argentinian Quechua': ['Quechua boliviano-argentino del sur', 'Южный боливийско-аргентинский кечуа'],
  'Colombia-Ecuador Quechua': ['Quechua de Colombia y Ecuador', 'Кечуа Колумбии и Эквадора'],
  'Ecuadorian Quechua A': ['Quechua ecuatoriano A', 'Эквадорский кечуа A'],
  'Ecuadorian Quechua B': ['Quechua ecuatoriano B', 'Эквадорский кечуа B'],
  'Caribbean Arawakan': ['Lenguas arahuacas del Caribe', 'Карибские аравакские языки'],
  'Antillean Arawakan': ['Lenguas arahuacas de las Antillas', 'Антильские аравакские языки'],
  'Pre-Andine Maipuran': ['Lenguas maipureanas preandinas', 'Предандские майпурские языки'],
  'Huasteca Nahuatl': ['Náhuatl de la Huasteca', 'Науатль Уастеки'],
  'Isthmic Chibchan': ['Lenguas chibchas del Istmo', 'Чибчанские языки перешейка'],
  'Eastern Isthmic Chibchan': ['Lenguas chibchas del Istmo oriental', 'Восточные чибчанские языки перешейка'],
  'East Polynesian Proximal': ['Lenguas polinesias orientales próximas'],
  'Central Pacific': ['Lenguas del Pacífico central', 'Центральнотихоокеанские языки'],
  'Standard Malay-Indonesian': ['Malayo e indonesio estándar', 'Литературный малайский и индонезийский'],
  'Tagalog-Filipino': ['Tagalo y filipino', 'Тагальский и филиппинский'],
  'L1 Sign Language': ['Lenguas de señas maternas', 'Жестовые языки как родные'],
  LSFic: ['Familia de la lengua de señas francesa', 'Семья французского жестового языка'],
  ASLic: ['Familia de la lengua de señas americana', 'Семья американского жестового языка'],
  'Classical-Middle-Modern Sinitic': ['Chino clásico, medio y moderno', 'Классический, средний и современный китайский'],
  'Middle-Modern Sinitic': ['Chino medio y moderno', 'Средний и современный китайский'],
  'Modern South Arabian': ['Lenguas sudarábigas modernas', 'Современные южноаравийские языки'],
  'Middle-Modern Persian': ['Persa medio y moderno', 'Средне- и новоперсидский'],
  'Old-Modern Marathi': ['Maratí antiguo y moderno'],
  'Modern Marathi': ['Maratí moderno'],
  Finnic: ['Lenguas fínicas', 'Прибалтийско-финские языки'],
};

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** "Southeast Ibero-Romance" -> [["Southeast"], "Ibero-Romance"] */
function splitQualifiers(name: string): [string[], string] {
  const words = name.split(' ');
  let count = 0;
  while (count < words.length - 1 && words[count] in QUALIFIERS) count += 1;
  return [words.slice(0, count), words.slice(count).join(' ')];
}

/** "Western Eastern Tucanoan" would read like a contradiction in Spanish or Russian. */
function isConfusing(qualifiers: string[]): boolean {
  return [/north|south/i, /east|west/i].some(
    (axis) => qualifiers.filter((word) => axis.test(word)).length > 1,
  );
}

function toSpanish(name: string): string | null {
  const [qualifiers, rest] = splitQualifiers(name);
  if (isConfusing(qualifiers)) return null;
  // English piles qualifiers up in front, Spanish after: the closest one to the name goes first
  const order = [...qualifiers].reverse().map((word) => QUALIFIERS[word]);
  if (rest in GROUPS) {
    return ['Lenguas', GROUPS[rest].es, ...order.map(([, plural]) => plural)].join(' ');
  }
  if (rest in NOUNS && order.length > 0) {
    return [NOUNS[rest], ...order.map(([singular]) => singular)].join(' ');
  }
  return null;
}

function toRussian(name: string): string | null {
  const [qualifiers, rest] = splitQualifiers(name);
  const noun = GROUPS[rest]?.ruNoun;
  if (noun && qualifiers.length === 0) return `Языки ${noun}`;
  const group = GROUPS[rest]?.ru;
  if (!group || qualifiers.length > 1) return null;
  if (qualifiers.length === 0) return `${capitalize(group)} языки`;
  const prefix = QUALIFIERS[qualifiers[0]][2];
  if (!prefix) return null;
  // "восточнославянские", but "юго-западные славянские" and "восточно-иберо-романские"
  const glue = prefix.endsWith(' ') ? '' : group.includes('-') ? '-' : '';
  return `${capitalize(prefix + glue + group)} языки`;
}

/** Translated name of a branch, or null when it is better left in Glottolog's own words. */
export function translateBranchName(name: string, lang: 'es' | 'ru'): string | null {
  const whole = WHOLE[name]?.[lang === 'es' ? 0 : 1];
  if (whole) return whole;
  const unclassified = /^Unclassified (.+)$/.exec(name);
  if (unclassified && lang === 'es') {
    const base = GROUPS[unclassified[1]];
    return base ? `Lenguas ${base.es} sin clasificar` : `${unclassified[1]} (sin clasificar)`;
  }
  // A linkage is a chain of neighbouring languages; "lenguas" already says as much here
  const plain = name.replace(/ linkage$/, '');
  return lang === 'es' ? toSpanish(plain) : toRussian(plain);
}

/** Peoples of the Americas whose languages are told apart by place: "Zapoteco de Mitla" */
const PEOPLES: Record<string, string> = {
  Zapotec: 'Zapoteco',
  Mixtec: 'Mixteco',
  Mazatec: 'Mazateco',
  Chinantec: 'Chinanteco',
  Chatino: 'Chatino',
  Cuicatec: 'Cuicateco',
  Triqui: 'Triqui',
  Amuzgo: 'Amuzgo',
  Otomi: 'Otomí',
  Mazahua: 'Mazahua',
  Popoloca: 'Popoloca',
  Popoluca: 'Popoluca',
  Nahuatl: 'Náhuatl',
  Totonac: 'Totonaco',
  Tepehua: 'Tepehua',
  Mixe: 'Mixe',
  Zoque: 'Zoque',
  Quechua: 'Quechua',
};

const ENGLISH_WORDS =
  /\b(North|South|East|West|Northern|Southern|Eastern|Western|Central|Northeast\w*|Northwest\w*|Southeast\w*|Southwest\w*|Highland|Lowland|Upper|Valley|Isthmus|Ulterior|Estado|Sierra|and|Negra|Chilean|Mixtec|Sign)\b/;

const SPANISH_LANGUAGES: Record<string, string> = {
  'Ambo-Pasco Quechua': 'Quechua de Ambo y Pasco',
  'Cajatambo North Lima Quechua': 'Quechua de Cajatambo (Lima)',
  'Chilean Quechua': 'Quechua chileno',
  'Chiquián Ancash Quechua': 'Quechua de Chiquián (Áncash)',
  'Corongo Ancash Quechua': 'Quechua de Corongo (Áncash)',
  'Eastern Apurímac Quechua': 'Quechua de Apurímac oriental',
  'Huamalíes-Dos de Mayo Huánuco Quechua': 'Quechua de Huamalíes y Dos de Mayo (Huánuco)',
  'Huaylla Wanca Quechua': 'Quechua huanca de Huaylla',
  'Jauja Wanca Quechua': 'Quechua huanca de Jauja',
  'Margos-Yarowilca-Lauricocha Quechua': 'Quechua de Margos, Yarowilca y Lauricocha',
  'North Junín Quechua': 'Quechua del norte de Junín',
  'Northern Conchucos Ancash Quechua': 'Quechua de Conchucos norte (Áncash)',
  'Southern Conchucos Ancash Quechua': 'Quechua de Conchucos sur (Áncash)',
  'Sihuas Ancash Quechua': 'Quechua de Sihuas (Áncash)',
  'Panao Huánuco Quechua': 'Quechua de Panao (Huánuco)',
  'South Bolivian Quechua': 'Quechua del sur de Bolivia',
  'Southern Pastaza Quechua': 'Quechua del Pastaza sur',
  'Northern Pastaza Quichua': 'Kichwa del Pastaza norte',
  'Bolivar-North Chimborazo Highland Quichua': 'Kichwa de Bolívar y Chimborazo norte',
  'Calderón Highland Quichua': 'Kichwa de Calderón',
  'Cañar-Azuay-South Chimborazo Highland Quichua': 'Kichwa de Cañar, Azuay y Chimborazo sur',
  'Imbabura Highland Quichua': 'Kichwa de Imbabura',
  'Loja Highland Quichua': 'Kichwa de Loja',
  'Santiago del Estero Quichua': 'Quichua santiagueño',
  'Tena Lowland Quichua': 'Kichwa de Tena',
  'Tungurahua Highland Quichua': 'Kichwa de Tungurahua',
  'Isthmus Zapotec': 'Zapoteco del Istmo',
  'Sierra de Juárez Zapotec': 'Zapoteco de la Sierra de Juárez',
  'Western Tlacolula Valley Zapotec': 'Zapoteco del valle de Tlacolula',
  'Rincón Zapotec': 'Zapoteco del Rincón',
  'Isthmus Mixe': 'Mixe del Istmo',
  'Estado de México Otomi': 'Otomí del Estado de México',
  'Mezquital Otomi': 'Otomí del Mezquital',
  'Central Mazahua': 'Mazahua central',
  'Sierra Negra Nahuatl': 'Náhuatl de la Sierra Negra',
  'Eastern Huasteca Nahuatl': 'Náhuatl de la Huasteca oriental',
  'Antankarana Malagasy': 'Malgache antankarana',
  'Bara Malagasy': 'Malgache bara',
  'Mahafaly-Antanalana Malagasy': 'Malgache mahafaly',
  'Masikoro Malagasy': 'Malgache masikoro',
  'Northern Betsimisaraka Malagasy': 'Malgache betsimisaraka del norte',
  'Southern Betsimisaraka Malagasy': 'Malgache betsimisaraka del sur',
  'West Malagasy Sakalava': 'Malgache sakalava',
  'Tandroy Malagasy': 'Malgache tandroy',
  'Tanosy Malagasy': 'Malgache tanosy',
  'Tesaka Malagasy': 'Malgache tesaka',
  'Tsimihety Malagasy': 'Malgache tsimihety',
  'Western Huasteca Nahuatl': 'Náhuatl de la Huasteca occidental',
};

/** Spanish name of a language that Glottolog calls after the place where it is spoken. */
export function translatePlaceLanguage(name: string): string | null {
  if (SPANISH_LANGUAGES[name]) return SPANISH_LANGUAGES[name];
  const match = /^(.+) (\S+)$/.exec(name);
  const people = match && PEOPLES[match[2]];
  if (!people || ENGLISH_WORDS.test(match[1])) return null;
  return `${people} de ${match[1].replace(/ (De|La|El|Y) /g, (word) => word.toLowerCase())}`;
}
