import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  cluster,
  hierarchy,
  tree,
  type HierarchyPointLink,
  type HierarchyPointNode,
} from 'd3-hierarchy';
import { select } from 'd3-selection';
import { linkHorizontal } from 'd3-shape';
import 'd3-transition';
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { Focus, Info } from 'lucide-react';
import { exportTreePng, exportTreeSvg } from '../../lib/exportUtils';
import { pluralRu, useLang } from '../../lib/i18n';
import {
  computeCladeColorMap,
  formatCategoryLabel,
  formatLevelLabel,
  formatSpeakerCompact,
  getAesMeta,
  getMacroareaName,
  getNodeColor,
} from '../../lib/theme';
import { getDisplayName, getShortName } from '../../lib/names';
import { collectGeoPoints } from '../../lib/treeUtils';
import type {
  BranchStyle,
  CladogramLayoutMode,
  ColorMode,
  TreeCanvasProps,
  TreeNode,
} from '../../types/glottolog';
import { WorldMiniMap } from '../WorldMiniMap';
import { TreeToolbar } from './TreeToolbar';

function getLinkStrokeWidth(
  target: TreeNode,
  isHighlighted: boolean,
  proportional: boolean,
): number {
  if (!proportional) {
    return isHighlighted ? 2.6 : 1.35;
  }
  const base = 1.15 + Math.min(3.1, Math.log10(Math.max(1, target.lc)) * 1.15);
  return isHighlighted ? Math.max(2.6, base + 0.75) : base;
}

function truncateLabel(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

function estimateTextWidth(text: string, fontSize: number): number {
  let units = 0;
  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if ('mwMW@QGOC%'.includes(ch)) {
      units += 0.86;
    } else if ('ABCDEFHJKLMNPQRSTUVXYZ'.includes(ch)) {
      units += 0.68;
    } else if ('ilIjtfr1.,;:\'"|!()[] '.includes(ch)) {
      units += 0.34;
    } else if ('023456789+·-–'.includes(ch)) {
      units += 0.58;
    } else {
      units += 0.54;
    }
  }
  return Math.ceil(units * fontSize);
}

function formatCollapsedBadge(
  node: TreeNode,
  showDialects: boolean,
  fmt: (n: number) => string,
): string {
  const childCount = node.ch?.length ?? 0;
  if (node.l === 'l') {
    const dialects = node.dc > 0 ? node.dc : childCount;
    return `+${fmt(dialects)}d`;
  }
  if (node.lc > 0) {
    const base = `+${fmt(node.lc)}`;
    if (showDialects && node.dc > 0) {
      return `${base} · ${fmt(node.dc)}d`;
    }
    return base;
  }
  if (showDialects && node.dc > 0) {
    return `+${fmt(node.dc)}d`;
  }
  return `+${fmt(childCount)}`;
}

function buildOrthogonalPath(sy: number, sx: number, ty: number, tx: number): string {
  const midY = (sy + ty) / 2;
  const dy = tx - sx;
  const absDy = Math.abs(dy);
  const r = Math.min(6, absDy / 2, Math.abs(midY - sy), Math.abs(ty - midY));
  if (r < 1) {
    return `M${sy},${sx}H${midY}V${tx}H${ty}`;
  }
  const sign = dy > 0 ? 1 : -1;
  return `M${sy},${sx}H${midY - r}Q${midY},${sx} ${midY},${sx + sign * r}V${tx - sign * r}Q${midY},${tx} ${midY + r},${tx}H${ty}`;
}

interface TooltipState {
  node: TreeNode;
  depth: number;
  x: number;
  y: number;
}

export function CladogramView({
  root,
  familyRootId,
  familyName,
  selectedNodeId,
  highlightedPathIds,
  expandedIds,
  showDialects,
  focusVersion,
  fitVersion,
  comparison = null,
  filterMatchIds = null,
  onSelectNode,
  onToggleExpand,
  onExpandOneLevel,
  onExpandAll,
  onCollapseAll,
  onFocusSubtree,
  onCopyShareLink,
  onExportNewick,
  onNotify,
  totalFamilyLanguages,
  isDark,
  fullFamilyRoot,
  selectedNode,
  showSpecial,
  onToggleDialects,
  onToggleSpecial,
  onPlayLineage,
  isAnimatingLineage = false,
  onSelectNodeById,
}: TreeCanvasProps) {
  const { lang, t, formatNumber } = useLang();
  const nameOf = useCallback((node: TreeNode) => getShortName(node, lang), [lang]);
  const rootName = nameOf(root);
  const [colorMode, setColorMode] = useState<ColorMode>('branch');
  const [branchStyle, setBranchStyle] = useState<BranchStyle>('curved');
  const [cladogramLayout, setCladogramLayout] = useState<CladogramLayoutMode>('cluster');
  const [proportionalBranches, setProportionalBranches] = useState(true);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [pulseNodeId, setPulseNodeId] = useState<string | null>(null);
  const [mobileMapOpen, setMobileMapOpen] = useState(false);
  const [desktopMapOpen, setDesktopMapOpen] = useState(false);
  const [size, setSize] = useState({ width: 0, height: 0 });

  const containerRef = useRef<HTMLDivElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const zoomLayerRef = useRef<SVGGElement>(null);
  const zoomBehaviorRef = useRef<ZoomBehavior<SVGSVGElement, unknown> | null>(null);
  const currentTransformRef = useRef<ZoomTransform>(zoomIdentity);
  const sizeRef = useRef(size);
  const hasInitialFitRef = useRef(false);
  const lastRootIdRef = useRef<string | null>(null);
  const lastFitVersionRef = useRef(fitVersion);
  const lastFocusVersionRef = useRef(focusVersion);
  const pulseTimeoutRef = useRef<number | null>(null);
  const prevVisibleIdsRef = useRef<Set<string>>(new Set());

  sizeRef.current = size;

  const isSingleLeafRoot = !root.ch || root.ch.length === 0;
  const cladeColorMap = useMemo(() => computeCladeColorMap(root, isDark), [root, isDark]);
  const geoSourceRoot = fullFamilyRoot ?? root;
  const activeGeoRoot = selectedNode ?? root;
  const familyGeoPoints = useMemo(
    () => collectGeoPoints(geoSourceRoot, 260, selectedNodeId),
    [geoSourceRoot, selectedNodeId],
  );
  const selectedGeoPoints = useMemo(
    () => collectGeoPoints(activeGeoRoot, 120, selectedNodeId),
    [activeGeoRoot, selectedNodeId],
  );
  const activeAccentColor = useMemo(
    () => getNodeColor(selectedNode ?? root, colorMode, isDark, cladeColorMap),
    [selectedNode, root, colorMode, isDark, cladeColorMap],
  );

  // Observe container size for responsive camera math.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateSize = (w: number, h: number) => {
      const nextW = Math.round(w);
      const nextH = Math.round(h);
      if (nextW <= 0 || nextH <= 0) return;
      setSize((prev) =>
        prev.width === nextW && prev.height === nextH ? prev : { width: nextW, height: nextH },
      );
    };

    const rect = el.getBoundingClientRect();
    updateSize(rect.width, rect.height);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateSize(entry.contentRect.width, entry.contentRect.height);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  // Build pure D3 hierarchy and layout coordinates.
  const layout = useMemo(() => {
    const rootHierarchy = hierarchy<TreeNode>(root, (d) =>
      d.ch && d.ch.length > 0 && expandedIds.has(d.id) ? d.ch : undefined,
    );

    const rawNodes = rootHierarchy.descendants();
    const visibleCount = rawNodes.length;
    let maxDepth = 0;
    let visibleLanguageCount = 0;
    let canExpandMore = false;
    let canCollapse = false;

    for (const node of rawNodes) {
      if (node.depth > maxDepth) maxDepth = node.depth;
      if (node.data.l === 'l') visibleLanguageCount += 1;
      const hasChildren = Boolean(node.data.ch && node.data.ch.length > 0);
      if (hasChildren) {
        if (expandedIds.has(node.data.id)) {
          canCollapse = true;
        } else {
          canExpandMore = true;
        }
      }
    }

    const dx = visibleCount > 200 ? 24 : 28;
    const dy =
      maxDepth <= 3 ? 235 : maxDepth === 4 ? 220 : maxDepth === 5 ? 210 : maxDepth === 6 ? 200 : 195;

    const layoutBuilder =
      cladogramLayout === 'cluster'
        ? cluster<TreeNode>().nodeSize([dx, dy])
        : tree<TreeNode>().nodeSize([dx, dy]);
    const laidOutRoot = layoutBuilder(rootHierarchy);
    const nodes = laidOutRoot.descendants();
    const links = laidOutRoot.links();

    const nodeById = new Map<string, HierarchyPointNode<TreeNode>>();
    let minX = Infinity;
    let maxX = -Infinity;
    let minY = Infinity;
    let maxY = -Infinity;

    for (const n of nodes) {
      nodeById.set(n.data.id, n);
      if (n.x < minX) minX = n.x;
      if (n.x > maxX) maxX = n.x;
      if (n.y < minY) minY = n.y;
      if (n.y > maxY) maxY = n.y;
    }

    if (!Number.isFinite(minX)) {
      minX = 0;
      maxX = 0;
      minY = 0;
      maxY = 0;
    }

    return {
      nodes,
      links,
      nodeById,
      bounds: { minX, maxX, minY, maxY },
      visibleCount,
      visibleLanguageCount,
      canExpandMore,
      canCollapse,
      maxDepth,
    };
  }, [root, expandedIds, cladogramLayout]);

  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const newlyAddedIds = useMemo(() => {
    const added = new Set<string>();
    const prev = prevVisibleIdsRef.current;
    if (prev.size > 0) {
      for (const n of layout.nodes) {
        if (!prev.has(n.data.id)) added.add(n.data.id);
      }
    }
    return added;
  }, [layout.nodes]);

  useEffect(() => {
    const next = new Set<string>();
    for (const n of layout.nodes) next.add(n.data.id);
    prevVisibleIdsRef.current = next;
  }, [layout.nodes]);

  useEffect(() => {
    prevVisibleIdsRef.current = new Set();
  }, [root.id]);

  const curvedLinkGenerator = useMemo(
    () =>
      linkHorizontal<HierarchyPointLink<TreeNode>, HierarchyPointNode<TreeNode>>()
        .x((d) => d.y)
        .y((d) => d.x),
    [],
  );

  // Combine selected lineage with hovered node's ancestors.
  const hoveredAncestorIds = useMemo(() => {
    const ids = new Set<string>();
    if (!hoveredNodeId) return ids;
    const hoveredNode = layout.nodeById.get(hoveredNodeId);
    if (!hoveredNode) return ids;
    for (const ancestor of hoveredNode.ancestors()) {
      ids.add(ancestor.data.id);
    }
    return ids;
  }, [hoveredNodeId, layout.nodeById]);

  const activeLineageIds = useMemo(() => {
    if (hoveredAncestorIds.size === 0) return highlightedPathIds;
    if (highlightedPathIds.size === 0) return hoveredAncestorIds;
    const combined = new Set<string>(highlightedPathIds);
    for (const id of hoveredAncestorIds) {
      combined.add(id);
    }
    return combined;
  }, [highlightedPathIds, hoveredAncestorIds]);

  const hasActiveFilter = Boolean(filterMatchIds && filterMatchIds.size > 0);
  const hasActiveHighlight =
    Boolean(comparison) ||
    hasActiveFilter ||
    hoveredNodeId !== null ||
    highlightedPathIds.size > 1 ||
    (selectedNodeId !== null && selectedNodeId !== root.id);

  // Split links so highlighted/comparison paths always render cleanly on top.
  const { dimLinks, branchALinks, branchBLinks } = useMemo(() => {
    const dim: HierarchyPointLink<TreeNode>[] = [];
    const branchA: HierarchyPointLink<TreeNode>[] = [];
    const branchB: HierarchyPointLink<TreeNode>[] = [];

    for (const link of layout.links) {
      const sId = link.source.data.id;
      const tId = link.target.data.id;

      if (comparison) {
        const inCommon =
          comparison.commonPrefixIds.has(sId) && comparison.commonPrefixIds.has(tId);
        const inA =
          comparison.branchAIds.has(sId) && comparison.branchAIds.has(tId);
        const inB =
          comparison.branchBIds.has(sId) && comparison.branchBIds.has(tId);

        if (inCommon || inA) {
          branchA.push(link);
        } else if (inB) {
          branchB.push(link);
        } else if (
          hoveredAncestorIds.size > 1 &&
          hoveredAncestorIds.has(sId) &&
          hoveredAncestorIds.has(tId)
        ) {
          branchA.push(link);
        } else {
          dim.push(link);
        }
        continue;
      }

      const inSelectedPath =
        highlightedPathIds.size > 1 &&
        highlightedPathIds.has(sId) &&
        highlightedPathIds.has(tId);
      const inHoverPath =
        hoveredAncestorIds.size > 1 &&
        hoveredAncestorIds.has(sId) &&
        hoveredAncestorIds.has(tId);

      if (inSelectedPath || inHoverPath) {
        branchA.push(link);
      } else {
        dim.push(link);
      }
    }

    return { dimLinks: dim, branchALinks: branchA, branchBLinks: branchB };
  }, [layout.links, comparison, highlightedPathIds, hoveredAncestorIds]);

  // Attach d3-zoom once to SVG (updates <g transform> directly at 60 FPS).
  useEffect(() => {
    const svgEl = svgRef.current;
    const zoomLayerEl = zoomLayerRef.current;
    if (!svgEl || !zoomLayerEl || isSingleLeafRoot) {
      zoomBehaviorRef.current = null;
      return;
    }

    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.05, 4.5])
      .filter((event: Event) => {
        if (event.type === 'dblclick') return false;
        if (
          event instanceof MouseEvent &&
          event.type === 'mousedown' &&
          event.button !== 0
        ) {
          return false;
        }
        return true;
      })
      .on('zoom', (event) => {
        currentTransformRef.current = event.transform;
        select(zoomLayerEl).attr('transform', event.transform.toString());
      });

    zoomBehaviorRef.current = behavior;
    const svgSelection = select(svgEl);
    svgSelection.call(behavior).on('dblclick.zoom', null);
    svgSelection.call(behavior.transform, currentTransformRef.current);

    return () => {
      svgSelection.on('.zoom', null);
      zoomBehaviorRef.current = null;
    };
  }, [isSingleLeafRoot]);

  const applyTransform = useCallback((transform: ZoomTransform, duration = 0) => {
    const svgEl = svgRef.current;
    const behavior = zoomBehaviorRef.current;
    if (!svgEl || !behavior) return;
    const svgSelection = select(svgEl);
    if (duration > 0) {
      svgSelection.transition().duration(duration).call(behavior.transform, transform);
    } else {
      svgSelection.interrupt().call(behavior.transform, transform);
    }
  }, []);

  const fitToView = useCallback(
    (animate = true) => {
      const { width, height } = sizeRef.current;
      if (width <= 0 || height <= 0) return;

      const { bounds, visibleCount } = layoutRef.current;
      const bottomInset = width < 768 ? 110 : 84;
      const topInset = 32;
      const usableW = Math.max(120, width - 40);
      const usableH = Math.max(120, height - topInset - bottomInset);

      if (visibleCount <= 1) {
        const t = zoomIdentity.translate(width / 2 - 40, topInset + usableH / 2).scale(1);
        applyTransform(t, animate ? 380 : 0);
        return;
      }

      const rootLabelPad = Math.min(220, Math.max(125, estimateTextWidth(rootName, 14) + 38));
      const rightLabelPad = 270;
      const verticalPad = 48;

      const contentMinY = bounds.minY - rootLabelPad;
      const contentMaxY = bounds.maxY + rightLabelPad;
      const contentMinX = bounds.minX - verticalPad;
      const contentMaxX = bounds.maxX + verticalPad;

      const contentW = Math.max(180, contentMaxY - contentMinY);
      const contentH = Math.max(120, contentMaxX - contentMinX);

      const scale = Math.max(
        0.08,
        Math.min(1.08, Math.min(usableW / contentW, usableH / contentH)),
      );

      const contentMidY = (contentMinY + contentMaxY) / 2;
      const contentMidX = (contentMinX + contentMaxX) / 2;

      const tx = width / 2 - contentMidY * scale;
      const ty = topInset + usableH / 2 - contentMidX * scale;

      applyTransform(zoomIdentity.translate(tx, ty).scale(scale), animate ? 420 : 0);
    },
    [applyTransform, rootName],
  );

  const focusNodeById = useCallback(
    (nodeId: string, animate = true, triggerPulse = true) => {
      const { width, height } = sizeRef.current;
      if (width <= 0 || height <= 0) return false;

      const target = layoutRef.current.nodeById.get(nodeId);
      if (!target) return false;

      const bottomInset = width < 640 ? 112 : 76;
      const currentScale = currentTransformRef.current.k;
      const targetScale = Math.min(1.8, Math.max(currentScale, 0.95));

      const hasVisibleChildren = Boolean(target.children && target.children.length > 0);
      const labelBias = hasVisibleChildren ? -28 : 42;

      const tx = width / 2 - (target.y + labelBias) * targetScale;
      const ty = (height - bottomInset * 0.55) / 2 - target.x * targetScale;

      applyTransform(zoomIdentity.translate(tx, ty).scale(targetScale), animate ? 500 : 0);

      if (triggerPulse) {
        setPulseNodeId(nodeId);
        if (pulseTimeoutRef.current !== null) {
          window.clearTimeout(pulseTimeoutRef.current);
        }
        pulseTimeoutRef.current = window.setTimeout(() => {
          setPulseNodeId(null);
          pulseTimeoutRef.current = null;
        }, 2800);
      }

      return true;
    },
    [applyTransform],
  );

  useEffect(() => {
    return () => {
      if (pulseTimeoutRef.current !== null) {
        window.clearTimeout(pulseTimeoutRef.current);
      }
    };
  }, []);

  // Coordinate camera transitions for initial mount, root switch, fitVersion, and focusVersion.
  useEffect(() => {
    if (isSingleLeafRoot) {
      hasInitialFitRef.current = false;
      return;
    }
    if (size.width <= 0 || size.height <= 0 || !zoomBehaviorRef.current) {
      return;
    }

    const rootChanged = lastRootIdRef.current !== root.id;
    const fitChanged = lastFitVersionRef.current !== fitVersion;
    const focusChanged = lastFocusVersionRef.current !== focusVersion;

    if (!hasInitialFitRef.current) {
      hasInitialFitRef.current = true;
      lastRootIdRef.current = root.id;
      lastFitVersionRef.current = fitVersion;
      lastFocusVersionRef.current = focusVersion;
      if (focusVersion > 0 && selectedNodeId && focusNodeById(selectedNodeId, false, true)) {
        return;
      }
      fitToView(false);
      return;
    }

    if (focusChanged && focusVersion > 0 && selectedNodeId) {
      lastFocusVersionRef.current = focusVersion;
      lastRootIdRef.current = root.id;
      lastFitVersionRef.current = fitVersion;
      if (focusNodeById(selectedNodeId, true, true)) {
        return;
      }
      fitToView(!rootChanged);
      return;
    }

    if (fitChanged) {
      lastFitVersionRef.current = fitVersion;
      lastRootIdRef.current = root.id;
      fitToView(true);
      return;
    }

    if (rootChanged) {
      lastRootIdRef.current = root.id;
      fitToView(false);
    }
  }, [
    isSingleLeafRoot,
    size.width,
    size.height,
    root.id,
    fitVersion,
    focusVersion,
    selectedNodeId,
    fitToView,
    focusNodeById,
  ]);

  // Clear hover state if hovered node disappears after collapsing or filtering.
  useEffect(() => {
    if (hoveredNodeId && !layout.nodeById.has(hoveredNodeId)) {
      setHoveredNodeId(null);
      setTooltip(null);
    }
  }, [hoveredNodeId, layout.nodeById]);

  const handleZoomBy = useCallback((factor: number) => {
    const svgEl = svgRef.current;
    const behavior = zoomBehaviorRef.current;
    if (!svgEl || !behavior) return;
    select(svgEl).transition().duration(220).call(behavior.scaleBy, factor);
  }, []);

  const handleFocusSelected = useCallback(() => {
    if (!selectedNodeId) return;
    focusNodeById(selectedNodeId, true, true);
  }, [selectedNodeId, focusNodeById]);

  const handleNodeMouseEnter = useCallback(
    (event: React.MouseEvent<SVGGElement>, node: HierarchyPointNode<TreeNode>) => {
      setHoveredNodeId(node.data.id);
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      setTooltip({
        node: node.data,
        depth: node.depth,
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
      });
    },
    [],
  );

  const handleNodeMouseMove = useCallback((event: React.MouseEvent<SVGGElement>) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    setTooltip((prev) => (prev ? { ...prev, x, y } : prev));
  }, []);

  const handleNodeMouseLeave = useCallback(() => {
    setHoveredNodeId(null);
    setTooltip(null);
  }, []);

  const handleExportSvg = useCallback(() => {
    const svgEl = svgRef.current;
    const zoomLayerEl = zoomLayerRef.current;
    if (!svgEl || !zoomLayerEl) return;
    try {
      const title =
        comparison
          ? `${familyName}: ${nameOf(comparison.nodeA)} ↔ ${nameOf(comparison.nodeB)}`
          : rootName;
      exportTreeSvg(svgEl, zoomLayerEl, `${root.id}-${lang === 'ru' ? 'kladogramma' : lang === 'en' ? 'cladogram' : 'cladograma'}`, title, isDark);
      onNotify?.(t('Vector SVG downloaded', 'SVG vectorial descargado', 'Векторный SVG скачан'), 'success');
    } catch {
      onNotify?.(t('Could not export SVG file', 'No se pudo exportar el archivo SVG', 'Не удалось экспортировать SVG'), 'info');
    }
  }, [comparison, familyName, root.id, rootName, isDark, lang, t, onNotify]);

  const handleExportPng = useCallback(async () => {
    const svgEl = svgRef.current;
    const zoomLayerEl = zoomLayerRef.current;
    if (!svgEl || !zoomLayerEl) return;
    try {
      const title =
        comparison
          ? `${familyName}: ${nameOf(comparison.nodeA)} ↔ ${nameOf(comparison.nodeB)}`
          : rootName;
      await exportTreePng(svgEl, zoomLayerEl, `${root.id}-${lang === 'ru' ? 'kladogramma' : lang === 'en' ? 'cladogram' : 'cladograma'}`, title, isDark);
      onNotify?.(t('HD PNG image downloaded', 'Imagen PNG (HD) descargada', 'Изображение PNG (HD) скачано'), 'success');
    } catch {
      onNotify?.(t('Could not export PNG image', 'No se pudo exportar la imagen PNG', 'Не удалось экспортировать PNG'), 'info');
    }
  }, [comparison, familyName, root.id, rootName, isDark, lang, t, onNotify]);

  const selectedTreeNode = selectedNodeId ? layout.nodeById.get(selectedNodeId)?.data ?? null : null;
  const canFocusSelectedSubtree = Boolean(
    selectedTreeNode &&
      selectedTreeNode.id !== root.id &&
      selectedTreeNode.l === 'f' &&
      selectedTreeNode.ch &&
      selectedTreeNode.ch.length > 0,
  );

  const tooltipLeft = tooltip
    ? tooltip.x + 260 > size.width
      ? Math.max(12, tooltip.x - 248)
      : tooltip.x + 16
    : 0;
  const tooltipTop = tooltip
    ? tooltip.y + 150 > size.height
      ? Math.max(12, tooltip.y - 118)
      : Math.max(12, tooltip.y - 12)
    : 0;

  // Dedicated serene empty/single-node presentation for isolated languages.
  if (isSingleLeafRoot) {
    const nodeColor = getNodeColor(root, colorMode, isDark);
    const aesMeta = getAesMeta(root.aes, isDark, lang);
    const isIsolate = root.id === familyRootId && root.l === 'l';
    const levelLabel = formatLevelLabel(
      root.l,
      root.id === familyRootId,
      isIsolate ? 'isolate' : undefined,
      lang,
    );

    return (
      <div
        ref={containerRef}
        className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[var(--bg-canvas)] px-6 pb-20"
        style={{
          backgroundImage:
            'radial-gradient(color-mix(in srgb, var(--border-color) 70%, transparent) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      >
        <div
          className="flex max-w-md flex-col items-center rounded-2xl border border-[var(--border-color)] px-8 py-9 text-center shadow-sm backdrop-blur-sm"
          style={{
            backgroundColor: 'color-mix(in srgb, var(--bg-panel) 92%, transparent)',
          }}
        >
          <div className="relative mb-5 flex h-20 w-20 items-center justify-center">
            <span
              className="node-selected-pulse absolute inset-2 rounded-full border-2"
              style={{ borderColor: nodeColor }}
            />
            <span
              className="flex h-12 w-12 items-center justify-center rounded-full border-[3px] shadow-xs"
              style={{
                backgroundColor: nodeColor,
                borderColor: 'var(--bg-panel)',
                boxShadow: `0 0 0 1.5px ${nodeColor}`,
              }}
            />
          </div>

          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            {levelLabel}
            <span className="opacity-45">·</span>
            {formatCategoryLabel(root.k, lang)}
          </span>

          <h2 className="font-serif-editorial text-3xl font-medium tracking-tight text-[var(--text-primary)]">
            {rootName}
          </h2>

          <div className="font-mono-code mt-2.5 flex flex-wrap items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5">{root.id}</span>
            {root.iso && (
              <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 uppercase">
                ISO {root.iso}
              </span>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
            {root.m && <span>{getMacroareaName(root.m, lang)}</span>}
            {aesMeta && (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: aesMeta.color }}
                />
                {aesMeta.label}
              </span>
            )}
          </div>

          <p className="mt-5 flex items-start gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-left text-xs leading-relaxed text-[var(--text-secondary)]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            <span>
              {root.dc > 0 && !showDialects
                ? lang === 'ru'
                  ? `У этого языка зафиксировано ${formatNumber(root.dc)} ${pluralRu(root.dc, 'диалект', 'диалекта', 'диалектов')}. Включите «Диалекты» в верхней панели, чтобы увидеть их на дереве.`
                  : lang === 'en'
                    ? `This language has ${formatNumber(root.dc)} documented ${root.dc === 1 ? 'dialect' : 'dialects'}. Turn on "Dialects" in the top bar to explore them in the tree.`
                    : `Esta lengua cuenta con ${formatNumber(root.dc)} ${root.dc === 1 ? 'dialecto registrado' : 'dialectos registrados'}. Activa el interruptor «Dialectos» en la barra superior para explorarlos en el árbol.`
                : t(
                    'No subfamilies or dialects are recorded on this branch. It is a lineage with no further branching.',
                    'No tiene subfamilias ni dialectos registrados en esta rama. Es un linaje sin ramificaciones adicionales.',
                    'На этой ветви нет подсемей или диалектов. Это отдельная линия без дальнейшего ветвления.',
                  )}
            </span>
          </p>

          <button
            type="button"
            onClick={() => onSelectNode(root)}
            className="mt-5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-secondary)] px-3.5 py-1.5 text-xs font-medium text-white transition-opacity hover:opacity-90"
          >
            {t('Open details in inspector', 'Abrir ficha en el inspector', 'Открыть карточку языка')}
          </button>
        </div>

        <TreeToolbar
          mode="cladogram"
          visibleNodeCount={1}
          visibleLanguageCount={root.l === 'l' ? 1 : 0}
          totalFamilyLanguages={Math.max(totalFamilyLanguages, root.lc)}
          showDialects={showDialects}
          colorMode={colorMode}
          onColorModeChange={setColorMode}
          branchStyle={branchStyle}
          onBranchStyleChange={setBranchStyle}
          cladogramLayout={cladogramLayout}
          onCladogramLayoutChange={setCladogramLayout}
          proportionalBranches={proportionalBranches}
          onToggleProportionalBranches={() => setProportionalBranches((p) => !p)}
          hasSelection={Boolean(selectedNodeId)}
          canExpandMore={false}
          canCollapse={false}
          onZoomIn={() => {}}
          onZoomOut={() => {}}
          onFit={() => {}}
          onFocusSelected={() => onSelectNode(root)}
          onExpandOneLevel={onExpandOneLevel}
          onExpandAll={onExpandAll}
          onCollapseAll={onCollapseAll}
          onCopyShareLink={onCopyShareLink}
          onExportNewick={onExportNewick}
          isDark={isDark}
        />
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[var(--bg-canvas)]"
      style={{
        backgroundImage:
          'radial-gradient(color-mix(in srgb, var(--border-color) 55%, transparent) 0.9px, transparent 0.9px)',
        backgroundSize: '26px 26px',
      }}
    >
      <svg
        ref={svgRef}
        className="tree-canvas-svg block h-full w-full cursor-grab active:cursor-grabbing"
        role="img"
        aria-label={t(
          `Phylogenetic cladogram of ${rootName}`,
          `Cladograma filogenético de ${rootName}`,
          `Филогенетическая кладограмма: ${rootName}`,
        )}
      >
        <g ref={zoomLayerRef}>
          {/* Background links */}
          <g aria-hidden="true">
            {dimLinks.map((link) => {
              const d =
                branchStyle === 'curved'
                  ? curvedLinkGenerator(link) ?? ''
                  : buildOrthogonalPath(
                      link.source.y,
                      link.source.x,
                      link.target.y,
                      link.target.x,
                    );
              const isNew = newlyAddedIds.has(link.target.data.id);
              const strokeColor =
                colorMode === 'branch'
                  ? getNodeColor(link.target.data, 'branch', isDark, cladeColorMap)
                  : undefined;
              return (
                <path
                  key={`${link.source.data.id}->${link.target.data.id}`}
                  d={d}
                  className={isNew ? 'tree-link tree-branch-sprout' : 'tree-link'}
                  style={strokeColor ? { stroke: strokeColor } : undefined}
                  strokeWidth={getLinkStrokeWidth(link.target.data, false, proportionalBranches)}
                  strokeOpacity={
                    hasActiveHighlight
                      ? isDark
                        ? 0.28
                        : 0.24
                      : colorMode === 'branch'
                        ? isDark
                          ? 0.65
                          : 0.6
                        : 0.85
                  }
                />
              );
            })}
          </g>

          {/* Highlighted branch A / common lineage links with animated sap flow */}
          <g aria-hidden="true">
            {branchALinks.map((link) => {
              const d =
                branchStyle === 'curved'
                  ? curvedLinkGenerator(link) ?? ''
                  : buildOrthogonalPath(
                      link.source.y,
                      link.source.x,
                      link.target.y,
                      link.target.x,
                    );
              const strokeColor =
                comparison || colorMode !== 'branch'
                  ? undefined
                  : getNodeColor(link.target.data, 'branch', isDark, cladeColorMap);
              return (
                <g key={`hla-${link.source.data.id}->${link.target.data.id}`}>
                  <path
                    d={d}
                    className="tree-link tree-link-highlighted"
                    style={strokeColor ? { stroke: strokeColor } : undefined}
                    strokeWidth={getLinkStrokeWidth(link.target.data, true, proportionalBranches)}
                    strokeLinecap="round"
                  />
                  <path
                    d={d}
                    fill="none"
                    stroke={isDark ? '#fff7eb' : '#ffffff'}
                    strokeOpacity={0.75}
                    strokeWidth={Math.max(1.2, getLinkStrokeWidth(link.target.data, true, proportionalBranches) * 0.42)}
                    strokeLinecap="round"
                    className="sap-flow-line"
                  />
                </g>
              );
            })}
          </g>

          {/* Highlighted branch B links (MRCA comparison) */}
          {branchBLinks.length > 0 && (
            <g aria-hidden="true">
              {branchBLinks.map((link) => {
                const d =
                  branchStyle === 'curved'
                    ? curvedLinkGenerator(link) ?? ''
                    : buildOrthogonalPath(
                        link.source.y,
                        link.source.x,
                        link.target.y,
                        link.target.x,
                      );
                return (
                  <path
                    key={`hlb-${link.source.data.id}->${link.target.data.id}`}
                    d={d}
                    fill="none"
                    stroke="var(--accent-secondary)"
                    strokeOpacity={1}
                    strokeWidth={getLinkStrokeWidth(link.target.data, true, proportionalBranches)}
                    strokeLinecap="round"
                  />
                );
              })}
            </g>
          )}

          {/* Tree nodes */}
          <g>
            {layout.nodes.map((node) => {
              const data = node.data;
              const isRoot = node.depth === 0;
              const hasChildren = Boolean(data.ch && data.ch.length > 0);
              const isExpanded = hasChildren && expandedIds.has(data.id);
              const isCollapsed = hasChildren && !isExpanded;
              const isSelected = selectedNodeId === data.id;
              const isHovered = hoveredNodeId === data.id;
              const isPulsing = pulseNodeId === data.id;
              const isMrca = comparison?.mrca.id === data.id;
              const inBranchA = Boolean(
                comparison &&
                  (comparison.commonPrefixIds.has(data.id) ||
                    comparison.branchAIds.has(data.id)),
              );
              const inBranchB = Boolean(
                comparison && comparison.branchBIds.has(data.id) && !isMrca,
              );
              const inLineage = comparison
                ? inBranchA || inBranchB || hoveredAncestorIds.has(data.id)
                : activeLineageIds.has(data.id);
              const isFilterMatch = Boolean(hasActiveFilter && filterMatchIds?.has(data.id));
              const isDimmed = hasActiveHighlight && !inLineage && !isFilterMatch;
              const isDialect = data.l === 'd';
              const isLanguage = data.l === 'l';
              const isNew = newlyAddedIds.has(data.id);
              const baseColor = getNodeColor(data, colorMode, isDark, cladeColorMap);
              const filterAmber = isDark ? '#F59E0B' : '#D97706';
              const strokeAccent = isFilterMatch
                ? filterAmber
                : isMrca
                  ? filterAmber
                  : inBranchB
                    ? 'var(--accent-secondary)'
                    : isSelected || (inLineage && hasActiveHighlight)
                      ? colorMode === 'branch' && !comparison
                        ? baseColor
                        : 'var(--accent-lineage)'
                      : baseColor;

              const labelText = truncateLabel(nameOf(data), isCollapsed ? 48 : isExpanded ? 24 : 40);
              const badgeText = isCollapsed ? formatCollapsedBadge(data, showDialects, formatNumber) : '';
              const badgeWidth = badgeText ? estimateTextWidth(badgeText, 10) + 16 : 0;
              const pillOffsetX = 12;
              const collapsedLabelX = pillOffsetX + badgeWidth + 8;

              const nodeOpacity = isDimmed ? (isDark ? 0.38 : 0.3) : 1;

              return (
                <g
                  key={data.id}
                  transform={`translate(${node.y},${node.x})`}
                  className="tree-node"
                  style={{ opacity: nodeOpacity, transition: 'opacity 160ms ease' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isCollapsed) {
                      onSelectNode(data);
                      onToggleExpand(data.id);
                    } else if (isExpanded && !isRoot && isSelected) {
                      onToggleExpand(data.id);
                    } else {
                      onSelectNode(data);
                    }
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    if (hasChildren && !isRoot) onToggleExpand(data.id);
                  }}
                  onMouseEnter={(e) => handleNodeMouseEnter(e, node)}
                  onMouseMove={handleNodeMouseMove}
                  onMouseLeave={handleNodeMouseLeave}
                  role="treeitem"
                  aria-expanded={hasChildren ? isExpanded : undefined}
                  aria-selected={isSelected}
                  aria-label={`${nameOf(data)} (${formatLevelLabel(data.l, isRoot, undefined, lang)})`}
                >
                  <g className={isNew ? 'tree-canopy-bloom' : undefined}>
                  {/* Filter match amber halo */}
                  {isFilterMatch && (
                    <circle
                      r={isCollapsed ? 10 : 7.5}
                      fill="none"
                      stroke={filterAmber}
                      strokeWidth={2}
                      strokeOpacity={0.95}
                      pointerEvents="none"
                    />
                  )}

                  {/* MRCA anchor ring */}
                  {isMrca && (
                    <>
                      <circle
                        r={11.5}
                        fill="color-mix(in srgb, #D97706 16%, transparent)"
                        stroke={filterAmber}
                        strokeWidth={2}
                        pointerEvents="none"
                      />
                      <g transform="translate(0, -24)" pointerEvents="none">
                        <rect
                          x={-54}
                          y={-9}
                          width={108}
                          height={17}
                          rx={8.5}
                          fill={filterAmber}
                        />
                        <text
                          x={0}
                          y={3.2}
                          textAnchor="middle"
                          fontSize={9.5}
                          fontWeight={600}
                          fill="#FFFFFF"
                        >
                          {t('Common ancestor', 'Ancestro común', 'Общий предок')}
                        </text>
                      </g>
                    </>
                  )}

                  {/* Focus / Selection Pulse Ring */}
                  {(isSelected || isPulsing) && !isMrca && (
                    <circle
                      key={isPulsing ? `pulse-${focusVersion}` : `sel-${data.id}`}
                      r={isRoot ? 9.5 : isCollapsed ? 8.5 : 7}
                      fill="none"
                      stroke={inBranchB ? 'var(--accent-secondary)' : 'var(--accent-lineage)'}
                      strokeWidth={isPulsing ? 2.2 : 1.5}
                      className="node-selected-pulse"
                      pointerEvents="none"
                    />
                  )}

                  {/* Double halo for collapsed expandable nodes */}
                  {isCollapsed && (
                    <circle
                      r={7.5}
                      fill="var(--bg-canvas)"
                      stroke={strokeAccent}
                      strokeWidth={1.4}
                      strokeOpacity={isHovered || isSelected ? 0.95 : 0.72}
                      strokeDasharray="2.5 2"
                    />
                  )}

                  {/* Root subtle outer halo */}
                  {isRoot && !isCollapsed && !isMrca && (
                    <circle
                      r={8.5}
                      fill="none"
                      stroke={strokeAccent}
                      strokeWidth={1.2}
                      strokeOpacity={0.35}
                    />
                  )}

                  {/* Node shape */}
                  {isDialect ? (
                    <path
                      d="M 0,-3.8 L 3.8,0 L 0,3.8 L -3.8,0 Z"
                      fill="var(--bg-canvas)"
                      stroke={strokeAccent}
                      strokeWidth={isSelected || isHovered || isFilterMatch ? 2 : 1.4}
                    />
                  ) : (
                    <circle
                      r={
                        isMrca
                          ? 6.2
                          : isRoot
                            ? 5.5
                            : isCollapsed
                              ? 4.6
                              : isExpanded
                                ? 4.1
                                : isLanguage
                                  ? 3.8
                                  : 3.5
                      }
                      fill={
                        isMrca
                          ? filterAmber
                          : inBranchB && (comparison?.nodeB.id === data.id)
                            ? 'var(--accent-secondary)'
                            : isExpanded && (isSelected || isHovered)
                              ? 'var(--accent-lineage)'
                              : baseColor
                      }
                      stroke={
                        isMrca
                          ? 'var(--bg-panel)'
                          : isSelected
                            ? inBranchB
                              ? 'var(--accent-secondary)'
                              : 'var(--accent-lineage)'
                            : 'var(--tree-halo-color)'
                      }
                      strokeWidth={isSelected || isMrca ? 1.8 : 1.4}
                    />
                  )}

                  {/* Invisible generous hit target for easy touch/click */}
                  <circle r={12.5} fill="transparent" />

                  {/* Labels */}
                  {isRoot && isExpanded ? (
                    <text
                      x={-13}
                      y={4}
                      textAnchor="end"
                      className="tree-node-label-strong font-serif-editorial"
                      fontSize={14}
                      fontWeight={600}
                      fill="var(--text-primary)"
                    >
                      {truncateLabel(nameOf(data), 36)}
                    </text>
                  ) : isExpanded ? (
                    <text
                      x={-9}
                      y={-6}
                      textAnchor="end"
                      className="tree-node-label-strong"
                      fontSize={10.8}
                      fontWeight={isSelected || isHovered || inLineage ? 600 : 500}
                      fill={
                        isMrca
                          ? filterAmber
                          : inBranchB
                            ? 'var(--accent-secondary)'
                            : isSelected || isHovered
                              ? 'var(--accent-lineage)'
                              : 'var(--text-primary)'
                      }
                    >
                      <title>{nameOf(data)}</title>
                      {labelText}
                    </text>
                  ) : (
                    <text
                      x={isCollapsed ? collapsedLabelX : 11}
                      y={4}
                      textAnchor="start"
                      className="tree-node-label"
                      fontSize={isRoot ? 13 : isDialect ? 10.75 : 11.5}
                      fontWeight={
                        isRoot
                          ? 600
                          : isSelected || isHovered || isCollapsed || isFilterMatch || comparison?.nodeA.id === data.id || comparison?.nodeB.id === data.id
                            ? 600
                            : 400
                      }
                      fontStyle={isDialect ? 'italic' : 'normal'}
                      fill={
                        isFilterMatch
                          ? filterAmber
                          : inBranchB && (comparison?.nodeB.id === data.id)
                            ? 'var(--accent-secondary)'
                            : isSelected || isHovered || (comparison?.nodeA.id === data.id)
                              ? 'var(--accent-lineage)'
                              : isDialect
                                ? 'var(--text-secondary)'
                                : 'var(--text-primary)'
                      }
                    >
                      <title>{nameOf(data)}</title>
                      {labelText}
                      {isLanguage && !isCollapsed && data.iso && (
                        <tspan
                          dx={6}
                          fontSize={9.5}
                          fontWeight={400}
                          className="font-mono-code"
                          fill="var(--text-muted)"
                        >
                          {data.iso}
                        </tspan>
                      )}
                    </text>
                  )}

                  {/* Clickable collapsed branch count pill */}
                  {isCollapsed && (
                    <g
                      transform={`translate(${pillOffsetX}, 0)`}
                      onClick={(e) => {
                        e.stopPropagation();
                        onToggleExpand(data.id);
                      }}
                      onDoubleClick={(e) => e.stopPropagation()}
                      className="cursor-pointer"
                      role="button"
                      aria-label={t(
                        `Expand ${nameOf(data)} (${badgeText})`,
                        `Expandir ${nameOf(data)} (${badgeText})`,
                        `Раскрыть ${nameOf(data)} (${badgeText})`,
                      )}
                    >
                      <rect
                        x={-2}
                        y={-13}
                        width={badgeWidth + 4}
                        height={26}
                        fill="transparent"
                      />
                      <rect
                        x={0}
                        y={-10}
                        width={badgeWidth}
                        height={20}
                        rx={10}
                        fill={
                          isHovered
                            ? 'color-mix(in srgb, var(--accent-lineage) 14%, var(--bg-panel))'
                            : 'var(--bg-subtle)'
                        }
                        stroke={
                          isSelected || isHovered
                            ? 'var(--accent-lineage)'
                            : 'var(--border-color)'
                        }
                        strokeWidth={1}
                      />
                      <text
                        x={badgeWidth / 2}
                        y={3.5}
                        textAnchor="middle"
                        fontSize={10}
                        fontWeight={600}
                        className="font-mono-code"
                        fill={
                          isSelected || isHovered
                            ? 'var(--accent-lineage)'
                            : 'var(--text-secondary)'
                        }
                      >
                        {badgeText}
                      </text>
                    </g>
                  )}
                  </g>
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* Subtle contextual action pill to focus selected subfamily (desktop) */}
      {canFocusSelectedSubtree && selectedTreeNode && (
        <div className="pointer-events-auto absolute top-3 right-3 z-10 hidden sm:block">
          <button
            type="button"
            onClick={() => onFocusSubtree(selectedTreeNode)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-color)] px-3 py-1 text-xs font-medium text-[var(--text-secondary)] shadow-sm backdrop-blur-md transition-colors hover:border-[var(--accent-secondary)] hover:text-[var(--text-primary)]"
            style={{
              backgroundColor: 'color-mix(in srgb, var(--bg-panel) 90%, transparent)',
            }}
            title={t(
              `Focus only the ${nameOf(selectedTreeNode)} subtree`,
              `Enfocar solo el subárbol de ${nameOf(selectedTreeNode)}`,
              `Сфокусироваться только на поддереве ${nameOf(selectedTreeNode)}`,
            )}
          >
            <Focus className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
            <span className="max-w-[160px] truncate">
              {t('Focus', 'Enfocar', 'Фокус:')} {nameOf(selectedTreeNode)}
            </span>
          </button>
        </div>
      )}

      {/* Floating World Mini-Map */}
      {familyGeoPoints.length > 0 && desktopMapOpen && (
        <div className="pointer-events-none fixed bottom-[6.4rem] left-3 z-20 hidden md:block">
          <WorldMiniMap
            variant="floating"
            familyPoints={familyGeoPoints}
            selectedPoints={selectedGeoPoints}
            accentColor={activeAccentColor}
            isDark={isDark}
            focusLabel={selectedNode ? nameOf(selectedNode) : rootName}
            onSelectNodeId={onSelectNodeById}
            onClose={() => setDesktopMapOpen(false)}
          />
        </div>
      )}
      {familyGeoPoints.length > 0 && mobileMapOpen && (
        <div className="pointer-events-none fixed inset-x-3 bottom-[7.4rem] z-30 flex justify-center md:hidden">
          <WorldMiniMap
            variant="floating"
            familyPoints={familyGeoPoints}
            selectedPoints={selectedGeoPoints}
            accentColor={activeAccentColor}
            isDark={isDark}
            focusLabel={selectedNode ? nameOf(selectedNode) : rootName}
            onSelectNodeId={(id) => {
              onSelectNodeById?.(id);
              setMobileMapOpen(false);
            }}
            onClose={() => setMobileMapOpen(false)}
          />
        </div>
      )}

      {/* Non-blocking hover tooltip */}
      {tooltip && (
        <div
          className="pointer-events-none absolute z-30 hidden w-60 rounded-xl border border-[var(--border-color)] px-3 py-2.5 shadow-lg backdrop-blur-md sm:block"
          style={{
            left: tooltipLeft,
            top: tooltipTop,
            backgroundColor: 'color-mix(in srgb, var(--bg-panel) 95%, transparent)',
          }}
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="font-serif-editorial truncate text-sm font-semibold text-[var(--text-primary)]">
                {getDisplayName(tooltip.node, lang)}
              </div>
              {tooltip.node.en && (
                <div className="truncate text-[11px] text-[var(--text-muted)] italic">
                  {tooltip.node.en}
                </div>
              )}
              <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <span>
                  {formatLevelLabel(tooltip.node.l, tooltip.depth === 0, undefined, lang)}
                </span>
                <span className="opacity-45">·</span>
                <span className="font-mono-code">{tooltip.node.id}</span>
                {tooltip.node.iso && (
                  <>
                    <span className="opacity-45">·</span>
                    <span className="font-mono-code uppercase">{tooltip.node.iso}</span>
                  </>
                )}
              </div>
            </div>
            <span
              className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
              style={{
                backgroundColor: getNodeColor(tooltip.node, colorMode, isDark, cladeColorMap),
              }}
            />
          </div>

          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-[var(--text-secondary)]">
            {tooltip.node.m && <span>{getMacroareaName(tooltip.node.m, lang)}</span>}
            {tooltip.node.sp && tooltip.node.sp > 0 && (
              <span>
                ~{formatSpeakerCompact(tooltip.node.sp, lang)}{' '}
                {t('speakers', 'hablantes', 'нос.')}
              </span>
            )}
            {tooltip.node.l === 'f' && (
              <span>
                {formatNumber(tooltip.node.lc)}{' '}
                {lang === 'ru'
                  ? pluralRu(tooltip.node.lc, 'язык', 'языка', 'языков')
                  : lang === 'en'
                    ? tooltip.node.lc === 1
                      ? 'language'
                      : 'languages'
                    : tooltip.node.lc === 1
                      ? 'lengua'
                      : 'lenguas'}
              </span>
            )}
            {tooltip.node.dc > 0 && showDialects && (
              <span>
                {formatNumber(tooltip.node.dc)}{' '}
                {lang === 'ru'
                  ? pluralRu(tooltip.node.dc, 'диалект', 'диалекта', 'диалектов')
                  : lang === 'en'
                    ? tooltip.node.dc === 1
                      ? 'dialect'
                      : 'dialects'
                    : tooltip.node.dc === 1
                      ? 'dialecto'
                      : 'dialectos'}
              </span>
            )}
          </div>

          {tooltip.node.aes && (() => {
            const aes = getAesMeta(tooltip.node.aes, isDark, lang);
            if (!aes) return null;
            return (
              <div className="mt-1.5 inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: aes.color }}
                />
                <span>
                  {t('Vitality:', 'Vitalidad:', 'Сохранность:')} {aes.label}
                </span>
              </div>
            );
          })()}

          {tooltip.node.ch && tooltip.node.ch.length > 0 && (
            <div className="mt-2 border-t border-[var(--border-color)] pt-1.5 text-[10px] text-[var(--text-muted)]">
              {expandedIds.has(tooltip.node.id)
                ? t('Tap again to fold branch', 'Toca otra vez para recoger rama', 'Нажмите ещё раз, чтобы свернуть')
                : t('One tap to open branch', 'Un toque para abrir rama', 'Нажмите, чтобы раскрыть ветвь')}
            </div>
          )}
        </div>
      )}

      <TreeToolbar
        mode="cladogram"
        visibleNodeCount={layout.visibleCount}
        visibleLanguageCount={layout.visibleLanguageCount}
        totalFamilyLanguages={totalFamilyLanguages}
        showDialects={showDialects}
        showSpecial={showSpecial}
        onToggleDialects={onToggleDialects}
        onToggleSpecial={onToggleSpecial}
        colorMode={colorMode}
        onColorModeChange={setColorMode}
        branchStyle={branchStyle}
        onBranchStyleChange={setBranchStyle}
        cladogramLayout={cladogramLayout}
        onCladogramLayoutChange={setCladogramLayout}
        proportionalBranches={proportionalBranches}
        onToggleProportionalBranches={() => setProportionalBranches((p) => !p)}
        hasSelection={Boolean(selectedNodeId && layout.nodeById.has(selectedNodeId))}
        canExpandMore={layout.canExpandMore}
        canCollapse={layout.canCollapse}
        onZoomIn={() => handleZoomBy(1.3)}
        onZoomOut={() => handleZoomBy(1 / 1.3)}
        onFit={() => fitToView(true)}
        onFocusSelected={handleFocusSelected}
        onExpandOneLevel={onExpandOneLevel}
        onExpandAll={onExpandAll}
        onCollapseAll={onCollapseAll}
        onCopyShareLink={onCopyShareLink}
        onExportSvg={handleExportSvg}
        onExportPng={handleExportPng}
        onExportNewick={onExportNewick}
        mapOpen={size.width < 768 ? mobileMapOpen : desktopMapOpen}
        onToggleMap={
          familyGeoPoints.length > 0
            ? () => {
                if (size.width < 768) {
                  setMobileMapOpen((prev) => !prev);
                } else {
                  setDesktopMapOpen((prev) => !prev);
                }
              }
            : undefined
        }
        onPlayLineage={onPlayLineage}
        isAnimatingLineage={isAnimatingLineage}
        isDark={isDark}
      />
    </div>
  );
}
