import type { UiLang } from './i18n';

export type Localized = Record<UiLang, string>;

export interface QuizLanguage {
  id: string;
  rootId: string;
  name: Localized;
  place: Localized;
}

export interface QuizPair {
  id: string;
  a: QuizLanguage;
  b: QuizLanguage;
  /** Closest well-known group both belong to; absent when Glottolog keeps them in separate families */
  shared?: { id: string; name: Localized };
  fact: Localized;
}

const text = (en: string, es: string, ru: string): Localized => ({ en, es, ru });
const language = (id: string, rootId: string, name: Localized, place: Localized): QuizLanguage => ({
  id,
  rootId,
  name,
  place,
});

export const QUIZ_FAMILIES: Record<string, Localized> = {
  indo1319: text('Indo-European', 'Indoeuropea', 'Индоевропейская'),
  ural1272: text('Uralic', 'Urálica', 'Уральская'),
  aust1307: text('Austronesian', 'Austronesia', 'Австронезийская'),
  afro1255: text('Afro-Asiatic', 'Afroasiática', 'Афразийская'),
  turk1311: text('Turkic', 'Túrquica', 'Тюркская'),
  utoa1244: text('Uto-Aztecan', 'Uto-azteca', 'Юто-ацтекская'),
  araw1281: text('Arawakan', 'Arahuaca', 'Аравакская'),
  atla1278: text('Atlantic-Congo', 'Atlántico-Congo', 'Атлантико-конголезская'),
  aust1305: text('Austroasiatic', 'Austroasiática', 'Австроазиатская'),
  sino1245: text('Sino-Tibetan', 'Sino-tibetana', 'Сино-тибетская'),
  basq1248: text('Basque, an isolate', 'Euskera, lengua aislada', 'Баскский, изолят'),
  quec1387: text('Quechuan', 'Quechua', 'Кечуанская'),
  ayma1253: text('Aymaran', 'Aimara', 'Аймаранская'),
  japo1237: text('Japonic', 'Japónica', 'Японская'),
  kore1284: text('Koreanic', 'Coreánica', 'Корейская'),
  drav1251: text('Dravidian', 'Dravídica', 'Дравидийская'),
  maya1287: text('Mayan', 'Maya', 'Майяская'),
  arau1255: text('Araucanian', 'Araucana', 'Арауканская'),
  tupi1275: text('Tupian', 'Tupí', 'Тупийская'),
  kart1248: text('Kartvelian', 'Kartveliana', 'Картвельская'),
  pano1259: text('Pano-Tacanan', 'Pano-tacana', 'Пано-таканская'),
};

const family = (id: string) => ({ id, name: QUIZ_FAMILIES[id] });

const L = {
  spanish: language('stan1288', 'indo1319', text('Spanish', 'Español', 'Испанский'), text('Spain and the Americas', 'España y América', 'Испания и Америка')),
  english: language('stan1293', 'indo1319', text('English', 'Inglés', 'Английский'), text('British Isles, North America…', 'Islas británicas, Norteamérica…', 'Британские острова, Северная Америка…')),
  hindi: language('hind1269', 'indo1319', text('Hindi', 'Hindi', 'Хинди'), text('Northern India', 'Norte de la India', 'Север Индии')),
  persian: language('west2369', 'indo1319', text('Persian', 'Persa', 'Персидский'), text('Iran', 'Irán', 'Иран')),
  romani: language('vlax1238', 'indo1319', text('Romani', 'Romaní', 'Цыганский'), text('Eastern Europe', 'Europa del Este', 'Восточная Европа')),
  romanian: language('roma1327', 'indo1319', text('Romanian', 'Rumano', 'Румынский'), text('Romania and Moldova', 'Rumanía y Moldavia', 'Румыния и Молдавия')),
  russian: language('russ1263', 'indo1319', text('Russian', 'Ruso', 'Русский'), text('Russia', 'Rusia', 'Россия')),
  swedish: language('swed1254', 'indo1319', text('Swedish', 'Sueco', 'Шведский'), text('Sweden and Finland', 'Suecia y Finlandia', 'Швеция и Финляндия')),
  finnish: language('finn1318', 'ural1272', text('Finnish', 'Finés', 'Финский'), text('Finland', 'Finlandia', 'Финляндия')),
  hungarian: language('hung1274', 'ural1272', text('Hungarian', 'Húngaro', 'Венгерский'), text('Hungary', 'Hungría', 'Венгрия')),
  tagalog: language('taga1270', 'aust1307', text('Tagalog', 'Tagalo', 'Тагальский'), text('Philippines', 'Filipinas', 'Филиппины')),
  maori: language('maor1246', 'aust1307', text('Maori', 'Maorí', 'Маори'), text('New Zealand', 'Nueva Zelanda', 'Новая Зеландия')),
  malagasy: language('plat1254', 'aust1307', text('Malagasy', 'Malgache', 'Малагасийский'), text('Madagascar', 'Madagascar', 'Мадагаскар')),
  indonesian: language('indo1316', 'aust1307', text('Indonesian', 'Indonesio', 'Индонезийский'), text('Indonesia', 'Indonesia', 'Индонезия')),
  hausa: language('haus1257', 'afro1255', text('Hausa', 'Hausa', 'Хауса'), text('Nigeria and Niger', 'Nigeria y Níger', 'Нигерия и Нигер')),
  arabic: language('stan1318', 'afro1255', text('Arabic', 'Árabe', 'Арабский'), text('North Africa and the Middle East', 'Norte de África y Oriente Medio', 'Северная Африка и Ближний Восток')),
  hebrew: language('hebr1245', 'afro1255', text('Hebrew', 'Hebreo', 'Иврит'), text('Israel', 'Israel', 'Израиль')),
  turkish: language('nucl1301', 'turk1311', text('Turkish', 'Turco', 'Турецкий'), text('Turkey', 'Turquía', 'Турция')),
  sakha: language('yaku1245', 'turk1311', text('Yakut (Sakha)', 'Yakuto (sajá)', 'Якутский'), text('Northeastern Siberia', 'Noreste de Siberia', 'Северо-восток Сибири')),
  nahuatl: language('cent2134', 'utoa1244', text('Huasteca Nahuatl', 'Náhuatl huasteco', 'Науатль Уастеки'), text('Mexico', 'México', 'Мексика')),
  hopi: language('hopi1249', 'utoa1244', text('Hopi', 'Hopi', 'Хопи'), text('Arizona, United States', 'Arizona, Estados Unidos', 'Аризона, США')),
  garifuna: language('gari1256', 'araw1281', text('Garifuna', 'Garífuna', 'Гарифуна'), text('Caribbean coast of Central America', 'Costa caribeña de Centroamérica', 'Карибское побережье Центральной Америки')),
  ashaninka: language('asha1243', 'araw1281', text('Asháninka', 'Asháninka', 'Ашанинка'), text('Peruvian Amazon', 'Amazonía peruana', 'Перуанская Амазония')),
  swahili: language('swah1253', 'atla1278', text('Swahili', 'Suajili', 'Суахили'), text('East Africa', 'África oriental', 'Восточная Африка')),
  zulu: language('zulu1248', 'atla1278', text('Zulu', 'Zulú', 'Зулу'), text('South Africa', 'Sudáfrica', 'ЮАР')),
  vietnamese: language('viet1252', 'aust1305', text('Vietnamese', 'Vietnamita', 'Вьетнамский'), text('Vietnam', 'Vietnam', 'Вьетнам')),
  khmer: language('cent1989', 'aust1305', text('Khmer', 'Jemer', 'Кхмерский'), text('Cambodia', 'Camboya', 'Камбоджа')),
  mandarin: language('mand1415', 'sino1245', text('Mandarin Chinese', 'Chino mandarín', 'Китайский'), text('China', 'China', 'Китай')),
  tibetan: language('tibe1272', 'sino1245', text('Tibetan', 'Tibetano', 'Тибетский'), text('Tibet', 'Tíbet', 'Тибет')),
  basque: language('basq1248', 'basq1248', text('Basque', 'Euskera', 'Баскский'), text('Basque Country', 'País Vasco', 'Страна Басков')),
  quechua: language('cusc1236', 'quec1387', text('Cusco Quechua', 'Quechua cusqueño', 'Кечуа Куско'), text('Southern Peru', 'Sur del Perú', 'Юг Перу')),
  aymara: language('cent2142', 'ayma1253', text('Aymara', 'Aimara', 'Аймара'), text('Bolivia and Peru', 'Bolivia y Perú', 'Боливия и Перу')),
  japanese: language('nucl1643', 'japo1237', text('Japanese', 'Japonés', 'Японский'), text('Japan', 'Japón', 'Япония')),
  korean: language('kore1280', 'kore1284', text('Korean', 'Coreano', 'Корейский'), text('Korea', 'Corea', 'Корея')),
  tamil: language('tami1289', 'drav1251', text('Tamil', 'Tamil', 'Тамильский'), text('Southern India and Sri Lanka', 'Sur de la India y Sri Lanka', 'Юг Индии и Шри-Ланка')),
  maya: language('yuca1254', 'maya1287', text('Yucatec Maya', 'Maya yucateco', 'Юкатекский майя'), text('Yucatán, Mexico', 'Yucatán, México', 'Юкатан, Мексика')),
  mapudungun: language('mapu1245', 'arau1255', text('Mapudungun', 'Mapudungun', 'Мапудунгун'), text('Chile and Argentina', 'Chile y Argentina', 'Чили и Аргентина')),
  guarani: language('para1311', 'tupi1275', text('Guaraní', 'Guaraní', 'Гуарани'), text('Paraguay', 'Paraguay', 'Парагвай')),
  georgian: language('nucl1302', 'kart1248', text('Georgian', 'Georgiano', 'Грузинский'), text('Georgia, in the Caucasus', 'Georgia, en el Cáucaso', 'Грузия')),
  shipibo: language('ship1254', 'pano1259', text('Shipibo-Conibo', 'Shipibo-conibo', 'Шипибо-конибо'), text('Peruvian Amazon', 'Amazonía peruana', 'Перуанская Амазония')),
};

const pair = (a: QuizLanguage, b: QuizLanguage, fact: Localized, shared?: QuizPair['shared']): QuizPair => ({
  id: `${a.id}-${b.id}`,
  a,
  b,
  shared,
  fact,
});

export const QUIZ_PAIRS: QuizPair[] = [
  pair(L.spanish, L.hindi, text(
    'The Spanish “diente” (tooth) is “dānt” in Hindi: both continue the same word, thousands of years old.',
    '«Diente» se dice «dānt» en hindi: las dos vienen de la misma palabra, de hace miles de años.',
    'Испанское «diente» (зуб) на хинди — «dānt»: это одно и то же слово, которому тысячи лет.',
  ), family('indo1319')),
  pair(L.english, L.persian, text(
    '“Brother” is “barādar” in Persian, and “mother” is “mādar”.',
    '«Hermano» es «brother» en inglés y «barādar» en persa; «madre» es «mother» y «mādar».',
    '«Брат» — «brother» по-английски и «barādar» по-персидски, «мать» — «mother» и «mādar».',
  ), family('indo1319')),
  pair(L.finnish, L.hungarian, text(
    '“Fish” is “kala” in Finnish and “hal” in Hungarian: many old words with k- in one begin with h- in the other.',
    '«Pez» es «kala» en finés y «hal» en húngaro: muchas palabras antiguas con k- en una empiezan con h- en la otra.',
    '«Рыба» — «kala» по-фински и «hal» по-венгерски: многим старым словам на k- в одном языке отвечают слова на h- в другом.',
  ), family('ural1272')),
  pair(L.tagalog, L.maori, text(
    '“Five” is “lima” in Tagalog and “rima” in Maori. Their ancestors settled the Pacific island by island.',
    '«Cinco» es «lima» en tagalo y «rima» en maorí. Sus antepasados poblaron el Pacífico isla por isla.',
    '«Пять» — «lima» по-тагальски и «rima» на маори. Их предки заселяли Тихий океан остров за островом.',
  ), { id: 'mala1545', name: text('Malayo-Polynesian', 'Malayo-polinesias', 'Малайско-полинезийские') }),
  pair(L.malagasy, L.indonesian, text(
    'Madagascar lies next to Africa, but its language came by boat from Borneo, across the Indian Ocean.',
    'Madagascar está junto a África, pero su lengua llegó en barco desde Borneo, cruzando el océano Índico.',
    'Мадагаскар лежит рядом с Африкой, но его язык приплыл с Борнео через Индийский океан.',
  ), { id: 'mala1545', name: text('Malayo-Polynesian', 'Malayo-polinesias', 'Малайско-полинезийские') }),
  pair(L.hausa, L.arabic, text(
    '“To die” is “mutu” in Hausa and “māta” in Arabic. Their common ancestor is so old that few likenesses are left.',
    '«Morir» es «mutu» en hausa y «māta» en árabe. Su antepasado común es tan antiguo que quedan pocos parecidos.',
    '«Умереть» — «mutu» на хауса и «māta» по-арабски. Общий предок так древен, что сходств осталось мало.',
  ), family('afro1255')),
  pair(L.arabic, L.hebrew, text(
    '“Peace” is “salām” in Arabic and “shalom” in Hebrew, and both are used as greetings.',
    '«Paz» es «salām» en árabe y «shalom» en hebreo, y las dos sirven también para saludar.',
    '«Мир» — «salām» по-арабски и «shalom» на иврите, и оба слова служат приветствием.',
  ), { id: 'semi1276', name: text('Semitic', 'Semíticas', 'Семитские') }),
  pair(L.turkish, L.sakha, text(
    '“Three” is “üç” in Turkish and “üs” in Yakut, though Siberia lies between them.',
    '«Tres» es «üç» en turco y «üs» en yakuto, aunque las separa media Asia.',
    '«Три» — «üç» по-турецки и «үс» по-якутски, хотя между ними пол-Азии.',
  ), family('turk1311')),
  pair(L.nahuatl, L.hopi, text(
    'The language of the Aztecs has relatives in the deserts of the United States: the family reaches from there to El Salvador.',
    'La lengua de los aztecas tiene parientes en los desiertos de Estados Unidos: la familia llega desde allí hasta El Salvador.',
    'У языка ацтеков есть родня в пустынях США: семья тянется оттуда до Сальвадора.',
  ), family('utoa1244')),
  pair(L.garifuna, L.ashaninka, text(
    'Garifuna comes from the Indigenous peoples of the Lesser Antilles, whose language had arrived from South America.',
    'El garífuna viene de los indígenas de las Antillas Menores, cuya lengua había llegado desde Sudamérica.',
    'Гарифуна происходит от коренных жителей Малых Антильских островов, чей язык пришёл из Южной Америки.',
  ), family('araw1281')),
  pair(L.swahili, L.zulu, text(
    '“People” is “watu” in Swahili and “abantu” in Zulu. The name of the Bantu languages comes from that word.',
    '«Gente» es «watu» en suajili y «abantu» en zulú. De esa palabra viene el nombre de las lenguas bantúes.',
    '«Люди» — «watu» на суахили и «abantu» на зулу. От этого слова и название языков банту.',
  ), { id: 'narr1281', name: text('Bantu', 'Bantúes', 'Банту') }),
  pair(L.romani, L.hindi, text(
    '“Water” is “pani” in Romani and “pānī” in Hindi: the ancestors of the Roma left India about a thousand years ago.',
    '«Agua» es «pani» en romaní y «pānī» en hindi: los antepasados del pueblo gitano salieron de la India hace unos mil años.',
    '«Вода» — «pani» по-цыгански и «pānī» на хинди: предки цыган покинули Индию около тысячи лет назад.',
  ), { id: 'indo1321', name: text('Indo-Aryan', 'Indoarias', 'Индоарийские') }),
  pair(L.vietnamese, L.khmer, text(
    'Vietnamese took in so many Chinese words that its true origin was debated for a long time.',
    'El vietnamita adoptó tantas palabras chinas que su verdadero origen se discutió durante mucho tiempo.',
    'Во вьетнамском столько китайских слов, что о его происхождении долго спорили.',
  ), family('aust1305')),
  pair(L.mandarin, L.tibetan, text(
    '“Three” is “sān” in Mandarin and is written “gsum” in Tibetan. Both go back to the same word.',
    '«Tres» es «sān» en mandarín y se escribe «gsum» en tibetano. Las dos vienen de la misma palabra.',
    '«Три» — «sān» по-китайски, а по-тибетски пишется «gsum». Это одно и то же древнее слово.',
  ), family('sino1245')),

  pair(L.basque, L.spanish, text(
    'They are neighbours, but Basque was already there before Latin arrived, and it has no known relatives.',
    'Son vecinas, pero el euskera ya estaba allí antes de que llegara el latín, y no se le conoce ningún pariente.',
    'Они соседи, но баскский был там ещё до прихода латыни, и родственников у него не нашли.',
  )),
  pair(L.quechua, L.aymara, text(
    'They share many words and sounds after centuries side by side in the Andes, but a common origin has not been proven.',
    'Comparten muchas palabras y sonidos por siglos de convivencia en los Andes, pero no se ha demostrado un origen común.',
    'После веков соседства в Андах у них много общих слов и звуков, но общее происхождение не доказано.',
  )),
  pair(L.japanese, L.mandarin, text(
    'Japanese borrowed its characters and thousands of words from Chinese. Writing can be borrowed; kinship cannot.',
    'El japonés tomó del chino sus caracteres y miles de palabras. La escritura se puede prestar; el parentesco, no.',
    'Японский взял у китайского иероглифы и тысячи слов. Письмо можно заимствовать, а родство — нет.',
  )),
  pair(L.japanese, L.korean, text(
    'Their grammars are strikingly alike and a common origin has often been proposed, but it has not been proven.',
    'Sus gramáticas se parecen mucho y se ha propuesto varias veces un origen común, pero no se ha demostrado.',
    'Их грамматики очень похожи, и общее происхождение не раз предполагали, но оно не доказано.',
  )),
  pair(L.hungarian, L.romanian, text(
    'They share a border, but Hungarian came from the east over a thousand years ago and Romanian comes from Latin.',
    'Comparten frontera, pero el húngaro llegó del este hace más de mil años y el rumano viene del latín.',
    'Они граничат, но венгерский пришёл с востока больше тысячи лет назад, а румынский восходит к латыни.',
  )),
  pair(L.turkish, L.arabic, text(
    'Turkish was written in Arabic script until 1928, but sharing an alphabet does not make two languages relatives.',
    'El turco se escribió con letras árabes hasta 1928, pero compartir alfabeto no hace parientes a dos lenguas.',
    'До 1928 года турецкий писали арабским письмом, но общий алфавит не делает языки родственными.',
  )),
  pair(L.finnish, L.swedish, text(
    'Both are official languages of Finland, but Swedish is closer to Hindi than to Finnish.',
    'Las dos son oficiales en Finlandia, pero el sueco está más cerca del hindi que del finés.',
    'Оба — государственные языки Финляндии, но шведский ближе к хинди, чем к финскому.',
  )),
  pair(L.vietnamese, L.mandarin, text(
    'Both have tones, and Vietnamese is full of Chinese words, but that comes from contact, not from a common origin.',
    'Las dos tienen tonos y el vietnamita está lleno de palabras chinas, pero eso viene del contacto, no de un origen común.',
    'В обоих есть тоны, а во вьетнамском полно китайских слов, но это следствие контактов, а не общего происхождения.',
  )),
  pair(L.hindi, L.tamil, text(
    'They belong to the same country, yet Hindi is related to Spanish and Tamil is not.',
    'Son del mismo país, pero el hindi es pariente del español y el tamil no.',
    'Они из одной страны, но хинди — родственник русского, а тамильский — нет.',
  )),
  pair(L.nahuatl, L.maya, text(
    'Nahua and Maya peoples traded for centuries, but their languages come from different families.',
    'Nahuas y mayas comerciaron durante siglos, pero sus lenguas vienen de familias distintas.',
    'Науа и майя веками торговали, но их языки принадлежат к разным семьям.',
  )),
  pair(L.swahili, L.arabic, text(
    'Swahili took “kitabu” (book) from Arabic, and even its own name, but its grammar is Bantu.',
    'El suajili tomó del árabe «kitabu» (libro) y hasta su propio nombre, pero su gramática es bantú.',
    'Суахили взял из арабского «kitabu» (книга) и даже своё название, но грамматика у него бантуская.',
  )),
  pair(L.georgian, L.russian, text(
    'Georgian belongs to a small family of the Caucasus. A clue: in Georgian, “mama” means “father”.',
    'El georgiano es de una pequeña familia del Cáucaso. Una pista: en georgiano, «mama» significa «padre».',
    'Грузинский — из небольшой кавказской семьи. Подсказка: по-грузински «mama» значит «отец».',
  )),
  pair(L.shipibo, L.ashaninka, text(
    'Both are spoken in the Peruvian Amazon, one of the places with the most language families in the world.',
    'Las dos se hablan en la Amazonía peruana, uno de los lugares con más familias de lenguas del mundo.',
    'На обоих говорят в перуанской Амазонии — одном из мест с наибольшим числом языковых семей.',
  )),
  pair(L.mapudungun, L.guarani, text(
    'Both have been spoken in the south of the continent since before the Spanish, but no link between them has been proven.',
    'Las dos se hablaban en el sur del continente antes de la llegada del español, pero no se ha demostrado ningún parentesco.',
    'На обоих говорили на юге континента ещё до испанцев, но родство между ними не доказано.',
  )),
];

export const QUIZ_LENGTH = 6;

function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/** A mixed round that leaves pairs in `seen` (and especially the latest round) for last. */
export function dealQuizRound(seen: readonly string[]): QuizPair[] {
  const seenSet = new Set(seen);
  const recentSet = new Set(seen.slice(-QUIZ_LENGTH));
  const draw = (related: boolean, count: number) => {
    const pool = shuffle(QUIZ_PAIRS.filter((item) => Boolean(item.shared) === related));
    const fresh = pool.filter((item) => !seenSet.has(item.id));
    const olderRepeated = pool.filter((item) => seenSet.has(item.id) && !recentSet.has(item.id));
    const recentRepeated = pool.filter((item) => recentSet.has(item.id));
    return [...fresh, ...olderRepeated, ...recentRepeated].slice(0, count);
  };
  // Two to four of each kind, so counting the answers so far does not give away the last ones
  const relatedCount = 2 + Math.floor(Math.random() * 3);
  return shuffle([...draw(true, relatedCount), ...draw(false, QUIZ_LENGTH - relatedCount)]);
}

/** Keeps the latest round last and resets the cycle once all pairs have been seen. */
export function advanceQuizSeen(seen: readonly string[], round: readonly QuizPair[]): string[] {
  const roundIds = round.map((item) => item.id);
  const roundSet = new Set(roundIds);
  const merged = [...seen.filter((id) => !roundSet.has(id)), ...roundIds];
  return merged.length >= QUIZ_PAIRS.length ? roundIds : merged;
}
