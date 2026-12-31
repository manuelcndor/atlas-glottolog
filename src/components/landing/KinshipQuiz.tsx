import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, RotateCcw, X } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import {
  advanceQuizSeen,
  dealQuizRound,
  QUIZ_FAMILIES,
  type QuizLanguage,
  type QuizPair,
} from '../../lib/kinshipQuiz';
import type { PanoramaJourney } from '../PanoramaView';

interface Game {
  pairs: QuizPair[];
  /** What the player said for each pair so far: true = related */
  answers: boolean[];
  /** Pair on screen; equals pairs.length on the final screen */
  index: number;
  seen: string[];
}

const newGame = (seen: string[]): Game => {
  const pairs = dealQuizRound(seen);
  return { pairs, answers: [], index: 0, seen: advanceQuizSeen(seen, pairs) };
};

// Opening the 3D tree unmounts the landing page; this keeps the round for the way back
let savedGame: Game | null = null;
let leftForTree = false;

const isRight = (item: QuizPair, answer: boolean) => Boolean(item.shared) === answer;

const FOCUS_RING =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lineage)]';
const COLOR_A = '#ec7c60';
const COLOR_B = '#4fa3e8';
// The gold the tree views use for a common ancestor
const COLOR_SHARED = '#d9982f';

function LanguageCard({ language, color, lang }: { language: QuizLanguage; color: string; lang: 'en' | 'es' | 'ru' }) {
  return (
    <div
      className="min-w-0 rounded-2xl border border-[var(--border-color)] border-b-4 bg-[var(--bg-canvas)] px-3 py-4 text-center sm:px-5 sm:py-5"
      style={{ borderBottomColor: color }}
    >
      <p className="font-serif-editorial text-xl leading-tight font-medium break-words text-[var(--text-primary)] sm:text-3xl">
        {language.name[lang]}
      </p>
      <p className="mt-1 text-xs text-[var(--text-secondary)] sm:text-sm">{language.place[lang]}</p>
    </div>
  );
}

/** The two lines growing down from the languages: into one trunk, or into two separate roots. */
function RootsDiagram({ item, revealed }: { item: QuizPair; revealed: boolean }) {
  const { lang } = useLang();
  const line = { fill: 'none', strokeWidth: 5, strokeLinecap: 'round', vectorEffect: 'non-scaling-stroke' } as const;
  const label =
    'absolute max-w-[46%] -translate-x-1/2 rounded-full border border-[var(--border-color)] bg-[var(--bg-panel)] px-3 py-1 text-center text-xs font-semibold text-[var(--text-primary)] sm:text-sm';
  return (
    <div className="relative h-40 sm:h-44" aria-hidden="true">
      {!revealed && (
        <>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            <path d="M25,0 V24" stroke={COLOR_A} {...line} />
            <path d="M75,0 V24" stroke={COLOR_B} {...line} />
          </svg>
          <span className="font-serif-editorial absolute inset-0 flex items-center justify-center text-6xl text-[var(--text-muted)]">
            ?
          </span>
        </>
      )}
      {revealed && (
        <div className="atlas-roots-grow absolute inset-0">
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full">
            {item.shared ? (
              <>
                <path d="M50,62 V100" stroke={COLOR_SHARED} {...line} strokeWidth={9} />
                <path d="M25,0 C25,42 50,26 50,64" stroke={COLOR_A} {...line} />
                <path d="M75,0 C75,42 50,26 50,64" stroke={COLOR_B} {...line} />
              </>
            ) : (
              <>
                <path d="M25,0 C25,30 23,50 25,72 M25,70 C25,84 20,88 14,98 M25,70 C25,84 26,90 25,100 M25,70 C25,84 30,88 36,98" stroke={COLOR_A} {...line} />
                <path d="M75,0 C75,30 77,50 75,72 M75,70 C75,84 70,88 64,98 M75,70 C75,84 74,90 75,100 M75,70 C75,84 80,88 86,98" stroke={COLOR_B} {...line} />
              </>
            )}
          </svg>
          {item.shared ? (
            <span className={`${label} top-[58%] left-1/2`}>{item.shared.name[lang]}</span>
          ) : (
            <>
              <span className={`${label} top-[38%] left-1/4`}>{QUIZ_FAMILIES[item.a.rootId][lang]}</span>
              <span className={`${label} top-[38%] left-3/4`}>{QUIZ_FAMILIES[item.b.rootId][lang]}</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function KinshipQuiz({ onStartJourney }: { onStartJourney: (journey: PanoramaJourney) => void }) {
  const { lang, t } = useLang();
  const [game, setGame] = useState<Game>(() => savedGame ?? newGame([]));
  const sectionRef = useRef<HTMLElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const firstAnswerRef = useRef<HTMLButtonElement>(null);
  const replayRef = useRef<HTMLButtonElement>(null);
  const actedRef = useRef(false);

  const { pairs, answers, index } = game;
  const finished = index >= pairs.length;
  const item = finished ? null : pairs[index];
  const revealed = !finished && answers.length > index;
  const right = item && revealed ? isRight(item, answers[index]) : false;
  const score = pairs.filter((p, i) => i < answers.length && isRight(p, answers[i])).length;

  useEffect(() => {
    savedGame = game;
  }, [game]);

  useEffect(() => {
    if (!leftForTree) return;
    const frame = requestAnimationFrame(() => {
      leftForTree = false;
      sectionRef.current?.scrollIntoView({ block: 'start' });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // The button just pressed disappears, so keyboard focus moves on to the one that replaces it
  useEffect(() => {
    if (!actedRef.current) return;
    (nextRef.current ?? firstAnswerRef.current ?? replayRef.current)?.focus({ preventScroll: true });
  }, [index, revealed]);

  const update = (next: Game) => {
    actedRef.current = true;
    setGame(next);
  };
  const answer = (related: boolean) => {
    if (!revealed) update({ ...game, answers: [...answers, related] });
  };

  const answerClass = `inline-flex h-13 flex-1 cursor-pointer items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-canvas)] px-4 text-base font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-lineage)] hover:bg-[var(--bg-subtle)] ${FOCUS_RING}`;
  const mainClass = `inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-[var(--text-primary)] px-5 text-sm font-medium text-[var(--bg-canvas)] transition-opacity hover:opacity-90 ${FOCUS_RING}`;
  const quietClass = `inline-flex h-11 cursor-pointer items-center justify-center rounded-full border border-[var(--border-color)] px-4 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--text-muted)] ${FOCUS_RING}`;

  return (
    <section
      ref={sectionRef}
      aria-labelledby="kinship-quiz-title"
      className="scroll-mt-14 bg-[var(--bg-canvas)] py-14 sm:py-20"
    >
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="text-center">
          <h2
            id="kinship-quiz-title"
            className="font-serif-editorial text-4xl font-medium tracking-[-0.03em] text-[var(--text-primary)] sm:text-6xl"
          >
            {t('Are they related?', '¿Son parientes?', 'Они родственники?')}
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
            {t(
              'Two languages are related when both grew from the same older one. Neighbours are not always family.',
              'Dos lenguas son parientes cuando las dos nacieron de una misma lengua más antigua. Ser vecinas no siempre es ser familia.',
              'Языки — родственники, если оба выросли из одного, более древнего. Соседи — не всегда родня.',
            )}
          </p>
        </div>

        <div className="mt-8 rounded-3xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-4 shadow-lg sm:p-8">
          <ol className="mb-5 flex justify-center gap-2" aria-label={t('Round progress', 'Avance de la ronda', 'Ход раунда')}>
            {pairs.map((p, i) => {
              const answered = i < answers.length;
              const ok = answered && isRight(p, answers[i]);
              return (
                <li
                  key={p.id}
                  aria-current={i === index ? 'step' : undefined}
                  className={`flex h-7 w-7 items-center justify-center rounded-full border text-xs font-semibold ${
                    !answered
                      ? i === index
                        ? 'border-[var(--accent-lineage)] text-[var(--text-primary)]'
                        : 'border-[var(--border-color)] text-[var(--text-muted)]'
                      : ok
                        ? 'border-transparent bg-[#15803d] text-white'
                        : 'border-transparent bg-[#b91c1c] text-white'
                  }`}
                >
                  {!answered ? (
                    i + 1
                  ) : ok ? (
                    <Check className="h-4 w-4" aria-label={t('Right', 'Acierto', 'Верно')} />
                  ) : (
                    <X className="h-4 w-4" aria-label={t('Wrong', 'Fallo', 'Неверно')} />
                  )}
                </li>
              );
            })}
          </ol>

          {item ? (
            <>
              <div className="grid grid-cols-2 gap-3 sm:gap-6">
                <LanguageCard language={item.a} color={COLOR_A} lang={lang} />
                <LanguageCard language={item.b} color={COLOR_B} lang={lang} />
              </div>
              <RootsDiagram key={item.id} item={item} revealed={revealed} />

              {/* Compact until the first answer; after that it keeps its height between pairs */}
              <div className={`mt-4 ${answers.length > 0 ? 'min-h-[17rem] sm:min-h-[12.5rem]' : ''}`}>
                {!revealed && (
                  <div className="mx-auto flex max-w-md gap-3">
                    <button ref={firstAnswerRef} type="button" onClick={() => answer(true)} className={answerClass}>
                      {t('Related', 'Son parientes', 'Родственники')}
                    </button>
                    <button type="button" onClick={() => answer(false)} className={answerClass}>
                      {t('Not related', 'No lo son', 'Не родственники')}
                    </button>
                  </div>
                )}
                <div aria-live="polite" className="text-center">
                  {revealed && (
                    <>
                      <p className="text-lg font-semibold text-[var(--text-primary)]">
                        <span className={right ? 'text-[#15803d] dark:text-[#4ade80]' : 'text-[#b91c1c] dark:text-[#f87171]'}>
                          {right ? t('Right!', '¡Acertaste!', 'Верно!') : t('Not this time.', 'Esta vez no.', 'Не угадали.')}
                        </span>{' '}
                        {item.shared
                          ? t('They are related.', 'Son parientes.', 'Они родственники.')
                          : t('No known kinship.', 'No se les conoce parentesco.', 'Родство не установлено.')}
                      </p>
                      <p className="mx-auto mt-2 max-w-xl text-base leading-relaxed text-[var(--text-secondary)]">
                        {item.fact[lang]}
                      </p>
                    </>
                  )}
                </div>
                {revealed && (
                  <div className="mt-5 flex flex-wrap justify-center gap-3">
                    <button
                      ref={nextRef}
                      type="button"
                      onClick={() => update({ ...game, index: index + 1 })}
                      className={mainClass}
                    >
                      {index + 1 < pairs.length
                        ? t('Next pair', 'Siguiente pareja', 'Следующая пара')
                        : t('See my score', 'Ver mi resultado', 'Мой результат')}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                    {item.shared && (
                      <button
                        type="button"
                        onClick={() => {
                          leftForTree = true;
                          onStartJourney({
                            familyId: item.a.rootId,
                            nodeId: item.a.id,
                            compareNodeId: item.b.id,
                            view: 'tree3d',
                          });
                        }}
                        className={quietClass}
                      >
                        {t('See both in the 3D tree', 'Ver las dos en el árbol 3D', 'Показать обе в 3D')}
                      </button>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="text-center">
              <p className="font-serif-editorial text-6xl font-medium text-[var(--text-primary)] tabular-nums">
                {t(`${score} of ${pairs.length}`, `${score} de ${pairs.length}`, `${score} из ${pairs.length}`)}
              </p>
              <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-[var(--text-secondary)]">
                {score === pairs.length
                  ? t('Perfect: no neighbour fooled you.', 'Perfecto: ninguna vecina te engañó.', 'Идеально: соседи вас не обманули.')
                  : score > pairs.length / 2
                    ? t('Good eye. Maps often mislead.', 'Buen ojo. El mapa engaña muchas veces.', 'Хороший глаз. Карта часто обманывает.')
                    : t(
                        'These pairs surprise almost everyone. Try another round.',
                        'Estas parejas sorprenden a casi cualquiera. Prueba otra ronda.',
                        'Эти пары удивляют почти всех. Попробуйте ещё раз.',
                      )}
              </p>
              <ul className="mx-auto mt-6 max-w-lg divide-y divide-[var(--border-color)] text-left">
                {pairs.map((p, i) => {
                  const ok = isRight(p, answers[i]);
                  return (
                    <li key={p.id} className="flex items-center gap-3 py-2.5 text-sm">
                      {ok ? (
                        <Check className="h-4 w-4 shrink-0 text-[#15803d] dark:text-[#4ade80]" aria-label={t('Right', 'Acierto', 'Верно')} />
                      ) : (
                        <X className="h-4 w-4 shrink-0 text-[#b91c1c] dark:text-[#f87171]" aria-label={t('Wrong', 'Fallo', 'Неверно')} />
                      )}
                      <span className="min-w-0 flex-1 font-medium text-[var(--text-primary)]">
                        {p.a.name[lang]} · {p.b.name[lang]}
                      </span>
                      <span className="shrink-0 text-[var(--text-secondary)]">
                        {p.shared ? t('Related', 'Parientes', 'Родственники') : t('Not related', 'No parientes', 'Не родственники')}
                      </span>
                    </li>
                  );
                })}
              </ul>
              <button ref={replayRef} type="button" onClick={() => update(newGame(game.seen))} className={`${mainClass} mt-6`}>
                <RotateCcw className="h-4 w-4" />
                {t('Play again', 'Jugar otra vez', 'Сыграть ещё')}
              </button>
            </div>
          )}
        </div>
        <p className="mt-3 text-center text-xs text-[var(--text-muted)]">
          {t('Families according to Glottolog 5.4.', 'Familias según Glottolog 5.4.', 'Семьи по данным Glottolog 5.4.')}
        </p>
      </div>
    </section>
  );
}
