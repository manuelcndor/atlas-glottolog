import { useEffect, useMemo, useState } from 'react';
import { Pause, Play } from 'lucide-react';
import { useLang } from '../../lib/i18n';
import { AES_META, getAesMeta, getMacroareaName } from '../../lib/theme';
import type { AesLevel, GlobeData } from '../../types/glottolog';

export type GlobeColors = 'region' | 'vitality';

/** AES levels still lit at each step of the story; 0 means "no data". */
export const STEP_LEVELS: number[][] = [
  [0, 1, 2, 3, 4, 5, 6],
  [1, 2, 3, 4, 5],
  [1, 2, 3],
  [1, 2],
  [1],
];
const STEP_MS = 4200;
const LAST_STEP = STEP_LEVELS.length - 1;

interface GlobeStoryPanelProps {
  data: GlobeData | null;
  selectedMacroarea: string;
  ready: boolean;
  step: number;
  onStep: (step: number) => void;
  colors: GlobeColors;
  onColors: (colors: GlobeColors) => void;
}

/** The lights that go out, one vitality level after another. */
export function GlobeStoryPanel({
  data,
  selectedMacroarea,
  ready,
  step,
  onStep,
  colors,
  onColors,
}: GlobeStoryPanelProps) {
  const { lang, t, formatNumber } = useLang();
  const [playing, setPlaying] = useState(false);
  const macroareaIndex =
    data && selectedMacroarea !== 'all' ? data.macroareas.indexOf(selectedMacroarea) : -1;

  useEffect(() => {
    if (!playing) return;
    if (step >= LAST_STEP) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => onStep(step + 1), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, step, onStep]);

  /** Languages per vitality level inside the chosen region */
  const levelCounts = useMemo(() => {
    const counts = new Array<number>(7).fill(0);
    for (const item of data?.items ?? []) {
      if (macroareaIndex < 0 || item[6] === macroareaIndex) counts[item[5]] += 1;
    }
    return counts;
  }, [data, macroareaIndex]);

  const total = levelCounts.reduce((sum, n) => sum + n, 0);
  const lit = STEP_LEVELS[step].reduce((sum, level) => sum + levelCounts[level], 0);
  const switchedOff = step > 0
    ? STEP_LEVELS[step - 1]
        .filter((level) => level !== 0 && !STEP_LEVELS[step].includes(level))
        .reduce((sum, level) => sum + levelCounts[level], 0)
    : 0;
  const alive = STEP_LEVELS[1].reduce((sum, level) => sum + levelCounts[level], 0);
  const safePercent = alive > 0 ? Math.round((levelCounts[1] / alive) * 100) : 0;

  const steps = [
    {
      short: t('All', 'Todas', 'Все'),
      title: t('Every light is a language', 'Cada luz es una lengua', 'Каждый огонёк — это язык'),
      text: t(
        'Living or extinct, each one shines where Glottolog places it. Bigger lights have more speakers.',
        'Viva o extinta, cada una brilla donde la ubica Glottolog. Las luces más grandes tienen más hablantes.',
        'Живой или вымерший, каждый светится там, где его помещает Glottolog. Чем крупнее огонёк, тем больше носителей.',
      ),
    },
    {
      short: t('Today', 'Hoy', 'Сегодня'),
      title: t('The ones already out', 'Las que ya se apagaron', 'Те, что уже погасли'),
      text: t(
        `${formatNumber(switchedOff)} of these languages are already extinct. The rest are still spoken.`,
        `${formatNumber(switchedOff)} de estas lenguas ya se extinguieron. Las demás todavía se hablan.`,
        `Вымерших языков здесь: ${formatNumber(switchedOff)}. На остальных ещё говорят.`,
      ),
    },
    {
      short: t('Elders', 'Mayores', 'Старшие'),
      title: t(
        'If the ones only elders speak go out',
        'Si se apagan las que solo hablan los mayores',
        'Если погаснут языки, на которых говорят лишь старшие',
      ),
      text: t(
        `Another ${formatNumber(switchedOff)} are moribund or nearly extinct: hardly any young people speak them.`,
        `Otras ${formatNumber(switchedOff)} están moribundas o casi extintas: casi ningún joven las habla.`,
        `Исчезающих или почти вымерших: ещё ${formatNumber(switchedOff)}. Молодёжь на них почти не говорит.`,
      ),
    },
    {
      short: t('Children', 'Niños', 'Дети'),
      title: t(
        'If the ones children are leaving go out',
        'Si se apagan las que los niños van dejando',
        'Если погаснут языки, которые дети перестают учить',
      ),
      text: t(
        `In another ${formatNumber(switchedOff)}, fewer and fewer children learn the language at home.`,
        `En otras ${formatNumber(switchedOff)}, cada vez menos niños aprenden la lengua en casa.`,
        `Ещё ${formatNumber(switchedOff)}: всё меньше детей учат такой язык дома.`,
      ),
    },
    {
      short: t('Safe', 'Seguras', 'Вне угрозы'),
      title: t(
        'The lights not at risk',
        'Las luces que no peligran',
        'Огоньки вне опасности',
      ),
      text: t(
        `Without the ${formatNumber(switchedOff)} threatened ones, only ${safePercent}% of today’s living languages would stay lit.`,
        `Sin las ${formatNumber(switchedOff)} amenazadas, quedaría encendido solo el ${safePercent}% de las lenguas vivas de hoy.`,
        `Без языков под угрозой (${formatNumber(switchedOff)}) останется лишь ${safePercent}% ныне живых языков.`,
      ),
    },
  ];

  const goToStep = (next: number) => {
    setPlaying(false);
    onStep(next);
  };
  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (step >= LAST_STEP) {
      onStep(0);
    } else {
      onStep(Math.min(LAST_STEP, step + 1));
    }
    setPlaying(true);
  };

  return (
    <>
      <div aria-live="polite">
        <div className="font-serif-editorial text-5xl leading-none font-medium tabular-nums">
          {data ? formatNumber(lit) : '—'}
        </div>
        <div className="mt-1.5 text-xs text-[#93a0ae]">
          {selectedMacroarea === 'all'
            ? t('lights on', 'luces encendidas', 'огоньков горит')
            : t(
                `lights on · ${getMacroareaName(selectedMacroarea, lang)}`,
                `luces encendidas · ${getMacroareaName(selectedMacroarea, lang)}`,
                `огоньков горит · ${getMacroareaName(selectedMacroarea, lang)}`,
              )}
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/10" aria-hidden="true">
          <div
            className="h-full rounded-full bg-[#e8b85c] transition-[width] duration-1000 motion-reduce:transition-none"
            style={{ width: total > 0 ? `${(lit / total) * 100}%` : '0%' }}
          />
        </div>
        <div className="mt-5 lg:min-h-[168px]">
          <h3 className="font-serif-editorial text-xl leading-snug font-medium">
            {steps[step].title}
          </h3>
          <p className="mt-2 text-sm leading-relaxed text-[#c3ccd6]">
            {data ? steps[step].text : ''}
          </p>
        </div>
      </div>

      <button
        type="button"
        onClick={togglePlay}
        disabled={!ready}
        className="mt-4 inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#e8b85c] px-4 text-sm font-medium text-[#14100a] hover:opacity-90 disabled:cursor-wait disabled:opacity-50"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
        {playing
          ? t('Pause', 'Pausar', 'Пауза')
          : t('Watch the lights go out', 'Ver cómo se apagan', 'Смотреть, как они гаснут')}
      </button>

      <ol className="mt-4 grid grid-cols-5 gap-1.5">
        {steps.map((item, index) => (
          <li key={item.short}>
            <button
              type="button"
              onClick={() => goToStep(index)}
              aria-current={index === step ? 'step' : undefined}
              className={`w-full cursor-pointer border-t-2 pt-1.5 pb-1 text-left text-[11px] transition-colors ${
                index === step
                  ? 'border-[#e8b85c] font-medium text-white'
                  : index < step
                    ? 'border-[#e8b85c]/45 text-[#a9b4c0] hover:text-white'
                    : 'border-white/15 text-[#93a0ae] hover:text-white'
              }`}
            >
              {item.short}
            </button>
          </li>
        ))}
      </ol>

      <div className="mt-5 flex items-center justify-between gap-3 border-t border-white/10 pt-4">
        <span className="text-xs text-[#93a0ae]">{t('Color', 'Color', 'Цвет')}</span>
        <div className="inline-flex rounded-lg border border-white/12 p-0.5">
          {(['region', 'vitality'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              aria-pressed={colors === mode}
              onClick={() => onColors(mode)}
              className={`h-7 cursor-pointer rounded-md px-2.5 text-xs font-medium transition-colors ${
                colors === mode ? 'bg-white/14 text-white' : 'text-[#a9b4c0] hover:text-white'
              }`}
            >
              {mode === 'region'
                ? t('By region', 'Por región', 'По региону')
                : t('By vitality', 'Por vitalidad', 'По сохранности')}
            </button>
          ))}
        </div>
      </div>
      {colors === 'vitality' && (
        <ul className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px] text-[#c3ccd6]">
          {([1, 2, 3, 4, 5, 6] as AesLevel[]).map((level) => (
            <li key={level} className="flex items-center gap-1.5">
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: AES_META[level].dark }}
                aria-hidden="true"
              />
              {getAesMeta(level, true, lang)?.label}
            </li>
          ))}
        </ul>
      )}

      <p className="mt-auto pt-4 text-[11px] leading-relaxed text-[#93a0ae]">
        {t(
          'It is a way to see the risk, not a forecast.',
          'Es una forma de ver el riesgo, no un pronóstico.',
          'Это способ увидеть риск, а не прогноз.',
        )}
        {levelCounts[0] > 0 &&
          ` ${
            levelCounts[0] === 1
              ? t(
                  '1 without vitality data only counts in the first step.',
                  '1 sin dato de vitalidad solo cuenta en el primer paso.',
                  '1 язык без данных о сохранности учтён только на первом шаге.',
                )
              : t(
                  `${formatNumber(levelCounts[0])} without vitality data only count in the first step.`,
                  `${formatNumber(levelCounts[0])} sin dato de vitalidad solo cuentan en el primer paso.`,
                  `Языки без данных о сохранности (${formatNumber(levelCounts[0])}) учтены только на первом шаге.`,
                )
          }`}
      </p>
    </>
  );
}
