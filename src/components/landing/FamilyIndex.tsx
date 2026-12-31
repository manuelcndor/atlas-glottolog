import { useMemo, useRef, useState, type KeyboardEvent, type MouseEvent } from 'react';
import { ArrowRight, Search, X } from 'lucide-react';
import { pluralRu, useLang, type UiLang } from '../../lib/i18n';
import { getDisplayName, rootAsNode } from '../../lib/names';
import { formatSpeakersInWords } from '../../lib/nodeSummary';
import { RUSSIAN_ALIASES } from '../../lib/russianAliases';
import {
  MACROAREA_ORDER,
  formatSpeakerCompact,
  getMacroareaColor,
  getMacroareaName,
} from '../../lib/theme';
import { normalizeSearch } from '../../lib/treeUtils';
import type { RootKind, RootSummary } from '../../types/glottolog';

type SortOption = 'languages' | 'speakers' | 'depth' | 'subfamilies' | 'alpha';
type KindFilter = 'all' | RootKind;

interface FamilyIndexProps {
  roots: RootSummary[];
  totalLanguages: number;
  showSpecial: boolean;
  isDark: boolean;
  onOpenFamily: (rootId: string) => void;
}

const LARGEST_COUNT = 6;

function searchableText(root: RootSummary): string {
  return normalizeSearch(
    [
      root.name,
      getDisplayName(rootAsNode(root), 'es'),
      getDisplayName(rootAsNode(root), 'ru'),
      RUSSIAN_ALIASES[root.id],
      root.endonym,
      root.id,
      root.iso,
      ...(['en', 'es', 'ru'] as UiLang[]).map((lang) => getMacroareaName(root.macroarea, lang)),
    ]
      .filter(Boolean)
      .join(' '),
  );
}

/** The six largest families at a glance; the full list waits in its own window. */
export function FamilyIndex({
  roots,
  totalLanguages,
  showSpecial,
  isDark,
  onOpenFamily,
}: FamilyIndexProps) {
  const { lang, t, formatNumber } = useLang();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState(false);

  const largest = useMemo(
    () =>
      roots
        .filter((root) => root.kind === 'family')
        .sort((a, b) => b.languageCount - a.languageCount)
        .slice(0, LARGEST_COUNT),
    [roots],
  );
  const share = Math.round(
    (largest.reduce((sum, root) => sum + root.languageCount, 0) / totalLanguages) * 100,
  );
  const listed = roots.filter((root) => showSpecial || root.kind !== 'special').length;

  return (
    <section className="py-14 sm:py-20">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-16">
        <div>
          <h2 className="font-serif-editorial text-3xl leading-tight font-medium tracking-[-0.025em] text-balance text-[var(--text-primary)] sm:text-[2.35rem]">
            {t(
              `Six families hold ${share}% of all languages`,
              `Seis familias reúnen el ${share}% de las lenguas`,
              `В шести семьях — ${share}% всех языков`,
            )}
          </h2>
          <p className="mt-3 max-w-md text-base leading-relaxed text-[var(--text-secondary)]">
            {t(
              'The rest are smaller families and languages with no known relatives.',
              'El resto son familias más pequeñas y lenguas sin parientes conocidos.',
              'Остальные — семьи поменьше и языки без известных родственников.',
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setOpened(true);
              dialogRef.current?.showModal();
            }}
            className="mt-6 inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-full border border-[var(--border-color)] bg-[var(--bg-panel)] px-5 py-2 text-sm font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--text-muted)] hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lineage)]"
          >
            {t(
              `See the full list (${formatNumber(listed)})`,
              `Ver la lista completa (${formatNumber(listed)})`,
              `Весь список (${formatNumber(listed)})`,
            )}
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <ul className="-mx-3 space-y-1">
          {largest.map((root) => (
            <li key={root.id}>
              <button
                type="button"
                onClick={() => onOpenFamily(root.id)}
                className="group w-full cursor-pointer rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lineage)]"
              >
                <span className="flex items-baseline justify-between gap-4">
                  <span className="font-serif-editorial text-lg font-medium text-[var(--text-primary)]">
                    {getDisplayName(rootAsNode(root), lang)}
                  </span>
                  <span className="shrink-0 text-sm text-[var(--text-secondary)] tabular-nums">
                    {formatNumber(root.languageCount)}{' '}
                    {t('languages', 'lenguas', pluralRu(root.languageCount, 'язык', 'языка', 'языков'))}
                  </span>
                </span>
                <span
                  className="mt-2 block h-1.5 rounded-full opacity-85 transition-opacity group-hover:opacity-100"
                  style={{
                    width: `${(root.languageCount / largest[0].languageCount) * 100}%`,
                    backgroundColor: getMacroareaColor(root.macroarea, isDark),
                  }}
                  aria-hidden="true"
                />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <dialog
        ref={dialogRef}
        aria-labelledby="family-index-title"
        onClose={() => setOpened(false)}
        onClick={(event: MouseEvent<HTMLDialogElement>) => {
          // Only the backdrop reports the dialog itself as the target
          if (event.target === event.currentTarget) dialogRef.current?.close();
        }}
        onKeyDown={(event: KeyboardEvent<HTMLDialogElement>) => {
          // The global search would open underneath this window
          if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
            dialogRef.current?.close();
          }
        }}
        className="m-0 h-dvh max-h-none w-full max-w-none overflow-hidden bg-[var(--bg-panel)] p-0 text-[var(--text-primary)] backdrop:bg-black/60 backdrop:backdrop-blur-sm sm:m-auto sm:h-[min(86dvh,820px)] sm:max-w-2xl sm:rounded-2xl sm:border sm:border-[var(--border-color)] sm:shadow-2xl"
      >
        {opened && (
          <FamilyList
            roots={roots}
            showSpecial={showSpecial}
            isDark={isDark}
            onOpenFamily={onOpenFamily}
            onClose={() => dialogRef.current?.close()}
          />
        )}
      </dialog>
    </section>
  );
}

function FamilyList({
  roots,
  showSpecial,
  isDark,
  onOpenFamily,
  onClose,
}: Omit<FamilyIndexProps, 'totalLanguages'> & { onClose: () => void }) {
  const { lang, t, formatNumber } = useLang();
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<KindFilter>('all');
  const [macroarea, setMacroarea] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('languages');

  const entries = useMemo(
    () =>
      roots
        .filter((root) => showSpecial || root.kind !== 'special')
        .map((root) => ({
          root,
          name: getDisplayName(rootAsNode(root), lang),
          text: searchableText(root),
        })),
    [roots, showSpecial, lang],
  );

  const rows = useMemo(() => {
    const q = normalizeSearch(query);
    const value: Record<Exclude<SortOption, 'alpha'>, (root: RootSummary) => number> = {
      languages: (root) => root.languageCount,
      speakers: (root) => root.speakerCount,
      depth: (root) => root.maxDepth,
      subfamilies: (root) => root.subfamilyCount,
    };
    return entries
      .filter(
        ({ root, text }) =>
          (kind === 'all' || root.kind === kind) &&
          (macroarea === 'all' || root.macroarea === macroarea) &&
          text.includes(q),
      )
      .sort((a, b) =>
        sortBy === 'alpha'
          ? a.name.localeCompare(b.name, lang)
          : value[sortBy](b.root) - value[sortBy](a.root) ||
            b.root.languageCount - a.root.languageCount ||
            a.name.localeCompare(b.name, lang),
      );
  }, [entries, query, kind, macroarea, sortBy, lang]);

  const describe = (root: RootSummary): string => {
    if (sortBy === 'speakers') {
      if (root.speakerCount <= 0) return '—';
      return lang === 'es'
        ? formatSpeakersInWords(root.speakerCount, lang)
        : formatSpeakerCompact(root.speakerCount, lang);
    }
    if (sortBy === 'depth') {
      const n = root.maxDepth;
      return `${formatNumber(n)} ${t(n === 1 ? 'level' : 'levels', n === 1 ? 'nivel' : 'niveles', pluralRu(n, 'уровень', 'уровня', 'уровней'))}`;
    }
    if (sortBy === 'subfamilies') {
      const n = root.subfamilyCount;
      return `${formatNumber(n)} ${t(n === 1 ? 'branch' : 'branches', n === 1 ? 'rama' : 'ramas', pluralRu(n, 'ветвь', 'ветви', 'ветвей'))}`;
    }
    if (root.kind === 'isolate') return t('isolate', 'aislada', 'изолят');
    const n = root.languageCount;
    return `${formatNumber(n)} ${t(n === 1 ? 'language' : 'languages', n === 1 ? 'lengua' : 'lenguas', pluralRu(n, 'язык', 'языка', 'языков'))}`;
  };

  const kinds: { id: KindFilter; label: string }[] = [
    { id: 'all', label: t('All', 'Todas', 'Все') },
    { id: 'family', label: t('Families', 'Familias', 'Семьи') },
    { id: 'isolate', label: t('Isolates', 'Aisladas', 'Изоляты') },
    ...(showSpecial
      ? [{ id: 'special' as const, label: t('Special', 'Especiales', 'Особые') }]
      : []),
  ];
  const selectClass =
    'h-9 min-w-0 flex-1 cursor-pointer rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 text-[13px] text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-secondary)] sm:flex-none';

  return (
    <div className="flex h-full flex-col">
      <div className="border-b border-[var(--border-color)] px-4 pt-4 pb-3 sm:px-6 sm:pt-5">
        <div className="flex items-start justify-between gap-3">
          <h2
            id="family-index-title"
            className="font-serif-editorial text-2xl font-medium tracking-tight"
          >
            {t('Families and isolates', 'Familias y lenguas aisladas', 'Семьи и изоляты')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close', 'Cerrar', 'Закрыть')}
            className="-mt-1 -mr-2 inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-[var(--accent-secondary)]"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="relative mt-3">
          <Search
            className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
            aria-hidden="true"
          />
          <input
            id="family-index-search"
            name="family-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('Name, region or code', 'Nombre, región o código', 'Название, регион или код')}
            aria-label={t('Filter the list', 'Filtrar la lista', 'Фильтр списка')}
            className="h-11 w-full rounded-xl border border-[var(--border-color)] bg-[var(--bg-canvas)] pr-3 pl-10 text-base text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-secondary)] focus:outline-none sm:text-sm"
          />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <div
            role="group"
            aria-label={t('Type', 'Tipo', 'Тип')}
            className="flex gap-1"
          >
            {kinds.map((option) => (
              <button
                key={option.id}
                type="button"
                aria-pressed={kind === option.id}
                onClick={() => setKind(option.id)}
                className={`h-9 cursor-pointer rounded-full px-3 text-[13px] font-medium transition-colors focus-visible:outline-2 focus-visible:outline-[var(--accent-secondary)] ${
                  kind === option.id
                    ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
          <div className="flex w-full gap-2 sm:w-auto">
            <select
              id="family-index-region"
              name="family-region"
              value={macroarea}
              onChange={(event) => setMacroarea(event.target.value)}
              aria-label={t('Region', 'Región', 'Регион')}
              className={selectClass}
            >
              <option value="all">{t('Whole world', 'Todo el mundo', 'Весь мир')}</option>
              {MACROAREA_ORDER.map((key) => (
                <option key={key} value={key}>
                  {getMacroareaName(key, lang)}
                </option>
              ))}
            </select>
            <select
              id="family-index-sort"
              name="family-sort"
              value={sortBy}
              onChange={(event) => setSortBy(event.target.value as SortOption)}
              aria-label={t('Order', 'Orden', 'Порядок')}
              className={selectClass}
            >
              <option value="languages">{t('Most languages', 'Más lenguas', 'Больше языков')}</option>
              <option value="speakers">{t('Most speakers', 'Más hablantes', 'Больше носителей')}</option>
              <option value="subfamilies">{t('Most branches', 'Más ramas', 'Больше ветвей')}</option>
              <option value="depth">{t('Most levels', 'Más niveles', 'Больше уровней')}</option>
              <option value="alpha">{t('A to Z', 'De la A a la Z', 'По алфавиту')}</option>
            </select>
          </div>
        </div>
      </div>

      <p className="sr-only" aria-live="polite">
        {t(
          `${formatNumber(rows.length)} in the list`,
          `${formatNumber(rows.length)} en la lista`,
          `В списке: ${formatNumber(rows.length)}`,
        )}
      </p>
      {rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-4 px-6 text-center">
          <p className="text-base text-[var(--text-secondary)]">
            {t(
              'Nothing matches. This list has families, not every language.',
              'No hay coincidencias. Esta lista tiene familias, no todas las lenguas.',
              'Ничего не найдено. В этом списке семьи, а не все языки.',
            )}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setKind('all');
              setMacroarea('all');
            }}
            className="inline-flex h-10 cursor-pointer items-center rounded-full border border-[var(--border-color)] px-4 text-sm font-medium hover:bg-[var(--bg-subtle)]"
          >
            {t('Show the whole list', 'Ver toda la lista', 'Показать весь список')}
          </button>
        </div>
      ) : (
        <ul className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 py-2 sm:px-4">
          {rows.map(({ root, name }) => (
            <li
              key={root.id}
              className="border-b border-[var(--border-color)]/50 [content-visibility:auto] [contain-intrinsic-size:auto_52px] last:border-0"
            >
              <button
                type="button"
                onClick={() => onOpenFamily(root.id)}
                className="flex min-h-13 w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-2 text-left transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-[var(--accent-secondary)]"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: getMacroareaColor(root.macroarea, isDark) }}
                  aria-hidden="true"
                />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[15px] font-medium">{name}</span>
                  <span className="block truncate text-xs text-[var(--text-secondary)]">
                    {getMacroareaName(root.macroarea, lang)}
                    {name !== root.name && ` · ${root.name}`}
                  </span>
                </span>
                <span className="shrink-0 text-sm text-[var(--text-secondary)] tabular-nums">
                  {describe(root)}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
