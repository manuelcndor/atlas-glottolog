import { useMemo } from 'react';
import { useLang } from '../../lib/i18n';
import { CONCEPT_NAMES, getWord, type WordsData } from '../../lib/words';
import type { GlobeData } from '../../types/glottolog';
import { FAMILY_COLORS, nameOfRoot } from './globeNames';

/** Families whose words resemble each other enough to be seen at a glance */
const FAMILY_ROWS = ['indo1319', 'aust1307', 'atla1278', 'turk1311', 'drav1251', 'quec1387', 'maya1287'];
const SAMPLES = 5;
/** Only well-known languages are quoted as samples */
const SAMPLE_POOL = 14;

interface GlobeWordsPanelProps {
  data: GlobeData;
  words: WordsData | null;
  failed: boolean;
  concept: string;
  onConcept: (concept: string) => void;
  family: string | null;
  onFamily: (familyId: string | null) => void;
}

/** One word, said in thousands of languages. */
export function GlobeWordsPanel({
  data,
  words,
  failed,
  concept,
  onConcept,
  family,
  onFamily,
}: GlobeWordsPanelProps) {
  const { lang, t, formatNumber } = useLang();

  const { rows, total } = useMemo(() => {
    if (!words) return { rows: [], total: 0 };
    let count = 0;
    const byFamily = new Map<string, { speakers: number; text: string }[]>();
    for (const item of data.items) {
      const word = getWord(words, item[0], concept);
      if (!word) continue;
      count += 1;
      const rootId = data.roots[item[2]][0];
      if (!FAMILY_ROWS.includes(rootId) || word.borrowed) continue;
      if (!byFamily.has(rootId)) byFamily.set(rootId, []);
      byFamily.get(rootId)!.push({ speakers: item[7], text: word.text });
    }
    return {
      total: count,
      rows: FAMILY_ROWS.map((id) => {
        const known = (byFamily.get(id) ?? [])
          .sort((a, b) => b.speakers - a.speakers)
          .slice(0, SAMPLE_POOL)
          .map(({ text }) => text);
        return { id, samples: [...new Set(known)].slice(0, SAMPLES) };
      }).filter(({ samples }) => samples.length > 0),
    };
  }, [data, words, concept]);

  return (
    <div className="flex flex-1 flex-col">
      <h3 className="font-serif-editorial text-2xl leading-snug font-medium text-balance">
        {t('How does the world say…?', '¿Cómo se dice en el mundo…?', 'Как это сказать на языках мира?')}
      </h3>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {Object.entries(CONCEPT_NAMES).map(([id, names]) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === concept}
            onClick={() => onConcept(id)}
            className={`h-9 cursor-pointer rounded-full border px-3.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7] ${
              id === concept
                ? 'border-[#e8b85c] bg-[#e8b85c] text-[#14100a]'
                : 'border-white/18 text-[#d5dce3] hover:border-white/45 hover:text-white'
            }`}
          >
            {names[lang]}
          </button>
        ))}
      </div>

      {failed ? (
        <p className="mt-5 text-sm text-[#c3ccd6]">
          {t(
            'The words could not be loaded. Check your connection and try again.',
            'No se pudieron cargar las palabras. Revisa tu conexión e inténtalo otra vez.',
            'Не удалось загрузить слова. Проверьте соединение и попробуйте ещё раз.',
          )}
        </p>
      ) : !words ? (
        <p className="mt-5 text-sm text-[#93a0ae]">
          {t('Gathering words…', 'Juntando palabras…', 'Собираем слова…')}
        </p>
      ) : (
        <>
          <ul className="mt-4">
            {rows.map((row) => {
              const root = data.roots.find(([id]) => id === row.id)!;
              const active = family === row.id;
              return (
                <li key={row.id}>
                  <button
                    type="button"
                    aria-pressed={active}
                    onClick={() => onFamily(active ? null : row.id)}
                    className={`flex w-full cursor-pointer items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors focus-visible:outline-2 focus-visible:outline-[#6eb4f7] ${
                      active ? 'bg-white/10' : 'hover:bg-white/5'
                    }`}
                  >
                    <span
                      className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                      style={{ backgroundColor: FAMILY_COLORS[row.id] }}
                      aria-hidden="true"
                    />
                    <span className="min-w-0">
                      <span className="block text-xs text-[#a9b4c0]">{nameOfRoot(root, lang)}</span>
                      <span className="font-serif-editorial block text-base leading-snug text-[#f1ece2] italic">
                        {row.samples.join(', ')}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-auto pt-4 text-xs leading-relaxed text-[#93a0ae]">
            {t(
              `${formatNumber(total)} languages, written roughly as they sound. Sounding alike is a clue, not proof: words are also borrowed. Source: ASJP.`,
              `${formatNumber(total)} lenguas, escritas más o menos como suenan. Que se parezcan es una pista, no una prueba: las palabras también se prestan. Fuente: ASJP.`,
              `Языков: ${formatNumber(total)}. Слова записаны примерно так, как звучат. Сходство — намёк, а не доказательство: слова ещё и заимствуют. Источник: ASJP.`,
            )}
          </p>
        </>
      )}
    </div>
  );
}
