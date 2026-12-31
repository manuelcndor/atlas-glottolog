import type { UiLang } from './i18n';

export interface StartLanguage {
  id: string;
  rootId: string;
  name: Record<UiLang, string>;
}

const make = (id: string, rootId: string, en: string, es: string, ru: string): StartLanguage => ({
  id,
  rootId,
  name: { en, es, ru },
});

const IE = 'indo1319';

/** Keyed by the language codes browsers report, plus a few ISO 639-3 codes for regional ones. */
export const START_LANGUAGES: Record<string, StartLanguage> = {
  es: make('stan1288', IE, 'Spanish', 'Español', 'Испанский'),
  en: make('stan1293', IE, 'English', 'Inglés', 'Английский'),
  pt: make('port1283', IE, 'Portuguese', 'Portugués', 'Португальский'),
  fr: make('stan1290', IE, 'French', 'Francés', 'Французский'),
  de: make('stan1295', IE, 'German', 'Alemán', 'Немецкий'),
  it: make('ital1282', IE, 'Italian', 'Italiano', 'Итальянский'),
  ca: make('stan1289', IE, 'Catalan', 'Catalán', 'Каталанский'),
  gl: make('gali1258', IE, 'Galician', 'Gallego', 'Галисийский'),
  eu: make('basq1248', 'basq1248', 'Basque', 'Euskera', 'Баскский'),
  oc: make('occi1239', IE, 'Occitan', 'Occitano', 'Окситанский'),
  ro: make('roma1327', IE, 'Romanian', 'Rumano', 'Румынский'),
  nl: make('dutc1256', IE, 'Dutch', 'Neerlandés', 'Нидерландский'),
  sv: make('swed1254', IE, 'Swedish', 'Sueco', 'Шведский'),
  da: make('dani1285', IE, 'Danish', 'Danés', 'Датский'),
  is: make('icel1247', IE, 'Icelandic', 'Islandés', 'Исландский'),
  cy: make('wels1247', IE, 'Welsh', 'Galés', 'Валлийский'),
  ga: make('iris1253', IE, 'Irish', 'Irlandés', 'Ирландский'),
  ru: make('russ1263', IE, 'Russian', 'Ruso', 'Русский'),
  uk: make('ukra1253', IE, 'Ukrainian', 'Ucraniano', 'Украинский'),
  be: make('bela1254', IE, 'Belarusian', 'Bielorruso', 'Белорусский'),
  pl: make('poli1260', IE, 'Polish', 'Polaco', 'Польский'),
  cs: make('czec1258', IE, 'Czech', 'Checo', 'Чешский'),
  bg: make('bulg1262', IE, 'Bulgarian', 'Búlgaro', 'Болгарский'),
  sr: make('sout1528', IE, 'Serbo-Croatian', 'Serbocroata', 'Сербохорватский'),
  lt: make('lith1251', IE, 'Lithuanian', 'Lituano', 'Литовский'),
  lv: make('latv1249', IE, 'Latvian', 'Letón', 'Латышский'),
  el: make('mode1248', IE, 'Greek', 'Griego', 'Греческий'),
  hy: make('nucl1235', IE, 'Eastern Armenian', 'Armenio oriental', 'Восточноармянский'),
  fa: make('west2369', IE, 'Persian', 'Persa', 'Персидский'),
  hi: make('hind1269', IE, 'Hindi', 'Hindi', 'Хинди'),
  ur: make('urdu1245', IE, 'Urdu', 'Urdu', 'Урду'),
  bn: make('beng1280', IE, 'Bengali', 'Bengalí', 'Бенгальский'),
  mr: make('mara1378', IE, 'Marathi', 'Maratí', 'Маратхи'),
  fi: make('finn1318', 'ural1272', 'Finnish', 'Finés', 'Финский'),
  et: make('esto1258', 'ural1272', 'Estonian', 'Estonio', 'Эстонский'),
  hu: make('hung1274', 'ural1272', 'Hungarian', 'Húngaro', 'Венгерский'),
  tr: make('nucl1301', 'turk1311', 'Turkish', 'Turco', 'Турецкий'),
  kk: make('kaza1248', 'turk1311', 'Kazakh', 'Kazajo', 'Казахский'),
  tt: make('tata1255', 'turk1311', 'Tatar', 'Tártaro', 'Татарский'),
  cv: make('chuv1255', 'turk1311', 'Chuvash', 'Chuvasio', 'Чувашский'),
  ce: make('chec1245', 'nakh1245', 'Chechen', 'Checheno', 'Чеченский'),
  ka: make('nucl1302', 'kart1248', 'Georgian', 'Georgiano', 'Грузинский'),
  ar: make('stan1318', 'afro1255', 'Arabic', 'Árabe', 'Арабский'),
  he: make('hebr1245', 'afro1255', 'Hebrew', 'Hebreo', 'Иврит'),
  am: make('amha1245', 'afro1255', 'Amharic', 'Amhárico', 'Амхарский'),
  ha: make('haus1257', 'afro1255', 'Hausa', 'Hausa', 'Хауса'),
  so: make('soma1255', 'afro1255', 'Somali', 'Somalí', 'Сомалийский'),
  sw: make('swah1253', 'atla1278', 'Swahili', 'Suajili', 'Суахили'),
  yo: make('yoru1245', 'atla1278', 'Yoruba', 'Yoruba', 'Йоруба'),
  ig: make('nucl1417', 'atla1278', 'Igbo', 'Igbo', 'Игбо'),
  zu: make('zulu1248', 'atla1278', 'Zulu', 'Zulú', 'Зулу'),
  zh: make('mand1415', 'sino1245', 'Mandarin Chinese', 'Chino mandarín', 'Китайский'),
  ja: make('nucl1643', 'japo1237', 'Japanese', 'Japonés', 'Японский'),
  ko: make('kore1280', 'kore1284', 'Korean', 'Coreano', 'Корейский'),
  vi: make('viet1252', 'aust1305', 'Vietnamese', 'Vietnamita', 'Вьетнамский'),
  th: make('thai1261', 'taik1256', 'Thai', 'Tailandés', 'Тайский'),
  id: make('indo1316', 'aust1307', 'Indonesian', 'Indonesio', 'Индонезийский'),
  tl: make('taga1270', 'aust1307', 'Tagalog', 'Tagalo', 'Тагальский'),
  mi: make('maor1246', 'aust1307', 'Maori', 'Maorí', 'Маори'),
  haw: make('hawa1245', 'aust1307', 'Hawaiian', 'Hawaiano', 'Гавайский'),
  ta: make('tami1289', 'drav1251', 'Tamil', 'Tamil', 'Тамильский'),
  te: make('telu1262', 'drav1251', 'Telugu', 'Telugu', 'Телугу'),
  // Americas
  qu: make('cusc1236', 'quec1387', 'Cusco Quechua', 'Quechua cusqueño', 'Кечуа Куско'),
  quy: make('ayac1239', 'quec1387', 'Ayacucho Quechua', 'Quechua ayacuchano', 'Аякучанский кечуа'),
  quh: make('sout2991', 'quec1387', 'South Bolivian Quechua', 'Quechua boliviano', 'Боливийский кечуа'),
  qug: make('chim1302', 'quec1387', 'Chimborazo Kichwa', 'Kichwa del Chimborazo', 'Кичуа Чимборасо'),
  qvi: make('imba1240', 'quec1387', 'Imbabura Kichwa', 'Kichwa de Imbabura', 'Кичуа Имбабуры'),
  qus: make('sant1432', 'quec1387', 'Santiago Quichua', 'Quichua santiagueño', 'Сантьягский кечуа'),
  ay: make('cent2142', 'ayma1253', 'Aymara', 'Aimara', 'Аймара'),
  gn: make('para1311', 'tupi1275', 'Paraguayan Guaraní', 'Guaraní paraguayo', 'Гуарани'),
  yrl: make('nhen1239', 'tupi1275', 'Nheengatu', 'Ñeengatú', 'Ньенгату'),
  cni: make('asha1243', 'araw1281', 'Asháninka', 'Asháninka', 'Ашанинка'),
  shp: make('ship1254', 'pano1259', 'Shipibo-Conibo', 'Shipibo-conibo', 'Шипибо-конибо'),
  agr: make('agua1253', 'jiva1245', 'Awajún', 'Awajún', 'Агуаруна'),
  jiv: make('shua1257', 'jiva1245', 'Shuar', 'Shuar', 'Шуар'),
  guc: make('wayu1243', 'araw1281', 'Wayuu', 'Wayúu', 'Вайю'),
  pbb: make('paez1247', 'paez1247', 'Nasa Yuwe (Páez)', 'Nasa yuwe (páez)', 'Паэс'),
  arn: make('mapu1245', 'arau1255', 'Mapudungun', 'Mapudungun', 'Мапудунгун'),
  yua: make('yuca1254', 'maya1287', 'Yucatec Maya', 'Maya yucateco', 'Юкатекский майя'),
  tzh: make('tzel1254', 'maya1287', 'Tzeltal', 'Tzeltal', 'Цельталь'),
  quc: make('kich1262', 'maya1287', 'K’iche’', 'Quiché', 'Киче'),
  kek: make('kekc1242', 'maya1287', 'Q’eqchi’', 'Quekchí', 'Кекчи'),
  mam: make('mamm1241', 'maya1287', 'Mam', 'Mam', 'Мам'),
  nah: make('east2538', 'utoa1244', 'Huasteca Nahuatl', 'Náhuatl de la Huasteca', 'Науатль Уастеки'),
  zai: make('isth1244', 'otom1299', 'Isthmus Zapotec', 'Zapoteco del Istmo', 'Сапотекский (перешеек)'),
  cab: make('gari1256', 'araw1281', 'Garifuna', 'Garífuna', 'Гарифуна'),
  gym: make('ngab1239', 'chib1249', 'Ngäbere', 'Ngäbere', 'Нгабере'),
  miq: make('misk1235', 'misu1242', 'Miskito', 'Misquito', 'Мискито'),
  ht: make('hait1244', IE, 'Haitian Creole', 'Criollo haitiano', 'Гаитянский креольский'),
  nv: make('nava1243', 'atha1245', 'Navajo', 'Navajo', 'Навахо'),
  chr: make('cher1273', 'iroq1247', 'Cherokee', 'Cheroqui', 'Чероки'),
};

/** Browser codes that stand for one of the entries above. */
const CODE_ALIASES: Record<string, string> = {
  fil: 'tl',
  iw: 'he',
  hr: 'sr',
  bs: 'sr',
  sh: 'sr',
  cmn: 'zh',
};

/** Languages rooted in the place a time zone covers, to offer more than the official ones. */
const LOCAL_LANGUAGES: { zones: RegExp; codes: string[] }[] = [
  { zones: /^America\/Lima$/, codes: ['qu', 'ay', 'cni', 'shp'] },
  { zones: /^America\/La_Paz$/, codes: ['quh', 'ay'] },
  { zones: /^America\/Guayaquil$/, codes: ['qug', 'jiv', 'qvi'] },
  { zones: /^America\/Bogota$/, codes: ['guc', 'pbb'] },
  { zones: /^America\/Caracas$/, codes: ['guc'] },
  { zones: /^America\/(Santiago|Punta_Arenas)$/, codes: ['arn', 'ay'] },
  { zones: /^America\/(Argentina\/.+|Buenos_Aires)$/, codes: ['arn', 'qus', 'gn'] },
  { zones: /^America\/Asuncion$/, codes: ['gn'] },
  { zones: /^America\/(Sao_Paulo|Manaus|Belem|Fortaleza|Bahia|Recife|Cuiaba|Porto_Velho|Rio_Branco)$/, codes: ['pt', 'yrl'] },
  { zones: /^America\/(Mexico_City|Merida|Cancun|Monterrey|Chihuahua|Tijuana|Hermosillo|Mazatlan)$/, codes: ['nah', 'yua', 'zai'] },
  { zones: /^America\/Guatemala$/, codes: ['quc', 'kek', 'mam'] },
  { zones: /^America\/(Tegucigalpa|Belize)$/, codes: ['cab', 'miq'] },
  { zones: /^America\/Managua$/, codes: ['miq'] },
  { zones: /^America\/Panama$/, codes: ['gym'] },
  { zones: /^America\/Port-au-Prince$/, codes: ['ht'] },
  { zones: /^America\/(New_York|Chicago|Denver|Phoenix|Los_Angeles)$/, codes: ['nv', 'chr'] },
  { zones: /^Pacific\/Honolulu$/, codes: ['haw'] },
  { zones: /^Pacific\/Auckland$/, codes: ['mi'] },
  { zones: /^(Europe\/Madrid|Atlantic\/Canary)$/, codes: ['ca', 'gl', 'eu'] },
  { zones: /^Europe\/Paris$/, codes: ['oc', 'eu'] },
  { zones: /^Europe\/London$/, codes: ['cy'] },
  { zones: /^Europe\/Dublin$/, codes: ['ga'] },
  { zones: /^(Europe\/(Moscow|Kaliningrad|Samara|Saratov|Volgograd)|Asia\/(Yekaterinburg|Omsk|Novosibirsk|Krasnoyarsk|Irkutsk|Vladivostok))$/, codes: ['tt', 'cv', 'ce'] },
];

const WORLD_LANGUAGES = ['es', 'en', 'zh', 'ar', 'hi', 'sw', 'ru', 'qu'];

function resolveCode(tag: string): string | null {
  const code = tag.toLowerCase().split('-')[0];
  const resolved = CODE_ALIASES[code] ?? code;
  return resolved in START_LANGUAGES ? resolved : null;
}

/**
 * Languages the visitor probably speaks or lives near, most likely first. Everything is
 * worked out in the browser from its own settings; nothing is sent anywhere.
 */
export function suggestStartLanguages(
  uiLang: UiLang,
  browserLanguages: readonly string[],
  timeZone: string,
  limit = 5,
): StartLanguage[] {
  const spoken = browserLanguages
    .map(resolveCode)
    .filter((code): code is string => code !== null);
  const local = LOCAL_LANGUAGES.find(({ zones }) => zones.test(timeZone))?.codes ?? [];
  // The browser's list often ends in languages nobody chose, so local ones come before the tail
  const ordered = [...spoken.slice(0, 1), uiLang, ...local, ...spoken.slice(1), ...WORLD_LANGUAGES];
  return [...new Set(ordered)].slice(0, limit).map((code) => START_LANGUAGES[code]);
}
