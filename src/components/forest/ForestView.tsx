import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowRight, Maximize2, Search, Shuffle, X, ZoomIn, ZoomOut } from 'lucide-react';
import { loadGlobe } from '../../lib/dataClient';
import { layoutForest } from '../../lib/forestLayout';
import { pluralRu, useLang } from '../../lib/i18n';
import { getDisplayName, rootAsNode } from '../../lib/names';
import { AES_META, getMacroareaColor, getMacroareaName } from '../../lib/theme';
import { isTopModal, useModalFocus } from '../../lib/useModalFocus';
import type { AesLevel, GlobeData, RootSummary } from '../../types/glottolog';
import { formatSpeakerLabel } from '../landing/globeNames';
import { createForestScene, type ForestScene, type ForestTreeSpec } from './forestScene';

interface ForestViewProps {
  roots: RootSummary[];
  onEnter: (rootId: string) => void;
  onClose: () => void;
}

const EXTINCT: AesLevel = 6;
const MAX_RESULTS = 6;
const fold = (text: string) =>
  text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Every family and isolate as a tree of one forest, each near its home. */
export default function ForestView({ roots, onEnter, onClose }: ForestViewProps) {
  const { lang, t, formatNumber } = useLang();
  const [data, setData] = useState<GlobeData | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [query, setQuery] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<ForestScene | null>(null);
  useModalFocus(dialogRef, true);

  useEffect(() => {
    let cancelled = false;
    loadGlobe().then(
      (loaded) => !cancelled && setData(loaded),
      () => !cancelled && setFailed(true),
    );
    return () => {
      cancelled = true;
    };
  }, []);

  // The page underneath must not scroll
  useEffect(() => {
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, []);

  const rootById = useMemo(() => new Map(roots.map((root) => [root.id, root])), [roots]);
  const trees = useMemo((): ForestTreeSpec[] => {
    if (!data) return [];
    const leaves = new Map<string, ForestTreeSpec['leaves']>();
    for (const item of data.items) {
      const id = data.roots[item[2]][0];
      if (!leaves.has(id)) leaves.set(id, []);
      const extinct = item[5] === EXTINCT;
      leaves.get(id)!.push({
        color: extinct ? '#b9a488' : getMacroareaColor(data.macroareas[item[6]], true),
        weight: Math.min(1, Math.log10(item[7] + 1) / 9),
        fallen: extinct,
      });
    }
    return layoutForest(roots).map((tree) => {
      const root = rootById.get(tree.id)!;
      return {
        ...tree,
        color: getMacroareaColor(root.macroarea, true),
        leaves: leaves.get(tree.id) ?? [],
      };
    });
  }, [data, roots, rootById]);

  const names = useMemo(
    () => trees.map((tree) => getDisplayName(rootAsNode(rootById.get(tree.id)!), lang)),
    [trees, rootById, lang],
  );

  useEffect(() => {
    const container = stageRef.current;
    if (!container || trees.length === 0) return;
    let scene: ForestScene;
    try {
      scene = createForestScene({
        container,
        trees,
        reducedMotion: window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false,
        onSelect: setSelected,
      });
    } catch {
      setFailed(true);
      return;
    }
    sceneRef.current = scene;
    setReady(true);
    return () => {
      sceneRef.current = null;
      setReady(false);
      scene.dispose();
    };
  }, [trees]);

  useEffect(() => {
    if (ready) sceneRef.current?.select(selected);
  }, [ready, selected]);

  useEffect(() => {
    if (!ready) return;
    const order = names.map((_, index) => index);
    const label = (index: number, pinned = false) => ({
      index,
      text: names[index],
      color: trees[index].color,
      pinned,
    });
    sceneRef.current?.setLabels([
      ...(selected === null ? [] : [label(selected, true)]),
      ...order.filter((index) => index !== selected).map((index) => label(index)),
    ]);
  }, [ready, names, trees, selected]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || !isTopModal(dialogRef.current)) return;
      event.stopPropagation();
      if (query) setQuery('');
      else if (selected !== null) setSelected(null);
      else onClose();
    };
    document.addEventListener('keydown', onKeyDown, true);
    return () => document.removeEventListener('keydown', onKeyDown, true);
  }, [query, selected, onClose]);

  const results = useMemo(() => {
    const wanted = fold(query.trim());
    if (!wanted) return [];
    return names
      .map((name, index) => ({ index, name, at: fold(`${name} ${rootById.get(trees[index].id)!.name}`).indexOf(wanted) }))
      .filter(({ at }) => at >= 0)
      .sort((a, b) => Number(a.at > 0) - Number(b.at > 0))
      .slice(0, MAX_RESULTS);
  }, [query, names, trees, rootById]);

  const choose = (index: number) => {
    setQuery('');
    setSelected(index);
  };
  const wander = () => {
    let next = Math.floor(Math.random() * trees.length);
    if (next === selected) next = (next + 1) % trees.length;
    choose(next);
  };

  const tree = selected === null ? null : trees[selected];
  const root = tree ? rootById.get(tree.id)! : null;
  const standing = tree ? tree.leaves.filter((item) => !item.fallen).length : 0;
  const fallen = tree ? tree.leaves.length - standing : 0;

  const roundButton =
    'inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-[#0c141d]/90 text-[#c3ccd6] hover:border-white/35 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]';

  return createPortal(
    <div
      ref={dialogRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby="forest-title"
      tabIndex={-1}
      className="fixed inset-0 z-[70] overflow-hidden bg-[#050a10] text-[#f1ece2] outline-none"
    >
      <div ref={stageRef} className="absolute inset-0 select-none" />

      {!ready && (
        <p role="status" className="absolute inset-0 flex items-center justify-center px-8 text-center text-sm text-[#a9b4c0]">
          {failed
            ? t(
                'The forest could not be drawn on this device. Close it to go back.',
                'No se pudo dibujar el bosque en este dispositivo. Ciérralo para volver.',
                'На этом устройстве не удалось нарисовать лес. Закройте, чтобы вернуться.',
              )
            : t('Planting the forest…', 'Plantando el bosque…', 'Сажаем лес…')}
        </p>
      )}

      <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-3 bg-gradient-to-b from-[#050a10] via-[#050a10]/70 to-transparent p-4 pb-12 sm:p-6 sm:pb-16">
        <div className="min-w-0">
          <h2
            id="forest-title"
            className="font-serif-editorial text-2xl leading-tight font-medium tracking-[-0.02em] sm:text-4xl"
          >
            {t('The forest of languages', 'El bosque de las lenguas', 'Лес языков')}
          </h2>
          {ready && (
            <p className="mt-1 max-w-md text-sm leading-relaxed text-[#b9c4cf]">
              {t(
                'Each tree is a family and each leaf, a language. Fallen leaves are extinct languages.',
                'Cada árbol es una familia y cada hoja, una lengua. Las hojas caídas son lenguas extintas.',
                'Каждое дерево — семья, каждый лист — язык. Опавшие листья — вымершие языки.',
              )}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          className={`${roundButton} pointer-events-auto shrink-0`}
          aria-label={t('Leave the forest', 'Salir del bosque', 'Выйти из леса')}
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {ready && (
        <>
          <div className="absolute right-4 bottom-4 z-20 flex flex-col gap-2 max-sm:top-32 max-sm:bottom-auto sm:right-6 sm:bottom-6">
            <button
              type="button"
              className={roundButton}
              onClick={() => sceneRef.current?.zoomBy(0.62)}
              aria-label={t('Zoom in', 'Acercar', 'Приблизить')}
            >
              <ZoomIn className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              className={roundButton}
              onClick={() => sceneRef.current?.zoomBy(1.6)}
              aria-label={t('Zoom out', 'Alejar', 'Отдалить')}
            >
              <ZoomOut className="h-4.5 w-4.5" />
            </button>
            <button
              type="button"
              className={roundButton}
              onClick={() => {
                setSelected(null);
                sceneRef.current?.home();
              }}
              aria-label={t('See the whole forest', 'Ver todo el bosque', 'Показать весь лес')}
            >
              <Maximize2 className="h-4.5 w-4.5" />
            </button>
          </div>

          <div className="absolute inset-x-4 bottom-4 z-20 flex flex-col gap-2 sm:right-auto sm:bottom-6 sm:left-6 sm:w-[360px]">
            {tree && root && selected !== null && (
              <section
                aria-live="polite"
                className="rounded-2xl border border-white/12 bg-[#0c141d]/95 p-4 shadow-2xl sm:p-5"
              >
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-serif-editorial text-2xl leading-tight font-medium text-balance">
                    {names[selected]}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="-mt-1 -mr-1.5 inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#a9b4c0] hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-[#6eb4f7]"
                    aria-label={t('Close', 'Cerrar', 'Закрыть')}
                  >
                    <X className="h-4.5 w-4.5" />
                  </button>
                </div>
                <p className="mt-1 text-sm text-[#c3ccd6]">
                  {getMacroareaName(root.macroarea, lang)}
                  {' · '}
                  {root.kind === 'isolate'
                    ? t('a language with no known relatives', 'una lengua sin parientes conocidos', 'язык без известных родственников')
                    : lang === 'ru'
                      ? `${formatNumber(root.languageCount)} ${pluralRu(root.languageCount, 'язык', 'языка', 'языков')}`
                      : `${formatNumber(root.languageCount)} ${t(
                          root.languageCount === 1 ? 'language' : 'languages',
                          root.languageCount === 1 ? 'lengua' : 'lenguas',
                          '',
                        )}`}
                  {root.speakerCount > 0 && <> · {formatSpeakerLabel(root.speakerCount, lang)}</>}
                </p>
                {fallen > 0 && (
                  <p className="mt-2 flex items-center gap-1.5 text-sm text-[#c3ccd6]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: AES_META[EXTINCT].dark }}
                      aria-hidden="true"
                    />
                    {standing === 0
                      ? t('No leaves left: it is extinct', 'Ya no le quedan hojas: está extinta', 'Листьев не осталось: вымер')
                      : lang === 'ru'
                        ? `Опавших листьев: ${formatNumber(fallen)}`
                        : t(
                            `${formatNumber(fallen)} fallen ${fallen === 1 ? 'leaf' : 'leaves'}`,
                            `${formatNumber(fallen)} ${fallen === 1 ? 'hoja caída' : 'hojas caídas'}`,
                            '',
                          )}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => onEnter(tree.id)}
                  className="mt-4 inline-flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#f1ece2] px-4 text-sm font-medium text-[#10161d] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]"
                >
                  {t('Enter this tree', 'Entrar a este árbol', 'Войти в это дерево')}
                  <ArrowRight className="h-4 w-4" />
                </button>
              </section>
            )}

            {results.length > 0 && (
              <ul className="overflow-hidden rounded-xl border border-white/12 bg-[#0c141d]/95 py-1 shadow-2xl">
                {results.map(({ index, name }) => (
                  <li key={trees[index].id}>
                    <button
                      type="button"
                      onClick={() => choose(index)}
                      className="flex w-full cursor-pointer items-center gap-2.5 px-4 py-2.5 text-left text-sm hover:bg-white/8 focus-visible:bg-white/10 focus-visible:outline-none"
                    >
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: trees[index].color }}
                        aria-hidden="true"
                      />
                      <span className="truncate">{name}</span>
                      <span className="ml-auto text-xs text-[#93a0ae] tabular-nums">
                        {formatNumber(rootById.get(trees[index].id)!.languageCount)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}

            <div className="flex gap-2">
              <label className="relative min-w-0 flex-1">
                <span className="sr-only">
                  {t('Find a family', 'Buscar una familia', 'Найти семью')}
                </span>
                <Search
                  className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#93a0ae]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter' || !results[0]) return;
                    choose(results[0].index);
                    // Puts the phone's keyboard away
                    event.currentTarget.blur();
                  }}
                  placeholder={t('Find a family', 'Buscar una familia', 'Найти семью')}
                  className="h-11 w-full rounded-full border border-white/15 bg-[#0c141d]/95 pr-4 pl-10 text-base text-[#f1ece2] placeholder:text-[#93a0ae] focus-visible:outline-2 focus-visible:outline-[#6eb4f7] sm:text-sm"
                />
              </label>
              <button
                type="button"
                onClick={wander}
                className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full border border-white/15 bg-[#0c141d]/95 px-4 text-sm font-medium hover:border-white/35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#6eb4f7]"
              >
                <Shuffle className="h-4 w-4" />
                {t('Any tree', 'Al azar', 'Наугад')}
              </button>
            </div>
          </div>
        </>
      )}
    </div>,
    document.body,
  );
}
