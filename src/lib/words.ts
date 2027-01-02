import type { UiLang } from './i18n';

export interface WordsData {
  concepts: string[];
  /** Glottocode -> forms in the order of `concepts`, split by "|"; "*" marks a borrowed word */
  words: Record<string, string>;
}

export const CONCEPT_NAMES: Record<string, Record<UiLang, string>> = {
  two: { en: 'two', es: 'dos', ru: 'два' },
  name: { en: 'name', es: 'nombre', ru: 'имя' },
  night: { en: 'night', es: 'noche', ru: 'ночь' },
  sun: { en: 'sun', es: 'sol', ru: 'солнце' },
  water: { en: 'water', es: 'agua', ru: 'вода' },
  tongue: { en: 'tongue', es: 'lengua', ru: 'язык' },
  hand: { en: 'hand', es: 'mano', ru: 'рука' },
  star: { en: 'star', es: 'estrella', ru: 'звезда' },
};

export interface Word {
  text: string;
  borrowed: boolean;
}

export function getWord(data: WordsData, languageId: string, concept: string): Word | null {
  const form = data.words[languageId]?.split('|')[data.concepts.indexOf(concept)];
  if (!form) return null;
  return form.startsWith('*') ? { text: form.slice(1), borrowed: true } : { text: form, borrowed: false };
}
