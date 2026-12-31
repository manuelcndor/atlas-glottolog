import type { TreeNode } from '../types/glottolog';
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

/** Localized name of a node, or null when only Glottolog's English name is known. */
export function getLocalizedName(node: TreeNode, lang: UiLang): string | null {
  if (lang === 'en') return null;
  if (lang === 'es' && node.es) return node.es;
  if (lang === 'ru') {
    const alias = RUSSIAN_ALIASES[node.id]?.split(',')[0]?.trim();
    if (alias) return alias;
  }
  if (node.l !== 'l' || !node.iso) return null;
  // The browser folds some ISO codes into a broader or different language (cmn -> Chinese,
  // prp -> Gujarati), so its name is only trusted when its English name is Glottolog's own.
  const english = lookupLanguageName(node.iso, 'en');
  if (!english || comparable(english) !== comparable(node.n)) return null;
  const localized = lookupLanguageName(node.iso, lang);
  return localized ? capitalize(localized) : null;
}

export function getDisplayName(node: TreeNode, lang: UiLang): string {
  return getLocalizedName(node, lang) ?? node.n;
}
