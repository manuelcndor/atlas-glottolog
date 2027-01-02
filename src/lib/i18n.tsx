import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';

import { PAGE_META } from './pageMeta';

export type UiLang = 'en' | 'es' | 'ru';

export const SUPPORTED_LANGS: UiLang[] = ['en', 'es', 'ru'];

// Only holds a language the reader chose; 'atlas-lang' also held the one shown by default
const LANG_STORAGE_KEY = 'atlas-lang-choice';

function resolveInitialLang(): UiLang {
  if (typeof window === 'undefined') return 'en';
  try {
    const param = new URLSearchParams(window.location.search).get('lang');
    if (param === 'en' || param === 'es' || param === 'ru') return param;
  } catch {
    // Ignore URL parsing errors
  }
  try {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    if (saved === 'en' || saved === 'es' || saved === 'ru') return saved;
  } catch {
    // Ignore storage access errors
  }
  for (const tag of navigator.languages ?? []) {
    const preferred = SUPPORTED_LANGS.find((lang) => tag.toLowerCase().split('-')[0] === lang);
    if (preferred) return preferred;
  }
  return 'en';
}

export function pluralRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(Math.trunc(n));
  const mod100 = abs % 100;
  if (mod100 >= 11 && mod100 <= 19) return many;
  const mod10 = abs % 10;
  if (mod10 === 1) return one;
  if (mod10 >= 2 && mod10 <= 4) return few;
  return many;
}

interface LanguageContextValue {
  lang: UiLang;
  setLang: (lang: UiLang) => void;
  toggleLang: () => void;
  t: (en: string, es: string, ru: string) => string;
  formatNumber: (n: number) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const enFormatter = new Intl.NumberFormat('en-US');
const esFormatter = new Intl.NumberFormat('es-419');
const ruFormatter = new Intl.NumberFormat('ru-RU');

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<UiLang>(() => resolveInitialLang());

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
      document.title = PAGE_META[lang].title;
    }
  }, [lang]);

  const setLang = useCallback((next: UiLang) => {
    setLangState(next);
    try {
      localStorage.setItem(LANG_STORAGE_KEY, next);
    } catch {
      // Ignore storage errors
    }
    // A link that asked for another language would bring it back on reload
    const url = new URL(window.location.href);
    if (!url.searchParams.has('lang')) return;
    url.searchParams.set('lang', next);
    window.history.replaceState(window.history.state, '', url);
  }, []);

  const toggleLang = useCallback(() => {
    setLang(SUPPORTED_LANGS[(SUPPORTED_LANGS.indexOf(lang) + 1) % SUPPORTED_LANGS.length]);
  }, [lang, setLang]);

  const t = useCallback(
    (en: string, es: string, ru: string) => {
      if (lang === 'es') return es;
      if (lang === 'ru') return ru;
      return en;
    },
    [lang],
  );

  const formatNumber = useCallback(
    (n: number) => {
      if (lang === 'es') return esFormatter.format(n);
      if (lang === 'ru') return ruFormatter.format(n);
      return enFormatter.format(n);
    },
    [lang],
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      lang,
      setLang,
      toggleLang,
      t,
      formatNumber,
    }),
    [lang, setLang, toggleLang, t, formatNumber],
  );

  return (
    <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
  );
}

export function useLang(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    return {
      lang: 'en',
      setLang: () => {},
      toggleLang: () => {},
      t: (en: string) => en,
      formatNumber: (n: number) => enFormatter.format(n),
    };
  }
  return ctx;
}
