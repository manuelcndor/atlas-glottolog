import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  Filter,
  Focus,
  PanelRightClose,
  PanelRightOpen,
  Search,
  Undo2,
  X,
} from 'lucide-react';
import { pluralRu, useLang, type UiLang } from '../lib/i18n';
import { getDisplayName, getShortName, rootAsNode } from '../lib/names';
import { RUSSIAN_ALIASES } from '../lib/russianAliases';
import { getMacroareaColor } from '../lib/theme';
import { normalizeSearch } from '../lib/treeUtils';
import type { AesFilterMode, RootSummary, TreeNode } from '../types/glottolog';

interface LineageBreadcrumbsProps {
  roots: RootSummary[];
  familyRootId: string;
  familyRootName: string;
  focusedSubtreeNode: TreeNode | null;
  lineagePath: TreeNode[];
  selectedNodeId: string | null;
  showSpecial: boolean;
  inspectorOpen: boolean;
  isDark: boolean;
  filterQuery: string;
  filterAes: AesFilterMode;
  filterMatchCount: number;
  onFilterQueryChange: (query: string) => void;
  onFilterAesChange: (aes: AesFilterMode) => void;
  onClearFilter: () => void;
  onSelectFamily: (root: RootSummary) => void;
  onSelectCrumb: (node: TreeNode) => void;
  onClearFocus: () => void;
  onToggleInspector: () => void;
}

const AES_FILTER_OPTIONS: { id: AesFilterMode; label: Record<UiLang, string> }[] = [
  { id: 'all', label: { en: 'All', es: 'Todas', ru: 'Все' } },
  { id: 'threatened', label: { en: 'Threatened+', es: 'Amenazadas+', ru: 'Под угрозой+' } },
  { id: 'critical', label: { en: 'Critical', es: 'Críticas', ru: 'Критические' } },
  { id: 'extinct', label: { en: 'Extinct', es: 'Extintas', ru: 'Вымершие' } },
];

export function LineageBreadcrumbs({
  roots,
  familyRootId,
  familyRootName,
  focusedSubtreeNode,
  lineagePath,
  selectedNodeId,
  showSpecial,
  inspectorOpen,
  isDark,
  filterQuery,
  filterAes,
  filterMatchCount,
  onFilterQueryChange,
  onFilterAesChange,
  onClearFilter,
  onSelectFamily,
  onSelectCrumb,
  onClearFocus,
  onToggleInspector,
}: LineageBreadcrumbsProps) {
  const { lang, t, formatNumber } = useLang();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterText, setFilterText] = useState('');
  const [scrollFade, setScrollFade] = useState({ left: false, right: false });
  const dropdownRef = useRef<HTMLDivElement>(null);
  const filterPopoverRef = useRef<HTMLDivElement>(null);
  const filterInputRef = useRef<HTMLInputElement>(null);
  const inTreeFilterInputRef = useRef<HTMLInputElement>(null);
  const breadcrumbsRef = useRef<HTMLElement>(null);
  const hasAutoScrolledRef = useRef(false);

  const hasActiveFilter = Boolean(filterQuery.trim() || filterAes !== 'all');

  useEffect(() => {
    if (!filterOpen) return;
    const raf = window.requestAnimationFrame(() => inTreeFilterInputRef.current?.focus());

    function handleOutsideClick(event: MouseEvent) {
      if (
        filterPopoverRef.current &&
        !filterPopoverRef.current.contains(event.target as Node)
      ) {
        setFilterOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setFilterOpen(false);
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [filterOpen]);

  const updateScrollFade = () => {
    const el = breadcrumbsRef.current;
    if (!el) return;
    const left = el.scrollLeft > 2;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 2;
    setScrollFade((prev) =>
      prev.left === left && prev.right === right ? prev : { left, right },
    );
  };

  useEffect(() => {
    const el = breadcrumbsRef.current;
    if (!el) return;
    updateScrollFade();

    const observer = new ResizeObserver(updateScrollFade);
    observer.observe(el);
    return () => observer.disconnect();
  }, [lineagePath]);

  useEffect(() => {
    const el = breadcrumbsRef.current;
    if (!el) return;
    const raf = window.requestAnimationFrame(() => {
      const behavior: ScrollBehavior = hasAutoScrolledRef.current ? 'smooth' : 'auto';
      el.scrollTo({ left: el.scrollWidth, behavior });
      hasAutoScrolledRef.current = true;
      updateScrollFade();
    });
    return () => window.cancelAnimationFrame(raf);
  }, [lineagePath, selectedNodeId]);

  useEffect(() => {
    if (!dropdownOpen) return;
    setFilterText('');
    const raf = window.requestAnimationFrame(() => filterInputRef.current?.focus());

    function handleOutsideClick(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setDropdownOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setDropdownOpen(false);
    }

    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [dropdownOpen]);

  const groupedRoots = useMemo(() => {
    const q = normalizeSearch(filterText);
    const available = roots.filter((r) => {
      if (!showSpecial && r.kind === 'special' && r.id !== familyRootId) {
        return false;
      }
      if (!q) return true;
      const rootNode = rootAsNode(r);
      const ruAlias = RUSSIAN_ALIASES[r.id];
      return (
        normalizeSearch(r.name).includes(q) ||
        normalizeSearch(getDisplayName(rootNode, 'es')).includes(q) ||
        normalizeSearch(getDisplayName(rootNode, 'ru')).includes(q) ||
        (ruAlias ? normalizeSearch(ruAlias).includes(q) : false) ||
        (r.endonym ? normalizeSearch(r.endonym).includes(q) : false) ||
        normalizeSearch(r.id).includes(q) ||
        (r.iso ? normalizeSearch(r.iso).includes(q) : false)
      );
    });

    return {
      families: available.filter((r) => r.kind === 'family'),
      // All have one language, so only the name orders them
      isolates: available
        .filter((r) => r.kind === 'isolate')
        .sort((a, b) =>
          getDisplayName(rootAsNode(a), lang).localeCompare(getDisplayName(rootAsNode(b), lang), lang),
        ),
      special: available.filter((r) => r.kind === 'special'),
    };
  }, [roots, filterText, showSpecial, familyRootId, lang]);

  const isFocusedSubtree =
    Boolean(focusedSubtreeNode) && focusedSubtreeNode!.id !== familyRootId;

  const activeRootSummary = useMemo(
    () => roots.find((r) => r.id === familyRootId) ?? null,
    [roots, familyRootId],
  );

  const filterMatchText =
    lang === 'ru'
      ? `${formatNumber(filterMatchCount)} ${pluralRu(filterMatchCount, 'совпадение', 'совпадения', 'совпадений')} в семье`
      : lang === 'es'
        ? `${formatNumber(filterMatchCount)} ${filterMatchCount === 1 ? 'coincidencia' : 'coincidencias'} en esta familia`
        : `${formatNumber(filterMatchCount)} ${filterMatchCount === 1 ? 'match' : 'matches'} in this family`;

  return (
    <div className="flex min-h-11 shrink-0 items-center justify-between gap-2 border-b border-[var(--border-color)] bg-[var(--bg-panel)] px-3 py-1.5 sm:px-4">
      <div className="flex min-w-0 flex-1 items-center gap-2 overflow-hidden">
        {/* Quick family switcher */}
        <div ref={dropdownRef} className="relative shrink-0">
          <button
            type="button"
            onClick={() => setDropdownOpen((open) => !open)}
            aria-expanded={dropdownOpen}
            aria-haspopup="listbox"
            className="inline-flex h-7 max-w-[190px] cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)]/75 px-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--text-muted)]/60 hover:bg-[var(--bg-subtle)] sm:max-w-[230px]"
            title={t(
              'Switch family (237 families & 183 isolates)',
              'Cambiar familia (237 familias y 183 aisladas)',
              'Сменить семью (237 семей и 183 изолята)',
            )}
          >
            {activeRootSummary?.macroarea && (
              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{
                  backgroundColor: getMacroareaColor(
                    activeRootSummary.macroarea,
                    isDark,
                  ),
                }}
                aria-hidden="true"
              />
            )}
            <span className="truncate">{familyRootName}</span>
            <ChevronDown
              className={`h-3.5 w-3.5 shrink-0 text-[var(--text-muted)] transition-transform ${
                dropdownOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {dropdownOpen && (
            <div className="absolute top-full left-0 z-50 mt-1.5 flex max-h-[65vh] w-72 flex-col overflow-hidden rounded-lg border border-[var(--border-color)] bg-[var(--bg-panel)] shadow-xl sm:w-80">
              <div className="flex items-center gap-2 border-b border-[var(--border-color)] px-2.5 py-2">
                <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                <input
                  ref={filterInputRef}
                  type="text"
                  value={filterText}
                  onChange={(event) => setFilterText(event.target.value)}
                  placeholder={t(
                    'Filter families or isolates…',
                    'Filtrar familias o aisladas…',
                    'Фильтр семей или изолятов…',
                  )}
                  className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </div>

              <div className="overflow-y-auto py-1">
                {groupedRoots.families.length > 0 && (
                  <div>
                    <div className="px-3 pt-1.5 pb-1 text-[10px] font-semibold tracking-[0.06em] text-[var(--text-muted)] uppercase">
                      {t('Families', 'Familias', 'Семьи')} ({groupedRoots.families.length})
                    </div>
                    {groupedRoots.families.slice(0, 120).map((root) => (
                      <button
                        key={root.id}
                        type="button"
                        onClick={() => {
                          onSelectFamily(root);
                          setDropdownOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                          root.id === familyRootId
                            ? 'bg-[var(--accent-lineage)]/10 font-medium text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor: getMacroareaColor(root.macroarea, isDark),
                            }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{getDisplayName(rootAsNode(root), lang)}</span>
                        </span>
                        <span className="font-mono-code shrink-0 text-[10px] text-[var(--text-muted)]">
                          {formatNumber(root.languageCount)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {groupedRoots.isolates.length > 0 && (
                  <div className="mt-1 border-t border-[var(--border-color)]/60 pt-1">
                    <div className="px-3 pt-1.5 pb-1 text-[10px] font-semibold tracking-[0.06em] text-[var(--text-muted)] uppercase">
                      {t('Language isolates', 'Lenguas aisladas', 'Языки-изоляты')} ({groupedRoots.isolates.length})
                    </div>
                    {groupedRoots.isolates.slice(0, 100).map((root) => (
                      <button
                        key={root.id}
                        type="button"
                        onClick={() => {
                          onSelectFamily(root);
                          setDropdownOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                          root.id === familyRootId
                            ? 'bg-[var(--accent-lineage)]/10 font-medium text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{
                              backgroundColor: getMacroareaColor(root.macroarea, isDark),
                            }}
                            aria-hidden="true"
                          />
                          <span className="truncate">{getDisplayName(rootAsNode(root), lang)}</span>
                        </span>
                        <span className="font-mono-code shrink-0 text-[10px] text-[var(--text-muted)]">
                          {root.iso ?? root.id}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {groupedRoots.special.length > 0 && (
                  <div className="mt-1 border-t border-[var(--border-color)]/60 pt-1">
                    <div className="px-3 pt-1.5 pb-1 text-[10px] font-semibold tracking-[0.06em] text-[var(--text-muted)] uppercase">
                      {t('Special groups', 'Grupos especiales', 'Особые группы')} ({groupedRoots.special.length})
                    </div>
                    {groupedRoots.special.map((root) => (
                      <button
                        key={root.id}
                        type="button"
                        onClick={() => {
                          onSelectFamily(root);
                          setDropdownOpen(false);
                        }}
                        className={`flex w-full cursor-pointer items-center justify-between gap-2 px-3 py-1.5 text-left text-xs transition-colors ${
                          root.id === familyRootId
                            ? 'bg-[var(--accent-lineage)]/10 font-medium text-[var(--text-primary)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span className="truncate">{getDisplayName(rootAsNode(root), lang)}</span>
                        <span className="font-mono-code shrink-0 text-[10px] text-[var(--text-muted)]">
                          {formatNumber(root.languageCount)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {groupedRoots.families.length === 0 &&
                  groupedRoots.isolates.length === 0 &&
                  groupedRoots.special.length === 0 && (
                    <p className="px-3 py-5 text-center text-xs text-[var(--text-muted)]">
                      {t('No matches found.', 'No se encontraron coincidencias.', 'Совпадений не найдено.')}
                    </p>
                  )}
              </div>
            </div>
          )}
        </div>

        <span
          className="hidden h-4 w-px shrink-0 bg-[var(--border-color)] sm:inline-block"
          aria-hidden="true"
        />

        {/* Full lineage breadcrumbs */}
        <div className="relative flex min-w-0 flex-1 items-center overflow-hidden">
          <style>{`.lineage-scroll-strip::-webkit-scrollbar{display:none;width:0;height:0;}`}</style>
          {scrollFade.left && (
            <div
              className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-[var(--bg-panel)] to-transparent"
              aria-hidden="true"
            />
          )}
          <nav
            ref={breadcrumbsRef}
            onScroll={updateScrollFade}
            aria-label={t('Ancestral lineage', 'Linaje ancestral', 'Родословная')}
            style={{ scrollbarWidth: 'none' }}
            className="lineage-scroll-strip flex min-w-0 flex-1 items-center gap-0.5 overflow-x-auto whitespace-nowrap"
          >
            {lineagePath.map((node, idx) => {
              const isLast = idx === lineagePath.length - 1;
              const isSelected = node.id === selectedNodeId;
              return (
                <span key={node.id} className="inline-flex shrink-0 items-center">
                  {idx > 0 && (
                    <ChevronRight
                      className="mx-0.5 h-3 w-3 shrink-0 text-[var(--text-muted)]/70"
                      aria-hidden="true"
                    />
                  )}
                  <button
                    type="button"
                    onClick={() => onSelectCrumb(node)}
                    aria-current={isSelected || isLast ? 'location' : undefined}
                    className={`cursor-pointer rounded px-1.5 py-0.5 text-xs transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-secondary)] ${
                      isSelected || isLast
                        ? 'font-medium text-[var(--accent-lineage)] hover:bg-[var(--accent-lineage)]/10'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {getShortName(node, lang)}
                  </button>
                </span>
              );
            })}
          </nav>
          {scrollFade.right && (
            <div
              className="pointer-events-none absolute inset-y-0 right-0 z-10 w-6 bg-gradient-to-l from-[var(--bg-panel)] to-transparent"
              aria-hidden="true"
            />
          )}
        </div>
      </div>

      {/* Focused subtree badge + Filter + Inspector button */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
        {isFocusedSubtree && focusedSubtreeNode && (
          <div className="hidden items-center gap-1.5 rounded-full border border-[var(--accent-secondary)]/35 bg-[var(--accent-secondary)]/8 py-0.5 pr-1 pl-2.5 text-[11px] xl:flex">
            <Focus className="h-3 w-3 shrink-0 text-[var(--accent-secondary)]" />
            <span className="max-w-[180px] truncate text-[var(--text-secondary)]">
              {t('Focused subtree:', 'Subárbol enfocado:', 'Фокус на поддереве:')}{' '}
              <strong className="font-medium text-[var(--text-primary)]">
                {getShortName(focusedSubtreeNode, lang)}
              </strong>
            </span>
            <button
              type="button"
              onClick={onClearFocus}
              className="inline-flex cursor-pointer items-center gap-1 rounded-full bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-secondary)] shadow-xs transition-colors hover:bg-[var(--accent-secondary)] hover:text-white"
            >
              <Undo2 className="h-3 w-3" />
              <span>
                {t('Back to', 'Volver a', 'Назад к')} {familyRootName}
              </span>
            </button>
          </div>
        )}

        {isFocusedSubtree && focusedSubtreeNode && (
          <button
            type="button"
            onClick={onClearFocus}
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border border-[var(--accent-secondary)]/40 bg-[var(--accent-secondary)]/10 px-2 text-[11px] font-medium text-[var(--accent-secondary)] transition-colors hover:bg-[var(--accent-secondary)] hover:text-white xl:hidden"
            title={t(
              `Focused subtree: ${getShortName(focusedSubtreeNode, lang)}. Back to ${familyRootName}`,
              `Subárbol enfocado: ${getShortName(focusedSubtreeNode, lang)}. Volver a ${familyRootName}`,
              `Поддерево: ${getShortName(focusedSubtreeNode, lang)}. Назад к ${familyRootName}`,
            )}
          >
            <Undo2 className="h-3 w-3" />
            <span className="hidden sm:inline">
              {t('Back to', 'Volver a', 'Назад к')} {familyRootName}
            </span>
          </button>
        )}

        {/* In-tree filter button */}
        <div ref={filterPopoverRef} className="relative">
          <button
            type="button"
            onClick={() => setFilterOpen((prev) => !prev)}
            aria-expanded={filterOpen}
            aria-label={t('Filter nodes in this family', 'Filtrar nodos en esta familia', 'Фильтр узлов в этой семье')}
            title={t(
              'Filter nodes by name, ISO, country, or AES vitality',
              'Filtrar nodos por nombre, ISO, país o vitalidad AES',
              'Фильтр по названию, ISO, стране или статусу AES',
            )}
            className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded-md border px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] ${
              hasActiveFilter || filterOpen
                ? 'border-[#D97706]/55 bg-[#D97706]/10 text-[var(--text-primary)]'
                : 'border-[var(--border-color)] bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Filter className="h-3.5 w-3.5" />
            <span className="hidden md:inline">{t('Filter', 'Filtrar', 'Фильтр')}</span>
            {hasActiveFilter && (
              <span className="font-mono-code rounded-full bg-[#D97706] px-1.5 py-0.2 text-[10px] leading-tight font-semibold text-white">
                {formatNumber(filterMatchCount)}
              </span>
            )}
          </button>

          {filterOpen && (
            <div className="absolute top-full right-0 z-50 mt-1.5 w-[min(300px,88vw)] rounded-xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-3 shadow-xl">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold tracking-[0.05em] text-[var(--text-secondary)] uppercase">
                  {t('Filter in', 'Filtrar en', 'Фильтр в')} {familyRootName}
                </span>
                <button
                  type="button"
                  onClick={() => setFilterOpen(false)}
                  aria-label={t('Close filter', 'Cerrar filtro', 'Закрыть фильтр')}
                  className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>

              <div className="mt-2 flex items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/70 px-2.5 py-1.5">
                <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
                <input
                  ref={inTreeFilterInputRef}
                  type="text"
                  value={filterQuery}
                  onChange={(e) => onFilterQueryChange(e.target.value)}
                  placeholder={t(
                    'Name, ISO, code, or country…',
                    'Nombre, ISO, código o país…',
                    'Название, ISO, код или страна…',
                  )}
                  className="min-w-0 flex-1 bg-transparent text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
                {filterQuery && (
                  <button
                    type="button"
                    onClick={() => onFilterQueryChange('')}
                    aria-label={t('Clear text', 'Limpiar texto', 'Очистить текст')}
                    className="cursor-pointer text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                  >
                    <X className="h-3 w-3" />
                  </button>
                )}
              </div>

              <div className="mt-2.5">
                <div className="text-[10px] font-medium tracking-[0.04em] text-[var(--text-muted)] uppercase">
                  {t('AES Vitality', 'Vitalidad AES', 'Сохранность AES')}
                </div>
                <div className="mt-1.5 flex flex-wrap gap-1">
                  {AES_FILTER_OPTIONS.map((opt) => {
                    const active = filterAes === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => onFilterAesChange(opt.id)}
                        className={`cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-[#D97706] bg-[#D97706] text-white'
                            : 'border-[var(--border-color)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                        }`}
                      >
                        {opt.label[lang]}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-3 flex items-center justify-between border-t border-[var(--border-color)] pt-2 text-[11px]">
                <span className="text-[var(--text-muted)]">
                  {hasActiveFilter
                    ? filterMatchText
                    : t('Highlights nodes on the tree', 'Resalta nodos en el árbol', 'Подсвечивает узлы на дереве')}
                </span>
                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={onClearFilter}
                    className="cursor-pointer font-medium text-[var(--accent-secondary)] hover:underline"
                  >
                    {t('Clear', 'Limpiar', 'Сбросить')}
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleInspector}
          aria-expanded={inspectorOpen}
          aria-label={
            inspectorOpen
              ? t('Hide inspector panel', 'Ocultar panel inspector', 'Скрыть панель сведений')
              : t('Show inspector panel', 'Mostrar panel inspector', 'Показать панель сведений')
          }
          className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] ${
            inspectorOpen
              ? 'border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              : 'border-[var(--border-color)] bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
          }`}
        >
          {inspectorOpen ? (
            <PanelRightClose className="h-3.5 w-3.5" />
          ) : (
            <PanelRightOpen className="h-3.5 w-3.5" />
          )}
          <span className="hidden sm:inline">{t('Details', 'Ficha', 'Сводка')}</span>
        </button>
      </div>
    </div>
  );
}
