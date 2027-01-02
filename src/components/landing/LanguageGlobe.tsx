import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { loadGlobe, loadTree, loadWords } from '../../lib/dataClient';
import { buildLandingUrl, LANDING_LINK } from '../../lib/deepLink';
import { findKin, type Kin } from '../../lib/globeKin';
import { useLang } from '../../lib/i18n';
import { shareLink } from '../../lib/shareLink';
import { AES_META, formatCountryName, getMacroareaColor } from '../../lib/theme';
import { CONCEPT_NAMES, getWord, type WordsData } from '../../lib/words';
import type { AesLevel, GlobeData, GlobeItem } from '../../types/glottolog';
import { GlobeCountryPanel } from './GlobeCountryPanel';
import { GlobeLanguagePanel } from './GlobeLanguagePanel';
import { GlobeStoryPanel, STEP_LEVELS, type GlobeColors } from './GlobeStoryPanel';
import { GlobeWordsPanel } from './GlobeWordsPanel';
import type { GlobeLabel } from './globeLabels';
import {
  FAMILY_COLORS,
  OTHER_FAMILY_COLOR,
  frameItems,
  isIsolate,
  nameOfItem,
  nameOfRoot,
  spreadOut,
} from './globeNames';
import { createGlobeScene, type GlobePick, type GlobeScene } from './globeScene';

const ShareCardDialog = lazy(() => import('./ShareCardDialog'));

interface LanguageGlobeProps {
  /** Macroarea key, or 'all' */
  selectedMacroarea: string;
  /** Language that another part of the page asks to show with its threads */
  kinRequest: { id: string } | null;
  onOpenLanguage: (familyId: string, languageId: string) => void;
  /** WebGL or the data could not be loaded */
  onUnavailable: () => void;
}

type Lens = 'lights' | 'words' | 'countries';

const MACROAREA_VIEW: Record<string, [lat: number, lon: number, distance: number]> = {
  Africa: [4, 20, 2.7],
  Eurasia: [38, 78, 3],
  Papunesia: [-3, 138, 2.4],
  'South America': [-14, -62, 2.6],
  'North America': [36, -100, 2.7],
  Australia: [-24, 134, 2.3],
};
const HOME_VIEW: [number, number, number] = [12, 20, 3.35];

const MALAGASY = 'plat1254';
/** Languages whose threads tell something at first sight, to try without knowing any */
const TRY_THESE = [MALAGASY, 'stan1288', 'cusc1236', 'nava1243', 'basq1248'];
const TRY_COUNTRIES = ['PE', 'MX', 'PG', 'IN', 'NG', 'ID', 'RU', 'AU'];
/** Unless the reader does something first, the globe shows what it can do */
const DEMO_AFTER_MS = 1600;

const LANGUAGE_OF_UI = { en: 'stan1293', es: 'stan1288', ru: 'russ1263' } as const;

function guessCountry(): string | null {
  for (const tag of navigator.languages ?? []) {
    const region = /-([A-Z]{2})\b/.exec(tag)?.[1];
    if (region) return region;
  }
  return null;
}

export default function LanguageGlobe({
  selectedMacroarea,
  kinRequest,
  onOpenLanguage,
  onUnavailable,
}: LanguageGlobeProps) {
  const { lang, t } = useLang();
  const [data, setData] = useState<GlobeData | null>(null);
  const [ready, setReady] = useState(false);
  const [lens, setLens] = useState<Lens>(
    LANDING_LINK.country ? 'countries' : LANDING_LINK.word ? 'words' : 'lights',
  );
  const [step, setStep] = useState(0);
  const [colors, setColors] = useState<GlobeColors>('region');
  const [hover, setHover] = useState<GlobePick | null>(null);
  const [selected, setSelected] = useState<number | null>(null);
  const [kin, setKin] = useState<{ index: number; kin: Kin } | null>(null);
  const [kinFailed, setKinFailed] = useState(false);
  const [words, setWords] = useState<WordsData | null>(null);
  const [wordsFailed, setWordsFailed] = useState(false);
  const [concept, setConcept] = useState(
    LANDING_LINK.word && LANDING_LINK.word in CONCEPT_NAMES ? LANDING_LINK.word : 'two',
  );
  const [family, setFamily] = useState<string | null>(null);
  const [country, setCountry] = useState<string | null>(LANDING_LINK.country);
  const [notice, setNotice] = useState('');
  const [sharing, setSharing] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<GlobeScene | null>(null);
  const movedByAreaRef = useRef(false);
  const touchedRef = useRef(Boolean(LANDING_LINK.country || LANDING_LINK.word || kinRequest));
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

  const indexById = useMemo(
    () => new Map((data?.items ?? []).map((item, index) => [item[0], index])),
    [data],
  );
  const byCountry = useMemo(() => {
    const map = new Map<string, number[]>();
    data?.items.forEach((item, index) => {
      for (const code of item[10].split(' ')) {
        if (!code) continue;
        if (!map.has(code)) map.set(code, []);
        map.get(code)!.push(index);
      }
    });
    return map;
  }, [data]);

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
        onSelect: (index) => {
          touchedRef.current = true;
          setSelected(index);
        },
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

  useEffect(() => {
    if (!ready || !kinRequest) return;
    touchedRef.current = true;
    setLens('lights');
    setSelected(indexById.get(kinRequest.id) ?? null);
  }, [ready, indexById, kinRequest]);

  // Show the longest thread of all to whoever stops to look
  useEffect(() => {
    const stage = stageRef.current;
    if (!ready || !stage || touchedRef.current) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    let timer = 0;
    const observer = new IntersectionObserver(
      ([entry]) => {
        window.clearTimeout(timer);
        if (!entry.isIntersecting) return;
        timer = window.setTimeout(() => {
          observer.disconnect();
          if (touchedRef.current) return;
          touchedRef.current = true;
          setSelected(indexById.get(MALAGASY) ?? null);
        }, DEMO_AFTER_MS);
      },
      { threshold: 0.75 },
    );
    observer.observe(stage);
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, [ready, indexById]);

  // Words are only needed once somebody asks for them
  const wantsWords = lens === 'words' && !words;
  useEffect(() => {
    if (!wantsWords) return;
    let cancelled = false;
    setWordsFailed(false);
    loadWords()
      .then((loaded) => !cancelled && setWords(loaded))
      .catch(() => !cancelled && setWordsFailed(true));
    return () => {
      cancelled = true;
    };
  }, [wantsWords]);

  // The relatives come from the tree of the family
  useEffect(() => {
    if (!data || selected == null) return;
    const item = data.items[selected];
    setKinFailed(false);
    if (isIsolate(item, data)) return;
    let cancelled = false;
    const maxThreads = window.innerWidth < 768 ? 60 : 110;
    loadTree(data.roots[item[2]][0], 'family')
      .then((root) => {
        if (cancelled) return;
        setKin({ index: selected, kin: findKin(root, item[0], data.items, indexById, maxThreads) });
      })
      .catch(() => !cancelled && setKinFailed(true));
    return () => {
      cancelled = true;
    };
  }, [data, indexById, selected]);
  const currentKin = kin && kin.index === selected ? kin.kin : null;

  const familyColor = useCallback(
    (item: GlobeItem) => FAMILY_COLORS[data!.roots[item[2]][0]] ?? OTHER_FAMILY_COLOR,
    [data],
  );

  useEffect(() => {
    if (!ready || !data) return;
    const byVitality = lens === 'countries' || (lens === 'lights' && colors === 'vitality');
    sceneRef.current?.setColors((item) =>
      lens === 'words'
        ? familyColor(item)
        : byVitality
          ? item[5]
            ? AES_META[item[5] as AesLevel].dark
            : '#8b97a6'
          : getMacroareaColor(data.macroareas[item[6]], true),
    );
  }, [ready, data, colors, lens, familyColor]);

  const lights = lens === 'lights' && selected == null ? STEP_LEVELS[step] : STEP_LEVELS[0];
  useEffect(() => {
    if (!ready) return;
    sceneRef.current?.setLitLevels(Array.from({ length: 7 }, (_, level) => lights.includes(level)));
  }, [ready, lights]);

  const macroareaIndex =
    data && selectedMacroarea !== 'all' ? data.macroareas.indexOf(selectedMacroarea) : -1;
  const areaInUse = selected == null && lens !== 'countries' ? macroareaIndex : -1;
  useEffect(() => {
    if (ready) sceneRef.current?.setMacroarea(areaInUse);
  }, [ready, areaInUse]);

  // Choosing a region in the buttons above moves the globe there
  useEffect(() => {
    if (!ready) return;
    const view = MACROAREA_VIEW[selectedMacroarea];
    if (view) {
      movedByAreaRef.current = true;
      touchedRef.current = true;
      setSelected(null);
      setLens((current) => (current === 'countries' ? 'lights' : current));
      sceneRef.current?.flyTo(...view);
    } else if (movedByAreaRef.current) {
      movedByAreaRef.current = false;
      sceneRef.current?.flyTo(...HOME_VIEW);
    }
  }, [ready, selectedMacroarea]);

  /** Everything that stands out on the globe right now, and the names floating over it */
  const highlight = useMemo((): { focus: number[] | null; labels: GlobeLabel[] } => {
    if (!data) return { focus: null, labels: [] };
    const { items } = data;
    const label = (index: number, pinned = false): GlobeLabel | null => {
      const item = items[index];
      const word = lens === 'words' && words ? getWord(words, item[0], concept) : null;
      if (lens === 'words' && !word) {
        return pinned ? { index, text: nameOfItem(item, lang), color: '#ffffff', pinned } : null;
      }
      return {
        index,
        text: word ? word.text : nameOfItem(item, lang),
        hint: word ? nameOfItem(item, lang) : undefined,
        color:
          lens === 'words'
            ? familyColor(item)
            : lens === 'countries' && item[5]
              ? AES_META[item[5] as AesLevel].dark
              : getMacroareaColor(data.macroareas[item[6]], true),
        pinned,
      };
    };
    const compact = (labels: (GlobeLabel | null)[]) =>
      labels.filter((entry): entry is GlobeLabel => entry !== null);

    if (selected != null) {
      const named = currentKin?.named.map((link) => link.index) ?? [];
      // In the words lens the more relatives say their word, the better
      const more =
        lens === 'words' ? (currentKin?.threads.map((link) => link.index) ?? []) : [];
      return {
        focus: currentKin
          ? [selected, ...currentKin.relatives.map((link) => link.index)]
          : isIsolate(items[selected], data)
            ? [selected]
            : null,
        labels: compact([
          label(selected, true),
          ...[...new Set([...named, ...more])].map((index) => label(index)),
        ]),
      };
    }
    const bySpeakers = (a: number, b: number) => items[b][7] - items[a][7];
    if (lens === 'words' && words) {
      const all = items.flatMap((item, index) => (getWord(words, item[0], concept) ? [index] : []));
      const inFamily = family
        ? all.filter((index) => data.roots[items[index][2]][0] === family)
        : all;
      const ordered = spreadOut(items, [...inFamily].sort(bySpeakers), family ? 5 : 9);
      return { focus: inFamily, labels: compact(ordered.map((index) => label(index))) };
    }
    if (lens === 'countries' && country) {
      const own = byCountry.get(country) ?? [];
      const ordered = spreadOut(items, [...own].sort(bySpeakers), 2);
      return { focus: own, labels: compact(ordered.map((index) => label(index))) };
    }
    return { focus: null, labels: [] };
  }, [data, lens, words, concept, family, country, byCountry, selected, currentKin, lang, familyColor]);

  useEffect(() => {
    if (!ready) return;
    sceneRef.current?.setFocus(highlight.focus);
    sceneRef.current?.setLabels(highlight.labels);
  }, [ready, highlight]);

  useEffect(() => {
    const scene = sceneRef.current;
    if (!ready || !scene || !data) return;
    scene.setSelected(selected);
    if (selected == null || !currentKin) {
      scene.setThreads(selected ?? 0, []);
      if (selected != null) {
        const item = data.items[selected];
        scene.flyTo(item[3], item[4], isIsolate(item, data) ? 2.5 : undefined);
      }
      return;
    }
    const closest = new Set(currentKin.relatives.slice(0, 6).map((link) => link.index));
    scene.setThreads(
      selected,
      currentKin.threads.map(({ index }) => ({
        index,
        color: getMacroareaColor(data.macroareas[data.items[index][6]], true),
        close: closest.has(index),
      })),
    );
    const view = frameItems(
      data.items,
      [selected, ...currentKin.threads.map((link) => link.index)],
      selected,
    );
    scene.flyTo(view.lat, view.lon, view.distance);
  }, [ready, data, selected, currentKin]);

  // Country and family views travel to where their languages are
  useEffect(() => {
    const scene = sceneRef.current;
    if (!ready || !scene || !data || selected != null) return;
    const indices =
      lens === 'countries' && country
        ? byCountry.get(country)
        : lens === 'words' && family
          ? data.items.flatMap((item, index) => (data.roots[item[2]][0] === family ? [index] : []))
          : undefined;
    if (!indices?.length) return;
    const view = frameItems(data.items, indices, undefined, lens === 'countries');
    scene.flyTo(view.lat, view.lon, view.distance);
  }, [ready, data, lens, country, family, byCountry, selected]);

  const changeLens = (next: Lens) => {
    touchedRef.current = true;
    setNotice('');
    setSelected(null);
    setLens(next);
    if (next === 'words' && data && !family) {
      const home = data.items[indexById.get(LANGUAGE_OF_UI[lang])!];
      sceneRef.current?.flyTo(Math.min(30, home[3] - 8), home[4] + 12, 2.7);
    } else if (next === 'lights') {
      sceneRef.current?.flyTo(...HOME_VIEW);
    }
  };

  const pick = (index: number) => {
    touchedRef.current = true;
    setSelected(index);
    // On phones the globe may be above the list that was just tapped
    const stage = stageRef.current;
    if (stage && stage.getBoundingClientRect().top < 0) {
      stage.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const shareCountry = async () => {
    if (!country) return;
    const title = t(
      `The languages of ${formatCountryName(country, 'en')}`,
      `Las lenguas de ${formatCountryName(country, 'es')}`,
      `Языки: ${formatCountryName(country, 'ru')}`,
    );
    const result = await shareLink(buildLandingUrl(lang, { country }), title);
    setNotice(
      result === 'copied'
        ? t('Link copied', 'Enlace copiado', 'Ссылка скопирована')
        : result === 'failed'
          ? t('The link could not be copied', 'No se pudo copiar el enlace', 'Не удалось скопировать ссылку')
          : '',
    );
  };
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(''), 2600);
    return () => window.clearTimeout(timer);
  }, [notice]);

  const suggestions = useMemo(() => {
    const guess = guessCountry();
    return [...new Set([...(guess ? [guess] : []), ...TRY_COUNTRIES])]
      .filter((code) => byCountry.has(code))
      .slice(0, 8);
  }, [byCountry]);

  const hoverItem = data && hover && hover.index !== selected ? data.items[hover.index] : null;
  const lenses: { id: Lens; label: string }[] = [
    { id: 'lights', label: t('Lights', 'Luces', 'Огоньки') },
    { id: 'words', label: t('Words', 'Palabras', 'Слова') },
    { id: 'countries', label: t('Countries', 'Países', 'Страны') },
  ];

  const roundButton =
    'inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-[#0c141d]/85 text-[#c3ccd6] transition-colors hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]';

  return (
    // Always night, in both themes: lights need the dark
    <div
      onPointerDownCapture={() => {
        touchedRef.current = true;
      }}
      className="mt-5 grid overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[#04080d] text-[#f1ece2] shadow-sm lg:grid-cols-[minmax(0,1fr)_360px]"
    >
      <div
        ref={stageRef}
        role="group"
        aria-label={t(
          'Globe with one light per language. Drag to turn it.',
          'Globo con una luz por cada lengua. Arrastra para girarlo.',
          'Глобус, где каждый огонёк — язык. Тяните, чтобы повернуть.',
        )}
        className="relative h-[min(112vw,520px)] min-h-[360px] scroll-mt-16 overflow-hidden bg-[#060c13] select-none lg:h-auto lg:min-h-[680px]"
      >
        {!ready && (
          <p className="absolute inset-0 flex items-center justify-center text-sm text-[#93a0ae]">
            {t('Lighting the globe…', 'Encendiendo el globo…', 'Зажигаем глобус…')}
          </p>
        )}

        {ready && data && lens === 'lights' && (
          <div className="absolute inset-x-3 top-3 z-10 flex items-center gap-1.5 overflow-x-auto [scrollbar-width:none]">
            {TRY_THESE.map((id) => {
              const index = indexById.get(id);
              if (index === undefined) return null;
              const active = selected === index;
              return (
                <button
                  key={id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => (active ? setSelected(null) : pick(index))}
                  className={`h-9 shrink-0 cursor-pointer rounded-full border px-3.5 text-sm font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[#6eb4f7] ${
                    active
                      ? 'border-[#e8b85c] bg-[#e8b85c] text-[#14100a]'
                      : 'border-white/18 bg-[#0c141d]/85 text-[#d5dce3] hover:border-white/45 hover:text-white'
                  }`}
                >
                  {nameOfItem(data.items[index], lang)}
                </button>
              );
            })}
          </div>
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

        {hover && hoverItem && data && (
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
            <div className="font-serif-editorial text-sm font-semibold">{nameOfItem(hoverItem, lang)}</div>
            <div className="text-[11px] text-[#a9b4c0]">
              {isIsolate(hoverItem, data)
                ? t('Language isolate', 'Lengua aislada', 'Изолированный язык')
                : nameOfRoot(data.roots[hoverItem[2]], lang)}
            </div>
          </div>
        )}
      </div>

      <div className="flex min-h-[430px] flex-col border-t border-white/10 bg-[#080e15] p-5 lg:border-t-0 lg:border-l lg:p-6">
        {selected != null && data ? (
          <GlobeLanguagePanel
            data={data}
            index={selected}
            kin={currentKin}
            kinFailed={kinFailed}
            words={lens === 'words' ? words : null}
            concept={concept}
            onPick={pick}
            onClose={() => setSelected(null)}
            onOpen={() => {
              const item = data.items[selected];
              onOpenLanguage(data.roots[item[2]][0], item[0]);
            }}
            onShare={() => setSharing(true)}
          />
        ) : (
          <>
            <div
              className="mb-5 grid grid-cols-3 rounded-lg border border-white/12 p-0.5"
              role="group"
              aria-label={t('What to see on the globe', 'Qué ver en el globo', 'Что показать на глобусе')}
            >
              {lenses.map(({ id, label }) => (
                <button
                  key={id}
                  type="button"
                  aria-pressed={lens === id}
                  onClick={() => changeLens(id)}
                  className={`h-9 cursor-pointer rounded-md text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[#6eb4f7] ${
                    lens === id ? 'bg-white/14 text-white' : 'text-[#a9b4c0] hover:text-white'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {lens === 'lights' || !data ? (
              <GlobeStoryPanel
                data={data}
                selectedMacroarea={selectedMacroarea}
                ready={ready}
                step={step}
                onStep={setStep}
                colors={colors}
                onColors={setColors}
              />
            ) : lens === 'words' ? (
              <GlobeWordsPanel
                data={data}
                words={words}
                failed={wordsFailed}
                concept={concept}
                onConcept={setConcept}
                family={family}
                onFamily={setFamily}
              />
            ) : (
              <GlobeCountryPanel
                data={data}
                byCountry={byCountry}
                country={country && byCountry.has(country) ? country : null}
                suggestions={suggestions}
                onCountry={setCountry}
                onPick={pick}
                onShare={shareCountry}
              />
            )}
          </>
        )}
        <p role="status" className={`text-sm text-[#e8b85c] ${notice ? 'mt-3' : 'sr-only'}`}>
          {notice}
        </p>
      </div>

      {sharing && selected != null && data && (
        <Suspense fallback={null}>
          <ShareCardDialog
            languageId={data.items[selected][0]}
            rootId={data.roots[data.items[selected][2]][0]}
            onClose={() => setSharing(false)}
          />
        </Suspense>
      )}
    </div>
  );
}
