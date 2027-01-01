import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CornerDownLeft,
  Eye,
  Layers,
  Loader2,
  RotateCcw,
  Search,
  X,
} from 'lucide-react';
import { loadSearchIndex } from '../lib/dataClient';
import { pluralRu, useLang } from '../lib/i18n';
import { getDisplayName } from '../lib/names';
import {
  formatLevelLabel,
  getMacroareaColor,
  getMacroareaName,
} from '../lib/theme';
import {
  countHiddenMatches,
  normalizeSearch,
  searchLanguoids,
  type SearchResult,
} from '../lib/treeUtils';
import { useModalFocus } from '../lib/useModalFocus';
import type { SearchIndexFile } from '../types/glottolog';

interface GlobalSearchProps {
  isOpen: boolean;
  mode?: 'navigate' | 'compare';
  compareSourceName?: string | null;
  showDialects: boolean;
  showSpecial: boolean;
  isDark: boolean;
  onClose: () => void;
  onSelectResult: (result: SearchResult) => void;
  onEnableDialects: () => void;
  onEnableSpecial: () => void;
}

const SUGGESTED_QUERIES_EN = [
  'English',
  'Spanish',
  'Russian',
  'Quechua',
  'Basque',
  'Mandarin',
  'Swahili',
  'indo1319',
];

const SUGGESTED_QUERIES_ES = [
  'Español',
  'Ruso',
  'Quechua',
  'Euskera',
  'Mandarín',
  'Swahili',
  'Náhuatl',
  'indo1319',
];

const SUGGESTED_QUERIES_RU = [
  'Русский',
  'Испанский',
  'Кечуа',
  'Баскский',
  'Китайский',
  'Японский',
  'Татарский',
  'indo1319',
];

const COMPARE_SUGGESTED_EN = [
  'Russian',
  'Hindi',
  'Romanian',
  'German',
  'Portuguese',
  'Cusco Quechua',
  'Basque',
];

const COMPARE_SUGGESTED_ES = [
  'Ruso',
  'Hindi',
  'Rumano',
  'Inglés',
  'Portugués',
  'Quechua cusqueño',
  'Euskera',
];

const COMPARE_SUGGESTED_RU = [
  'Испанский',
  'Хинди',
  'Английский',
  'Украинский',
  'Белорусский',
  'Баскский',
  'Арабский',
];

function getMatchedAlias(
  result: SearchResult,
  shownNames: string[],
  normalizedQuery: string,
): string | null {
  if (!result.alt || !normalizedQuery) return null;
  if (shownNames.some((name) => normalizeSearch(name).includes(normalizedQuery))) return null;

  const tokens = result.alt
    .split(/[|,;/]+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const matching = tokens.find((t) => normalizeSearch(t).includes(normalizedQuery));
  return matching ?? null;
}

export function GlobalSearch({
  isOpen,
  mode = 'navigate',
  compareSourceName = null,
  showDialects,
  showSpecial,
  isDark,
  onClose,
  onSelectResult,
  onEnableDialects,
  onEnableSpecial,
}: GlobalSearchProps) {
  const { lang, t, formatNumber } = useLang();
  const [index, setIndex] = useState<SearchIndexFile | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const [retryCount, setRetryCount] = useState(0);

  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  useModalFocus(dialogRef, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoading(true);
    setError(null);

    loadSearchIndex()
      .then((data) => {
        if (!cancelled) {
          setIndex(data);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : t(
                  'Could not load the search index.',
                  'No se pudo cargar el índice de búsqueda.',
                  'Не удалось загрузить поисковый индекс.',
                ),
          );
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, retryCount, t]);

  useEffect(() => {
    if (isOpen) {
      setActiveIndex(0);
      const id = window.requestAnimationFrame(() => {
        inputRef.current?.focus();
        inputRef.current?.select();
      });
      return () => window.cancelAnimationFrame(id);
    }
  }, [isOpen]);

  const normalizedQuery = useMemo(() => normalizeSearch(query), [query]);

  const { results, hiddenCounts, isFallbackShowingHidden } = useMemo(() => {
    if (!index || !normalizedQuery) {
      return {
        results: [] as SearchResult[],
        hiddenCounts: { dialects: 0, special: 0 },
        isFallbackShowingHidden: false,
      };
    }

    const visible = searchLanguoids(index, query, {
      includeDialects: showDialects,
      includeSpecial: showSpecial,
      limit: 40,
    });
    const hidden = countHiddenMatches(index, query, {
      includeDialects: showDialects,
      includeSpecial: showSpecial,
    });

    if (visible.length === 0 && (hidden.dialects > 0 || hidden.special > 0)) {
      const fallback = searchLanguoids(index, query, {
        includeDialects: true,
        includeSpecial: true,
        limit: 40,
      });
      return {
        results: fallback,
        hiddenCounts: hidden,
        isFallbackShowingHidden: true,
      };
    }

    return {
      results: visible,
      hiddenCounts: hidden,
      isFallbackShowingHidden: false,
    };
  }, [index, query, normalizedQuery, showDialects, showSpecial]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query, showDialects, showSpecial]);

  useEffect(() => {
    if (!isOpen || !listRef.current) return;
    const item = listRef.current.querySelector<HTMLElement>(
      `[data-search-index="${activeIndex}"]`,
    );
    if (item) {
      item.scrollIntoView({ block: 'nearest' });
    }
  }, [activeIndex, isOpen, results.length]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
    }
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  function handleInputKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev + 1) % results.length);
      }
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (results.length > 0) {
        setActiveIndex((prev) => (prev - 1 + results.length) % results.length);
      }
    } else if (event.key === 'Enter') {
      if (results[activeIndex]) {
        event.preventDefault();
        handleChoose(results[activeIndex]);
      }
    }
  }

  function handleChoose(result: SearchResult) {
    onSelectResult(result);
    onClose();
  }

  const showHiddenChips = hiddenCounts.dialects > 0 || hiddenCounts.special > 0;
  const suggestedList =
    mode === 'compare'
      ? lang === 'ru'
        ? COMPARE_SUGGESTED_RU
        : lang === 'es'
          ? COMPARE_SUGGESTED_ES
          : COMPARE_SUGGESTED_EN
      : lang === 'ru'
        ? SUGGESTED_QUERIES_RU
        : lang === 'es'
          ? SUGGESTED_QUERIES_ES
          : SUGGESTED_QUERIES_EN;

  const hiddenDialectsLabel =
    lang === 'ru'
      ? `${pluralRu(hiddenCounts.dialects, 'скрытый диалект', 'скрытых диалекта', 'скрытых диалектов')} — показать`
      : hiddenCounts.dialects === 1
        ? t('hidden dialect — show', 'dialecto oculto — mostrar', 'скрытый диалект — показать')
        : t('hidden dialects — show', 'dialectos ocultos — mostrar', 'скрытых диалектов — показать');

  const resultWord =
    lang === 'ru'
      ? pluralRu(results.length, 'результат', 'результата', 'результатов')
      : results.length === 1
        ? t('result', 'resultado', 'результат')
        : t('results', 'resultados', 'результатов');

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-black/45 px-3 pt-[8vh] backdrop-blur-[2px] sm:px-4 sm:pt-[11vh]"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={
          mode === 'compare'
            ? t(
                `Compare kinship with ${compareSourceName ?? 'selected node'}`,
                `Comparar parentesco con ${compareSourceName ?? 'nodo seleccionado'}`,
                `Сравнить родство с ${compareSourceName ?? 'выбранным узлом'}`,
              )
            : t(
                'Global search for languages, families, ISO codes, and Glottocodes',
                'Búsqueda global de lenguas, familias, códigos ISO y Glottocodes',
                'Глобальный поиск языков, семей, кодов ISO и Glottocode',
              )
        }
        className="flex max-h-[80vh] w-full max-w-2xl flex-col overflow-hidden outline-none rounded-xl border border-[var(--border-color)] bg-[var(--bg-panel)] shadow-2xl"
      >
        {/* Search input */}
        <div className="flex items-center gap-3 border-b border-[var(--border-color)] px-4 py-3">
          <Search className="h-4.5 w-4.5 shrink-0 text-[var(--text-muted)]" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={handleInputKeyDown}
            placeholder={
              mode === 'compare' && compareSourceName
                ? t(
                    `Compare kinship with ${compareSourceName}… (search another language or family)`,
                    `Comparar parentesco con ${compareSourceName}… (busca otra lengua o familia)`,
                    `Сравнить родство с ${compareSourceName}… (найдите другой язык или семью)`,
                  )
                : t(
                    'Search language, family, ISO 639-3, or Glottocode…',
                    'Buscar lengua, familia, ISO 639-3 o Glottocode…',
                    'Найти язык, семью, код ISO 639-3 или Glottocode…',
                  )
            }
            aria-label={t('Search term', 'Término de búsqueda', 'Поисковый запрос')}
            aria-controls="global-search-results"
            aria-activedescendant={
              results[activeIndex] ? `search-opt-${results[activeIndex].id}` : undefined
            }
            className="min-w-0 flex-1 bg-transparent text-[0.9375rem] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label={t('Clear search', 'Limpiar búsqueda', 'Очистить поиск')}
              className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="font-mono-code hidden cursor-pointer rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-muted)] transition-colors hover:text-[var(--text-primary)] sm:inline-flex"
          >
            Esc
          </button>
        </div>

        {/* Actionable chips for hidden matches */}
        {normalizedQuery && showHiddenChips && (
          <div className="flex flex-wrap items-center gap-2 border-b border-[var(--border-color)] bg-[var(--bg-subtle)]/60 px-4 py-2 text-xs">
            {isFallbackShowingHidden && (
              <span className="text-[var(--text-secondary)]">
                {t(
                  'No visible results; showing hidden matches:',
                  'Sin resultados visibles; mostrando coincidencias ocultas:',
                  'Нет видимых результатов; показаны скрытые совпадения:',
                )}
              </span>
            )}
            {hiddenCounts.dialects > 0 && (
              <button
                type="button"
                onClick={onEnableDialects}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--accent-secondary)]/40 bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-secondary)] transition-colors hover:bg-[var(--accent-secondary)]/10"
              >
                <Eye className="h-3 w-3" />
                <span>
                  +{formatNumber(hiddenCounts.dialects)} {hiddenDialectsLabel}
                </span>
              </button>
            )}
            {hiddenCounts.special > 0 && (
              <button
                type="button"
                onClick={onEnableSpecial}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--accent-lineage)]/40 bg-[var(--bg-panel)] px-2.5 py-1 text-[11px] font-medium text-[var(--accent-lineage)] transition-colors hover:bg-[var(--accent-lineage)]/10"
              >
                <Layers className="h-3 w-3" />
                <span>
                  +{formatNumber(hiddenCounts.special)}{' '}
                  {t(
                    'in special groups — show',
                    'en grupos especiales — mostrar',
                    'в особых группах — показать',
                  )}
                </span>
              </button>
            )}
          </div>
        )}

        {/* Results body */}
        <div className="min-h-0 flex-1 overflow-y-auto">
          {loading && !index ? (
            <div className="flex items-center justify-center gap-2.5 px-4 py-12 text-sm text-[var(--text-secondary)]">
              <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-secondary)]" />
              <span>
                {t(
                  'Loading full Glottolog 5.4 index…',
                  'Cargando índice completo de Glottolog 5.4…',
                  'Загрузка полного индекса Glottolog 5.4…',
                )}
              </span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center gap-3 px-6 py-10 text-center">
              <p className="text-sm text-[var(--text-secondary)]">{error}</p>
              <button
                type="button"
                onClick={() => setRetryCount((n) => n + 1)}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--text-muted)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>{t('Retry', 'Reintentar', 'Повторить')}</span>
              </button>
            </div>
          ) : !normalizedQuery ? (
            <div className="px-4 py-5">
              <p className="text-xs font-medium tracking-[0.04em] text-[var(--text-muted)] uppercase">
                {mode === 'compare'
                  ? t(
                      `Suggestions to compare with ${compareSourceName ?? 'selection'}`,
                      `Sugerencias para comparar con ${compareSourceName ?? 'la selección'}`,
                      `Варианты для сравнения с ${compareSourceName ?? 'выбранным узлом'}`,
                    )
                  : t('Suggested searches', 'Búsquedas sugeridas', 'Популярные запросы')}
              </p>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {suggestedList.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      inputRef.current?.focus();
                    }}
                    className="cursor-pointer rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)]/70 px-3 py-1 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--text-muted)]/60 hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                  >
                    {term}
                  </button>
                ))}
              </div>
              {index && (
                <p className="mt-4 text-xs text-[var(--text-muted)]">
                  {t(
                    `Indexed with ${formatNumber(index.items.length)} Glottolog 5.4 entries (official names, Spanish & Russian aliases, ISO 639-3, and Glottocodes).`,
                    `Índice preparado con ${formatNumber(index.items.length)} entradas de Glottolog 5.4 (nombres oficiales, alias en español y ruso, ISO 639-3 y Glottocodes).`,
                    `Индекс содержит ${formatNumber(index.items.length)} записей Glottolog 5.4 (официальные названия, русские и испанские псевдонимы, коды ISO 639-3 и Glottocode).`,
                  )}
                </p>
              )}
            </div>
          ) : results.length === 0 ? (
            <div className="px-6 py-12 text-center">
              <p className="font-serif-editorial text-lg text-[var(--text-primary)]">
                {t(
                  `No matches for “${query.trim()}”`,
                  `Sin coincidencias para «${query.trim()}»`,
                  `Ничего не найдено по запросу «${query.trim()}»`,
                )}
              </p>
              <p className="mt-1.5 text-xs text-[var(--text-muted)]">
                {t(
                  'Try an official English name, a Spanish or Russian alias, a 3-letter ISO code, or an 8-character Glottocode.',
                  'Prueba con el nombre oficial en inglés, un alias en español o ruso, un código ISO de 3 letras o un Glottocode de 8 caracteres.',
                  'Попробуйте английское название, русский или испанский вариант, 3-буквенный код ISO или 8-символьный Glottocode.',
                )}
              </p>
            </div>
          ) : (
            <ul
              ref={listRef}
              id="global-search-results"
              role="listbox"
              aria-label={t('Search results', 'Resultados de búsqueda', 'Результаты поиска')}
              className="divide-y divide-[var(--border-color)]/60 py-1"
            >
              {results.map((result, idx) => {
                const isActive = idx === activeIndex;
                const isRoot = result.id === result.rootId;
                const levelLabel = formatLevelLabel(
                  result.level,
                  isRoot,
                  result.rootKind,
                  lang,
                );
                const displayName = getDisplayName(result.node, lang);
                const otherNames = displayName === result.name ? [] : [result.name];
                const matchedAlias = getMatchedAlias(result, [displayName, ...otherNames], normalizedQuery);
                if (matchedAlias) otherNames.push(matchedAlias);
                const isHiddenDialect = !showDialects && result.level === 'd';
                const isHiddenSpecial = !showSpecial && result.rootKind === 'special';
                const macroColor = result.macroarea
                  ? getMacroareaColor(result.macroarea, isDark)
                  : null;

                return (
                  <li
                    key={`${result.id}-${idx}`}
                    id={`search-opt-${result.id}`}
                    data-search-index={idx}
                    role="option"
                    aria-selected={isActive}
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => handleChoose(result)}
                    className={`flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 transition-colors ${
                      isActive ? 'bg-[var(--bg-subtle)]' : 'hover:bg-[var(--bg-subtle)]/55'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="font-serif-editorial truncate text-[0.98rem] font-medium text-[var(--text-primary)]">
                          {displayName}
                        </span>
                        {otherNames.length > 0 && (
                          <span className="truncate text-xs text-[var(--text-muted)] italic">
                            ({otherNames.join(', ')})
                          </span>
                        )}
                        <span
                          className={`inline-flex shrink-0 items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${
                            result.level === 'f'
                              ? 'bg-[var(--accent-secondary)]/12 text-[var(--accent-secondary)]'
                              : result.level === 'l'
                                ? 'bg-[var(--accent-lineage)]/12 text-[var(--accent-lineage)]'
                                : 'bg-[var(--border-color)]/65 text-[var(--text-secondary)]'
                          }`}
                        >
                          {levelLabel}
                        </span>
                        {isHiddenDialect && (
                          <span className="inline-flex shrink-0 items-center rounded border border-[var(--accent-secondary)]/35 px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-secondary)]">
                            {t('Dialect', 'Dialecto', 'Диалект')}
                          </span>
                        )}
                        {(isHiddenSpecial || result.rootKind === 'special') && (
                          <span className="inline-flex shrink-0 items-center rounded border border-[var(--accent-lineage)]/35 px-1.5 py-0.5 text-[10px] font-medium text-[var(--accent-lineage)]">
                            {t('Special', 'Especial', 'Особая')}
                          </span>
                        )}
                      </div>

                      <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-[var(--text-secondary)]">
                        <span className="font-mono-code text-[var(--text-muted)]">
                          {result.id}
                        </span>
                        {result.iso && (
                          <span className="font-mono-code rounded border border-[var(--border-color)] bg-[var(--bg-canvas)] px-1 py-0 text-[10px] text-[var(--text-secondary)]">
                            {result.iso}
                          </span>
                        )}
                        {!isRoot && (
                          <span className="truncate">
                            <span className="text-[var(--text-muted)]">
                              {t('Family:', 'Familia:', 'Семья:')}
                            </span>{' '}
                            {getDisplayName(result.rootNode, lang)}
                          </span>
                        )}
                        {result.macroarea && (
                          <span className="inline-flex items-center gap-1 text-[var(--text-muted)]">
                            <span
                              className="h-1.5 w-1.5 rounded-full"
                              style={{ backgroundColor: macroColor ?? undefined }}
                              aria-hidden="true"
                            />
                            {getMacroareaName(result.macroarea, lang)}
                          </span>
                        )}
                      </div>
                    </div>

                    <span
                      className={`hidden shrink-0 items-center gap-1 text-[11px] text-[var(--text-muted)] sm:inline-flex ${
                        isActive ? 'opacity-100' : 'opacity-0'
                      }`}
                      aria-hidden="true"
                    >
                      {t('Open', 'Abrir', 'Открыть')}
                      <CornerDownLeft className="h-3.5 w-3.5" />
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-color)] bg-[var(--bg-subtle)]/45 px-4 py-2 text-[11px] text-[var(--text-muted)]">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <kbd className="font-mono-code rounded border border-[var(--border-color)] bg-[var(--bg-panel)] px-1 text-[10px]">
                ↑↓
              </kbd>
              {t('Navigate', 'Navegar', 'Навигация')}
            </span>
            <span className="inline-flex items-center gap-1">
              <kbd className="font-mono-code rounded border border-[var(--border-color)] bg-[var(--bg-panel)] px-1 text-[10px]">
                Enter
              </kbd>
              {t('Open in tree', 'Abrir en el árbol', 'Открыть в дереве')}
            </span>
            <span className="hidden items-center gap-1 sm:inline-flex">
              <kbd className="font-mono-code rounded border border-[var(--border-color)] bg-[var(--bg-panel)] px-1 text-[10px]">
                Esc
              </kbd>
              {t('Close', 'Cerrar', 'Закрыть')}
            </span>
          </div>
          {normalizedQuery && results.length > 0 && (
            <span className="font-mono-code">
              {results.length === 40 ? '40+' : results.length} {resultWord}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
