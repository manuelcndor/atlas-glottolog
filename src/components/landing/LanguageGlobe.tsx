import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, Pause, Play, X, ZoomIn, ZoomOut } from 'lucide-react';
import { loadGlobe } from '../../lib/dataClient';
import { pluralRu, useLang, type UiLang } from '../../lib/i18n';
import { getLocalizedName } from '../../lib/names';
import { formatSpeakersInWords } from '../../lib/nodeSummary';
import { AES_META, getAesMeta, getMacroareaColor, getMacroareaName } from '../../lib/theme';
import type { AesLevel, GlobeData, GlobeItem, TreeNode } from '../../types/glottolog';
import { createGlobeScene, type GlobePick, type GlobeScene } from './globeScene';

interface LanguageGlobeProps {
  /** Macroarea key, or 'all' */
  selectedMacroarea: string;
  onOpenLanguage: (familyId: string, languageId: string) => void;
  /** WebGL or the data could not be loaded */
  onUnavailable: () => void;
}

type GlobeColors = 'region' | 'vitality';

/** AES levels still lit at each step of the story; 0 means "no data". */
const STEP_LEVELS: number[][] = [
  [0, 1, 2, 3, 4, 5, 6],
  [1, 2, 3, 4, 5],
  [1, 2, 3],
  [1, 2],
  [1],
];
const STEP_MS = 4200;
const LAST_STEP = STEP_LEVELS.length - 1;

const MACROAREA_VIEW: Record<string, [lat: number, lon: number, distance: number]> = {
  Africa: [4, 20, 2.7],
  Eurasia: [38, 78, 3],
  Papunesia: [-3, 138, 2.4],
  'South America': [-14, -62, 2.6],
  'North America': [36, -100, 2.7],
  Australia: [-24, 134, 2.3],
};

/** Just enough of a tree node to reuse the shared naming rules. */
function toNode(id: string, name: string, level: 'f' | 'l', iso: string, es: string): TreeNode {
  return { id, n: name, l: level, iso: iso || undefined, es: es || undefined } as TreeNode;
}

function formatSpeakerLabel(count: number, lang: UiLang): string {
  const amount = formatSpeakersInWords(count, lang);
  if (lang === 'es') {
    if (count === 1) return '1 hablante';
    return `${amount} ${/mill[oó]n/i.test(amount) ? 'de hablantes' : 'hablantes'}`;
  }
  if (lang === 'ru') {
    const noun =
      count < 10_000
        ? pluralRu(Number(count.toPrecision(3)), 'носитель', 'носителя', 'носителей')
        : 'носителей';
    return `${amount} ${noun}`;
  }
  return `${amount} ${count === 1 ? 'speaker' : 'speakers'}`;
}

export default function LanguageGlobe({
  selectedMacroarea,
  onOpenLanguage,
  onUnavailable,
}: LanguageGlobeProps) {
  const { lang, t, formatNumber } = useLang();
  const [data, setData] = useState<GlobeData | null>(null);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [colors, setColors] = useState<GlobeColors>('region');
  const [hover, setHover] = useState<GlobePick | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [ready, setReady] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<GlobeScene | null>(null);
  const hasFilteredAreaRef = useRef(false);
  const onUnavailableRef = useRef(onUnavailable);
  onUnavailableRef.current = onUnavailable;

  useEffect(() => {
    let cancelled = false;
    loadGlobe()
      .then((loaded) => !cancelled && setData(loaded))
      .catch(() => !cancelled && onUnavailableRef.current());
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const container = stageRef.current;
    if (!container || !data) return;
    let scene: GlobeScene;
    try {
      scene = createGlobeScene({
        container,
        items: data.items,
        reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
        onHover: setHover,
        onSelect: setSelected,
      });
    } catch {
      onUnavailableRef.current();
      return;
    }
    sceneRef.current = scene;
    setReady(true);
    return () => {
      sceneRef.current = null;
      setReady(false);
      scene.dispose();
    };
  }, [data]);

  const macroareaIndex =
    data && selectedMacroarea !== 'all' ? data.macroareas.indexOf(selectedMacroarea) : -1;

  useEffect(() => {
    if (!ready || !data) return;
    sceneRef.current?.setColors((item) =>
      colors === 'vitality'
        ? item[5]
          ? AES_META[item[5] as AesLevel].dark
          : '#8b97a6'
        : getMacroareaColor(data.macroareas[item[6]], true),
    );
  }, [ready, data, colors]);

  useEffect(() => {
    if (!ready) return;
    sceneRef.current?.setLitLevels(
      Array.from({ length: 7 }, (_, level) => STEP_LEVELS[step].includes(level)),
    );
  }, [ready, step]);

  useEffect(() => {
    if (!ready) return;
    sceneRef.current?.setMacroarea(macroareaIndex);
    setSelected(null);
    const view = MACROAREA_VIEW[selectedMacroarea];
    if (view) {
      hasFilteredAreaRef.current = true;
      sceneRef.current?.flyTo(...view);
    } else if (hasFilteredAreaRef.current) {
      hasFilteredAreaRef.current = false;
      sceneRef.current?.flyTo(12, 20, 3.35);
    }
  }, [ready, macroareaIndex, selectedMacroarea]);

  useEffect(() => {
    if (ready) sceneRef.current?.setSelected(selected);
  }, [ready, selected]);

  useEffect(() => {
    if (!playing) return;
    if (step >= LAST_STEP) {
      setPlaying(false);
      return;
    }
    const timer = window.setTimeout(() => setStep((s) => s + 1), STEP_MS);
    return () => window.clearTimeout(timer);
  }, [playing, step]);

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

  const describe = (item: GlobeItem) => {
    const root = data!.roots[item[2]];
    const node = toNode(item[0], item[1], 'l', item[8], item[9]);
    const name = getLocalizedName(node, lang) ?? item[1];
    const isIsolate = root[0] === item[0];
    const family = isIsolate
      ? t('Language isolate', 'Lengua aislada', 'Изолированный язык')
      : getLocalizedName(toNode(root[0], root[1], 'f', '', root[2]), lang) ?? root[1];
    return { name, family, rootId: root[0], aes: getAesMeta(item[5] as AesLevel, true, lang) };
  };

  const selectedItem = data && selected != null ? data.items[selected] : null;
  const selectedInfo = selectedItem ? describe(selectedItem) : null;
  const hoverItem = data && hover && hover.index !== selected ? data.items[hover.index] : null;
  const hoverInfo = hoverItem ? describe(hoverItem) : null;

  const goToStep = (next: number) => {
    setPlaying(false);
    setStep(next);
  };
  const togglePlay = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (step >= LAST_STEP) {
      setStep(0);
    } else {
      setStep((s) => Math.min(LAST_STEP, s + 1));
    }
    setPlaying(true);
  };

  const roundButton =
    'inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-[#0c141d]/85 text-[#c3ccd6] transition-colors hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]';

  return (
    // Always night, in both themes: lights need the dark
    <div className="mt-5 grid overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[#04080d] text-[#f1ece2] shadow-sm lg:grid-cols-[minmax(0,1fr)_340px]">
      <div
        ref={stageRef}
        role="group"
        aria-label={t(
          'Globe with one light per language. Drag to turn it.',
          'Globo con una luz por cada lengua. Arrastra para girarlo.',
          'Глобус, где каждый огонёк — язык. Тяните, чтобы повернуть.',
        )}
        className="relative h-[min(100vw,460px)] min-h-[340px] overflow-hidden bg-[#060c13] select-none lg:h-auto lg:min-h-[620px]"
      >
        {!ready && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-[#93a0ae]">
            {t('Lighting the globe…', 'Encendiendo el globo…', 'Зажигаем глобус…')}
          </p>
        )}

        {ready && (
          <div className="absolute right-3 bottom-3 z-10 flex flex-col gap-2">
            <button
              type="button"
              className={roundButton}
              onClick={() => sceneRef.current?.zoomBy(0.78)}
              aria-label={t('Zoom in', 'Acercar', 'Приблизить')}
            >
              <ZoomIn className="h-4 w-4" />
            </button>
            <button
              type="button"
              className={roundButton}
              onClick={() => sceneRef.current?.zoomBy(1.28)}
              aria-label={t('Zoom out', 'Alejar', 'Отдалить')}
            >
              <ZoomOut className="h-4 w-4" />
            </button>
          </div>
        )}

        {hover && hoverInfo && (
          <div
            className="pointer-events-none absolute z-20 max-w-[220px] rounded-lg border border-white/15 bg-[#0c141d]/95 px-2.5 py-1.5 text-xs shadow-xl"
            style={{
              left: hover.x,
              top: hover.y,
              transform: `translate(${
                hover.x > (stageRef.current?.clientWidth ?? 0) / 2 ? 'calc(-100% - 12px)' : '12px'
              }, -50%)`,
            }}
          >
            <div className="font-serif-editorial text-sm font-semibold">{hoverInfo.name}</div>
            <div className="text-[11px] text-[#a9b4c0]">{hoverInfo.family}</div>
          </div>
        )}

        {selectedItem && selectedInfo && (
          <div
            role="status"
            className="absolute bottom-3 left-3 z-20 w-[min(260px,calc(100%-76px))] rounded-xl border border-white/15 bg-[#0c141d]/95 p-3.5 shadow-xl"
          >
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="absolute top-2 right-2 inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[#93a0ae] hover:text-white"
              aria-label={t('Close', 'Cerrar', 'Закрыть')}
            >
              <X className="h-4 w-4" />
            </button>
            <h3 className="font-serif-editorial pr-7 text-lg leading-tight font-medium">
              {selectedInfo.name}
            </h3>
            {selectedInfo.name !== selectedItem[1] && (
              <p className="text-xs text-[#93a0ae] italic">{selectedItem[1]}</p>
            )}
            <p className="mt-1 text-xs text-[#c3ccd6]">
              {selectedInfo.family}
              {selectedItem[7] > 0 && selectedItem[5] !== 6 && (
                <>
                  {' · '}
                  {formatSpeakerLabel(selectedItem[7], lang)}
                </>
              )}
            </p>
            {selectedInfo.aes && (
              <p className="mt-1.5 flex items-center gap-1.5 text-xs text-[#c3ccd6]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: selectedInfo.aes.color }}
                  aria-hidden="true"
                />
                {selectedInfo.aes.label}
              </p>
            )}
            <button
              type="button"
              onClick={() => onOpenLanguage(selectedInfo.rootId, selectedItem[0])}
              className="mt-3 inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#f1ece2] text-xs font-medium text-[#10161d] hover:opacity-90"
            >
              {t('See it in its tree', 'Ver en su árbol', 'Показать на древе')}
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Story: the lights that go out */}
      <div className="flex flex-col border-t border-white/10 bg-[#080e15] p-5 lg:border-t-0 lg:border-l lg:p-6">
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
                onClick={() => setColors(mode)}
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
      </div>
    </div>
  );
}
