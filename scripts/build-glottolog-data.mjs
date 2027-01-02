#!/usr/bin/env node
/**
 * Build pipeline for Glottolog 5.4 -> Atlas Filogenético Interactivo JSON assets.
 * Uses only built-in Node.js modules and system `unzip -p`.
 *
 * Outputs:
 *   - public/data/overview.json
 *   - public/data/isolates.json
 *   - public/data/trees/<rootId>.json (for each root of kind 'family' or 'special')
 *   - public/data/search-index.json
 *   - public/data/globe.json (one compact row per located language)
 */

import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT_DIR, 'data-raw');
const OUT_DIR = path.join(ROOT_DIR, 'public', 'data');
const TREES_DIR = path.join(OUT_DIR, 'trees');

// Every source is pinned to a fixed version and checksum so rebuilds are reproducible.
// To upgrade one: change the URL, delete its file from data-raw/ and update the checksum.
const SOURCES = [
  {
    name: 'glottolog_languoid.csv.zip',
    sha256: '74a6874c4945ca5f9ac2157bcd97d1adf142290e30cd7b854d212648458d15ee',
    url: 'https://zenodo.org/records/24104033/files/glottolog_languoid.csv.zip?download=1',
  },
  {
    name: 'languages.csv',
    sha256: 'ecadbfd440f3d0c28182f676b7e49c6e38fd3d40774c7ae3d90bf28ca137fe90',
    url: 'https://raw.githubusercontent.com/glottolog/glottolog-cldf/v5.4/cldf/languages.csv',
  },
  {
    name: 'values.csv',
    sha256: 'f7f39813ed2ff80f71172a1f962b7ac19fb5306ac8aea55af168ad1219e330d7',
    url: 'https://raw.githubusercontent.com/glottolog/glottolog-cldf/v5.4/cldf/values.csv',
  },
  {
    name: 'linguameta.tsv',
    sha256: 'dfd9e3c05be012ecdb42852fa9fd198649a8f61e4dde3927c3d78c770c57ad07',
    url: 'https://raw.githubusercontent.com/google-research/url-nlp/452a21ad3dae5668c06ceeac21ff073e1e40f9be/linguameta/linguameta.tsv',
  },
];

const DATASET_META = {
  version: '5.4',
  releaseDate: '2026-11-10',
  citation:
    'Hammarström, Harald & Forkel, Robert & Haspelmath, Martin & Bank, Sebastian. 2026. Glottolog 5.4. Leipzig: Max Planck Institute for Evolutionary Anthropology.',
  enrichmentSource: 'LinguaMeta (Google Research, LREC-COLING 2024)',
  enrichmentCitation:
    'Ritchie, Sandy & van Esch, Daan & Okonkwo, Uche & Vashishth, Shikhar & Drummond, Emily. 2024. LinguaMeta: Unified Metadata for Thousands of Languages. LREC-COLING 2024. Google Research.',
};

const CANONICAL_MACROAREAS = [
  'Africa',
  'Eurasia',
  'Papunesia',
  'South America',
  'North America',
  'Australia',
];
const MACROAREA_SET = new Set(CANONICAL_MACROAREAS);
const MACROAREA_INDEX = new Map(CANONICAL_MACROAREAS.map((m, i) => [m, i]));

const SPECIAL_ROOT_IDS = new Set([
  'sign1238',
  'pidg1258',
  'mixe1287',
  'arti1236',
  'uncl1493',
  'unat1236',
  'spee1234',
  'book1242',
]);

// Special groups whose entries are not natural, attested languages. They stay browsable and
// searchable but are left out of the headline language and speaker totals.
const NON_LANGUAGE_ROOT_IDS = new Set([
  'book1242', // Bookkeeping: retired or spurious entries
  'unat1236', // Unattested
  'arti1236', // Artificial languages
  'spee1234', // Speech registers
]);

// LinguaMeta records some speaker figures on ISO macrolanguages ("Chinese", "Swahili"...), which
// have no language node of their own in Glottolog. Each rule below was reviewed by hand. Codes are BCP 47.
//   to:   member that CLDR treats as the default for the macrolanguage code
//   mode: 'remainder' -> macrolanguage figure minus the other members' own figures
//         'value'     -> the figure already describes this member, not the whole group
//   replaces: own figure of `to` that is overridden because it contradicts the group total
//   drop: members whose own figure is a copied or impossible group total
const MACRO_SPEAKER_RULES = [
  { macro: 'zh', to: 'cmn', mode: 'remainder' }, // Mandarin repeats the whole Chinese total
  { macro: 'bnc', to: 'ebk', mode: 'remainder' }, // Eastern Bontok repeats the whole Bontok total
  { macro: 'grb', drop: ['gbo', 'gec', 'grv', 'gry'] }, // Four Grebo languages repeat the same total
  { macro: 'mg', to: 'plt', mode: 'remainder', drop: ['xmv'] }, // Antankarana (25M) exceeds all Malagasy (24M)
  { macro: 'sw', to: 'swh', mode: 'remainder' },
  { macro: 'et', to: 'ekk', mode: 'remainder' },
  { macro: 'om', to: 'gaz', mode: 'remainder' },
  { macro: 'ps', to: 'pbu', mode: 'remainder' },
  // Iranian Persian (12M) + Dari (9.6M) leave 60M of the Persian total (82M) unassigned
  { macro: 'fa', to: 'pes', mode: 'remainder', replaces: 12_000_000 },
  { macro: 'ku', to: 'kmr', mode: 'value' }, // LinguaMeta names this row "Kurmanji Kurdish"
  { macro: 'ms', to: 'zsm', mode: 'value' }, // 34M cannot include Indonesian (171M), formally a member
];

// Members that legitimately match their macrolanguage figure (reviewed, no correction needed).
const REVIEWED_EQUAL_TO_MACRO = new Set(['hdn']); // Northern Haida: 14 speakers

// Default members that inherit endonym, scripts and official status when their own row lacks them.
const MACRO_METADATA_DEFAULTS = {
  zh: 'cmn',
  ar: 'arb',
  fa: 'pes',
  sw: 'swh',
  ms: 'zsm',
  et: 'ekk',
  mg: 'plt',
  om: 'gaz',
  ps: 'pbu',
  ku: 'kmr',
  sq: 'als',
};

// Wrong values in the pinned LinguaMeta file, cleared before the join.
// Glottolog only gives Serbia; LinguaMeta lists the rest under Bosnian, Croatian and Montenegrin
const EXTRA_COUNTRIES = { sout1528: ['BA', 'HR', 'ME'] };

const LINGUAMETA_ERRATA = [
  { code: 'als', field: 'endonym', wrong: 'Schwyzertüütsch' }, // Swiss German name on Tosk Albanian
  { code: 'lvs', field: 'endonym', wrong: 'Стандард Латвиан' }, // Latvian is not written in Cyrillic
  { code: 'lvs', field: 'speakers', wrong: 1 }, // Standard Latvian
];

// Manual primary-macroarea disambiguation only for the few multi-macroarea languages
// whose own descendant dialects do not break a tie (verified against Glottolog 5.4).
const MULTI_MACRO_LANGUAGE_FALLBACK = {
  stan1293: 'Eurasia', // English (21/23 dialects Eurasia, origin England)
  amer1248: 'North America', // American Sign Language (Africa;North America)
  egyp1253: 'Africa', // Egyptian Arabic (Africa;Eurasia)
  tuni1259: 'Africa', // Tunisian Arabic (Africa;Eurasia)
  east2690: 'Africa', // Eastern Egyptian Bedawi Arabic (Africa;Eurasia)
  achi1257: 'Papunesia', // Acehnese (Eurasia;Papunesia, Sumatra)
  soqo1240: 'Eurasia', // Soqotri (Africa;Eurasia, Arabian Sea / Yemen)
  kala1377: 'Australia', // Kala Lagaw Ya (Australia;Papunesia, Torres Strait Australia)
  caju1236: 'North America', // Acadian-Cajun French (Eurasia;North America, Louisiana)
};

// Compact Spanish alias dictionary for major families, subfamilies, special groups,
// isolates, and frequently searched languages. Distinct aliases are delimited with `|`
// so search tokenization matches exact aliases and displays the matched alias cleanly.
// Unaccented duplicates are omitted because client search strips diacritics.
// Every key is asserted to exist in Glottolog 5.4.
const SPANISH_ALIASES = {
  // Grandes familias y pseudofamilias
  indo1319: 'Indoeuropea|indoeuropeo|lenguas indoeuropeas',
  sino1245: 'Sino-tibetana|sinotibetana|sino tibetano',
  afro1255: 'Afroasiática|camito-semítica',
  aust1307: 'Austronesia|austronesio|lenguas austronesias',
  atla1278: 'Atlántico-Congo|níger-congo',
  ural1272: 'Urálica|lenguas urálicas',
  turk1311: 'Túrquica|lenguas túrquicas|lenguas turcas',
  drav1251: 'Dravídica|lenguas dravídicas',
  tupi1275: 'Tupí|lenguas tupí|tupí-guaraní',
  araw1281: 'Arahuaca|arawak|arahuaco',
  maya1287: 'Maya|mayense|lenguas mayas',
  utoa1244: 'Uto-azteca|utoazteca|yutoazteca',
  otom1299: 'Otomangue|otomangueana',
  quec1387: 'Quechua|quichua|runasimi|lenguas quechuas',
  ayma1253: 'Aimara|aymara|jaqi|lenguas aimaras',
  cari1283: 'Caribe|lenguas caribes',
  pama1250: 'Pama-ñungana|pama-nyungana|lenguas australianas',
  mand1469: 'Mandé',
  nilo1247: 'Nilótica',
  aust1305: 'Austroasiática',
  taik1256: 'Kra-dai|tai-kadai',
  japo1237: 'Japónica|lenguas japónicas',
  kore1284: 'Coreánica',
  mong1349: 'Mongólica',
  tung1282: 'Tungúsica',
  kart1248: 'Kartveliana|caucásica meridional',
  nakh1245: 'Naj-daguestaní|caucásica nororiental',
  abkh1242: 'Abjasio-adigué|caucásica noroccidental',
  eski1264: 'Esquimo-aleutiana|esquimal-aleutiana',
  algi1248: 'Álgica|algonquina',
  iroq1247: 'Iroquesa',
  siou1252: 'Siux|siouana',
  sali1255: 'Salish',
  nucl1709: 'Trans-neoguineana nuclear|nueva guinea',
  hmon1336: 'Hmong-mien|miao-yao',
  arau1255: 'Araucana|lenguas araucanas',
  nucl1710: 'Macro-yê|macro-ge',
  tuca1253: 'Tucana',
  pano1259: 'Pano-tacana',
  chib1249: 'Chibcha',
  misu1242: 'Misumalpa',
  mixe1284: 'Mixe-zoque',
  toto1251: 'Totonaca|totonacana',
  barb1265: 'Barbacoana',
  zapa1251: 'Zaparoana|záparo',
  cahu1265: 'Cahuapana',
  choc1280: 'Chocó',
  guah1252: 'Guahiba|guahibo',
  yano1268: 'Yanomami',
  araw1282: 'Arawá|arawan',
  namb1299: 'Nambiquara|nambicuara',
  jiva1245: 'Jíbara|chicham|shuar',
  ticu1244: 'Ticuna-yuri',
  chiq1253: 'Chiquitano',
  embe1258: 'Emberá',
  kuna1280: 'Guna|kuna|cuna',
  sign1238: 'Lenguas de señas|lengua de señas|lengua de signos|sordos',
  pidg1258: 'Pidgin|criollo|lenguas pidgin',
  mixe1287: 'Lenguas mixtas|lengua mixta',
  arti1236: 'Lenguas artificiales|lenguas construidas|conlangs',
  uncl1493: 'Sin clasificar|inclasificables',
  unat1236: 'No atestiguadas|sin documentación',
  spee1234: 'Registros de habla',
  book1242: 'Registro de archivo|retiradas|bookkeeping',

  // Subfamilias clave
  cast1243: 'Castílico|lenguas castílicas|español medieval y moderno',
  roma1334: 'Romances|lenguas romances|latinas|neolatinas',
  germ1287: 'Germánicas|lenguas germánicas',
  slav1255: 'Eslavas|lenguas eslavas',
  balt1263: 'Baltoeslavas|lenguas baltoeslavas',
  celt1248: 'Celtas|lenguas celtas|célticas',
  ital1284: 'Itálicas|lenguas itálicas',
  indo1320: 'Indoiranias|lenguas indoiranias',
  indo1321: 'Indoarias|lenguas indoarias',
  iran1269: 'Iranias|lenguas iranias',
  gree1276: 'Helénicas|lenguas helénicas',
  sini1245: 'Siníticas|lenguas siníticas|lenguas chinas',
  semi1276: 'Semíticas|lenguas semíticas',
  berb1260: 'Bereber|amazigh',
  chad1250: 'Chádicas|lenguas chádicas',
  cush1243: 'Cusíticas|lenguas cusíticas',
  narr1281: 'Bantú|lenguas bantúes',
  mala1545: 'Malayo-polinesia|lenguas malayo-polinesias',
  ocea1241: 'Oceánicas|lenguas oceánicas',
  poly1242: 'Polinesias|lenguas polinesias',
  oghu1243: 'Oguz|túrquicas suroccidentales',
  zapo1437: 'Zapoteco|lenguas zapotecas',
  mixt1427: 'Mixteco|lenguas mixtecas',
  otom1300: 'Otomí',

  // Lenguas más buscadas (Europa y mundo)
  stan1288: 'Español|castellano',
  stan1293: 'Inglés',
  stan1290: 'Francés',
  stan1295: 'Alemán',
  port1283: 'Portugués',
  ital1282: 'Italiano',
  stan1289: 'Catalán|valenciano',
  gali1258: 'Gallego',
  occi1239: 'Occitano|aranés',
  roma1327: 'Rumano',
  arag1245: 'Aragonés',
  extr1243: 'Extremeño',
  ladi1251: 'Ladino|judeoespañol|sefardí',
  mira1251: 'Mirandés',
  astu1246: 'Asturiano|bable',
  sici1248: 'Siciliano',
  cors1241: 'Corso',
  logu1236: 'Sardo',
  friu1240: 'Friulano',
  ladi1250: 'Ladino dolomítico',
  roma1326: 'Romanche',
  lomb1257: 'Lombardo',
  piem1238: 'Piamontés',
  vene1258: 'Véneto|veneciano',
  wall1255: 'Valón',
  dutc1256: 'Neerlandés|holandés|flamenco',
  swed1254: 'Sueco',
  dani1285: 'Danés',
  norw1258: 'Noruego',
  icel1247: 'Islandés',
  west2354: 'Frisón occidental|frisón',
  olde1238: 'Inglés antiguo|anglosajón',
  midd1317: 'Inglés medio',
  oldn1244: 'Nórdico antiguo',
  goth1244: 'Gótico',
  iris1253: 'Irlandés|gaélico irlandés',
  scot1245: 'Gaélico escocés',
  wels1247: 'Galés',
  bret1244: 'Bretón',
  mode1248: 'Griego|griego moderno',
  anci1242: 'Griego antiguo|griego clásico',
  lati1261: 'Latín',
  sans1269: 'Sánscrito',
  alba1267: 'Albanés|lenguas albanesas',
  gheg1238: 'Albanés guego',
  nucl1235: 'Armenio oriental|armenio',
  homs1234: 'Armenio occidental',
  clas1249: 'Armenio clásico',
  russ1263: 'Ruso',
  ukra1253: 'Ucraniano',
  bela1254: 'Bielorruso',
  poli1260: 'Polaco',
  czec1258: 'Checo',
  slov1269: 'Eslovaco',
  slov1268: 'Esloveno',
  sout1528: 'Serbocroata|bosnio|croata|serbio|montenegrino',
  bulg1262: 'Búlgaro',
  mace1250: 'Macedonio',
  lith1251: 'Lituano',
  latv1249: 'Letón',
  east2295: 'Yidis|ídish',
  vlax1238: 'Romaní|gitano|caló',
  finn1318: 'Finés|finlandés',
  hung1274: 'Húngaro|magiar',
  esto1258: 'Estonio',
  basq1248: 'Euskera|vasco|vascuence',
  nucl1302: 'Georgiano',
  malt1254: 'Maltés',
  espe1235: 'Esperanto',
  inte1239: 'Interlingua',
  idoo1234: 'Ido',
  vola1234: 'Volapük',
  toki1239: 'Toki pona',
  klin1234: 'Klingon',

  // Asia, Medio Oriente y África
  stan1318: 'Árabe|árabe estándar moderno',
  egyp1253: 'Árabe egipcio',
  moro1292: 'Árabe marroquí|dariya',
  hebr1245: 'Hebreo|hebreo moderno',
  anci1244: 'Hebreo antiguo|hebreo bíblico',
  amha1245: 'Amhárico',
  copt1239: 'Copto',
  west2369: 'Persa|farsi|iraní',
  nort2641: 'Kurdo septentrional|kurmanji',
  cent1972: 'Kurdo central|sorani',
  hind1269: 'Hindi|hindustaní',
  urdu1245: 'Urdu',
  beng1280: 'Bengalí',
  panj1256: 'Panyabí|punjabi|panyabí oriental',
  mara1378: 'Maratí|marathi',
  guja1252: 'Guyaratí|gujarati',
  sinh1246: 'Cingalés|sinhala',
  nepa1254: 'Nepalí',
  tami1289: 'Tamil',
  telu1262: 'Telugu',
  nucl1305: 'Canarés|kannada',
  mala1464: 'Malabar|malayalam',
  nucl1301: 'Turco',
  nort2697: 'Azerí|azerbaiyano septentrional',
  sout2697: 'Azerí meridional|azerbaiyano meridional',
  kaza1248: 'Kazajo',
  nort2690: 'Uzbeko|uzbeko septentrional',
  uigh1240: 'Uigur',
  tata1255: 'Tártaro',
  chuv1255: 'Chuvasio',
  halh1238: 'Mongol|jalja',
  mand1415: 'Chino mandarín|mandarín|chino',
  yuec1235: 'Chino cantonés|cantonés|yue',
  wuch1236: 'Chino wu|shanghainés',
  minn1241: 'Chino min nan|hokkien|taiwanés',
  nucl1643: 'Japonés',
  kore1280: 'Coreano',
  viet1252: 'Vietnamita',
  thai1261: 'Tailandés|siamés',
  laoo1244: 'Laosiano|lao',
  cent1989: 'Jemer|camboyano|khmer',
  nucl1310: 'Birmano',
  tibe1272: 'Tibetano',
  indo1316: 'Indonesio|bahasa indonesia',
  stan1306: 'Malayo|malayo estándar',
  java1254: 'Javanés',
  taga1270: 'Tagalo|filipino',
  cebu1242: 'Cebuano',
  ilok1237: 'Ilocano',
  sume1241: 'Sumerio',
  akka1240: 'Acadio',
  hitt1242: 'Hitita',
  swah1253: 'Suajili|swahili|kiswahili',
  haus1257: 'Hausa',
  yoru1245: 'Yoruba',
  nucl1417: 'Igbo',
  zulu1248: 'Zulú',
  xhos1239: 'Xhosa',
  soma1255: 'Somalí',
  west2721: 'Oromo|oromo centro-occidental',
  east2652: 'Oromo oriental',
  nucl1347: 'Wólof',
  bamb1269: 'Bambara',
  pula1262: 'Fula|pular',
  kiny1244: 'Kiñaruanda|kinyarwanda',
  rund1242: 'Kirundi|rundi',
  ling1263: 'Lingala',
  nyan1308: 'Chichewa|nyanja',
  shon1251: 'Shona',
  plat1254: 'Malgache',

  // Oceanía
  maor1246: 'Maorí',
  samo1305: 'Samoano',
  tong1325: 'Tongano',
  hawa1245: 'Hawaiano',
  fiji1243: 'Fiyiano',
  tahi1242: 'Tahitiano',
  rapa1244: 'Rapanui|isla de pascua',
  tokp1240: 'Tok pisin',

  // Américas (especial énfasis en lenguas andinas, amazónicas, mesoamericanas y criollas)
  cusc1236: 'Quechua cusqueño|cuzqueño|qheswa|runasimi',
  ayac1239: 'Quechua ayacuchano|chanka',
  clas1251: 'Quechua clásico',
  hual1241: 'Quechua de Huánuco|huallaga',
  huay1240: 'Quechua ancashino|huaylas',
  caja1238: 'Quechua cajamarquino',
  lamb1276: 'Quechua de Lambayeque',
  napo1242: 'Quechua del Napo|kichwa',
  nort2976: 'Quechua boliviano septentrional',
  cent2142: 'Aimara central|aymara central',
  sout2996: 'Aimara meridional|aymara meridional',
  para1311: 'Guaraní paraguayo|guaraní|avañeẽ',
  tupi1273: 'Tupinambá',
  nhen1239: 'Ñeengatú|nheengatu',
  mapu1245: 'Mapuche|mapudungun|araucano',
  clas1250: 'Náhuatl clásico|náhuatl|azteca|mexicano',
  cent2134: 'Náhuatl huasteco central',
  yuca1254: 'Maya yucateco',
  kich1262: 'Kiche|quiché',
  kekc1242: 'Qeqchi|kekchí',
  mamm1241: 'Mam',
  tzot1259: 'Tzotzil',
  tzel1254: 'Tzeltal',
  asha1243: 'Asháninka|campa',
  ashe1272: 'Ashéninka del Perené',
  ship1254: 'Shipibo-conibo|shipibo',
  agua1253: 'Awajún|aguaruna',
  moch1259: 'Mochica|muchik|yunga',
  puqu1242: 'Puquina',
  wayu1243: 'Wayúu|guajiro',
  wara1303: 'Warao',
  urar1246: 'Urarina',
  ticu1245: 'Ticuna',
  pira1253: 'Pirahã',
  yama1264: 'Yámana|yagán',
  nava1243: 'Navajo',
  cher1273: 'Cheroqui|cherokee',
  east2534: 'Inuktitut|esquimal',
  kala1399: 'Groenlandés|kalaallisut',
  hait1244: 'Criollo haitiano',
  jama1262: 'Criollo jamaicano|patois',
  papi1253: 'Papiamento',

  // Lenguas de señas
  span1263: 'Lengua de signos española|LSE',
  peru1235: 'Lengua de señas peruana|LSP',
  mexi1237: 'Lengua de señas mexicana|LSM',
  arge1236: 'Lengua de señas argentina|LSA',
  braz1236: 'Lengua de señas brasileña|Libras',
  chil1264: 'Lengua de señas chilena|LSCh',
  colo1249: 'Lengua de señas colombiana|LSC',
  amer1248: 'Lengua de señas americana|ASL',
  brit1235: 'Lengua de señas británica|BSL',
  fren1243: 'Lengua de señas francesa|LSF',
  inte1259: 'Sistema de signos internacional',
};

/**
 * True RFC-4180 character-by-character CSV parser.
 * Supports double-quoted fields, escaped quotes (""), embedded commas,
 * embedded LF/CRLF/CR newlines, and CRLF/LF record separators.
 */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let inQuotes = false;
  let fieldStart = true;

  // Strip optional UTF-8 BOM.
  const start = text.charCodeAt(0) === 0xfeff ? 1 : 0;

  for (let i = start; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (fieldStart && ch === '"') {
      inQuotes = true;
      fieldStart = false;
    } else if (ch === ',') {
      row.push(field);
      field = '';
      fieldStart = true;
    } else if (ch === '\r') {
      row.push(field);
      field = '';
      fieldStart = true;
      rows.push(row);
      row = [];
      if (text[i + 1] === '\n') {
        i++;
      }
    } else if (ch === '\n') {
      row.push(field);
      field = '';
      fieldStart = true;
      rows.push(row);
      row = [];
    } else {
      field += ch;
      fieldStart = false;
    }
  }

  if (inQuotes) {
    throw new Error('Malformed CSV: unterminated quoted field at EOF.');
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

function rowsToObjects(rows) {
  assert.ok(rows.length >= 2, 'CSV must contain a header row and at least one data row');
  const header = rows[0];
  const objs = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    if (r.length === 1 && r[0] === '') continue;
    const obj = {};
    for (let c = 0; c < header.length; c++) {
      obj[header[c]] = r[c] ?? '';
    }
    objs.push(obj);
  }
  return objs;
}

function normalizeCategory(raw) {
  return (raw || '').replace(/_/g, ' ').replace(/\s+/g, ' ').trim();
}

function parseMacroareas(raw) {
  if (!raw) return [];
  return raw
    .split(/[;|]/)
    .map((s) => s.trim())
    .filter((s) => MACROAREA_SET.has(s));
}

function parseCountries(raw, sepRegex) {
  if (!raw) return [];
  const seen = new Set();
  for (const token of raw.split(sepRegex)) {
    const code = token.trim().toUpperCase();
    if (code) seen.add(code);
  }
  return [...seen].sort();
}

function parseNumberOrNull(raw) {
  if (raw === '' || raw == null) return null;
  const n = Number(raw);
  return Number.isFinite(n) ? n : null;
}

function roundCoord(val) {
  if (val == null || !Number.isFinite(val)) return null;
  return Math.round(val * 10000) / 10000;
}

function parseIntOrNull(raw) {
  if (!raw) return null;
  if (!/^-?\d+$/.test(raw.trim())) return null;
  const n = Number.parseInt(raw.trim(), 10);
  return Number.isSafeInteger(n) ? n : null;
}

function parseAes(raw) {
  const n = parseIntOrNull(raw);
  if (n != null && n >= 1 && n <= 6) return n;
  return null;
}

function parseMed(raw) {
  const n = parseIntOrNull(raw);
  if (n != null && n >= 0 && n <= 4) return n;
  return null;
}

function truncateText(text, maxLen = 180) {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return null;
  if (clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen - 1);
  const lastSpace = slice.lastIndexOf(' ');
  return `${(lastSpace > maxLen * 0.6 ? slice.slice(0, lastSpace) : slice).trimEnd()}…`;
}

const OFFICIAL_TIER_ORDER = { O: 0, D: 1, R: 2, T: 3 };

function encodeOfficialStatus(raw) {
  if (!raw) return [];
  const seen = new Set();
  const entries = [];
  for (const part of raw.split(',')) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const match = trimmed.match(/^(.+?)\s*\[([A-Z0-9]{2,3})\]$/);
    if (!match) continue;
    const kind = match[1].trim().toLowerCase();
    const code = match[2].trim().toUpperCase();
    let tier = 'T';
    if (kind === 'official') tier = 'O';
    else if (kind === 'de facto official') tier = 'D';
    else if (kind === 'regional official') tier = 'R';
    const tag = `${tier}:${code}`;
    if (!seen.has(tag)) {
      seen.add(tag);
      entries.push({ tier, code, tag });
    }
  }
  entries.sort(
    (a, b) =>
      (OFFICIAL_TIER_ORDER[a.tier] ?? 9) - (OFFICIAL_TIER_ORDER[b.tier] ?? 9) ||
      a.code.localeCompare(b.code, 'en')
  );
  return entries.map((e) => e.tag);
}

function parseWritingSystems(raw) {
  if (!raw) return [];
  const seen = new Set();
  const out = [];
  for (const token of raw.split(',')) {
    const code = token.trim();
    if (/^[A-Z][a-z]{3}$/.test(code) && !seen.has(code)) {
      seen.add(code);
      out.push(code);
    }
  }
  return out;
}

function parseLinguaMeta(tsvText) {
  const lines = tsvText.split(/\r?\n/);
  assert.ok(lines.length >= 2, 'linguameta.tsv must contain a header and data rows');
  const header = lines[0].split('\t').map((h) => h.trim());
  const idx = (name) => {
    const i = header.indexOf(name);
    assert.ok(i >= 0, `linguameta.tsv missing required column: ${name}`);
    return i;
  };
  const iBcp = idx('bcp_47_code');
  const iName = idx('english_name');
  const iMacroCode = idx('macrolanguage_bcp_47_code');
  const iIso = idx('iso_639_3_code');
  const iEndonym = idx('endonym');
  const iSpeakers = idx('estimated_number_of_speakers');
  const iScripts = idx('writing_systems');
  const iOfficial = idx('cldr_official_status');
  const iMacro = idx('is_macrolanguage');
  const iGlotto = idx('glottocode');
  const iWikidata = idx('wikidata_id');
  const iDesc = idx('wikidata_description');

  const lmByGlottocode = new Map();
  const lmByIso = new Map();
  const lmByBcp = new Map();
  let rowCount = 0;

  for (let r = 1; r < lines.length; r++) {
    const line = lines[r];
    if (!line) continue;
    const cols = line.split('\t');
    rowCount++;

    const rawSpeakers = (cols[iSpeakers] || '').trim();
    const parsedSp = Number.parseInt(rawSpeakers, 10);
    const speakers = Number.isFinite(parsedSp) && parsedSp > 0 ? parsedSp : null;
    const endonym = (cols[iEndonym] || '').trim() || null;
    const writingSystems = parseWritingSystems(cols[iScripts] || '');
    const official = encodeOfficialStatus(cols[iOfficial] || '');
    const isMacrolanguage = (cols[iMacro] || '').trim() === 'True';
    const gc = (cols[iGlotto] || '').trim();
    const iso = (cols[iIso] || '').trim().toLowerCase();
    const rawWd = (cols[iWikidata] || '').trim();
    const wikidataId = /^Q\d+$/.test(rawWd) ? rawWd : null;
    const description = truncateText(cols[iDesc] || '', 180);

    const record = {
      code: (cols[iBcp] || '').trim(),
      name: (cols[iName] || '').trim(),
      macroCode: (cols[iMacroCode] || '').trim(),
      groupSpeakers: null,
      speakers,
      endonym,
      writingSystems,
      official,
      isMacrolanguage,
      wikidataId,
      description,
    };

    if (record.code) {
      lmByBcp.set(record.code, record);
    }
    if (gc) {
      lmByGlottocode.set(gc, record);
    }
    if (iso && !isMacrolanguage && !lmByIso.has(iso)) {
      lmByIso.set(iso, record);
    }
  }

  return { lmByGlottocode, lmByIso, lmByBcp, rowCount };
}

/**
 * Reconciles macrolanguage figures with their member languages, editing the records in place.
 * Sets `groupSpeakers` = [macrolanguage name, macrolanguage figure] on every member whose own figure is
 * missing or was taken from that total, so the UI can explain where the number comes from.
 */
function reconcileMacrolanguages(lmByBcp) {
  const get = (code) => {
    const record = lmByBcp.get(code);
    assert.ok(record, `LinguaMeta code not found: ${code}`);
    return record;
  };

  for (const { code, field, wrong } of LINGUAMETA_ERRATA) {
    assert.equal(get(code)[field], wrong, `LinguaMeta erratum no longer applies: ${code}.${field}`);
    get(code)[field] = null;
  }

  for (const [macroCode, memberCode] of Object.entries(MACRO_METADATA_DEFAULTS)) {
    const macro = get(macroCode);
    const member = get(memberCode);
    member.endonym ??= macro.endonym;
    if (member.writingSystems.length === 0) member.writingSystems = macro.writingSystems;
    if (member.official.length === 0) member.official = macro.official;
  }

  const membersOf = new Map();
  for (const record of lmByBcp.values()) {
    if (!record.macroCode) continue;
    if (!membersOf.has(record.macroCode)) membersOf.set(record.macroCode, []);
    membersOf.get(record.macroCode).push(record);
  }
  const sumSpeakers = (records) => records.reduce((sum, r) => sum + (r.speakers ?? 0), 0);

  const log = [];
  const singleLanguageMacros = new Set();
  for (const rule of MACRO_SPEAKER_RULES) {
    const macro = get(rule.macro);
    const members = membersOf.get(rule.macro) ?? [];
    assert.ok(macro.speakers, `Macrolanguage without speakers: ${rule.macro}`);

    for (const code of rule.drop ?? []) {
      const member = get(code);
      assert.ok(member.speakers >= macro.speakers, `Drop rule no longer applies: ${code}`);
      log.push(`${member.name}: ${member.speakers.toLocaleString('en-US')} -> none (copied ${macro.name} total)`);
      member.speakers = null;
    }
    if (!rule.to) continue;

    const member = get(rule.to);
    assert.ok(members.includes(member), `${rule.to} is not a member of ${rule.macro}`);
    const expected = rule.replaces ? [rule.replaces] : [null, macro.speakers];
    assert.ok(
      expected.includes(member.speakers),
      `Own figure of ${rule.to} changed (${member.speakers}); review its rule`
    );
    const others = sumSpeakers(members.filter((m) => m !== member));
    const next = rule.mode === 'value' ? macro.speakers : macro.speakers - others;
    assert.ok(next > 0, `Non-positive speakers for ${rule.to}: ${next}`);
    log.push(
      `${member.name}: ${member.speakers?.toLocaleString('en-US') ?? 'none'} -> ${next.toLocaleString('en-US')} (${rule.mode} of ${macro.name})`
    );
    member.speakers = next;
    member.groupSpeakers = [macro.name, macro.speakers];
    if (rule.mode === 'value') singleLanguageMacros.add(rule.macro);
  }

  for (const [macroCode, members] of membersOf) {
    const macro = lmByBcp.get(macroCode);
    if (!macro?.speakers) continue;

    // Guard: a member repeating the group total while its siblings also have figures is a double count
    for (const member of members) {
      if (member.speakers !== macro.speakers || member.groupSpeakers) continue;
      const siblings = sumSpeakers(members.filter((m) => m !== member));
      assert.ok(
        siblings === 0 || REVIEWED_EQUAL_TO_MACRO.has(member.code),
        `Possible double count: ${member.name} repeats the ${macro.name} total (${macro.speakers})`
      );
    }

    if (singleLanguageMacros.has(macroCode)) continue;
    for (const member of members) {
      if (member.speakers == null) member.groupSpeakers = [macro.name, macro.speakers];
    }
    // Families joined straight to a macrolanguage row (e.g. Buriat) can also explain a missing total
    macro.groupSpeakers = [macro.name, macro.speakers];
  }

  return log;
}

function shortLevel(level) {
  if (level === 'family') return 'f';
  if (level === 'language') return 'l';
  if (level === 'dialect') return 'd';
  throw new Error(`Unexpected level: ${level}`);
}

function pickMajorityKey(counts) {
  let bestKey = '';
  let bestCount = -1;
  for (const [key, count] of counts.entries()) {
    if (count > bestCount || (count === bestCount && key.localeCompare(bestKey, 'en') < 0)) {
      bestKey = key;
      bestCount = count;
    }
  }
  return bestKey;
}

function formatBytes(bytes) {
  return `${bytes.toLocaleString('en-US')} B (${(bytes / 1024).toFixed(1)} KB)`;
}

async function fileExistsNonEmpty(filePath) {
  try {
    const stat = await fs.stat(filePath);
    return stat.isFile() && stat.size > 0;
  } catch {
    return false;
  }
}

function assertChecksum(src, buf) {
  const actual = createHash('sha256').update(buf).digest('hex');
  assert.equal(
    actual,
    src.sha256,
    `Checksum mismatch for ${src.name}. Delete data-raw/${src.name} to download the pinned version again.`
  );
}

async function ensureSourcesCached() {
  await fs.mkdir(RAW_DIR, { recursive: true });
  for (const src of SOURCES) {
    const dest = path.join(RAW_DIR, src.name);
    if (await fileExistsNonEmpty(dest)) {
      const cached = await fs.readFile(dest);
      assertChecksum(src, cached);
      console.log(`[cache] ${src.name} (${formatBytes(cached.length)})`);
      continue;
    }
    console.log(`[download] ${src.name} <- ${src.url}`);
    const res = await fetch(src.url, { redirect: 'follow' });
    if (!res.ok) {
      throw new Error(`Failed downloading ${src.url}: HTTP ${res.status} ${res.statusText}`);
    }
    const buf = Buffer.from(await res.arrayBuffer());
    assertChecksum(src, buf);
    await fs.writeFile(dest, buf);
    console.log(`[saved] ${src.name} (${formatBytes(buf.length)})`);
  }
}

async function readZipEntry(zipPath, entryName) {
  const { stdout } = await execFileAsync('unzip', ['-p', zipPath, entryName], {
    maxBuffer: 64 * 1024 * 1024,
    encoding: 'utf8',
  });
  return stdout;
}

function verifyNodePath(tree, targetId) {
  const pathNodes = [];
  function dfs(node) {
    pathNodes.push(node.id);
    if (node.id === targetId) return true;
    if (node.ch) {
      for (const child of node.ch) {
        if (dfs(child)) return true;
      }
    }
    pathNodes.pop();
    return false;
  }
  return dfs(tree) ? pathNodes : null;
}

async function main() {
  const t0 = Date.now();
  await ensureSourcesCached();

  console.log('[parse] Reading Glottolog 5.4 CSV files & LinguaMeta TSV...');
  const [languoidText, languagesText, valuesText, linguaMetaText] = await Promise.all([
    readZipEntry(path.join(RAW_DIR, 'glottolog_languoid.csv.zip'), 'languoid.csv'),
    fs.readFile(path.join(RAW_DIR, 'languages.csv'), 'utf8'),
    fs.readFile(path.join(RAW_DIR, 'values.csv'), 'utf8'),
    fs.readFile(path.join(RAW_DIR, 'linguameta.tsv'), 'utf8'),
  ]);

  const languoidRows = rowsToObjects(parseCsv(languoidText));
  const cldfLangRows = rowsToObjects(parseCsv(languagesText));
  const valueRows = rowsToObjects(parseCsv(valuesText));
  const { lmByGlottocode, lmByIso, lmByBcp, rowCount: linguaMetaRows } = parseLinguaMeta(linguaMetaText);
  const speakerCorrections = reconcileMacrolanguages(lmByBcp);

  console.log(
    `[parse] Rows: languoid=${languoidRows.length}, languages=${cldfLangRows.length}, values=${valueRows.length}, linguameta=${linguaMetaRows}`
  );

  // Build lookups from languages.csv
  const cldfById = new Map();
  for (const row of cldfLangRows) {
    const id = row.ID || row.Glottocode;
    assert.ok(id, 'languages.csv row missing ID');
    cldfById.set(id, row);
  }

  // Extract category, aes, and med from values.csv
  const categoryById = new Map();
  const aesById = new Map();
  const medById = new Map();
  let duplicateCategories = 0;
  let duplicateAes = 0;
  let duplicateMed = 0;
  for (const row of valueRows) {
    const param = row.Parameter_ID;
    const id = row.Language_ID;
    if (param === 'category') {
      const rawCat = row.Value || (row.Code_ID ? row.Code_ID.replace(/^category-/, '') : '');
      const cat = normalizeCategory(rawCat);
      if (categoryById.has(id)) duplicateCategories++;
      if (cat) categoryById.set(id, cat);
    } else if (param === 'aes') {
      const aes = parseAes(row.Value);
      if (aesById.has(id)) duplicateAes++;
      if (aes != null) aesById.set(id, aes);
    } else if (param === 'med') {
      const med = parseMed(row.Value);
      if (medById.has(id)) duplicateMed++;
      if (med != null) medById.set(id, med);
    }
  }
  if (duplicateCategories > 0 || duplicateAes > 0 || duplicateMed > 0) {
    console.warn(
      `[warn] Duplicate values.csv entries: category=${duplicateCategories}, aes=${duplicateAes}, med=${duplicateMed}`
    );
  }

  // Build internal node map from languoid.csv joined with languages.csv, values.csv, and LinguaMeta
  const nodes = new Map();
  let lmMatchedByGc = 0;
  let lmMatchedByIso = 0;
  for (const row of languoidRows) {
    const id = row.id.trim();
    assert.ok(id, 'languoid.csv row missing id');
    assert.ok(!nodes.has(id), `Duplicate Glottocode in languoid.csv: ${id}`);

    const cldf = cldfById.get(id);
    const level = row.level.trim();
    const l = shortLevel(level);

    const rawMacros = cldf ? parseMacroareas(cldf.Macroarea) : [];
    const cldfCountries = cldf ? parseCountries(cldf.Countries, /[;]+/) : [];
    const langCountries = parseCountries(row.country_ids, /\s+/);
    const sourceCountries = cldfCountries.length > 0 ? cldfCountries : langCountries;
    const countries = EXTRA_COUNTRIES[id]
      ? [...new Set([...sourceCountries, ...EXTRA_COUNTRIES[id]])].sort()
      : sourceCountries;

    const cldfLat = cldf ? parseNumberOrNull(cldf.Latitude) : null;
    const cldfLon = cldf ? parseNumberOrNull(cldf.Longitude) : null;
    const langLat = parseNumberOrNull(row.latitude);
    const langLon = parseNumberOrNull(row.longitude);

    const lat = roundCoord(cldfLat ?? langLat);
    const lon = roundCoord(cldfLon ?? langLon);

    const iso = (cldf?.ISO639P3code || row.iso639P3code || '').trim() || null;
    const fy = cldf ? parseIntOrNull(cldf.First_Year_Of_Documentation) : null;
    const ly = cldf ? parseIntOrNull(cldf.Last_Year_Of_Documentation) : null;
    const isIsolate = (cldf?.Is_Isolate || '').trim().toLowerCase() === 'true';

    const defaultCategory =
      level === 'family' ? 'Family' : level === 'language' ? 'Spoken L1 Language' : 'Dialect';
    const category = categoryById.get(id) || defaultCategory;
    const aes = aesById.get(id) ?? null;
    const med = medById.get(id) ?? null;

    let lm = lmByGlottocode.get(id);
    if (lm) {
      lmMatchedByGc++;
    } else if (iso) {
      lm = lmByIso.get(iso.toLowerCase());
      if (lm) lmMatchedByIso++;
    }

    // Only attach direct speaker figures to language/dialect nodes; families aggregate strictly bottom-up
    const directSp = l === 'l' || l === 'd' ? (lm?.speakers ?? null) : null;
    const endonym =
      lm?.endonym && lm.endonym.toLowerCase() !== row.name.trim().toLowerCase()
        ? lm.endonym
        : null;

    nodes.set(id, {
      id,
      parentId: row.parent_id.trim(),
      familyId: row.family_id.trim(),
      name: row.name,
      bookkeeping: row.bookkeeping.trim() === 'True',
      level,
      l,
      category,
      rawMacros,
      macroarea: rawMacros.length === 1 ? rawMacros[0] : '',
      countries,
      iso,
      aes,
      med,
      directSp,
      groupSpeakers: lm?.groupSpeakers ?? null,
      hasDerivedSp: Boolean(lm?.speakers && lm.groupSpeakers && !lm.isMacrolanguage),
      endonym,
      writingSystems: lm?.writingSystems ?? [],
      official: lm?.official ?? [],
      wikidataId: lm?.wikidataId ?? null,
      description: lm?.description ?? null,
      lat,
      lon,
      fy,
      ly,
      isIsolate,
      glottologCounts: {
        f: parseIntOrNull(row.child_family_count) ?? 0,
        l: parseIntOrNull(row.child_language_count) ?? 0,
        d: parseIntOrNull(row.child_dialect_count) ?? 0,
      },
      children: [],
      // Computed in post-order pass:
      lc: 0,
      dc: 0,
      fc: 0,
      sp: 0,
      spc: 0,
      maxDepth: 0,
      langMacroCounts: new Map(),
      dialectMacroCounts: new Map(),
      countryCounts: new Map(),
      scriptCounts: new Map(),
      rootId: '',
    });
  }

  // Validate zero orphans and wire parent -> children edges
  const roots = [];
  let orphans = 0;
  for (const node of nodes.values()) {
    if (!node.parentId) {
      roots.push(node);
      continue;
    }
    const parent = nodes.get(node.parentId);
    if (!parent) {
      orphans++;
      console.error(`[error] Orphan node ${node.id} references missing parent ${node.parentId}`);
      continue;
    }
    parent.children.push(node);
  }
  assert.equal(orphans, 0, `Expected 0 orphan nodes, found ${orphans}`);

  // Cross-check languages.csv / languoid.csv coverage
  let onlyInCldf = 0;
  for (const id of cldfById.keys()) {
    if (!nodes.has(id)) onlyInCldf++;
  }
  assert.equal(onlyInCldf, 0, `Found ${onlyInCldf} nodes in languages.csv missing from languoid.csv`);

  // Post-order propagation (recursive DFS; Glottolog depth is ~12 max, safe on stack)
  let visitedCount = 0;
  function propagate(node) {
    visitedCount++;
    let lc = node.l === 'l' ? 1 : 0;
    let dc = 0;
    let fc = 0;
    let maxChildNonDialectDepth = -1;
    let childDialectSp = 0;
    let childFamilyOrLangSp = 0;
    let childFamilyOrLangSpc = 0;

    const langMacroCounts = new Map();
    const dialectMacroCounts = new Map();
    const countryCounts = new Map();
    const scriptCounts = new Map();

    if (node.rawMacros.length === 1) {
      const m = node.rawMacros[0];
      if (node.l === 'l') langMacroCounts.set(m, 1);
      else if (node.l === 'd') dialectMacroCounts.set(m, 1);
    }

    for (const c of node.countries) {
      countryCounts.set(c, 1);
    }

    if (node.l === 'l' && node.writingSystems.length > 0) {
      for (const sc of node.writingSystems) {
        scriptCounts.set(sc, 1);
      }
    }

    for (const child of node.children) {
      propagate(child);
      lc += child.lc;
      dc += child.dc + (child.l === 'd' ? 1 : 0);
      fc += child.fc + (child.l === 'f' ? 1 : 0);

      if (child.l !== 'd') {
        if (child.maxDepth > maxChildNonDialectDepth) {
          maxChildNonDialectDepth = child.maxDepth;
        }
        childFamilyOrLangSp += child.sp;
        childFamilyOrLangSpc += child.spc;
      } else {
        childDialectSp += child.sp;
      }

      for (const [m, count] of child.langMacroCounts.entries()) {
        langMacroCounts.set(m, (langMacroCounts.get(m) ?? 0) + count);
      }
      for (const [m, count] of child.dialectMacroCounts.entries()) {
        dialectMacroCounts.set(m, (dialectMacroCounts.get(m) ?? 0) + count);
      }
      for (const [c, count] of child.countryCounts.entries()) {
        countryCounts.set(c, (countryCounts.get(c) ?? 0) + count);
      }
      for (const [sc, count] of child.scriptCounts.entries()) {
        scriptCounts.set(sc, (scriptCounts.get(sc) ?? 0) + count);
      }
    }

    if (node.l === 'd') {
      node.sp = node.directSp && node.directSp > 0 ? node.directSp : childDialectSp;
      node.spc = 0;
    } else if (node.l === 'l') {
      node.sp = node.directSp && node.directSp > 0 ? node.directSp : childDialectSp;
      node.spc = node.sp > 0 ? 1 : 0;
    } else {
      node.sp = childFamilyOrLangSp;
      node.spc = childFamilyOrLangSpc;
    }

    node.lc = lc;
    node.dc = dc;
    node.fc = fc;
    node.maxDepth = maxChildNonDialectDepth >= 0 ? maxChildNonDialectDepth + 1 : 0;
    node.langMacroCounts = langMacroCounts;
    node.dialectMacroCounts = dialectMacroCounts;
    node.countryCounts = countryCounts;
    node.scriptCounts = scriptCounts;

    // Resolve missing or multi-value macroarea to a single canonical macroarea when possible.
    if (!node.macroarea) {
      if (node.l === 'f') {
        node.macroarea =
          pickMajorityKey(langMacroCounts) ||
          pickMajorityKey(dialectMacroCounts) ||
          node.rawMacros[0] ||
          '';
      } else if (node.l === 'l') {
        node.macroarea =
          MULTI_MACRO_LANGUAGE_FALLBACK[node.id] ||
          pickMajorityKey(dialectMacroCounts) ||
          node.rawMacros[0] ||
          '';
      } else {
        node.macroarea = pickMajorityKey(dialectMacroCounts) || node.rawMacros[0] || '';
      }
    }

    // Sort children by (lc desc, name asc)
    node.children.sort((a, b) => {
      if (b.lc !== a.lc) return b.lc - a.lc;
      return a.name.localeCompare(b.name, 'en');
    });
  }

  for (const root of roots) {
    propagate(root);
  }
  assert.equal(
    visitedCount,
    nodes.size,
    `Cycle or disconnected node detected: visited ${visitedCount} of ${nodes.size}`
  );

  // Propagate rootId and inherit missing dialect macroarea from parent when available
  function assignRootAndFallbackMacro(node, rootId, inheritedMacro) {
    node.rootId = rootId;
    if (!node.macroarea && node.l === 'd' && inheritedMacro) {
      node.macroarea = inheritedMacro;
    }
    const nextMacro = node.macroarea || inheritedMacro;
    for (const child of node.children) {
      assignRootAndFallbackMacro(child, rootId, nextMacro);
    }
  }

  // Classify roots
  const rootKinds = {};
  const rootNames = {};
  const rootSummaries = [];
  const familyRoots = [];
  const isolateRoots = [];
  const specialRoots = [];

  for (const root of roots) {
    const catNorm = normalizeCategory(root.category);
    let kind;
    if (
      catNorm === 'Pseudo Family' ||
      root.bookkeeping ||
      SPECIAL_ROOT_IDS.has(root.id) ||
      (root.level === 'language' && catNorm !== 'Spoken L1 Language')
    ) {
      kind = 'special';
    } else if (
      root.level === 'language' &&
      (catNorm === 'Spoken L1 Language' || root.isIsolate)
    ) {
      kind = 'isolate';
    } else {
      kind = 'family';
    }

    rootKinds[root.id] = kind;
    rootNames[root.id] = root.name;
    assignRootAndFallbackMacro(root, root.id, root.macroarea);

    if (kind === 'family') familyRoots.push(root);
    else if (kind === 'isolate') isolateRoots.push(root);
    else specialRoots.push(root);

    const countries =
      kind === 'isolate'
        ? root.countries
        : [...root.countryCounts.entries()]
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
            .map(([c]) => c);

    const topWritingSystems =
      kind === 'isolate'
        ? root.writingSystems
        : [...root.scriptCounts.entries()]
            .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'en'))
            .slice(0, 4)
            .map(([sc]) => sc);

    rootSummaries.push({
      id: root.id,
      name: root.name,
      kind,
      category: root.category,
      macroarea: root.macroarea,
      countries,
      languageCount: root.lc,
      dialectCount: root.dc,
      subfamilyCount: root.fc,
      maxDepth: root.maxDepth,
      speakerCount: root.sp,
      speakersRecordedLanguages: root.spc,
      endonym: root.endonym,
      writingSystems: topWritingSystems,
      med: root.med,
      wikidataId: root.wikidataId,
      iso: root.iso,
      aes: root.aes,
      lat: root.lat,
      lon: root.lon,
      es: spanishDisplayName(root) ?? undefined,
    });
  }

  // Sort roots by languageCount desc, name asc
  rootSummaries.sort((a, b) => {
    if (b.languageCount !== a.languageCount) return b.languageCount - a.languageCount;
    return a.name.localeCompare(b.name, 'en');
  });

  // Check child count agreement against languoid.csv for families/roots
  let countMismatches = 0;
  for (const node of nodes.values()) {
    if (node.l === 'f') {
      if (node.fc !== node.glottologCounts.f || node.lc !== node.glottologCounts.l || node.dc !== node.glottologCounts.d) {
        countMismatches++;
      }
    }
  }

  // First alias, except for branches, which read better as "Lenguas eslavas" than "Eslavas"
  function spanishDisplayName(node) {
    const aliases = SPANISH_ALIASES[node.id]?.split('|');
    if (!aliases) return null;
    const plural = node.l === 'f' && node.parentId ? aliases.find((a) => a.startsWith('lenguas ')) : null;
    return plural ? `L${plural.slice(1)}` : aliases[0];
  }

  // Build slim TreeNode representation
  function toTreeNode(node) {
    const out = {
      id: node.id,
      n: node.name,
      l: node.l,
      k: node.category,
    };
    if (node.iso) out.iso = node.iso;
    if (node.macroarea) out.m = node.macroarea;
    if (node.countries.length > 0) out.c = node.countries;
    if (node.aes != null) out.aes = node.aes;
    if (node.med != null) out.med = node.med;
    if (node.sp > 0) out.sp = node.sp;
    if (node.l === 'f' && node.spc > 0) out.spc = node.spc;
    // [macrolanguage name, figure]: source of a derived count, or the only figure there is
    if (node.groupSpeakers && node.l !== 'd' && (node.sp === 0 || node.hasDerivedSp)) {
      out.gs = node.groupSpeakers;
    }
    if (node.endonym) out.en = node.endonym;
    const spanishName = spanishDisplayName(node);
    if (spanishName) out.es = spanishName;
    if (node.writingSystems.length > 0) out.ws = node.writingSystems;
    if (node.official.length > 0) out.of = node.official;
    if (node.wikidataId) out.wd = node.wikidataId;
    if (node.description) out.desc = node.description;
    if (node.lat != null) out.lat = node.lat;
    if (node.lon != null) out.lon = node.lon;
    if (node.fy != null) out.fy = node.fy;
    if (node.ly != null) out.ly = node.ly;
    out.lc = node.lc;
    out.dc = node.dc;
    out.fc = node.fc;
    if (node.children.length > 0) {
      out.ch = node.children.map(toTreeNode);
    }
    return out;
  }

  // Validate all Spanish alias keys exist
  for (const id of Object.keys(SPANISH_ALIASES)) {
    assert.ok(nodes.has(id), `Spanish alias Glottocode not found in Glottolog 5.4: ${id}`);
  }

  // Totals
  let totalLanguages = 0;
  let totalNonLanguageEntries = 0;
  let totalDialects = 0;
  let totalFamilyNodes = 0;
  let totalRecordedSpeakers = 0;
  let languagesWithSpeakersCount = 0;
  let nodesWithMedCount = 0;
  for (const node of nodes.values()) {
    if (node.med != null) nodesWithMedCount++;
    if (node.l === 'l' && NON_LANGUAGE_ROOT_IDS.has(node.rootId)) {
      totalNonLanguageEntries++;
    } else if (node.l === 'l') {
      totalLanguages++;
      if (node.sp > 0) {
        totalRecordedSpeakers += node.sp;
        languagesWithSpeakersCount++;
      }
    } else if (node.l === 'd') {
      totalDialects++;
    } else if (node.l === 'f') {
      totalFamilyNodes++;
    }
  }

  const overview = {
    meta: {
      ...DATASET_META,
      totalLanguoids: nodes.size,
      totalFamilies: familyRoots.length,
      totalIsolates: isolateRoots.length,
      totalLanguages,
      totalNonLanguageEntries,
      totalDialects,
      totalSpecialGroups: specialRoots.length,
      totalRecordedSpeakers,
      languagesWithSpeakersCount,
    },
    roots: rootSummaries,
  };

  // Build isolates map
  const isolatesObj = {};
  const sortedIsolates = [...isolateRoots].sort((a, b) => a.name.localeCompare(b.name, 'en'));
  for (const root of sortedIsolates) {
    isolatesObj[root.id] = toTreeNode(root);
  }

  // Build search index (merge Spanish aliases + native endonym for direct native-script search)
  const sortedNodesForSearch = [...nodes.values()].sort((a, b) => {
    if (b.lc !== a.lc) return b.lc - a.lc;
    return a.name.localeCompare(b.name, 'en');
  });
  const searchItems = sortedNodesForSearch.map((node) => {
    const macroIdx = node.macroarea ? (MACROAREA_INDEX.get(node.macroarea) ?? -1) : -1;
    const baseAlias = SPANISH_ALIASES[node.id] ?? '';
    let combinedAlt = baseAlias;
    if (node.endonym) {
      const existingLower = new Set(
        baseAlias
          .split('|')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean)
      );
      if (!existingLower.has(node.endonym.toLowerCase())) {
        combinedAlt = baseAlias ? `${baseAlias}|${node.endonym}` : node.endonym;
      }
    }
    const row = [node.id, node.name, node.l, node.rootId, node.iso ?? '', macroIdx, combinedAlt];
    const es = spanishDisplayName(node);
    if (es) row.push(es);
    return row;
  });

  const searchIndex = {
    macroareas: CANONICAL_MACROAREAS,
    rootNames,
    rootKinds,
    items: searchItems,
  };

  // One compact row per located language, for the globe
  const globeRootIndex = new Map();
  const globeItems = [];
  for (const node of nodes.values()) {
    if (node.l !== 'l' || node.lat == null || node.lon == null) continue;
    if (NON_LANGUAGE_ROOT_IDS.has(node.rootId)) continue;
    if (!globeRootIndex.has(node.rootId)) globeRootIndex.set(node.rootId, globeRootIndex.size);
    globeItems.push([
      node.id,
      node.name,
      globeRootIndex.get(node.rootId),
      Math.round(node.lat * 100) / 100,
      Math.round(node.lon * 100) / 100,
      node.aes ?? 0,
      node.macroarea ? (MACROAREA_INDEX.get(node.macroarea) ?? -1) : -1,
      node.sp ?? 0,
      node.iso ?? '',
      spanishDisplayName(node) ?? '',
      node.countries.join(' '),
    ]);
  }
  globeItems.sort((a, b) => a[0].localeCompare(b[0], 'en'));
  const globeJson = JSON.stringify({
    macroareas: CANONICAL_MACROAREAS,
    roots: [...globeRootIndex.keys()].map((id) => {
      const root = nodes.get(id);
      return [id, root.name, spanishDisplayName(root) ?? ''];
    }),
    items: globeItems,
  });

  // Clean output dirs and write JSON files
  await fs.rm(TREES_DIR, { recursive: true, force: true });
  await fs.mkdir(TREES_DIR, { recursive: true });

  const overviewJson = JSON.stringify(overview);
  const isolatesJson = JSON.stringify(isolatesObj);
  const searchIndexJson = JSON.stringify(searchIndex);

  await Promise.all([
    fs.writeFile(path.join(OUT_DIR, 'overview.json'), overviewJson, 'utf8'),
    fs.writeFile(path.join(OUT_DIR, 'isolates.json'), isolatesJson, 'utf8'),
    fs.writeFile(path.join(OUT_DIR, 'search-index.json'), searchIndexJson, 'utf8'),
    fs.writeFile(path.join(OUT_DIR, 'globe.json'), globeJson, 'utf8'),
  ]);

  let largestTree = { id: '', bytes: 0 };
  let totalTreeBytes = 0;
  const treeRoots = [...familyRoots, ...specialRoots];
  const writtenTrees = new Map();

  for (const root of treeRoots) {
    const treeObj = toTreeNode(root);
    const json = JSON.stringify(treeObj);
    const bytes = Buffer.byteLength(json, 'utf8');
    totalTreeBytes += bytes;
    if (bytes > largestTree.bytes) {
      largestTree = { id: root.id, name: root.name, bytes };
    }
    await fs.writeFile(path.join(TREES_DIR, `${root.id}.json`), json, 'utf8');
    if (['indo1319', 'quec1387', 'sino1245', 'atla1278'].includes(root.id)) {
      writtenTrees.set(root.id, treeObj);
    }
  }

  // Automated assertions
  console.log('[verify] Running automated assertions...');
  assert.ok(nodes.size >= 27000 && nodes.size <= 28000, `Unexpected totalLanguoids: ${nodes.size}`);
  assert.equal(specialRoots.length, 8, `Expected 8 special groups, got ${specialRoots.length}`);
  assert.ok(
    familyRoots.length >= 230 && familyRoots.length <= 260,
    `Unexpected family count: ${familyRoots.length}`
  );
  assert.ok(
    isolateRoots.length >= 170 && isolateRoots.length <= 200,
    `Unexpected isolate count: ${isolateRoots.length}`
  );
  assert.equal(
    familyRoots.length + isolateRoots.length + specialRoots.length,
    roots.length,
    'Root classification sum mismatch'
  );
  assert.equal(
    totalFamilyNodes + totalLanguages + totalNonLanguageEntries + totalDialects,
    nodes.size,
    'Level count sum mismatch'
  );
  assert.equal(searchItems.length, nodes.size, 'search-index items length mismatch');

  assert.ok(
    globeItems.length >= 7600 && globeItems.length <= totalLanguages,
    `Unexpected number of located languages: ${globeItems.length}`
  );

  // Re-read generated JSONs for verified target paths & LinguaMeta/MED enrichment checks
  const checkTargets = [
    { id: 'stan1288', expectedName: 'Spanish', container: 'indo1319' },
    { id: 'russ1263', expectedName: 'Russian', container: 'indo1319' },
    { id: 'cusc1236', expectedName: 'Cusco Quechua', container: 'quec1387' },
    { id: 'basq1248', expectedName: 'Basque', container: 'isolates' },
    { id: 'mand1415', expectedName: 'Mandarin Chinese', container: 'sino1245' },
    { id: 'swah1253', expectedName: 'Swahili', container: 'atla1278' },
  ];

  const verifiedPaths = [];
  const treeCache = new Map();
  const getTreeNode = async (container, id) => {
    if (!treeCache.has(container)) {
      const filePath =
        container === 'isolates'
          ? path.join(OUT_DIR, 'isolates.json')
          : path.join(TREES_DIR, `${container}.json`);
      treeCache.set(container, JSON.parse(await fs.readFile(filePath, 'utf8')));
    }
    const parsed = treeCache.get(container);
    if (container === 'isolates') return { node: parsed[id], path: [id] };
    const p = verifyNodePath(parsed, id);
    if (!p) return { node: null, path: null };
    let cur = parsed;
    for (let i = 1; i < p.length; i++) {
      cur = cur.ch.find((c) => c.id === p[i]);
    }
    return { node: cur, path: p };
  };

  for (const t of checkTargets) {
    const { node, path: p } = await getTreeNode(t.container, t.id);
    assert.ok(node && p, `Missing ${t.id} in ${t.container}`);
    assert.equal(node.n, t.expectedName);
    verifiedPaths.push(
      t.container === 'isolates'
        ? `${t.id} (${node.n}) -> isolates.json [${node.id}] sp=${node.sp ?? 0} med=${node.med ?? '-'}`
        : `${t.id} (${t.expectedName}) -> ${p.join(' > ')} sp=${node.sp ?? 0} med=${node.med ?? '-'}`
    );
  }

  const spa = (await getTreeNode('indo1319', 'stan1288')).node;
  assert.ok(spa.sp >= 400_000_000, `Unexpected Spanish speakers: ${spa.sp}`);
  assert.equal(spa.en, 'español', `Unexpected Spanish endonym: ${spa.en}`);
  assert.ok(spa.ws?.includes('Latn'), 'Spanish missing Latn script');
  assert.equal(spa.wd, 'Q1321', `Unexpected Spanish Wikidata ID: ${spa.wd}`);
  assert.equal(spa.med, 0, `Unexpected Spanish MED: ${spa.med}`);

  const rus = (await getTreeNode('indo1319', 'russ1263')).node;
  assert.ok(rus.sp >= 150_000_000, `Unexpected Russian speakers: ${rus.sp}`);
  assert.equal(rus.en, 'русский', `Unexpected Russian endonym: ${rus.en}`);
  assert.ok(rus.ws?.includes('Cyrl'), 'Russian missing Cyrl script');

  const eu = (await getTreeNode('isolates', 'basq1248')).node;
  assert.ok(eu.sp >= 500_000, `Unexpected Basque speakers: ${eu.sp}`);
  assert.equal(eu.en, 'euskara', `Unexpected Basque endonym: ${eu.en}`);
  assert.equal(eu.med, 0, `Unexpected Basque MED: ${eu.med}`);

  const indo = treeCache.get('indo1319');
  assert.ok(indo.sp >= 2_500_000_000, `Unexpected Indo-European speakers: ${indo.sp}`);
  assert.ok(indo.spc >= 300, `Unexpected Indo-European recorded languages: ${indo.spc}`);

  // Mandarin once carried the total of all Chinese languages on top of its siblings' own figures
  const sinitic = (await getTreeNode('sino1245', 'sini1245')).node;
  assert.ok(
    sinitic.sp >= 1_200_000_000 && sinitic.sp <= 1_350_000_000,
    `Unexpected Sinitic speakers (double count?): ${sinitic.sp}`
  );
  const swahili = (await getTreeNode('atla1278', 'swah1253')).node;
  assert.ok(swahili.sp >= 100_000_000, `Unexpected Swahili speakers: ${swahili.sp}`);
  assert.ok(
    totalRecordedSpeakers >= 9_000_000_000 && totalRecordedSpeakers <= 9_700_000_000,
    `Unexpected total speakers, review LinguaMeta changes: ${totalRecordedSpeakers}`
  );

  // Validate root tree files exist
  const treeFileList = await fs.readdir(TREES_DIR);
  assert.equal(
    treeFileList.length,
    treeRoots.length,
    `Expected ${treeRoots.length} tree JSON files, found ${treeFileList.length}`
  );

  // Measure sizes
  const overviewBytes = Buffer.byteLength(overviewJson, 'utf8');
  const isolatesBytes = Buffer.byteLength(isolatesJson, 'utf8');
  const searchBytes = Buffer.byteLength(searchIndexJson, 'utf8');

  const topTrees = [];
  for (const f of treeFileList) {
    const stat = await fs.stat(path.join(TREES_DIR, f));
    topTrees.push({ file: f, bytes: stat.size });
  }
  topTrees.sort((a, b) => b.bytes - a.bytes);

  // Check size budgets (warn if close or exceeded)
  const budgets = [
    { label: 'overview.json', bytes: overviewBytes, limit: 350 * 1024 },
    { label: 'search-index.json', bytes: searchBytes, limit: 2.8 * 1024 * 1024 },
    { label: 'globe.json', bytes: Buffer.byteLength(globeJson, 'utf8'), limit: 700 * 1024 },
    { label: `largest tree (${largestTree.id}.json)`, bytes: largestTree.bytes, limit: 1200 * 1024 },
  ];
  const budgetWarnings = [];
  for (const b of budgets) {
    if (b.bytes > b.limit) {
      budgetWarnings.push(
        `EXCEEDED: ${b.label} = ${formatBytes(b.bytes)} > ${formatBytes(b.limit)}`
      );
    } else if (b.bytes > b.limit * 0.85) {
      budgetWarnings.push(
        `NEAR LIMIT: ${b.label} = ${formatBytes(b.bytes)} (limit ${formatBytes(b.limit)})`
      );
    }
  }

  const elapsedSec = ((Date.now() - t0) / 1000).toFixed(2);
  console.log('\n=== Glottolog 5.4 + LinguaMeta Build Summary ===');
  console.log(`Elapsed: ${elapsedSec}s`);
  console.log(`Total languoids: ${nodes.size}`);
  console.log(`Roots: ${roots.length} (families=${familyRoots.length}, isolates=${isolateRoots.length}, special=${specialRoots.length}; family-level roots incl. special=${familyRoots.length + specialRoots.length})`);
  console.log(`Levels: familyNodes=${totalFamilyNodes}, languages=${totalLanguages} (+${totalNonLanguageEntries} non-language entries), dialects=${totalDialects}`);
  console.log('Macrolanguage speaker corrections:');
  for (const line of speakerCorrections) console.log(`  - ${line}`);
  console.log(`LinguaMeta matched: glottocode=${lmMatchedByGc}, isoFallback=${lmMatchedByIso}`);
  console.log(`Languages with speakers: ${languagesWithSpeakersCount} / ${totalLanguages} (total recorded speakers: ${totalRecordedSpeakers.toLocaleString('en-US')})`);
  console.log(`Nodes with Glottolog MED: ${nodesWithMedCount}`);
  console.log(`Family count mismatches vs languoid.csv child_*_count: ${countMismatches}`);
  console.log(`Root macroarea counts:`);
  const rootMacroStats = {};
  for (const r of rootSummaries) {
    const key = r.macroarea || '<empty>';
    rootMacroStats[key] = (rootMacroStats[key] || 0) + 1;
  }
  console.log(' ', rootMacroStats);
  console.log(`Spanish aliases applied: ${Object.keys(SPANISH_ALIASES).length}`);
  console.log('Verified paths:');
  for (const vp of verifiedPaths) console.log(`  - ${vp}`);
  console.log('Sizes:');
  console.log(`  - overview.json: ${formatBytes(overviewBytes)}`);
  console.log(`  - isolates.json: ${formatBytes(isolatesBytes)}`);
  console.log(`  - search-index.json: ${formatBytes(searchBytes)}`);
  console.log(`  - globe.json: ${formatBytes(Buffer.byteLength(globeJson, 'utf8'))} (${globeItems.length} languages)`);
  console.log(`  - trees/ (${treeFileList.length} files): total ${formatBytes(totalTreeBytes)}`);
  console.log('Top 5 largest trees:');
  for (const tt of topTrees.slice(0, 5)) {
    console.log(`  - trees/${tt.file}: ${formatBytes(tt.bytes)}`);
  }
  console.log('Top 5 families by languageCount:');
  for (const r of rootSummaries.slice(0, 5)) {
    console.log(`  - ${r.id} (${r.name}, ${r.kind}): lc=${r.languageCount}, sp=${r.speakerCount.toLocaleString('en-US')} (${r.speakersRecordedLanguages}/${r.languageCount}), dc=${r.dialectCount}, fc=${r.subfamilyCount}, m=${r.macroarea}`);
  }
  console.log('Top 8 families by speakerCount:');
  for (const r of [...rootSummaries].sort((a, b) => b.speakerCount - a.speakerCount).slice(0, 8)) {
    console.log(`  - ${r.id} (${r.name}, ${r.kind}): sp=${r.speakerCount.toLocaleString('en-US')} (${r.speakersRecordedLanguages}/${r.languageCount} langs), scripts=${r.writingSystems.join(',')}`);
  }
  if (budgetWarnings.length > 0) {
    console.warn('Size budget warnings:');
    for (const w of budgetWarnings) console.warn(`  ! ${w}`);
  } else {
    console.log('All size budgets passed with headroom.');
  }
}

main().catch((err) => {
  console.error('[fatal]', err);
  process.exit(1);
});
