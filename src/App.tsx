import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Focus,
  FoldVertical,
  GitCompareArrows,
  Info,
  Loader2,
  Play,
  RotateCcw,
  Compass,
  Square,
  UnfoldVertical,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GlobalSearch } from './components/GlobalSearch';
import { HeaderBar } from './components/HeaderBar';
import { LineageTourCard } from './components/LineageTourCard';
import { InspectorPanel, OPEN_DETAILS_ID } from './components/InspectorPanel';
import { LineageBreadcrumbs } from './components/LineageBreadcrumbs';
import { PanoramaView, type PanoramaJourney } from './components/PanoramaView';
import { CladogramView } from './components/tree/CladogramView';
import { OrganicTreeView } from './components/tree/OrganicTreeView';
import { RadialTreeView } from './components/tree/RadialTreeView';

const Tree3DView = lazy(() => import('./components/tree/Tree3DView'));
import { CURATED_DISCOVERIES, type CuratedDiscovery } from './lib/curatedDiscoveries';
import { loadOverview, loadSearchIndex, loadTree } from './lib/dataClient';
import {
  copyToClipboard,
  downloadTextFile,
  sanitizeFilename,
  serializeTreeToNewick,
} from './lib/exportUtils';
import { useLang } from './lib/i18n';
import { pickLineageStops, readingTimeMs, tellLineage } from './lib/lineageStory';
import { computeCladeColorMap, getNodeColor } from './lib/theme';
import {
  collectAllExpandableIds,
  computeInitialExpandedIds,
  computeMrca,
  expandOneLevel,
  expandPathsToNodes,
  expandPathToNode,
  filterTreeByDialects,
  findMatchingNodesInTree,
  findNodeById,
  getAncestorPath,
  type SearchResult,
} from './lib/treeUtils';
import { getDisplayName } from './lib/names';
import type {
  AesFilterMode,
  AppView,
  CrossFamilyComparison,
  OverviewData,
  RootSummary,
  TreeNode,
} from './types/glottolog';

const DEFAULT_FAMILY_ID = 'indo1319';
const THEME_STORAGE_KEY = 'atlas-theme';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'info' | 'success';
}

interface LineageTour {
  path: TreeNode[];
  /** Positions in `path` where the tour pauses to tell something */
  stops: number[];
  index: number;
  playing: boolean;
  /** Time the tree takes to grow up to the current stop */
  travelMs: number;
}

function prefersReducedMotion(): boolean {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

interface PendingTreeTarget {
  familyId: string;
  nodeId: string | null;
  compareNodeId?: string | null;
  focusSubtreeId: string | null;
  shouldFocusCamera: boolean;
  fromInitialUrl?: boolean;
  autoPlayLineage?: boolean;
}

function parseInitialUrl() {
  if (typeof window === 'undefined') {
    return {
      view: 'panorama' as AppView,
      family: null as string | null,
      node: null as string | null,
      compare: null as string | null,
      focus: null as string | null,
      dialects: false,
      special: false,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const rawView = params.get('view');
  const view: AppView =
    rawView === 'tree3d' || rawView === 'organic' || rawView === 'cladogram' || rawView === 'radial' || rawView === 'panorama'
      ? rawView
      : 'panorama';
  const family = params.get('family')?.trim() || null;
  const node = params.get('node')?.trim() || null;
  const compare = params.get('compare')?.trim() || null;
  const focus = params.get('focus')?.trim() || null;
  const dialects = params.get('dialects') === '1' || params.get('dialects') === 'true';
  const special = params.get('special') === '1' || params.get('special') === 'true';
  return { view, family, node, compare, focus, dialects, special };
}

function findClosestSurvivingAncestorId(
  unfilteredRoot: TreeNode,
  filteredRoot: TreeNode,
  targetId: string,
): string {
  const path = getAncestorPath(unfilteredRoot, targetId);
  for (let i = path.length - 1; i >= 0; i -= 1) {
    if (findNodeById(filteredRoot, path[i].id)) {
      return path[i].id;
    }
  }
  return filteredRoot.id;
}

export function App() {
  const { lang, t } = useLang();
  const initialUrl = useMemo(() => parseInitialUrl(), []);

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [overviewLoading, setOverviewLoading] = useState(true);
  const [overviewError, setOverviewError] = useState<string | null>(null);
  const [overviewRetry, setOverviewRetry] = useState(0);

  const [activeView, setActiveView] = useState<AppView>(initialUrl.view);
  const [activeFamilyId, setActiveFamilyId] = useState<string | null>(
    initialUrl.family ?? (initialUrl.view !== 'panorama' ? DEFAULT_FAMILY_ID : null),
  );
  const [focusedSubtreeId, setFocusedSubtreeId] = useState<string | null>(null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [compareNodeId, setCompareNodeId] = useState<string | null>(null);
  const [crossFamilyComparison, setCrossFamilyComparison] =
    useState<CrossFamilyComparison | null>(null);

  const [treeFilterQuery, setTreeFilterQuery] = useState('');
  const [treeAesFilter, setTreeAesFilter] = useState<AesFilterMode>('all');

  const [rawTree, setRawTree] = useState<TreeNode | null>(null);
  const [rawTreeFamilyId, setRawTreeFamilyId] = useState<string | null>(null);
  const [treeLoading, setTreeLoading] = useState(false);
  const [treeError, setTreeError] = useState<string | null>(null);
  const [treeRetry, setTreeRetry] = useState(0);

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set());
  const [focusVersion, setFocusVersion] = useState(0);
  const [fitVersion, setFitVersion] = useState(0);

  const [showDialects, setShowDialects] = useState(initialUrl.dialects);
  const [showSpecial, setShowSpecial] = useState(initialUrl.special);
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    try {
      return window.localStorage.getItem(THEME_STORAGE_KEY) !== 'light';
    } catch {
      return true;
    }
  });

  const [searchOpen, setSearchOpen] = useState(false);
  const [searchMode, setSearchMode] = useState<'navigate' | 'compare'>('navigate');
  const [compareSourceNode, setCompareSourceNode] = useState<TreeNode | null>(null);

  const [inspectorOpen, setInspectorOpen] = useState(() => {
    if (typeof window === 'undefined') return true;
    return window.innerWidth >= 1024;
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [activeDiscovery, setActiveDiscovery] = useState<CuratedDiscovery | null>(null);
  const [lineageTour, setLineageTour] = useState<LineageTour | null>(null);
  const isAnimatingLineage = lineageTour !== null;

  const toastIdRef = useRef(1);
  const loadedRetryRef = useRef(0);
  const lineageTimersRef = useRef<number[]>([]);
  const discoveryQueueRef = useRef<CuratedDiscovery[]>([]);
  const pendingTargetRef = useRef<PendingTreeTarget | null>(
    initialUrl.view !== 'panorama'
      ? {
          familyId: initialUrl.family ?? DEFAULT_FAMILY_ID,
          nodeId: initialUrl.node,
          compareNodeId: initialUrl.compare,
          focusSubtreeId: initialUrl.focus,
          shouldFocusCamera: Boolean(initialUrl.node) && !initialUrl.compare,
          fromInitialUrl: true,
        }
      : null,
  );
  const urlReadyRef = useRef(false);
  const showDialectsRef = useRef(showDialects);
  const showSpecialRef = useRef(showSpecial);
  showDialectsRef.current = showDialects;
  showSpecialRef.current = showSpecial;

  const stopLineageAnimation = useCallback(() => {
    for (const timer of lineageTimersRef.current) {
      window.clearTimeout(timer);
    }
    lineageTimersRef.current = [];
    setLineageTour(null);
  }, []);

  useEffect(() => {
    return () => {
      for (const timer of lineageTimersRef.current) {
        window.clearTimeout(timer);
      }
      lineageTimersRef.current = [];
    };
  }, []);

  /** Grows the tree from one stop of the tour to another, opening every branch in between. */
  const travelToStop = useCallback((tour: LineageTour, index: number, playing: boolean) => {
    for (const timer of lineageTimersRef.current) {
      window.clearTimeout(timer);
    }
    lineageTimersRef.current = [];

    const { path, stops } = tour;
    const target = stops[index];
    const from = index > tour.index ? stops[tour.index] : target - 1;
    const steps = Math.max(1, target - from);
    const stepMs = prefersReducedMotion() ? 0 : Math.min(420, 2100 / steps);
    const show = (position: number) => {
      const opened = path.slice(0, Math.max(1, position)).filter((node) => node.ch?.length);
      setExpandedIds(new Set(opened.map((node) => node.id)));
      setSelectedNodeId(path[position].id);
      if (position === 0) setFitVersion((v) => v + 1);
      else setFocusVersion((v) => v + 1);
    };

    setLineageTour({ ...tour, index, playing, travelMs: (steps - 1) * stepMs });
    if (steps === 1 || stepMs === 0) {
      show(target);
      return;
    }
    show(from + 1);
    for (let position = from + 2; position <= target; position += 1) {
      const delay = (position - from - 1) * stepMs;
      lineageTimersRef.current.push(window.setTimeout(() => show(position), delay));
    }
  }, []);

  const runLineageAnimation = useCallback(
    (treeRoot: TreeNode, targetId: string) => {
      stopLineageAnimation();
      const path = getAncestorPath(treeRoot, targetId);
      if (path.length <= 1) {
        setSelectedNodeId(targetId);
        setFocusVersion((v) => v + 1);
        return;
      }
      const tour = { path, stops: pickLineageStops(path), index: 0, playing: false, travelMs: 0 };
      // Without motion the tree would jump on its own, so the reader sets the pace
      travelToStop(tour, 0, !prefersReducedMotion());
    },
    [stopLineageAnimation, travelToStop],
  );

  const pushToast = useCallback((text: string, tone: ToastMessage['tone'] = 'info') => {
    const id = toastIdRef.current;
    toastIdRef.current += 1;
    setToasts((prev) => [...prev.slice(-2), { id, text, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
    }, 3800);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Sincroniza tema oscuro con <html class="dark">
  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
  }, [isDark]);

  const handleToggleTheme = useCallback(() => {
    setIsDark((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(THEME_STORAGE_KEY, next ? 'dark' : 'light');
      } catch {
        // Ignora si el almacenamiento está restringido
      }
      return next;
    });
  }, []);

  // Carga inicial de overview.json
  useEffect(() => {
    let cancelled = false;
    setOverviewLoading(true);
    setOverviewError(null);

    loadOverview()
      .then((data) => {
        if (cancelled) return;
        setOverview(data);
        setOverviewLoading(false);
        urlReadyRef.current = true;
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setOverviewError(
          err instanceof Error
            ? err.message
            : t(
                'Could not load atlas data.',
                'No se pudieron cargar los datos del atlas.',
                'Не удалось загрузить данные атласа.',
              ),
        );
        setOverviewLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [overviewRetry]);

  // Precarga silenciosa del índice de búsqueda en tiempo libre
  useEffect(() => {
    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (handle: number) => void;
    };

    if (typeof win.requestIdleCallback === 'function') {
      const handle = win.requestIdleCallback(
        () => {
          loadSearchIndex().catch(() => {
            // Reintentará al abrir el buscador
          });
        },
        { timeout: 2200 },
      );
      return () => {
        win.cancelIdleCallback?.(handle);
      };
    }

    const timer = window.setTimeout(() => {
      loadSearchIndex().catch(() => {
        // Reintentará al abrir el buscador
      });
    }, 1000);
    return () => window.clearTimeout(timer);
  }, []);

  const rootsById = useMemo(() => {
    const map = new Map<string, RootSummary>();
    if (overview) {
      for (const root of overview.roots) {
        map.set(root.id, root);
      }
    }
    return map;
  }, [overview]);

  const activeRootSummary = useMemo(() => {
    if (!activeFamilyId || !overview) return null;
    return rootsById.get(activeFamilyId) ?? null;
  }, [activeFamilyId, overview, rootsById]);

  const openNavigateSearch = useCallback(() => {
    setSearchMode('navigate');
    setCompareSourceNode(null);
    setSearchOpen(true);
  }, []);

  // Atajos globales: Cmd/Ctrl+K, '/', '1'/'2'/'3', 'Escape'
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        if (searchOpen && searchMode === 'navigate') {
          setSearchOpen(false);
        } else {
          openNavigateSearch();
        }
        return;
      }

      if (searchOpen) return;
      if (document.querySelector('dialog[open]')) return;

      const target = event.target as HTMLElement | null;
      const isEditingText =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isEditingText) return;

      if (event.key === '/' && !event.metaKey && !event.ctrlKey && !event.altKey) {
        event.preventDefault();
        openNavigateSearch();
        return;
      }

      if (!event.metaKey && !event.ctrlKey && !event.altKey) {
        if (event.key === '1') {
          setActiveView('panorama');
        } else if (event.key === '2' && activeFamilyId) {
          setActiveView('tree3d');
          setFitVersion((v) => v + 1);
        } else if (event.key === '3' && activeFamilyId) {
          setActiveView('organic');
          setFitVersion((v) => v + 1);
        } else if (event.key === '4' && activeFamilyId) {
          setActiveView('cladogram');
          setFitVersion((v) => v + 1);
        } else if (event.key === '5' && activeFamilyId) {
          setActiveView('radial');
          setFitVersion((v) => v + 1);
        } else if (event.key === 'Escape') {
          if (compareNodeId || crossFamilyComparison) {
            setCompareNodeId(null);
            setCrossFamilyComparison(null);
          } else if (treeFilterQuery || treeAesFilter !== 'all') {
            setTreeFilterQuery('');
            setTreeAesFilter('all');
          }
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    searchOpen,
    searchMode,
    openNavigateSearch,
    activeFamilyId,
    compareNodeId,
    crossFamilyComparison,
    treeFilterQuery,
    treeAesFilter,
  ]);

  // Carga del árbol de la familia activa
  useEffect(() => {
    if (!overview || !activeFamilyId) return;
    if (activeView === 'panorama' && !rawTree) return;

    let summary = rootsById.get(activeFamilyId);
    if (!summary) {
      const fallback = rootsById.get(DEFAULT_FAMILY_ID) ?? overview.roots[0];
      if (!fallback) return;
      setActiveFamilyId(fallback.id);
      summary = fallback;
      return;
    }

    // If the deep link targets a special group while the toggle is off, enable it
    if (summary.kind === 'special' && !showSpecialRef.current) {
      showSpecialRef.current = true;
      setShowSpecial(true);
      pushToast(t('Special groups enabled', 'Se activaron los grupos especiales', 'Особые группы включены'), 'info');
    }

    // Avoid reloading if we already hold this exact tree (unless retrying)
    if (rawTreeFamilyId === summary.id && treeRetry === loadedRetryRef.current) {
      // Going back to the loaded tree may have cancelled another family's load or left its error behind
      setTreeLoading(false);
      setTreeError(null);
      return;
    }

    let cancelled = false;
    const currentRetry = treeRetry;
    setTreeLoading(true);
    setTreeError(null);

    loadTree(summary.id, summary.kind)
      .then((loadedTree) => {
        if (cancelled) return;
        loadedRetryRef.current = currentRetry;

        const pending =
          pendingTargetRef.current?.familyId === summary.id
            ? pendingTargetRef.current
            : null;
        if (pending) {
          pendingTargetRef.current = null;
        }

        let effectiveDialects = showDialectsRef.current;

        const needsDialectsFor = (id?: string | null) => {
          if (!id || effectiveDialects) return false;
          const filteredCheck = filterTreeByDialects(loadedTree, false);
          return !findNodeById(filteredCheck, id) && Boolean(findNodeById(loadedTree, id));
        };

        if (
          needsDialectsFor(pending?.nodeId) ||
          needsDialectsFor(pending?.compareNodeId) ||
          needsDialectsFor(pending?.focusSubtreeId)
        ) {
          effectiveDialects = true;
          showDialectsRef.current = true;
          setShowDialects(true);
          pushToast(t('Dialects view enabled', 'Se activó la vista de dialectos', 'Показ диалектов включён'), 'info');
        }

        const filteredTree = filterTreeByDialects(loadedTree, effectiveDialects);

        const validCompareNode =
          pending?.compareNodeId && pending.nodeId
            ? findNodeById(filteredTree, pending.compareNodeId)
            : null;

        const validFocusNode =
          !validCompareNode &&
          pending?.focusSubtreeId &&
          pending.focusSubtreeId !== loadedTree.id
            ? findNodeById(filteredTree, pending.focusSubtreeId)
            : null;
        const effectiveRoot = validFocusNode ?? filteredTree;

        const targetNode =
          pending?.nodeId ? findNodeById(filteredTree, pending.nodeId) : null;
        const nextSelectedId = targetNode ? targetNode.id : effectiveRoot.id;

        let nextExpanded = computeInitialExpandedIds(effectiveRoot);
        if (targetNode && validCompareNode) {
          // MRCA comparison mode from URL or guided story: expand both branches cleanly
          nextExpanded = expandPathsToNodes(
            effectiveRoot,
            [targetNode.id, validCompareNode.id],
            new Set([effectiveRoot.id]),
          );
        } else if (targetNode && findNodeById(effectiveRoot, targetNode.id)) {
          nextExpanded = expandPathToNode(effectiveRoot, targetNode.id, nextExpanded);
        }

        // Clear in-tree filter when switching families
        setTreeFilterQuery('');
        setTreeAesFilter('all');
        setCrossFamilyComparison(null);
        setCompareNodeId(validCompareNode ? validCompareNode.id : null);

        setRawTree(loadedTree);
        setRawTreeFamilyId(loadedTree.id);
        setFocusedSubtreeId(validFocusNode ? validFocusNode.id : null);
        setSelectedNodeId(nextSelectedId);
        setExpandedIds(nextExpanded);
        setTreeLoading(false);

        if (pending?.autoPlayLineage && targetNode && !validCompareNode) {
          runLineageAnimation(effectiveRoot, targetNode.id);
        } else if (pending?.shouldFocusCamera && targetNode && !validCompareNode) {
          setFocusVersion((v) => v + 1);
        } else {
          setFitVersion((v) => v + 1);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setTreeError(
          err instanceof Error
            ? err.message
            : t(
                'Could not load the selected phylogenetic tree.',
                'No se pudo cargar el árbol genealógico seleccionado.',
                'Не удалось загрузить выбранное дерево.',
              ),
        );
        setTreeLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [overview, activeFamilyId, activeView, rootsById, treeRetry, rawTreeFamilyId, pushToast, runLineageAnimation]);

  // Árbol completo filtrado por el toggle de dialectos
  const filteredFullTree = useMemo(() => {
    if (!rawTree) return null;
    return filterTreeByDialects(rawTree, showDialects);
  }, [rawTree, showDialects]);

  // Si se ocultan dialectos y el nodo seleccionado, foco o comparación ya no existen, reasigna con gracia
  useEffect(() => {
    if (!rawTree || !filteredFullTree) return;

    let nextFocusId = focusedSubtreeId;
    if (nextFocusId && !findNodeById(filteredFullTree, nextFocusId)) {
      const surviving = findClosestSurvivingAncestorId(
        rawTree,
        filteredFullTree,
        nextFocusId,
      );
      nextFocusId = surviving === filteredFullTree.id ? null : surviving;
      setFocusedSubtreeId(nextFocusId);
    }

    const activeRoot =
      (nextFocusId ? findNodeById(filteredFullTree, nextFocusId) : null) ??
      filteredFullTree;

    if (selectedNodeId && !findNodeById(filteredFullTree, selectedNodeId)) {
      const surviving = findClosestSurvivingAncestorId(
        rawTree,
        filteredFullTree,
        selectedNodeId,
      );
      setSelectedNodeId(surviving || activeRoot.id);
      setExpandedIds((prev) => expandPathToNode(activeRoot, surviving, prev));
    }

    if (compareNodeId && !findNodeById(filteredFullTree, compareNodeId)) {
      setCompareNodeId(null);
    }
  }, [rawTree, filteredFullTree, focusedSubtreeId, selectedNodeId, compareNodeId]);

  const focusedSubtreeNode = useMemo(() => {
    if (!filteredFullTree || !focusedSubtreeId) return null;
    if (focusedSubtreeId === filteredFullTree.id) return null;
    return findNodeById(filteredFullTree, focusedSubtreeId);
  }, [filteredFullTree, focusedSubtreeId]);

  const activeTreeRoot = focusedSubtreeNode ?? filteredFullTree;

  const selectedNode = useMemo(() => {
    if (!filteredFullTree) return null;
    if (selectedNodeId) {
      const found = findNodeById(filteredFullTree, selectedNodeId);
      if (found) return found;
    }
    return activeTreeRoot;
  }, [filteredFullTree, activeTreeRoot, selectedNodeId]);

  // Linaje completo desde la raíz de la familia (para migas de pan e inspector)
  const fullLineagePath = useMemo(() => {
    if (!filteredFullTree || !selectedNode) return [] as TreeNode[];
    const path = getAncestorPath(filteredFullTree, selectedNode.id);
    return path.length > 0 ? path : [selectedNode];
  }, [filteredFullTree, selectedNode]);

  // Comparación MRCA dentro del árbol activo
  const comparison = useMemo(() => {
    if (!activeTreeRoot || !selectedNode || !compareNodeId) return null;
    if (selectedNode.id === compareNodeId) return null;
    return computeMrca(activeTreeRoot, selectedNode.id, compareNodeId);
  }, [activeTreeRoot, selectedNode, compareNodeId]);

  // Filtro dentro del árbol activo
  const hasActiveFilter = Boolean(treeFilterQuery.trim() || treeAesFilter !== 'all');
  const filterMatches = useMemo(() => {
    if (!activeTreeRoot || !hasActiveFilter) return [] as TreeNode[];
    return findMatchingNodesInTree(activeTreeRoot, {
      query: treeFilterQuery,
      aesFilter: treeAesFilter,
    });
  }, [activeTreeRoot, hasActiveFilter, treeFilterQuery, treeAesFilter]);

  const filterMatchIds = useMemo(() => {
    if (!hasActiveFilter || filterMatches.length === 0) return null;
    return new Set(filterMatches.map((n) => n.id));
  }, [hasActiveFilter, filterMatches]);

  // Auto-expande rutas hacia coincidencias de filtro (hasta 45 nodos para mantener fluidez)
  useEffect(() => {
    if (!activeTreeRoot || !hasActiveFilter || filterMatches.length === 0) return;
    const ids = filterMatches.map((n) => n.id);
    setExpandedIds((prev) => expandPathsToNodes(activeTreeRoot, ids, prev, 45));
  }, [activeTreeRoot, hasActiveFilter, filterMatches]);

  // IDs iluminados en el lienzo activo
  const highlightedPathIds = useMemo(() => {
    if (!activeTreeRoot || !selectedNode) return new Set<string>();
    const path = getAncestorPath(activeTreeRoot, selectedNode.id);
    if (path.length === 0) return new Set<string>();
    return new Set(path.map((n) => n.id));
  }, [activeTreeRoot, selectedNode]);

  const activeCladeColorMap = useMemo(
    () => (activeTreeRoot ? computeCladeColorMap(activeTreeRoot, isDark) : null),
    [activeTreeRoot, isDark],
  );

  const activeCladeColor = useMemo(
    () =>
      selectedNode
        ? getNodeColor(selectedNode, 'branch', isDark, activeCladeColorMap ?? undefined)
        : undefined,
    [selectedNode, isDark, activeCladeColorMap],
  );

  // Sincronización con URL query params via history.replaceState
  useEffect(() => {
    if (!urlReadyRef.current) return;

    const params = new URLSearchParams();
    const existingLang = new URLSearchParams(window.location.search).get('lang');
    if (existingLang === 'en' || existingLang === 'es' || existingLang === 'ru') {
      params.set('lang', existingLang);
    }
    if (activeView !== 'panorama') {
      params.set('view', activeView);
      if (activeFamilyId) params.set('family', activeFamilyId);
      if (selectedNodeId && selectedNodeId !== activeFamilyId) {
        params.set('node', selectedNodeId);
      }
      if (compareNodeId && compareNodeId !== selectedNodeId) {
        params.set('compare', compareNodeId);
      }
      if (focusedSubtreeId && focusedSubtreeId !== activeFamilyId) {
        params.set('focus', focusedSubtreeId);
      }
    }
    if (showDialects) params.set('dialects', '1');
    if (showSpecial) params.set('special', '1');

    const query = params.toString();
    const nextUrl = `${window.location.pathname}${query ? `?${query}` : ''}${window.location.hash}`;
    window.history.replaceState(null, '', nextUrl);
  }, [
    activeView,
    activeFamilyId,
    selectedNodeId,
    compareNodeId,
    focusedSubtreeId,
    showDialects,
    showSpecial,
  ]);

  const navigateToNodeInLoadedTree = useCallback(
    (
      loadedTree: TreeNode,
      targetNodeId: string,
      useDialects: boolean,
      options?: {
        focusCamera?: boolean;
        clearFocusIfOutside?: boolean;
        compareId?: string | null;
      },
    ) => {
      const filtered = filterTreeByDialects(loadedTree, useDialects);
      const validCompare =
        options?.compareId ? findNodeById(filtered, options.compareId) : null;

      if (validCompare) {
        setFocusedSubtreeId(null);
        setSelectedNodeId(targetNodeId);
        setCompareNodeId(validCompare.id);
        setCrossFamilyComparison(null);
        setExpandedIds(
          expandPathsToNodes(
            filtered,
            [targetNodeId, validCompare.id],
            new Set([filtered.id]),
          ),
        );
        setFitVersion((v) => v + 1);
        return;
      }

      const insideCurrentFocus =
        focusedSubtreeId && focusedSubtreeId !== loadedTree.id
          ? findNodeById(filtered, focusedSubtreeId)
          : null;

      let effectiveRoot = filtered;
      let nextFocusId: string | null = null;

      if (insideCurrentFocus && findNodeById(insideCurrentFocus, targetNodeId)) {
        effectiveRoot = insideCurrentFocus;
        nextFocusId = insideCurrentFocus.id;
      } else if (insideCurrentFocus && !options?.clearFocusIfOutside) {
        effectiveRoot = insideCurrentFocus;
        nextFocusId = insideCurrentFocus.id;
      }

      setFocusedSubtreeId(nextFocusId);
      setCompareNodeId(null);
      setCrossFamilyComparison(null);
      setSelectedNodeId(targetNodeId);
      setExpandedIds((prev) => expandPathToNode(effectiveRoot, targetNodeId, prev));
      if (options?.focusCamera) {
        setFocusVersion((v) => v + 1);
      }
    },
    [focusedSubtreeId],
  );

  // Makes the tree already in memory the active one again, dropping any other family still loading or failed
  const reactivateLoadedFamily = useCallback((familyId: string) => {
    pendingTargetRef.current = null;
    loadedRetryRef.current = 0;
    setTreeRetry(0);
    setActiveFamilyId(familyId);
  }, []);

  const openFamily = useCallback(
    (
      rootId: string,
      targetView: Exclude<AppView, 'panorama'> = 'tree3d',
      options?: {
        nodeId?: string | null;
        compareNodeId?: string | null;
        focusCamera?: boolean;
        autoPlayLineage?: boolean;
      },
    ) => {
      stopLineageAnimation();
      const summary = rootsById.get(rootId);
      if (summary?.kind === 'special' && !showSpecialRef.current) {
        showSpecialRef.current = true;
        setShowSpecial(true);
        pushToast(t('Special groups enabled', 'Se activaron los grupos especiales', 'Особые группы включены'), 'info');
      }

      setActiveView(targetView);
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        setInspectorOpen(true);
      } else {
        setInspectorOpen(false);
      }

      if (rawTree && rawTreeFamilyId === rootId) {
        reactivateLoadedFamily(rootId);
        const nextNodeId = options?.nodeId ?? rawTree.id;
        const filtered = filterTreeByDialects(rawTree, showDialectsRef.current);
        if (options?.autoPlayLineage && options.nodeId && !options.compareNodeId) {
          setFocusedSubtreeId(null);
          setCompareNodeId(null);
          setCrossFamilyComparison(null);
          runLineageAnimation(filtered, options.nodeId);
          return;
        }
        navigateToNodeInLoadedTree(rawTree, nextNodeId, showDialectsRef.current, {
          focusCamera: Boolean(options?.focusCamera) && !options?.compareNodeId,
          clearFocusIfOutside: true,
          compareId: options?.compareNodeId ?? null,
        });
        if (!options?.focusCamera || options?.compareNodeId) {
          setFitVersion((v) => v + 1);
        }
        return;
      }

      pendingTargetRef.current = {
        familyId: rootId,
        nodeId: options?.nodeId ?? null,
        compareNodeId: options?.compareNodeId ?? null,
        focusSubtreeId: null,
        shouldFocusCamera: Boolean(options?.focusCamera) && !options?.compareNodeId,
        autoPlayLineage: Boolean(options?.autoPlayLineage),
      };
      loadedRetryRef.current = 0;
      setTreeRetry(0);
      setActiveFamilyId(rootId);
    },
    [rootsById, rawTree, rawTreeFamilyId, reactivateLoadedFamily, navigateToNodeInLoadedTree, pushToast, stopLineageAnimation, runLineageAnimation, t],
  );

  const handleStartJourney = useCallback(
    (journey: PanoramaJourney) => {
      setActiveDiscovery(null);
      openFamily(journey.familyId, journey.view ?? 'tree3d', {
        nodeId: journey.nodeId ?? null,
        compareNodeId: journey.compareNodeId ?? null,
        focusCamera: Boolean(journey.nodeId && !journey.compareNodeId),
        autoPlayLineage: Boolean(journey.growLineage),
      });
    },
    [openFamily],
  );

  const handleSurpriseMe = useCallback(() => {
    if (discoveryQueueRef.current.length === 0) {
      const shuffled = [...CURATED_DISCOVERIES];
      for (let i = shuffled.length - 1; i > 0; i -= 1) {
        const j = Math.floor(Math.random() * (i + 1));
        [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
      }
      // Avoid repeating the same discovery back-to-back after reshuffle
      if (activeDiscovery && shuffled[0]?.id === activeDiscovery.id && shuffled.length > 1) {
        [shuffled[0], shuffled[1]] = [shuffled[1], shuffled[0]];
      }
      discoveryQueueRef.current = shuffled;
    }

    const next = discoveryQueueRef.current.shift()!;
    setActiveDiscovery(next);

    const targetView: Exclude<AppView, 'panorama'> =
      activeView === 'organic' || activeView === 'cladogram' || activeView === 'radial' ? activeView : 'tree3d';
    openFamily(next.familyId, targetView, {
      nodeId: next.id,
      autoPlayLineage: true,
    });
  }, [activeDiscovery, activeView, openFamily]);

  /** Leaves the tour at its destination, so the language the reader chose stays selected. */
  const endLineageTour = useCallback(() => {
    if (lineageTour && lineageTour.index < lineageTour.stops.length - 1) {
      const { path } = lineageTour;
      const opened = path.slice(0, -1).filter((node) => node.ch?.length);
      setExpandedIds(new Set(opened.map((node) => node.id)));
      setSelectedNodeId(path[path.length - 1].id);
      setFocusVersion((v) => v + 1);
    }
    stopLineageAnimation();
  }, [lineageTour, stopLineageAnimation]);

  const handlePlayLineage = useCallback(() => {
    if (lineageTour) {
      endLineageTour();
      return;
    }
    if (!activeTreeRoot || !selectedNode) return;
    runLineageAnimation(activeTreeRoot, selectedNode.id);
  }, [lineageTour, endLineageTour, activeTreeRoot, selectedNode, runLineageAnimation]);

  const handleSelectView = useCallback(
    (view: AppView) => {
      if (view === 'panorama') {
        stopLineageAnimation();
        setActiveView('panorama');
        return;
      }

      if (!activeFamilyId) {
        const fallbackId = rootsById.has(DEFAULT_FAMILY_ID)
          ? DEFAULT_FAMILY_ID
          : (overview?.roots[0]?.id ?? DEFAULT_FAMILY_ID);
        openFamily(fallbackId, view);
        return;
      }

      setActiveView(view);
      setFitVersion((v) => v + 1);
    },
    [activeFamilyId, rootsById, overview, openFamily, stopLineageAnimation],
  );

  const handleStartCompare = useCallback((node: TreeNode) => {
    stopLineageAnimation();
    setCompareSourceNode(node);
    setSearchMode('compare');
    setSearchOpen(true);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      setInspectorOpen(false);
    }
  }, [stopLineageAnimation]);

  const handleSelectSearchResult = useCallback(
    (result: SearchResult) => {
      stopLineageAnimation();
      setActiveDiscovery(null);
      // Kinship comparison mode (MRCA)
      if (searchMode === 'compare' && compareSourceNode && filteredFullTree && rawTreeFamilyId) {
        const sourceId = compareSourceNode.id;
        setSearchMode('navigate');
        setCompareSourceNode(null);

        if (result.rootId !== rawTreeFamilyId) {
          setCompareNodeId(null);
          setCrossFamilyComparison({
            nodeA: compareSourceNode,
            familyA: filteredFullTree,
            nodeB: result.node,
            familyB: result.rootNode,
          });
          return;
        }

        let nextDialects = showDialectsRef.current;
        if (result.level === 'd' && !nextDialects) {
          nextDialects = true;
          showDialectsRef.current = true;
          setShowDialects(true);
          pushToast(t('Dialects view enabled', 'Se activó la vista de dialectos', 'Показ диалектов включён'), 'info');
        }

        const filtered = rawTree
          ? filterTreeByDialects(rawTree, nextDialects)
          : filteredFullTree;

        setCrossFamilyComparison(null);
        setFocusedSubtreeId(null);
        setSelectedNodeId(sourceId);
        setCompareNodeId(result.id);
        setExpandedIds(
          expandPathsToNodes(filtered, [sourceId, result.id], new Set([filtered.id])),
        );
        setFitVersion((v) => v + 1);
        return;
      }

      // Normal navigation mode
      let nextDialects = showDialectsRef.current;

      if (result.rootKind === 'special' && !showSpecialRef.current) {
        showSpecialRef.current = true;
        setShowSpecial(true);
        pushToast(t('Special groups enabled', 'Se activaron los grupos especiales', 'Особые группы включены'), 'info');
      }

      if (result.level === 'd' && !nextDialects) {
        nextDialects = true;
        showDialectsRef.current = true;
        setShowDialects(true);
        pushToast(t('Dialects view enabled', 'Se activó la vista de dialectos', 'Показ диалектов включён'), 'info');
      }

      const targetView: Exclude<AppView, 'panorama'> =
        activeView === 'organic' || activeView === 'radial' || activeView === 'cladogram' ? activeView : 'tree3d';

      setActiveView(targetView);
      if (typeof window !== 'undefined' && window.innerWidth >= 1024) {
        setInspectorOpen(true);
      } else {
        setInspectorOpen(false);
      }

      if (rawTree && rawTreeFamilyId === result.rootId) {
        reactivateLoadedFamily(result.rootId);
        const filtered = filterTreeByDialects(rawTree, nextDialects);
        const insideFocus =
          focusedSubtreeId && focusedSubtreeId !== rawTree.id
            ? findNodeById(filtered, focusedSubtreeId)
            : null;
        const effectiveRoot =
          insideFocus && findNodeById(insideFocus, result.id)
            ? insideFocus
            : filtered;

        setCompareNodeId(null);
        setCrossFamilyComparison(null);
        setFocusedSubtreeId(effectiveRoot.id === filtered.id ? null : effectiveRoot.id);
        setSelectedNodeId(result.id);
        setExpandedIds((prev) => {
          const base =
            prev.size > 0 ? prev : computeInitialExpandedIds(effectiveRoot);
          return expandPathToNode(effectiveRoot, result.id, base);
        });
        setFocusVersion((v) => v + 1);
        return;
      }

      pendingTargetRef.current = {
        familyId: result.rootId,
        nodeId: result.id,
        compareNodeId: null,
        focusSubtreeId: null,
        shouldFocusCamera: true,
      };
      loadedRetryRef.current = 0;
      setTreeRetry(0);
      setActiveFamilyId(result.rootId);
    },
    [
      searchMode,
      compareSourceNode,
      filteredFullTree,
      rawTree,
      rawTreeFamilyId,
      reactivateLoadedFamily,
      activeView,
      focusedSubtreeId,
      pushToast,
      stopLineageAnimation,
      t,
    ],
  );

  const handleSelectNode = useCallback((node: TreeNode) => {
    stopLineageAnimation();
    setSelectedNodeId(node.id);
  }, [stopLineageAnimation]);

  const handleSelectNodeById = useCallback(
    (nodeId: string) => {
      if (!filteredFullTree) return;
      stopLineageAnimation();
      const target = findNodeById(filteredFullTree, nodeId);
      if (!target) return;
      const currentFocus =
        focusedSubtreeId && focusedSubtreeId !== filteredFullTree.id
          ? findNodeById(filteredFullTree, focusedSubtreeId)
          : null;
      if (currentFocus && !findNodeById(currentFocus, nodeId)) {
        setFocusedSubtreeId(null);
        setExpandedIds((prev) => expandPathToNode(filteredFullTree, nodeId, prev));
      } else if (activeTreeRoot) {
        setExpandedIds((prev) => expandPathToNode(activeTreeRoot, nodeId, prev));
      }
      setSelectedNodeId(nodeId);
      setFocusVersion((v) => v + 1);
    },
    [filteredFullTree, focusedSubtreeId, activeTreeRoot, stopLineageAnimation],
  );

  const handleSelectCrumb = useCallback(
    (node: TreeNode) => {
      if (!filteredFullTree) return;
      stopLineageAnimation();

      const currentFocus =
        focusedSubtreeId && focusedSubtreeId !== filteredFullTree.id
          ? findNodeById(filteredFullTree, focusedSubtreeId)
          : null;

      if (currentFocus && !findNodeById(currentFocus, node.id)) {
        setFocusedSubtreeId(null);
        setExpandedIds((prev) => expandPathToNode(filteredFullTree, node.id, prev));
      } else if (activeTreeRoot) {
        setExpandedIds((prev) => expandPathToNode(activeTreeRoot, node.id, prev));
      }

      setSelectedNodeId(node.id);
      setFocusVersion((v) => v + 1);
    },
    [filteredFullTree, focusedSubtreeId, activeTreeRoot, stopLineageAnimation],
  );

  const handleToggleExpand = useCallback((nodeId: string) => {
    stopLineageAnimation();
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, [stopLineageAnimation]);

  const handleExpandOneLevel = useCallback(() => {
    if (!activeTreeRoot) return;
    stopLineageAnimation();
    setExpandedIds((prev) => expandOneLevel(activeTreeRoot, prev));
  }, [activeTreeRoot, stopLineageAnimation]);

  const handleExpandAll = useCallback(() => {
    if (!activeTreeRoot) return;
    stopLineageAnimation();
    const { ids, truncated } = collectAllExpandableIds(activeTreeRoot, 1200);
    setExpandedIds(ids);
    setFitVersion((v) => v + 1);
    if (truncated) {
      pushToast(
        t(
          'Expanded up to 1,200 visible nodes for smooth performance. Focus a subfamily to see full detail.',
          'Se expandió hasta 1,200 nodos visibles para mantener fluidez. Enfoca una subfamilia para ver todo su detalle.',
          'Раскрыто до 1 200 узлов для плавной работы. Сфокусируйтесь на подсемье для всех деталей.',
        ),
        'info',
      );
    }
  }, [activeTreeRoot, pushToast, stopLineageAnimation, t]);

  const handleCollapseAll = useCallback(() => {
    if (!activeTreeRoot) return;
    stopLineageAnimation();
    const next = new Set<string>();
    if (activeTreeRoot.ch && activeTreeRoot.ch.length > 0) {
      next.add(activeTreeRoot.id);
    }
    setExpandedIds(next);
    setFitVersion((v) => v + 1);
  }, [activeTreeRoot, stopLineageAnimation]);

  const handleFocusSubtree = useCallback(
    (node: TreeNode) => {
      if (!filteredFullTree) return;
      stopLineageAnimation();
      if (node.id === filteredFullTree.id) {
        setFocusedSubtreeId(null);
      } else {
        setFocusedSubtreeId(node.id);
      }
      setCompareNodeId(null);
      setCrossFamilyComparison(null);
      setSelectedNodeId(node.id);
      setExpandedIds(computeInitialExpandedIds(node));
      setFitVersion((v) => v + 1);
    },
    [filteredFullTree, stopLineageAnimation],
  );

  const handleFocusMrca = useCallback(() => {
    if (!comparison || !filteredFullTree) return;
    stopLineageAnimation();
    const mrcaNode = comparison.mrca;
    setFocusedSubtreeId(mrcaNode.id === filteredFullTree.id ? null : mrcaNode.id);
    setExpandedIds(
      expandPathsToNodes(
        mrcaNode,
        [comparison.nodeA.id, comparison.nodeB.id],
        new Set([mrcaNode.id]),
      ),
    );
    setFitVersion((v) => v + 1);
  }, [comparison, filteredFullTree, stopLineageAnimation]);

  const handleClearFocus = useCallback(() => {
    if (!filteredFullTree) return;
    stopLineageAnimation();
    const prevFocusId = focusedSubtreeId;
    setFocusedSubtreeId(null);
    setExpandedIds((prev) => {
      const base = prev.size > 0 ? prev : computeInitialExpandedIds(filteredFullTree);
      return prevFocusId ? expandPathToNode(filteredFullTree, prevFocusId, base) : base;
    });
    setFitVersion((v) => v + 1);
  }, [filteredFullTree, focusedSubtreeId, stopLineageAnimation]);

  const handleCopyShareLink = useCallback(async () => {
    const ok = await copyToClipboard(window.location.href);
    pushToast(
      ok
        ? t('Direct link copied to clipboard', 'Enlace directo copiado al portapapeles', 'Прямая ссылка скопирована')
        : t('Could not copy link', 'No se pudo copiar el enlace', 'Не удалось скопировать ссылку'),
      ok ? 'success' : 'info',
    );
  }, [pushToast, t]);

  const handleExportNewick = useCallback(() => {
    if (!activeTreeRoot) return;
    try {
      const newick = serializeTreeToNewick(activeTreeRoot);
      downloadTextFile(
        newick,
        `${sanitizeFilename(activeTreeRoot.id + '-' + activeTreeRoot.n)}.nwk`,
        'text/plain;charset=utf-8',
      );
      pushToast(
        t('Newick (.nwk) file downloaded', 'Archivo Newick (.nwk) descargado', 'Файл Newick (.nwk) скачан'),
        'success',
      );
    } catch {
      pushToast(
        t('Could not export in Newick format', 'No se pudo exportar en formato Newick', 'Не удалось экспортировать Newick'),
        'info',
      );
    }
  }, [activeTreeRoot, pushToast, t]);

  const handleToggleDialects = useCallback(() => {
    stopLineageAnimation();
    setShowDialects((prev) => !prev);
  }, [stopLineageAnimation]);

  const handleToggleSpecial = useCallback(() => {
    setShowSpecial((prev) => !prev);
  }, []);

  const handleEnableDialects = useCallback(() => {
    if (!showDialectsRef.current) {
      showDialectsRef.current = true;
      setShowDialects(true);
      pushToast(t('Dialects view enabled', 'Se activó la vista de dialectos', 'Показ диалектов включён'), 'success');
    }
  }, [pushToast, t]);

  const handleEnableSpecial = useCallback(() => {
    if (!showSpecialRef.current) {
      showSpecialRef.current = true;
      setShowSpecial(true);
      pushToast(t('Special groups enabled', 'Se activaron los grupos especiales', 'Особые группы включены'), 'success');
    }
  }, [pushToast, t]);

  const handleSelectFamilyFromDropdown = useCallback(
    (root: RootSummary) => {
      setActiveDiscovery(null);
      const targetView: Exclude<AppView, 'panorama'> =
        activeView === 'organic' || activeView === 'radial' || activeView === 'cladogram' ? activeView : 'tree3d';
      openFamily(root.id, targetView);
    },
    [activeView, openFamily],
  );

  const tourPath = lineageTour?.path;
  const tourStops = lineageTour?.stops;
  const lineageStory = useMemo(() => {
    if (!tourPath || !tourStops || !filteredFullTree) return [];
    const stopIds = tourStops.map((position) => tourPath[position].id);
    const lineage = getAncestorPath(filteredFullTree, stopIds[stopIds.length - 1]);
    return tellLineage(lineage, stopIds, activeRootSummary?.kind ?? 'family', lang);
  }, [tourPath, tourStops, filteredFullTree, activeRootSummary?.kind, lang]);
  const currentStop = lineageTour ? lineageStory[lineageTour.index] : undefined;
  const stopDurationMs = lineageTour && currentStop ? lineageTour.travelMs + readingTimeMs(currentStop) : 0;

  useEffect(() => {
    if (!lineageTour?.playing || !stopDurationMs || lineageTour.index >= lineageTour.stops.length - 1) return;
    const timer = window.setTimeout(
      () => travelToStop(lineageTour, lineageTour.index + 1, true),
      stopDurationMs,
    );
    return () => window.clearTimeout(timer);
  }, [lineageTour, stopDurationMs, travelToStop]);

  const renderComparisonBanner = () => {
    if (comparison) {
      return (
        <div
          role="region"
          aria-label={t('Kinship comparison', 'Comparación de parentesco', 'Сравнение родства')}
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-color)] bg-[var(--bg-subtle)]/80 px-3 py-1.5 text-xs sm:px-4"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1">
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
              <span className="h-2 w-2 rounded-full bg-[var(--accent-lineage)]" aria-hidden="true" />
              <span className="truncate">{getDisplayName(comparison.nodeA, lang)}</span>
            </span>
            <GitCompareArrows className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
              <span className="h-2 w-2 rounded-full bg-[var(--accent-secondary)]" aria-hidden="true" />
              <span className="truncate">{getDisplayName(comparison.nodeB, lang)}</span>
            </span>
            <span className="hidden text-[var(--border-color)] sm:inline">|</span>
            <button
              type="button"
              onClick={() => handleSelectCrumb(comparison.mrca)}
              className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[var(--text-secondary)] hover:bg-[var(--bg-panel)] hover:text-[var(--text-primary)]"
              title={t(
                'Center on most recent common ancestor',
                'Centrar en el ancestro común más reciente',
                'Центрировать на ближайшем общем предке',
              )}
            >
              <span>{t('Common ancestor:', 'Ancestro común:', 'Общий предок:')}</span>
              <strong className="font-semibold text-[#D97706] dark:text-[#F59E0B]">
                {getDisplayName(comparison.mrca, lang)}
              </strong>
            </button>
            <span className="font-mono-code hidden text-[11px] text-[var(--text-muted)] md:inline">
              ({comparison.stepsFromA} + {comparison.stepsFromB} {t('steps', 'niveles', 'шаг.')})
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {comparison.mrca.id !== activeTreeRoot?.id && (
              <button
                type="button"
                onClick={handleFocusMrca}
                className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-[var(--border-color)] bg-[var(--bg-panel)] px-2 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:border-[#D97706]"
              >
                <Focus className="h-3 w-3 text-[#D97706] dark:text-[#F59E0B]" />
                <span className="hidden sm:inline">
                  {t('Focus ancestor', 'Enfocar ancestro', 'Фокус на предке')}
                </span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setCompareNodeId(null)}
              aria-label={t('Close comparison', 'Cerrar comparación', 'Закрыть сравнение')}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-panel)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      );
    }

    if (crossFamilyComparison) {
      return (
        <div
          role="region"
          aria-label={t(
            'Cross-family comparison',
            'Comparación entre familias independientes',
            'Сравнение независимых семей',
          )}
          className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-color)] bg-[var(--bg-subtle)]/80 px-3 py-2 text-xs sm:px-4"
        >
          <p className="min-w-0 text-[var(--text-secondary)]">
            <strong className="font-medium text-[var(--text-primary)]">
              {t(
                'No proven genealogical relationship in Glottolog 5.4:',
                'Sin parentesco genealógico probado en Glottolog 5.4:',
                'В Glottolog 5.4 нет доказанного родства:',
              )}
            </strong>{' '}
            {getDisplayName(crossFamilyComparison.nodeA, lang)} (
            {getDisplayName(crossFamilyComparison.familyA, lang)}){' '}
            {t('and', 'y', 'и')} {getDisplayName(crossFamilyComparison.nodeB, lang)} (
            {getDisplayName(crossFamilyComparison.familyB, lang)}){' '}
            {t(
              'belong to independent families.',
              'pertenecen a familias independientes.',
              'относятся к независимым семьям.',
            )}
          </p>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                openFamily(
                  crossFamilyComparison.familyB.id,
                  activeView === 'organic' || activeView === 'radial' || activeView === 'cladogram' ? activeView : 'tree3d',
                  { nodeId: crossFamilyComparison.nodeB.id, focusCamera: true },
                )
              }
              className="inline-flex h-6 cursor-pointer items-center gap-1 rounded-md border border-[var(--accent-secondary)]/45 bg-[var(--bg-panel)] px-2 text-[11px] font-medium text-[var(--accent-secondary)] hover:bg-[var(--accent-secondary)] hover:text-white"
            >
              <span>
                {t('Open', 'Abrir', 'Открыть')} {getDisplayName(crossFamilyComparison.nodeB, lang)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setCrossFamilyComparison(null)}
              aria-label={t('Dismiss notice', 'Cerrar aviso', 'Закрыть уведомление')}
              className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded-md text-[var(--text-muted)] hover:bg-[var(--bg-panel)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      );
    }

    return null;
  };

  const renderDiscoveryBanner = () => {
    if (!activeDiscovery) return null;
    const dotColor = activeCladeColor ?? 'var(--accent-lineage)';
    return (
      <div
        role="region"
        aria-label={t('Language discovery', 'Descubrimiento lingüístico', 'Открытие дня')}
        className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-color)] px-3 py-2 text-xs sm:px-4"
        style={{
          background: isDark
            ? 'linear-gradient(90deg, rgba(240,138,108,0.12), rgba(21,26,34,0.94) 55%)'
            : 'linear-gradient(90deg, rgba(192,74,46,0.08), rgba(255,253,248,0.96) 55%)',
        }}
      >
        <div className="flex min-w-0 flex-1 items-start gap-2.5 sm:items-center">
          <span
            className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full ring-2 sm:mt-0"
            style={{
              backgroundColor: dotColor,
              boxShadow: `0 0 10px ${dotColor}`,
            }}
            aria-hidden="true"
          />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
              <strong className="font-serif-editorial text-sm font-semibold text-[var(--text-primary)]">
                {activeDiscovery.title[lang]}
              </strong>
              <span className="font-mono-code text-[10px] text-[var(--text-muted)]">
                {activeDiscovery.region[lang]}
              </span>
            </div>
            <p className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-[var(--text-secondary)] sm:line-clamp-1">
              {activeDiscovery.fact[lang]}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {(fullLineagePath.length >= 2 || isAnimatingLineage) && (
            <button
              type="button"
              onClick={handlePlayLineage}
              className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-[var(--border-color)] bg-[var(--bg-panel)] px-2.5 text-[11px] font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-secondary)] hover:text-[var(--accent-secondary)]"
            >
              {isAnimatingLineage ? (
                <>
                  <Square className="h-2.5 w-2.5 fill-current" />
                  <span>{t('Stop', 'Detener', 'Стоп')}</span>
                </>
              ) : (
                <>
                  <Play className="h-3 w-3" />
                  <span>{t('Watch grow', 'Ver crecer', 'Показать рост')}</span>
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={handleSurpriseMe}
            className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full bg-[var(--accent-lineage)] px-2.5 text-[11px] font-medium text-white transition-opacity hover:opacity-90"
          >
            <Compass className="h-3 w-3" />
            <span>{t('Next', 'Otra', 'Ещё')}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveDiscovery(null)}
            aria-label={t('Dismiss discovery', 'Cerrar descubrimiento', 'Закрыть карточку')}
            className="inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-panel)] hover:text-[var(--text-primary)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    );
  };

  const renderTreeWorkspace = () => {
    if (treeError) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <p className="font-serif-editorial text-xl text-[var(--text-primary)]">
            {t('Could not open this tree', 'No se pudo abrir este árbol', 'Не удалось открыть дерево')}
          </p>
          <p className="max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
            {treeError}
          </p>
          <div className="mt-1 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTreeRetry((n) => n + 1)}
              className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md bg-[var(--text-primary)] px-3.5 text-xs font-medium text-[var(--bg-canvas)] transition-opacity hover:opacity-90"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('Retry', 'Reintentar', 'Повторить')}</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveView('panorama')}
              className="inline-flex h-8 cursor-pointer items-center rounded-md border border-[var(--border-color)] bg-[var(--bg-panel)] px-3.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
            >
              {t('Back to Home', 'Volver a Panorámica', 'К обзору')}
            </button>
          </div>
        </div>
      );
    }

    if (treeLoading || !activeTreeRoot || !filteredFullTree || !selectedNode) {
      return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 text-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-lineage)]" />
          <p className="font-serif-editorial text-lg text-[var(--text-primary)]">
            {t('Loading phylogenetic taxonomy…', 'Cargando taxonomía filogenética…', 'Загрузка филогенетического дерева…')}
          </p>
          <p className="text-xs text-[var(--text-muted)]">
            {t(
              'Preparing branches and lineages from Glottolog 5.4',
              'Preparando ramas y relaciones de Glottolog 5.4',
              'Подготовка ветвей и связей из Glottolog 5.4',
            )}
          </p>
        </div>
      );
    }

    const totalFamilyLanguages =
      activeRootSummary?.languageCount ?? filteredFullTree.lc;
    const familyRootKind = activeRootSummary?.kind ?? 'family';
    const selectedHasChildren = Boolean(selectedNode.ch && selectedNode.ch.length > 0);
    const selectedIsExpanded = expandedIds.has(selectedNode.id);
    const canPlayLineage = fullLineagePath.length >= 2 || isAnimatingLineage;

    const treeProps = {
      root: activeTreeRoot,
      familyRootId: filteredFullTree.id,
      familyName: getDisplayName(filteredFullTree, lang),
      selectedNodeId: selectedNode.id,
      highlightedPathIds,
      expandedIds,
      showDialects,
      showSpecial,
      focusVersion,
      fitVersion,
      comparison,
      filterMatchIds,
      onSelectNode: handleSelectNode,
      onToggleExpand: handleToggleExpand,
      onExpandOneLevel: handleExpandOneLevel,
      onExpandAll: handleExpandAll,
      onCollapseAll: handleCollapseAll,
      onFocusSubtree: handleFocusSubtree,
      onCopyShareLink: handleCopyShareLink,
      onExportNewick: handleExportNewick,
      onToggleDialects: handleToggleDialects,
      onToggleSpecial: handleToggleSpecial,
      onPlayLineage: canPlayLineage ? handlePlayLineage : undefined,
      isAnimatingLineage,
      onSelectNodeById: handleSelectNodeById,
      activeCladeColor,
      fullFamilyRoot: filteredFullTree,
      selectedNode,
      onNotify: pushToast,
      totalFamilyLanguages,
      isDark,
    };

    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[var(--bg-canvas)]">
        <LineageBreadcrumbs
          roots={overview?.roots ?? []}
          familyRootId={filteredFullTree.id}
          familyRootName={getDisplayName(filteredFullTree, lang)}
          focusedSubtreeNode={focusedSubtreeNode}
          lineagePath={fullLineagePath}
          selectedNodeId={selectedNode.id}
          showSpecial={showSpecial}
          inspectorOpen={inspectorOpen}
          isDark={isDark}
          filterQuery={treeFilterQuery}
          filterAes={treeAesFilter}
          filterMatchCount={filterMatches.length}
          onFilterQueryChange={setTreeFilterQuery}
          onFilterAesChange={setTreeAesFilter}
          onClearFilter={() => {
            setTreeFilterQuery('');
            setTreeAesFilter('all');
          }}
          onSelectFamily={handleSelectFamilyFromDropdown}
          onSelectCrumb={handleSelectCrumb}
          onClearFocus={handleClearFocus}
          onToggleInspector={() => setInspectorOpen((prev) => !prev)}
        />

        {renderDiscoveryBanner()}
        {renderComparisonBanner()}

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          <div className="relative min-w-0 flex-1 overflow-hidden">
            <ErrorBoundary
              key={activeView}
              onSwitchTo2D={activeView === 'tree3d' ? () => handleSelectView('organic') : undefined}
            >
              {activeView === 'tree3d' ? (
                <Suspense
                  fallback={
                    <div className="flex h-full w-full flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)] px-6 text-center">
                      <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-lineage)]" />
                      <p className="font-serif-editorial text-lg text-[var(--text-primary)]">
                        {t('Preparing 3D Living Canopy…', 'Preparando árbol 3D vivo…', 'Подготовка 3D-древа…')}
                      </p>
                    </div>
                  }
                >
                  <Tree3DView
                    {...treeProps}
                    onSwitchTo2D={() => handleSelectView('organic')}
                  />
                </Suspense>
              ) : activeView === 'organic' ? (
                <OrganicTreeView {...treeProps} />
              ) : activeView === 'cladogram' ? (
                <CladogramView {...treeProps} />
              ) : (
                <RadialTreeView {...treeProps} />
              )}
            </ErrorBoundary>

            {lineageTour && lineageStory.length > 0 && (
              <div className="pointer-events-none absolute inset-x-3 top-3 z-30 flex justify-center">
                <LineageTourCard
                  stops={lineageStory}
                  index={lineageTour.index}
                  isPlaying={lineageTour.playing}
                  durationMs={stopDurationMs}
                  accentColor={activeCladeColor ?? 'var(--accent-lineage)'}
                  onGoTo={(index) => travelToStop(lineageTour, index, false)}
                  onTogglePlay={() => {
                    if (lineageTour.index >= lineageTour.stops.length - 1) travelToStop(lineageTour, 0, true);
                    else setLineageTour({ ...lineageTour, playing: !lineageTour.playing, travelMs: 0 });
                  }}
                  onClose={endLineageTour}
                />
              </div>
            )}

            {/* Mobile floating pill for selected node (< lg when Inspector is closed) */}
            {!inspectorOpen && !lineageTour && (
              <div className="pointer-events-none fixed inset-x-3 bottom-[5rem] z-20 flex justify-center lg:hidden">
                <div
                  className="pointer-events-auto flex max-w-full items-center gap-1.5 rounded-full border border-[var(--border-color)] py-1.5 pr-1.5 pl-3 shadow-lg backdrop-blur-md"
                  style={{
                    backgroundColor: 'color-mix(in srgb, var(--bg-panel) 94%, transparent)',
                  }}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      backgroundColor: activeCladeColor ?? getNodeColor(selectedNode, 'level', isDark),
                    }}
                    aria-hidden="true"
                  />
                  <span className="max-w-[132px] truncate text-xs font-medium text-[var(--text-primary)] sm:max-w-[220px]">
                    {getDisplayName(selectedNode, lang)}
                  </span>
                  <span className="font-mono-code shrink-0 text-[10px] text-[var(--text-muted)] uppercase">
                    {selectedNode.iso ?? selectedNode.id}
                  </span>
                  {canPlayLineage && (
                    <button
                      type="button"
                      onClick={handlePlayLineage}
                      aria-label={
                        isAnimatingLineage
                          ? t('Stop replay', 'Detener recorrido', 'Остановить повтор')
                          : t('Watch lineage grow', 'Ver crecer linaje', 'Показать рост ветви')
                      }
                      className={`inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-color)] ${
                        isAnimatingLineage
                          ? 'bg-[var(--accent-lineage)]/15 text-[var(--accent-lineage)]'
                          : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {isAnimatingLineage ? (
                        <Square className="h-3 w-3 fill-current" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                  {selectedHasChildren && (
                    <button
                      type="button"
                      onClick={() => handleToggleExpand(selectedNode.id)}
                      aria-label={
                        selectedIsExpanded
                          ? t('Fold branch', 'Recoger rama', 'Свернуть ветвь')
                          : t('Open branch', 'Abrir rama', 'Раскрыть ветвь')
                      }
                      className="inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]"
                    >
                      {selectedIsExpanded ? (
                        <FoldVertical className="h-3.5 w-3.5" />
                      ) : (
                        <UnfoldVertical className="h-3.5 w-3.5" />
                      )}
                    </button>
                  )}
                  <button
                    id={OPEN_DETAILS_ID}
                    type="button"
                    onClick={() => setInspectorOpen(true)}
                    className="inline-flex h-7 shrink-0 cursor-pointer items-center gap-0.5 rounded-full bg-[var(--text-primary)] px-2.5 text-[11px] font-medium text-[var(--bg-canvas)]"
                  >
                    <span>{t('Details', 'Ver ficha', 'Сводка')}</span>
                    <ChevronRight className="h-3 w-3" />
                  </button>
                </div>
              </div>
            )}
          </div>

          <InspectorPanel
            isOpen={inspectorOpen}
            node={selectedNode}
            familyRoot={filteredFullTree}
            familyRootId={filteredFullTree.id}
            familyRootKind={familyRootKind}
            activeTreeRootId={activeTreeRoot.id}
            lineagePath={fullLineagePath}
            isExpanded={expandedIds.has(selectedNode.id)}
            isDark={isDark}
            accentColor={activeCladeColor}
            isAnimatingLineage={isAnimatingLineage}
            onClose={() => setInspectorOpen(false)}
            onSelectNode={handleSelectCrumb}
            onToggleExpand={handleToggleExpand}
            onFocusSubtree={handleFocusSubtree}
            onStartCompare={handleStartCompare}
            onPlayLineage={canPlayLineage ? handlePlayLineage : undefined}
          />
        </div>
      </div>
    );
  };

  return (
    <div
      className={`flex flex-col bg-[var(--bg-canvas)] text-[var(--text-primary)] ${
        activeView === 'panorama' ? 'min-h-screen overflow-x-clip' : 'h-dvh overflow-hidden'
      }`}
    >
      <HeaderBar
        activeView={activeView}
        showDialects={showDialects}
        showSpecial={showSpecial}
        isDark={isDark}
        onSelectView={handleSelectView}
        onOpenSearch={openNavigateSearch}
        onSurpriseMe={handleSurpriseMe}
        onToggleDialects={handleToggleDialects}
        onToggleSpecial={handleToggleSpecial}
        onToggleTheme={handleToggleTheme}
      />

      <main className="flex min-h-0 flex-1 flex-col">
        {overviewError ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-24 text-center">
            <h1 className="font-serif-editorial text-2xl font-medium text-[var(--text-primary)]">
              {t(
                'Could not start the Language Atlas',
                'No se pudo iniciar el Atlas Filogenético',
                'Не удалось запустить атлас языков',
              )}
            </h1>
            <p className="max-w-md text-sm text-[var(--text-secondary)]">
              {overviewError}
            </p>
            <button
              type="button"
              onClick={() => setOverviewRetry((n) => n + 1)}
              className="mt-2 inline-flex h-9 cursor-pointer items-center gap-2 rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-canvas)] transition-opacity hover:opacity-90"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>{t('Retry', 'Reintentar', 'Повторить')}</span>
            </button>
          </div>
        ) : overviewLoading || !overview ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 py-24 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-[var(--accent-lineage)]" />
            <p className="font-serif-editorial text-xl text-[var(--text-primary)]">
              {t('Opening Language Atlas…', 'Abriendo Atlas Filogenético…', 'Открытие атласа языков…')}
            </p>
            <p className="text-xs text-[var(--text-muted)]">
              {t(
                'Loading families and languages from Glottolog 5.4',
                'Cargando catálogo de familias y lenguas de Glottolog 5.4',
                'Загрузка каталога семей и языков Glottolog 5.4',
              )}
            </p>
          </div>
        ) : activeView === 'panorama' ? (
          <PanoramaView
            overview={overview}
            showDialects={showDialects}
            showSpecial={showSpecial}
            isDark={isDark}
            onOpenFamily={openFamily}
            onOpenSearch={openNavigateSearch}
            onSurpriseMe={handleSurpriseMe}
            onStartJourney={handleStartJourney}
          />
        ) : (
          renderTreeWorkspace()
        )}
      </main>

      {/* Global search / comparison palette (⌘K / Ctrl+K or '/') */}
      <GlobalSearch
        isOpen={searchOpen}
        mode={searchMode}
        compareSourceName={compareSourceNode ? getDisplayName(compareSourceNode, lang) : null}
        showDialects={showDialects}
        showSpecial={showSpecial}
        isDark={isDark}
        onClose={() => {
          setSearchOpen(false);
          setSearchMode('navigate');
          setCompareSourceNode(null);
        }}
        onSelectResult={handleSelectSearchResult}
        onEnableDialects={handleEnableDialects}
        onEnableSpecial={handleEnableSpecial}
      />

      {/* Editorial toast notifications */}
      {toasts.length > 0 && (
        <div
          aria-live="polite"
          className="pointer-events-none fixed top-[4.4rem] right-4 z-[60] flex max-w-sm flex-col gap-2"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto flex items-start gap-2.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-panel)]/95 px-3.5 py-2.5 text-xs leading-snug text-[var(--text-primary)] shadow-lg backdrop-blur-md"
            >
              {toast.tone === 'success' ? (
                <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />
              ) : (
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-lineage)]" />
              )}
              <span className="flex-1">{toast.text}</span>
              <button
                type="button"
                onClick={() => dismissToast(toast.id)}
                aria-label={t('Dismiss notice', 'Cerrar aviso', 'Закрыть уведомление')}
                className="-mr-1 cursor-pointer rounded p-0.5 text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <X className="h-3 w-3" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default App;
