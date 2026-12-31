import type { UiLang } from './i18n';
import type {
  AesLevel,
  ColorMode,
  LanguoidLevel,
  MedLevel,
  RootKind,
  ShortLevel,
  TreeNode,
} from '../types/glottolog';

export const MACROAREA_ORDER = [
  'Africa',
  'Eurasia',
  'Papunesia',
  'South America',
  'North America',
  'Australia',
] as const;

export type MacroareaKey = (typeof MACROAREA_ORDER)[number];

export interface MacroareaMeta {
  key: MacroareaKey;
  label: string;
  shortLabel: string;
  labelEn: string;
  shortLabelEn: string;
  labelRu: string;
  shortLabelRu: string;
  light: string;
  dark: string;
}

export const MACROAREA_META: Record<MacroareaKey, MacroareaMeta> = {
  Africa: {
    key: 'Africa',
    label: 'África',
    shortLabel: 'África',
    labelEn: 'Africa',
    shortLabelEn: 'Africa',
    labelRu: 'Африка',
    shortLabelRu: 'Африка',
    light: '#B86B25',
    dark: '#E59F57',
  },
  Eurasia: {
    key: 'Eurasia',
    label: 'Eurasia',
    shortLabel: 'Eurasia',
    labelEn: 'Eurasia',
    shortLabelEn: 'Eurasia',
    labelRu: 'Евразия',
    shortLabelRu: 'Евразия',
    light: '#234E70',
    dark: '#6EA8D6',
  },
  Papunesia: {
    key: 'Papunesia',
    label: 'Papunesia',
    shortLabel: 'Papunesia',
    labelEn: 'Papunesia',
    shortLabelEn: 'Papunesia',
    labelRu: 'Папунезия',
    shortLabelRu: 'Папунезия',
    light: '#2A746C',
    dark: '#5BB8AE',
  },
  'South America': {
    key: 'South America',
    label: 'América del Sur',
    shortLabel: 'Sudamérica',
    labelEn: 'South America',
    shortLabelEn: 'S. America',
    labelRu: 'Южная Америка',
    shortLabelRu: 'Юж. Америка',
    light: '#B84A32',
    dark: '#E07A5F',
  },
  'North America': {
    key: 'North America',
    label: 'América del Norte',
    shortLabel: 'Norteamérica',
    labelEn: 'North America',
    shortLabelEn: 'N. America',
    labelRu: 'Северная Америка',
    shortLabelRu: 'Сев. Америка',
    light: '#6B4E8A',
    dark: '#B094CE',
  },
  Australia: {
    key: 'Australia',
    label: 'Australia',
    shortLabel: 'Australia',
    labelEn: 'Australia',
    shortLabelEn: 'Australia',
    labelRu: 'Австралия',
    shortLabelRu: 'Австралия',
    light: '#7E6E2B',
    dark: '#C8B665',
  },
};

export interface AesMeta {
  level: AesLevel;
  label: string;
  shortLabel: string;
  description: string;
  labelEn: string;
  shortLabelEn: string;
  descriptionEn: string;
  labelRu: string;
  shortLabelRu: string;
  descriptionRu: string;
  light: string;
  dark: string;
}

export const AES_META: Record<AesLevel, AesMeta> = {
  1: {
    level: 1,
    label: 'No amenazada',
    shortLabel: 'Estable',
    description: 'Los niños la siguen aprendiendo en casa.',
    labelEn: 'Not endangered',
    shortLabelEn: 'Safe',
    descriptionEn: 'Children still learn it at home.',
    labelRu: 'Вне опасности',
    shortLabelRu: 'Стабильный',
    descriptionRu: 'Дети по-прежнему учат его дома.',
    light: '#2E7D52',
    dark: '#5CB884',
  },
  2: {
    level: 2,
    label: 'Amenazada',
    shortLabel: 'Amenazada',
    description: 'Vulnerable: uso restringido o en retroceso gradual.',
    labelEn: 'Threatened',
    shortLabelEn: 'Threatened',
    descriptionEn: 'Vulnerable: restricted use or gradual decline.',
    labelRu: 'Под угрозой',
    shortLabelRu: 'Под угрозой',
    descriptionRu: 'Уязвим: ограниченное употребление или постепенное сокращение числа носителей.',
    light: '#8D7B23',
    dark: '#D4C05A',
  },
  3: {
    level: 3,
    label: 'En desplazamiento',
    shortLabel: 'Desplazada',
    description: 'Cada vez menos niños aprenden la lengua como materna.',
    labelEn: 'Shifting',
    shortLabelEn: 'Shifting',
    descriptionEn: 'Fewer children are learning the language as a mother tongue.',
    labelRu: 'Вытесняемый',
    shortLabelRu: 'Вытесняемый',
    descriptionRu: 'Всё меньше детей усваивают язык как родной.',
    light: '#C46E21',
    dark: '#EE994E',
  },
  4: {
    level: 4,
    label: 'Moribunda',
    shortLabel: 'Moribunda',
    description: 'Conservada principalmente por generaciones mayores.',
    labelEn: 'Moribund',
    shortLabelEn: 'Moribund',
    descriptionEn: 'Spoken primarily by older generations.',
    labelRu: 'Исчезающий',
    shortLabelRu: 'Исчезающий',
    descriptionRu: 'На языке говорят преимущественно старшие поколения.',
    light: '#C84B31',
    dark: '#EB7A62',
  },
  5: {
    level: 5,
    label: 'Casi extinta',
    shortLabel: 'Casi extinta',
    description: 'Solo quedan unos pocos hablantes fluidos.',
    labelEn: 'Nearly extinct',
    shortLabelEn: 'Nearly extinct',
    descriptionEn: 'Only a few fluent speakers remain.',
    labelRu: 'Почти вымерший',
    shortLabelRu: 'Почти вымер',
    descriptionRu: 'Осталось лишь несколько свободно говорящих носителей.',
    light: '#9E2A3B',
    dark: '#E06678',
  },
  6: {
    level: 6,
    label: 'Extinta',
    shortLabel: 'Extinta',
    description: 'Sin hablantes conocidos de primera lengua.',
    labelEn: 'Extinct',
    shortLabelEn: 'Extinct',
    descriptionEn: 'No known first-language speakers.',
    labelRu: 'Вымерший',
    shortLabelRu: 'Вымерший',
    descriptionRu: 'Нет известных носителей языка как первого.',
    light: '#6E6A63',
    dark: '#938F87',
  },
};

export const LEVEL_COLORS = {
  light: {
    f: '#234E70',
    l: '#B84A32',
    d: '#847F73',
    unknown: '#9E988C',
  },
  dark: {
    f: '#6EA8D6',
    l: '#E07A5F',
    d: '#8F8B82',
    unknown: '#66635C',
  },
} as const;

const CATEGORY_LABELS: Record<string, string> = {
  'spoken l1 language': 'Lengua oral L1',
  'spoken_l1_language': 'Lengua oral L1',
  'sign language': 'Lengua de señas',
  'sign_language': 'Lengua de señas',
  'pidgin': 'Pidgin',
  'mixed language': 'Lengua mixta',
  'mixed_language': 'Lengua mixta',
  'artificial language': 'Lengua artificial',
  'artificial_language': 'Lengua artificial',
  'speech register': 'Registro de habla',
  'speech_register': 'Registro de habla',
  'unclassified': 'Sin clasificar',
  'unattested': 'No atestiguada',
  'bookkeeping': 'Registro de archivo',
  'pseudo family': 'Pseudofamilia',
  'pseudo_family': 'Pseudofamilia',
  'top-level family': 'Familia raíz',
  'top_level_family': 'Familia raíz',
  'subfamily': 'Subfamilia',
  'family': 'Familia',
  'dialect': 'Dialecto',
  'language': 'Lengua',
  'isolate': 'Lengua aislada',
};

const CATEGORY_LABELS_EN: Record<string, string> = {
  'spoken l1 language': 'Spoken L1 language',
  'spoken_l1_language': 'Spoken L1 language',
  'sign language': 'Sign language',
  'sign_language': 'Sign language',
  'pidgin': 'Pidgin',
  'mixed language': 'Mixed language',
  'mixed_language': 'Mixed language',
  'artificial language': 'Artificial language',
  'artificial_language': 'Artificial language',
  'speech register': 'Speech register',
  'speech_register': 'Speech register',
  'unclassified': 'Unclassified',
  'unattested': 'Unattested',
  'bookkeeping': 'Bookkeeping',
  'pseudo family': 'Pseudo family',
  'pseudo_family': 'Pseudo family',
  'top-level family': 'Top-level family',
  'top_level_family': 'Top-level family',
  'subfamily': 'Subfamily',
  'family': 'Family',
  'dialect': 'Dialect',
  'language': 'Language',
  'isolate': 'Language isolate',
};

const CATEGORY_LABELS_RU: Record<string, string> = {
  'spoken l1 language': 'Устный язык (L1)',
  'spoken_l1_language': 'Устный язык (L1)',
  'sign language': 'Жестовый язык',
  'sign_language': 'Жестовый язык',
  'pidgin': 'Пиджин',
  'mixed language': 'Смешанный язык',
  'mixed_language': 'Смешанный язык',
  'artificial language': 'Искусственный язык',
  'artificial_language': 'Искусственный язык',
  'speech register': 'Речевой регистр',
  'speech_register': 'Речевой регистр',
  'unclassified': 'Неклассифицированный',
  'unattested': 'Незасвидетельствованный',
  'bookkeeping': 'Архивная запись',
  'pseudo family': 'Псевдосемья',
  'pseudo_family': 'Псевдосемья',
  'top-level family': 'Корневая семья',
  'top_level_family': 'Корневая семья',
  'subfamily': 'Подсемья',
  'family': 'Семья',
  'dialect': 'Диалект',
  'language': 'Язык',
  'isolate': 'Изолят',
};

let regionDisplayNamesEs: Intl.DisplayNames | null = null;
let regionDisplayNamesEn: Intl.DisplayNames | null = null;
let regionDisplayNamesRu: Intl.DisplayNames | null = null;
try {
  regionDisplayNamesEs = new Intl.DisplayNames(['es'], { type: 'region' });
} catch {
  regionDisplayNamesEs = null;
}
try {
  regionDisplayNamesEn = new Intl.DisplayNames(['en'], { type: 'region' });
} catch {
  regionDisplayNamesEn = null;
}
try {
  regionDisplayNamesRu = new Intl.DisplayNames(['ru'], { type: 'region' });
} catch {
  regionDisplayNamesRu = null;
}

export function getMacroareaName(macroarea?: string | null, lang: UiLang = 'en'): string {
  if (!macroarea) {
    if (lang === 'es') return 'Sin macroárea';
    if (lang === 'ru') return 'Без макрорегиона';
    return 'No macroarea';
  }
  const entry = MACROAREA_META[macroarea as MacroareaKey];
  if (!entry) return macroarea;
  if (lang === 'es') return entry.label;
  if (lang === 'ru') return entry.labelRu;
  return entry.labelEn;
}

export function getMacroareaColor(
  macroarea: string | undefined | null,
  isDark: boolean,
): string {
  if (!macroarea) {
    return isDark ? LEVEL_COLORS.dark.unknown : LEVEL_COLORS.light.unknown;
  }
  const entry = MACROAREA_META[macroarea as MacroareaKey];
  if (entry) {
    return isDark ? entry.dark : entry.light;
  }
  return isDark ? LEVEL_COLORS.dark.unknown : LEVEL_COLORS.light.unknown;
}

export function getAesMeta(aes: AesLevel | undefined | null, isDark: boolean, lang: UiLang = 'en') {
  if (!aes || !(aes in AES_META)) return null;
  const meta = AES_META[aes];
  return {
    ...meta,
    label: lang === 'es' ? meta.label : lang === 'ru' ? meta.labelRu : meta.labelEn,
    shortLabel:
      lang === 'es' ? meta.shortLabel : lang === 'ru' ? meta.shortLabelRu : meta.shortLabelEn,
    description:
      lang === 'es' ? meta.description : lang === 'ru' ? meta.descriptionRu : meta.descriptionEn,
    color: isDark ? meta.dark : meta.light,
  };
}

export function formatLevelLabel(
  level: ShortLevel | LanguoidLevel,
  isRoot = false,
  kind?: RootKind,
  lang: UiLang = 'en',
): string {
  if (isRoot && kind === 'isolate') {
    if (lang === 'es') return 'Lengua aislada';
    if (lang === 'ru') return 'Изолированный язык';
    return 'Language isolate';
  }
  if (isRoot && kind === 'special') {
    if (lang === 'es') return 'Grupo especial';
    if (lang === 'ru') return 'Особая группа';
    return 'Special group';
  }
  if (level === 'f' || level === 'family') {
    if (isRoot) {
      if (lang === 'es') return 'Familia';
      if (lang === 'ru') return 'Семья';
      return 'Family';
    }
    if (lang === 'es') return 'Subfamilia';
    if (lang === 'ru') return 'Подсемья';
    return 'Subfamily';
  }
  if (level === 'l' || level === 'language') {
    if (lang === 'es') return 'Lengua';
    if (lang === 'ru') return 'Язык';
    return 'Language';
  }
  if (lang === 'es') return 'Dialecto';
  if (lang === 'ru') return 'Диалект';
  return 'Dialect';
}

export function formatCategoryLabel(category?: string | null, lang: UiLang = 'en'): string {
  if (!category) {
    if (lang === 'es') return 'Sin categoría';
    if (lang === 'ru') return 'Без категории';
    return 'Uncategorized';
  }
  const trimmed = category.trim();
  if (!trimmed) {
    if (lang === 'es') return 'Sin categoría';
    if (lang === 'ru') return 'Без категории';
    return 'Uncategorized';
  }
  const key = trimmed.toLowerCase();
  const table =
    lang === 'es' ? CATEGORY_LABELS : lang === 'ru' ? CATEGORY_LABELS_RU : CATEGORY_LABELS_EN;
  if (key in table) {
    return table[key];
  }
  return trimmed.replaceAll('_', ' ');
}

export function formatCountryName(iso2: string, lang: UiLang = 'en'): string {
  const code = iso2?.trim().toUpperCase();
  if (!code) return '';
  const displayNames =
    lang === 'es'
      ? regionDisplayNamesEs
      : lang === 'ru'
        ? regionDisplayNamesRu
        : regionDisplayNamesEn;
  if (!/^[A-Z]{2}$/.test(code) || !displayNames) {
    return code;
  }
  try {
    return displayNames.of(code) ?? code;
  } catch {
    return code;
  }
}

export interface MedMeta {
  level: MedLevel;
  bars: 1 | 2 | 3 | 4 | 5;
  label: string;
  description: string;
  labelEn: string;
  descriptionEn: string;
  labelRu: string;
  descriptionRu: string;
  light: string;
  dark: string;
}

export const MED_META: Record<MedLevel, MedMeta> = {
  0: {
    level: 0,
    bars: 5,
    label: 'Gramática extensa',
    description: 'Gramática de referencia exhaustiva (+300 págs.).',
    labelEn: 'Long grammar',
    descriptionEn: 'Comprehensive reference grammar (300+ pages).',
    labelRu: 'Подробная грамматика',
    descriptionRu: 'Полная справочная грамматика (300+ стр.).',
    light: '#2E7D52',
    dark: '#5CB884',
  },
  1: {
    level: 1,
    bars: 4,
    label: 'Gramática',
    description: 'Descripción gramatical sustancial.',
    labelEn: 'Grammar',
    descriptionEn: 'Substantial grammatical description.',
    labelRu: 'Грамматика',
    descriptionRu: 'Обстоятельное грамматическое описание.',
    light: '#2A746C',
    dark: '#5BB8AE',
  },
  2: {
    level: 2,
    bars: 3,
    label: 'Bosquejo gramatical',
    description: 'Panorama conciso de gramática y morfología.',
    labelEn: 'Grammar sketch',
    descriptionEn: 'Concise overview of grammar and morphology.',
    labelRu: 'Грамматический очерк',
    descriptionRu: 'Краткий обзор грамматики и морфологии.',
    light: '#234E70',
    dark: '#6EA8D6',
  },
  3: {
    level: 3,
    bars: 2,
    label: 'Fonología o textos',
    description: 'Estudio fonológico o corpus de textos documentados.',
    labelEn: 'Phonology or text',
    descriptionEn: 'Phonological study or documented text corpus.',
    labelRu: 'Фонология или тексты',
    descriptionRu: 'Фонологическое описание или собрание текстов.',
    light: '#B86B25',
    dark: '#E59F57',
  },
  4: {
    level: 4,
    bars: 1,
    label: 'Lista léxica o menos',
    description: 'Vocabulario básico o registro documental mínimo.',
    labelEn: 'Wordlist or less',
    descriptionEn: 'Basic vocabulary list or minimal archival record.',
    labelRu: 'Словник или меньше',
    descriptionRu: 'Базовый словник или минимальные сведения.',
    light: '#6E6A63',
    dark: '#938F87',
  },
};

export function getMedMeta(
  med: MedLevel | undefined | null,
  isDark: boolean,
  lang: UiLang = 'en',
) {
  if (med == null || !(med in MED_META)) return null;
  const meta = MED_META[med];
  return {
    ...meta,
    label: lang === 'es' ? meta.label : lang === 'ru' ? meta.labelRu : meta.labelEn,
    description:
      lang === 'es' ? meta.description : lang === 'ru' ? meta.descriptionRu : meta.descriptionEn,
    color: isDark ? meta.dark : meta.light,
  };
}

let scriptDisplayNamesEs: Intl.DisplayNames | null = null;
let scriptDisplayNamesEn: Intl.DisplayNames | null = null;
let scriptDisplayNamesRu: Intl.DisplayNames | null = null;
try {
  scriptDisplayNamesEs = new Intl.DisplayNames(['es'], { type: 'script' });
} catch {
  scriptDisplayNamesEs = null;
}
try {
  scriptDisplayNamesEn = new Intl.DisplayNames(['en'], { type: 'script' });
} catch {
  scriptDisplayNamesEn = null;
}
try {
  scriptDisplayNamesRu = new Intl.DisplayNames(['ru'], { type: 'script' });
} catch {
  scriptDisplayNamesRu = null;
}

export function formatScriptName(iso15924: string, lang: UiLang = 'en'): string {
  const code = iso15924?.trim();
  if (!code) return '';
  const displayNames =
    lang === 'es'
      ? scriptDisplayNamesEs
      : lang === 'ru'
        ? scriptDisplayNamesRu
        : scriptDisplayNamesEn;
  if (!/^[A-Z][a-z]{3}$/.test(code) || !displayNames) {
    return code;
  }
  try {
    return displayNames.of(code) ?? code;
  } catch {
    return code;
  }
}

export function formatSpeakerCompact(count: number, lang: UiLang = 'en'): string {
  if (!Number.isFinite(count) || count <= 0) return '0';
  const trimDec = (val: number, decimals: number) => {
    const fixed = val.toFixed(decimals).replace(/\.0+$/, '').replace(/(\.\d*?)0+$/, '$1');
    // es-419, used for every other number, writes decimals with a point
    return lang === 'ru' ? fixed.replace('.', ',') : fixed;
  };
  if (count >= 1e9) {
    const v = count / 1e9;
    const d = v >= 10 ? 1 : 2;
    if (lang === 'es') return `${trimDec(v, d)} mil M`;
    if (lang === 'ru') return `${trimDec(v, d)} млрд`;
    return `${trimDec(v, d)}B`;
  }
  if (count >= 1e6) {
    const v = count / 1e6;
    const d = v >= 100 ? 0 : 1;
    if (lang === 'es') return `${trimDec(v, d)} M`;
    if (lang === 'ru') return `${trimDec(v, d)} млн`;
    return `${trimDec(v, d)}M`;
  }
  if (count >= 1e3) {
    const v = count / 1e3;
    const d = v >= 100 ? 0 : 1;
    if (lang === 'es') return `${trimDec(v, d)} mil`;
    if (lang === 'ru') return `${trimDec(v, d)} тыс.`;
    return `${trimDec(v, d)}K`;
  }
  return Math.round(count).toLocaleString(
    lang === 'es' ? 'es-419' : lang === 'ru' ? 'ru-RU' : 'en-US',
  );
}

export function parseOfficialTag(
  tag: string,
  lang: UiLang = 'en',
): {
  tier: 'O' | 'D' | 'R' | 'T';
  tierLabel: string;
  countryCode: string;
  countryName: string;
} {
  const [rawTier, rawCode] = tag.split(':');
  const tier: 'O' | 'D' | 'R' | 'T' =
    rawTier === 'O' || rawTier === 'D' || rawTier === 'R' ? rawTier : 'T';
  const countryCode = (rawCode ?? '').trim().toUpperCase();
  const tierLabel =
    tier === 'O'
      ? lang === 'es'
        ? 'Oficial'
        : lang === 'ru'
          ? 'Официальный'
          : 'Official'
      : tier === 'D'
        ? lang === 'ru'
          ? 'Де-факто'
          : 'De facto'
        : tier === 'R'
          ? lang === 'es'
            ? 'Regional'
            : lang === 'ru'
              ? 'Региональный'
              : 'Regional'
          : lang === 'es'
            ? 'Reconocido'
            : lang === 'ru'
              ? 'Признанный'
              : 'Recognized';
  return {
    tier,
    tierLabel,
    countryCode,
    countryName: formatCountryName(countryCode, lang),
  };
}

export const CLADE_PALETTE = {
  light: [
    '#C04A2E',
    '#1F7A5A',
    '#2563A6',
    '#C47D1A',
    '#7C489E',
    '#197B85',
    '#B83B5E',
    '#5C7E26',
    '#4353A8',
    '#C25D24',
    '#2A7E71',
    '#8B5A2B',
  ],
  dark: [
    '#F08A6C',
    '#4CD4A0',
    '#6EB4F7',
    '#F2BD57',
    '#C594EB',
    '#4FD1DB',
    '#F07AA1',
    '#9FD65A',
    '#8B9CF7',
    '#F29B5E',
    '#5CD6B8',
    '#DDA76A',
  ],
} as const;

export const TRUNK_COLORS = {
  light: '#7A583E',
  dark: '#B39174',
} as const;

export function computeCladeColorMap(root: TreeNode, isDark: boolean): Map<string, string> {
  const map = new Map<string, string>();
  const trunk = isDark ? TRUNK_COLORS.dark : TRUNK_COLORS.light;
  const palette = isDark ? CLADE_PALETTE.dark : CLADE_PALETTE.light;

  map.set(root.id, trunk);

  const totalLc = Math.max(1, root.lc);
  const anchors: TreeNode[] = [];

  const collectAnchors = (node: TreeNode, depth: number) => {
    const children = node.ch ?? [];
    for (const child of children) {
      const hasMultipleChildren = Boolean(child.ch && child.ch.length >= 2);
      const dominatesTree = child.lc / totalLc > 0.72;
      if (depth < 2 && hasMultipleChildren && dominatesTree) {
        map.set(child.id, trunk);
        collectAnchors(child, depth + 1);
      } else {
        anchors.push(child);
      }
    }
  };

  collectAnchors(root, 0);

  anchors.sort((a, b) => b.lc - a.lc || a.n.localeCompare(b.n, 'es'));

  const paintSubtree = (node: TreeNode, color: string) => {
    map.set(node.id, color);
    if (node.ch) {
      for (let i = 0; i < node.ch.length; i += 1) {
        paintSubtree(node.ch[i], color);
      }
    }
  };

  for (let i = 0; i < anchors.length; i += 1) {
    paintSubtree(anchors[i], palette[i % palette.length]);
  }

  return map;
}

export function getNodeColor(
  node: Pick<TreeNode, 'id' | 'l' | 'm' | 'aes'>,
  colorMode: ColorMode,
  isDark: boolean,
  cladeColorMap?: Map<string, string>,
): string {
  const palette = isDark ? LEVEL_COLORS.dark : LEVEL_COLORS.light;

  if (colorMode === 'branch') {
    const cladeColor = cladeColorMap?.get(node.id);
    if (cladeColor) return cladeColor;
    return palette[node.l] ?? palette.unknown;
  }

  if (colorMode === 'macroarea') {
    if (node.m && node.m in MACROAREA_META) {
      return getMacroareaColor(node.m, isDark);
    }
    return palette.unknown;
  }

  if (colorMode === 'aes') {
    if (node.aes && node.aes in AES_META) {
      return isDark ? AES_META[node.aes].dark : AES_META[node.aes].light;
    }
    return palette.unknown;
  }

  return palette[node.l] ?? palette.unknown;
}
