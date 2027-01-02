import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Globe } from 'lucide-react';
import { loadWords } from '../../lib/dataClient';
import { useLang } from '../../lib/i18n';
import { getLanguageOfTheDay } from '../../lib/languageOfTheDay';
import { CONCEPT_NAMES, getWord, type WordsData } from '../../lib/words';

interface LanguageOfTheDayProps {
  onOpen: (familyId: string, languageId: string) => void;
  /** Missing where the globe cannot be drawn */
  onShowOnGlobe?: (languageId: string) => void;
}

const QUOTED = ['two', 'water', 'sun', 'night', 'star'];

/** One language each day, with a few of its words: a reason to come back. */
export function LanguageOfTheDay({ onOpen, onShowOnGlobe }: LanguageOfTheDayProps) {
  const { lang, t } = useLang();
  const [words, setWords] = useState<WordsData | null>(null);
  const [element, setElement] = useState<HTMLElement | null>(null);
  const today = useMemo(() => new Date(), []);
  const language = getLanguageOfTheDay(today);
  const date = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long' }).format(today);

  // The words are an extra: they load when the section gets close, and are left out if they fail
  useEffect(() => {
    if (!element) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        loadWords().then(setWords, () => undefined);
      },
      { rootMargin: '300px 0px' },
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [element]);

  const quoted = words
    ? QUOTED.flatMap((concept) => {
        const word = getWord(words, language.id, concept);
        return word ? [{ concept, text: word.text }] : [];
      })
    : [];

  return (
    <article
      ref={setElement}
      aria-labelledby="language-of-the-day"
      className="mt-8 grid gap-6 rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-6 sm:p-8 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] lg:items-center lg:gap-12"
    >
      <div>
        <p className="text-sm text-[var(--text-muted)]">
          {t(`Language of the day, ${date}`, `La lengua del día, ${date}`, `Язык дня, ${date}`)}
        </p>
        <h3
          id="language-of-the-day"
          className="font-serif-editorial mt-1.5 text-4xl font-medium tracking-[-0.02em] text-balance text-[var(--text-primary)] sm:text-5xl"
        >
          {language.title[lang]}
        </h3>
        <p className="mt-1 text-sm text-[var(--text-secondary)]">{language.region[lang]}</p>
        <p className="mt-4 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
          {language.fact[lang]}
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onOpen(language.familyId, language.id)}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-[var(--text-primary)] px-4.5 text-sm font-medium text-[var(--bg-canvas)] hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)]"
          >
            {t('Open its tree', 'Abrir su árbol', 'Открыть древо')}
            <ArrowRight className="h-4 w-4" />
          </button>
          {onShowOnGlobe && (
            <button
              type="button"
              onClick={() => onShowOnGlobe(language.id)}
              className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-medium text-[var(--accent-lineage)] hover:bg-[var(--accent-lineage)]/10 focus-visible:outline-2 focus-visible:outline-[var(--accent-secondary)]"
            >
              <Globe className="h-4 w-4" />
              {t('On the globe', 'En el globo', 'На глобусе')}
            </button>
          )}
        </div>
      </div>

      {quoted.length > 0 && (
        <dl className="grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-3 lg:grid-cols-2">
          {quoted.map(({ concept, text }) => (
            <div key={concept}>
              <dt className="text-sm text-[var(--text-muted)]">{CONCEPT_NAMES[concept][lang]}</dt>
              <dd className="font-serif-editorial text-2xl text-[var(--text-primary)] italic">{text}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}
