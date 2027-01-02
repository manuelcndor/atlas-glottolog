import type { AesLevel, RootKind, TreeNode } from '../types/glottolog';
import { pluralRu, type UiLang } from './i18n';
import { getDisplayName, getLocalizedName } from './names';
import { RUSSIAN_ALIASES } from './russianAliases';
import { formatCountryName } from './theme';

export const NUMBER_LOCALES: Record<UiLang, string> = { en: 'en-US', es: 'es-419', ru: 'ru-RU' };

/** A branch above this size is too broad to call its members close relatives. */
const CLOSE_RELATIVES_MAX = 40;
/** Smaller branches are rarely the name a reader would recognize ("Castilic" vs. "Romance"). */
const KNOWN_BRANCH_MIN = 10;

function joinList(items: string[], lang: UiLang): string {
  return new Intl.ListFormat(lang, { style: 'long', type: 'conjunction' }).format(items);
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

/** Speaker count in words: "468 million", "468 millones", "468 миллионов". */
export function formatSpeakersInWords(count: number, lang: UiLang): string {
  const compact = count >= 10_000;
  return new Intl.NumberFormat(NUMBER_LOCALES[lang], {
    maximumSignificantDigits: 3,
    ...(compact ? { notation: 'compact' as const, compactDisplay: 'long' as const } : {}),
  }).format(count);
}

function formatPeople(count: number, lang: UiLang): string {
  const amount = formatSpeakersInWords(count, lang);
  if (lang === 'es') {
    if (count === 1) return 'una sola persona';
    return `cerca de ${amount} ${/mill[oó]n/i.test(amount) ? 'de ' : ''}personas`;
  }
  if (lang === 'ru') {
    const noun =
      count < 10_000
        ? pluralRu(Number(count.toPrecision(3)), 'человек', 'человека', 'человек')
        : 'человек';
    return count === 1 ? `1 ${noun}` : `≈ ${amount} ${noun}`;
  }
  return count === 1 ? 'a single person' : `about ${amount} people`;
}

/** Name inside a sentence; Spanish needs an article, which English-only names do not take well. */
function nameInText(node: TreeNode, lang: UiLang): string {
  const localized = getLocalizedName(node, lang);
  if (!localized || lang === 'en') return node.n;
  if (lang === 'ru') return lowerFirst(localized);
  return `${/^lengua /i.test(localized) ? 'la' : 'el'} ${lowerFirst(localized)}`;
}

/** Bare names, since lists often mix Spanish names with English-only ones. */
export function listNames(nodes: TreeNode[], lang: UiLang): string {
  return joinList(
    nodes.map((n) => {
      const localized = getLocalizedName(n, lang);
      return localized ? lowerFirst(localized) : n.n;
    }),
    lang,
  );
}

export function familyInText(root: TreeNode, lang: UiLang): string {
  const localized = getLocalizedName(root, lang);
  if (!localized) return root.n;
  return lang === 'es' ? localized.toLowerCase() : localized;
}

export function collectLanguages(root: TreeNode): TreeNode[] {
  const out: TreeNode[] = [];
  const stack = [root];
  while (stack.length > 0) {
    const cur = stack.pop()!;
    if (cur.l === 'l') out.push(cur);
    else if (cur.ch) stack.push(...cur.ch);
  }
  return out;
}

const bySpeakers = (a: TreeNode, b: TreeNode) => (b.sp ?? 0) - (a.sp ?? 0);
/** Languages with a curated name are the ones readers are most likely to recognize. */
export const byFamiliarity = (a: TreeNode, b: TreeNode) =>
  Number(Boolean(b.es)) - Number(Boolean(a.es)) || bySpeakers(a, b);

function closestRelatives(node: TreeNode, lineage: TreeNode[]) {
  for (let i = lineage.length - 2; i >= 0; i -= 1) {
    const ancestor = lineage[i];
    if (ancestor.lc > CLOSE_RELATIVES_MAX || ancestor.k === 'Pseudo Family') return null;
    const others = collectLanguages(ancestor).filter((l) => l.id !== node.id && l.aes !== 6);
    if (others.length > 0) {
      others.sort(byFamiliarity);
      return { shown: others.slice(0, 2), total: others.length };
    }
  }
  return null;
}

const VITALITY: Partial<Record<AesLevel, Record<UiLang, string>>> = {
  2: {
    en: 'It is threatened: it is gradually losing speakers.',
    es: 'Está amenazada: poco a poco va perdiendo hablantes.',
    ru: 'Он под угрозой: носителей постепенно становится меньше.',
  },
  3: {
    en: 'It is losing ground: fewer and fewer children learn it at home.',
    es: 'Está en retroceso: cada vez menos niños la aprenden en casa.',
    ru: 'Он вытесняется: всё меньше детей учат его дома.',
  },
  4: {
    en: 'It is in serious danger: mostly older people speak it.',
    es: 'Está en grave peligro: la hablan sobre todo personas mayores.',
    ru: 'Он в серьёзной опасности: на нём говорят в основном пожилые люди.',
  },
  5: {
    en: 'It is on the verge of disappearing: only a few fluent speakers remain.',
    es: 'Está a punto de desaparecer: quedan muy pocas personas que la hablen con fluidez.',
    ru: 'Он на грани исчезновения: свободно говорящих почти не осталось.',
  },
  6: {
    en: 'No one is known to speak it as a first language any more.',
    es: 'Ya no se conocen personas que la tengan como lengua materna.',
    ru: 'Людей, для которых он родной, больше не известно.',
  },
};

function speakersSentence(node: TreeNode, lang: UiLang): string {
  const count = node.sp ?? 0;
  const isSign = node.k === 'Sign Language';
  const people = formatPeople(count, lang);
  if (lang === 'es') return `La ${isSign ? 'usa' : 'habla'}${count === 1 ? '' : 'n'} ${people}.`;
  if (lang === 'ru') return `Число ${isSign ? 'пользователей' : 'говорящих'}: ${people}.`;
  return `It is ${isSign ? 'used' : 'spoken'} by ${people}.`;
}

function relativesSentence(node: TreeNode, lineage: TreeNode[], lang: UiLang): string | null {
  const relatives = closestRelatives(node, lineage);
  if (!relatives) return null;
  const pick = (en: string, es: string, ru: string) => (lang === 'es' ? es : lang === 'ru' ? ru : en);
  const names = listNames(relatives.shown, lang);
  if (relatives.total === 1) {
    return pick(`Its closest living relative: ${names}.`, `Su pariente vivo más cercano: ${names}.`, `Ближайший живой родственник: ${names}.`);
  }
  return relatives.total > relatives.shown.length
    ? pick(`Among its closest living relatives: ${names}.`, `Entre sus parientes vivos más cercanos: ${names}.`, `Среди ближайших живых родственников: ${names}.`)
    : pick(`Its closest living relatives: ${names}.`, `Sus parientes vivos más cercanos: ${names}.`, `Ближайшие живые родственники: ${names}.`);
}

/** The two facts that close a lineage: who speaks the language and who is nearest to it. */
export function summarizeArrival(node: TreeNode, lineage: TreeNode[], lang: UiLang): string {
  const speakers =
    node.aes === 6 ? VITALITY[6]?.[lang] : node.sp ? speakersSentence(node, lang) : null;
  return [speakers, relativesSentence(node, lineage, lang)].filter(Boolean).join(' ');
}

function summarizeLanguage(
  node: TreeNode,
  lineage: TreeNode[],
  rootKind: RootKind,
  lang: UiLang,
): string[] {
  const pick = (en: string, es: string, ru: string) => (lang === 'es' ? es : lang === 'ru' ? ru : en);
  const out: string[] = [];
  const root = lineage[0] ?? node;
  const isSign = node.k === 'Sign Language';
  const name = nameInText(node, lang);
  const subject = name.charAt(0).toUpperCase() + name.slice(1);

  if (rootKind === 'isolate') {
    out.push(
      pick(
        `${subject} is a language isolate: it has no known relatives.`,
        `${subject} es una lengua aislada: no se le conoce ningún pariente.`,
        `${subject} — изолированный язык: родственные ему языки неизвестны.`,
      ),
    );
  } else if (rootKind === 'special') {
    out.push(
      pick(
        `${subject} is listed by Glottolog in the group “${root.n}”.`,
        `${subject} es una lengua que Glottolog incluye en el grupo «${getDisplayName(root, lang)}».`,
        `${subject}: в Glottolog относится к группе «${getDisplayName(root, lang)}».`,
      ),
    );
  } else {
    const branch = lineage
      .slice(1, -1)
      .reverse()
      .find(
        (a) =>
          a.lc >= KNOWN_BRANCH_MIN &&
          (lang === 'ru' ? a.id in RUSSIAN_ALIASES : a.es?.startsWith('Lenguas ')),
      );
    const family = familyInText(root, lang);
    out.push(
      pick(
        `${subject} belongs to the ${root.n} family${branch ? `, in its ${branch.n} branch` : ''}.`,
        `${subject} es una lengua de la familia ${family}${
          branch?.es ? `, dentro de las ${lowerFirst(branch.es)}` : ''
        }.`,
        `${subject} — язык семьи «${family}»${branch ? `, ветвь «${getDisplayName(branch, 'ru')}»` : ''}.`,
      ),
    );
  }

  // Glottolog's country list can be shorter than the places where a language is official
  let countries = node.c ?? [];
  if (countries.length <= 3) {
    const official = (node.of ?? []).filter((tag) => tag.startsWith('O:')).map((tag) => tag.slice(2));
    countries = [...new Set([...countries, ...official])];
  }
  if (node.aes !== 6) {
    if (node.sp) {
      out.push(speakersSentence(node, lang));
    }
    if (countries.length > 0 && node.k !== 'Artificial Language') {
      const few = countries.length <= 4;
      const places = few
        ? joinList(countries.map((c) => formatCountryName(c, lang)), lang)
        : String(countries.length);
      out.push(
        pick(
          `It is ${node.sp ? 'found' : isSign ? 'used' : 'spoken'} in ${places}${few ? '' : ' countries'}.`,
          `${node.sp ? 'Está presente' : isSign ? 'Se usa' : 'Se habla'} en ${places}${few ? '' : ' países'}.`,
          `${few ? 'Где распространён' : 'Стран распространения'}: ${places}.`,
        ),
      );
    }
  }

  const vitality = node.aes ? VITALITY[node.aes]?.[lang] : undefined;
  if (vitality) out.push(vitality);

  if (rootKind !== 'isolate') {
    const relatives = relativesSentence(node, lineage, lang);
    if (relatives) out.push(relatives);
  }
  return out;
}

function summarizeGroup(node: TreeNode, lineage: TreeNode[], rootKind: RootKind, lang: UiLang): string[] {
  const pick = (en: string, es: string, ru: string) => (lang === 'es' ? es : lang === 'ru' ? ru : en);
  const count = new Intl.NumberFormat(NUMBER_LOCALES[lang]).format(node.lc);
  const languages = pick(
    `${count} ${node.lc === 1 ? 'language' : 'languages'}`,
    `${count} ${node.lc === 1 ? 'lengua' : 'lenguas'}`,
    `${count} ${pluralRu(node.lc, 'язык', 'языка', 'языков')}`,
  );
  const root = lineage[0] ?? node;
  const isRoot = root.id === node.id;
  const family = familyInText(root, lang);
  const all = collectLanguages(node);
  const members = !isRoot && all.length > 1 && all.length <= 3 ? `: ${listNames([...all].sort(byFamiliarity), lang)}` : '';
  const out: string[] = [];

  if (isRoot && rootKind === 'special') {
    out.push(
      pick(
        `This is a catalogue group, not a family: its ${languages} do not necessarily share an ancestor.`,
        `Es un grupo de catálogo, no una familia: sus ${languages} no comparten necesariamente un antepasado.`,
        `Это раздел каталога, а не семья: здесь ${languages}, и общий предок у них не обязателен.`,
      ),
    );
  } else if (isRoot) {
    out.push(
      pick(
        `A language family gathers languages that descend from a common ancestor. This one has ${languages}.`,
        `Una familia reúne lenguas que descienden de un mismo antepasado. Esta tiene ${languages}.`,
        `Семья объединяет языки, которые произошли от общего предка. В этой — ${languages}.`,
      ),
    );
  } else if (node.k === 'Pseudo Family') {
    out.push(
      pick(
        `This group holds ${languages} whose exact place in the tree is not settled.`,
        `Este grupo reúne ${languages} cuyo lugar exacto en el árbol aún no está claro.`,
        `В этой группе ${languages}; их точное место на древе пока не установлено.`,
      ),
    );
  } else {
    out.push(
      rootKind === 'special'
        ? pick(`This branch has ${languages}${members}.`, `Esta rama reúne ${languages}${members}.`, `В этой ветви ${languages}${members}.`)
        : pick(
            `This branch of the ${root.n} family has ${languages}${members}.`,
            `Esta rama de la familia ${family} reúne ${languages}${members}.`,
            `В этой ветви семьи «${family}» ${languages}${members}.`,
          ),
    );
  }

  const spoken = all.filter((l) => l.sp && l.aes !== 6).sort(bySpeakers);
  if (spoken.length > 3) {
    const names = listNames(spoken.slice(0, 3), lang);
    out.push(
      pick(`The most widely used: ${names}.`, `Las más habladas: ${names}.`, `Самые распространённые: ${names}.`),
    );
  }

  const atRisk = all.filter((l) => l.aes && l.aes >= 2 && l.aes <= 5).length;
  const extinct = all.filter((l) => l.aes === 6).length;
  if (all.length > 3 && (atRisk > 0 || extinct > 0)) {
    const parts = [
      atRisk > 0
        ? pick(
            `${atRisk} ${atRisk === 1 ? 'is' : 'are'} at risk`,
            `${atRisk} ${atRisk === 1 ? 'está' : 'están'} en riesgo`,
            `под угрозой — ${atRisk}`,
          )
        : null,
      extinct > 0
        ? pick(
            `${extinct} ${extinct === 1 ? 'is' : 'are'} already extinct`,
            `${extinct} ya se ${extinct === 1 ? 'extinguió' : 'extinguieron'}`,
            `уже вымерли — ${extinct}`,
          )
        : null,
    ].filter((p): p is string => p !== null);
    out.push(
      pick(`Of these, ${joinList(parts, lang)}.`, `De ellas, ${joinList(parts, lang)}.`, `Из них ${parts.join(', ')}.`),
    );
  }
  return out;
}

/** Plain-language introduction built only from facts already present in the dataset. */
export function summarizeNode(
  node: TreeNode,
  lineage: TreeNode[],
  rootKind: RootKind,
  lang: UiLang,
): string {
  if (node.l === 'f') return summarizeGroup(node, lineage, rootKind, lang).join(' ');
  if (node.l === 'l') return summarizeLanguage(node, lineage, rootKind, lang).join(' ');
  const language = [...lineage].reverse().find((a) => a.l === 'l');
  if (!language) return '';
  const name = getDisplayName(language, lang);
  if (lang === 'es') return `Es una variedad de la lengua «${name}».`;
  if (lang === 'ru') return `Это разновидность языка «${name}».`;
  return `This is a variety of ${name}.`;
}
