import type { RootSummary, TreeNode } from '../types/glottolog';
import { translateBranchName, translatePlaceLanguage } from './branchNames';
import type { UiLang } from './i18n';
import { RUSSIAN_ALIASES } from './russianAliases';

function createLanguageNames(lang: UiLang): Intl.DisplayNames | null {
  try {
    return new Intl.DisplayNames([lang], { type: 'language', fallback: 'none' });
  } catch {
    return null;
  }
}

const languageNames: Partial<Record<UiLang, Intl.DisplayNames | null>> = {};

function lookupLanguageName(iso: string, lang: UiLang): string | null {
  if (!(lang in languageNames)) languageNames[lang] = createLanguageNames(lang);
  try {
    return languageNames[lang]?.of(iso) ?? null;
  } catch {
    return null;
  }
}

/** Drops accents, punctuation and Glottolog's parenthetical notes: "Fiji (Oceania)" -> "fiji" */
function comparable(name: string): string {
  return name
    .replace(/\([^)]*\)/g, '')
    .normalize('NFD')
    .toLowerCase()
    .replace(/[^a-z]/g, '');
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** What is needed to name a languoid: tree nodes have it, and so do search results and roots. */
export type NamedNode = Pick<TreeNode, 'id' | 'n' | 'l' | 'iso' | 'es'>;

export function rootAsNode(root: RootSummary): NamedNode {
  return {
    id: root.id,
    n: root.name,
    l: root.kind === 'isolate' ? 'l' : 'f',
    iso: root.iso ?? undefined,
    es: root.es,
  };
}

function findLocalizedName(node: NamedNode, lang: UiLang): string | null {
  if (lang === 'ru') {
    const alias = RUSSIAN_ALIASES[node.id]?.split(',')[0]?.trim();
    if (alias) return alias;
  }
  if (node.l === 'f') return lang === 'en' ? null : translateBranchName(node.n, lang);
  if (node.l !== 'l') return null;
  const browserName = findBrowserName(node, lang);
  return browserName ?? (lang === 'es' ? translatePlaceLanguage(node.n) : null);
}

function findBrowserName(node: NamedNode, lang: UiLang): string | null {
  if (!node.iso) return null;
  // The browser folds some ISO codes into a broader or different language (cmn -> Chinese,
  // prp -> Gujarati), so its name is only trusted when its English name is Glottolog's own.
  const english = lookupLanguageName(node.iso, 'en');
  if (!english || comparable(english) !== comparable(node.n)) return null;
  const localized = lookupLanguageName(node.iso, lang);
  return localized ? capitalize(localized) : null;
}

// Trees redraw thousands of labels at a time and a name never changes
const localizedNames: Record<'es' | 'ru', Map<string, string | null>> = {
  es: new Map(),
  ru: new Map(),
};

/** Localized name of a node, or null when only Glottolog's English name is known. */
export function getLocalizedName(node: NamedNode, lang: UiLang): string | null {
  if (lang === 'en') return null;
  if (lang === 'es' && node.es) return node.es;
  const known = localizedNames[lang].get(node.id);
  if (known !== undefined) return known;
  const name = findLocalizedName(node, lang);
  localizedNames[lang].set(node.id, name);
  return name;
}

export function getDisplayName(node: NamedNode, lang: UiLang): string {
  return getLocalizedName(node, lang) ?? node.n;
}

/** Label for tight spots: "Romances" where the full name reads "Lenguas romances". */
export function getShortName(node: NamedNode, lang: UiLang): string {
  return capitalize(getDisplayName(node, lang).replace(/^Lenguas (?!de |artificiales|mixtas)/, ''));
}
