import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  cluster,
  hierarchy,
  tree,
  type HierarchyPointLink,
  type HierarchyPointNode,
} from 'd3-hierarchy';
import { select } from 'd3-selection';
import 'd3-transition';
import { zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3-zoom';
import { Focus, Info } from 'lucide-react';
import { exportTreePng, exportTreeSvg } from '../../lib/exportUtils';
import { pluralRu, useLang } from '../../lib/i18n';
import {
  TRUNK_COLORS,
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
  ColorMode,
  RadialLayoutMode,
  TreeCanvasProps,
  TreeNode,
} from '../../types/glottolog';
import { WorldMiniMap } from '../WorldMiniMap';
import { TreeToolbar } from './TreeToolbar';

const FAN_HALF_ANGLE = 0.45 * Math.PI; // 162° upward botanical canopy fan

function toXY(angle: number, r: number): { x: number; y: number } {
  return { x: r * Math.sin(angle), y: -r * Math.cos(angle) };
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

function branchHalfWidth(lc: number, proportional: boolean, isRoot = false): number {
  if (isRoot) return proportional ? 12.5 : 5.5;
  if (!proportional) return 2.1;
  return 0.9 + Math.min(7.5, Math.pow(Math.log10(Math.max(1, lc) + 1), 1.3) * 2.0);
}

function formatCollapsedCount(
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
    return `+${fmt(node.lc)}`;
  }
  if (showDialects && node.dc > 0) {
    return `+${fmt(node.dc)}d`;
  }
  return `+${fmt(childCount)}`;
}

function samplePolarBezier(
  angle0: number,
  r0: number,
  angle1: number,
  r1: number,
  segments = 10,
): { x: number; y: number }[] {
  const p0 = toXY(angle0, r0);
  const p1 = toXY(angle0, r0 + 0.48 * (r1 - r0));
  const p2 = toXY(angle1, r0 + 0.56 * (r1 - r0));
  const p3 = toXY(angle1, r1);
  const pts: { x: number; y: number }[] = [];
  for (let i = 0; i <= segments; i += 1) {
    const t = i / segments;
    const mt = 1 - t;
    const mt2 = mt * mt;
    const mt3 = mt2 * mt;
    const t2 = t * t;
    const t3 = t2 * t;
    pts.push({
      x: mt3 * p0.x + 3 * mt2 * t * p1.x + 3 * mt * t2 * p2.x + t3 * p3.x,
      y: mt3 * p0.y + 3 * mt2 * t * p1.y + 3 * mt * t2 * p2.y + t3 * p3.y,
    });
  }
  return pts;
}

function buildOrganicSpinePath(angle0: number, r0: number, angle1: number, r1: number): string {
  const p0 = toXY(angle0, r0);
  const p1 = toXY(angle0, r0 + 0.48 * (r1 - r0));
  const p2 = toXY(angle1, r0 + 0.56 * (r1 - r0));
  const p3 = toXY(angle1, r1);
  return `M${p0.x.toFixed(1)},${p0.y.toFixed(1)}C${p1.x.toFixed(1)},${p1.y.toFixed(1)} ${p2.x.toFixed(1)},${p2.y.toFixed(1)} ${p3.x.toFixed(1)},${p3.y.toFixed(1)}`;
}

function buildTaperedOrganicBranch(
  angle0: number,
  r0: number,
  angle1: number,
  r1: number,
  w0: number,
  w1: number,
): string {
  const spine = samplePolarBezier(angle0, r0, angle1, r1, 10);
  const left: { x: number; y: number }[] = [];
  const right: { x: number; y: number }[] = [];

  for (let i = 0; i < spine.length; i += 1) {
    const t = i / (spine.length - 1);
    const prev = spine[Math.max(0, i - 1)];
    const next = spine[Math.min(spine.length - 1, i + 1)];
    const dx = next.x - prev.x;
    const dy = next.y - prev.y;
    const len = Math.hypot(dx, dy);
    const nx = len > 1e-4 ? -dy / len : 1;
    const ny = len > 1e-4 ? dx / len : 0;
    const half = w0 + (w1 - w0) * Math.pow(t, 0.85);
    left.push({ x: spine[i].x + nx * half, y: spine[i].y + ny * half });
    right.push({ x: spine[i].x - nx * half, y: spine[i].y - ny * half });
  }

  let d = `M${left[0].x.toFixed(1)},${left[0].y.toFixed(1)}`;
  for (let i = 1; i < left.length; i += 1) {
    d += `L${left[i].x.toFixed(1)},${left[i].y.toFixed(1)}`;
  }
  for (let i = right.length - 1; i >= 0; i -= 1) {
    d += `L${right[i].x.toFixed(1)},${right[i].y.toFixed(1)}`;
  }
  return `${d}Z`;
}

function getCanopyRadius(lc: number): number {
  return 8 + Math.min(14, Math.log10(Math.max(1, lc) + 1) * 5.2);
}

interface TooltipState {
  node: TreeNode;
  depth: number;
  x: number;
  y: number;
  color: string;
}

export function OrganicTreeView({
  root,
  familyRootId,
  familyName,
  selectedNodeId,
  highlightedPathIds,
  expandedIds,
  showDialects,
  showSpecial,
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
  onToggleDialects,
  onToggleSpecial,
  onPlayLineage,
  isAnimatingLineage = false,
  onSelectNodeById,
  onNotify,
  totalFamilyLanguages,
  isDark,
  fullFamilyRoot,
  selectedNode,
}: TreeCanvasProps) {
  const { lang, t, formatNumber } = useLang();
  const nameOf = useCallback((node: TreeNode) => getShortName(node, lang), [lang]);
  const rootName = nameOf(root);
  const [colorMode, setColorMode] = useState<ColorMode>('branch');
  const [layoutMode, setLayoutMode] = useState<RadialLayoutMode>('cluster');
  const [proportionalBranches, setProportionalBranches] = useState(true);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [pulseNodeId, setPulseNodeId] = useState<string | null>(null);
  const [mobileMapOpen, setMobileMapOpen] = useState(false);
  const [desktopMapOpen, setDesktopMapOpen] = useState(true);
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
  const pendingFollowNodeRef = useRef<string | null>(null);

  sizeRef.current = size;

  const isSingleLeafRoot = !root.ch || root.ch.length === 0;
  const trunkColor = isDark ? TRUNK_COLORS.dark : TRUNK_COLORS.light;

  const cladeColorMap = useMemo(
    () => computeCladeColorMap(root, isDark),
    [root, isDark],
  );

  // Geo points for the floating WorldMiniMap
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
  const activeAccentColor = useMemo(() => {
    const target = selectedNode ?? root;
    return getNodeColor(target, colorMode, isDark, cladeColorMap);
  }, [selectedNode, root, colorMode, isDark, cladeColorMap]);

  // Measure container cleanly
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

  // Build organic upward fan layout
  const layout = useMemo(() => {
    const rootHierarchy = hierarchy<TreeNode>(root, (d) =>
      d.ch && d.ch.length > 0 && expandedIds.has(d.id) ? d.ch : undefined,
    );

    const rawNodes = rootHierarchy.descendants();
    const visibleCount = rawNodes.length;
    const leafCount = rootHierarchy.leaves().length;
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

    const radius = Math.max(260, Math.min(1350, leafCount * 6.5 + maxDepth * 42));
    const fanSpan = 2 * FAN_HALF_ANGLE;

    const layoutBuilder =
      layoutMode === 'cluster'
        ? cluster<TreeNode>()
            .size([fanSpan, radius])
            .separation((a, b) => {
              const aCollapsed = Boolean(a.data.ch && a.data.ch.length > 0 && !expandedIds.has(a.data.id));
              const bCollapsed = Boolean(b.data.ch && b.data.ch.length > 0 && !expandedIds.has(b.data.id));
              const base = a.parent === b.parent ? 1.0 : 1.38;
              return aCollapsed || bCollapsed ? base * 1.18 : base;
            })
        : tree<TreeNode>()
            .size([fanSpan, radius])
            .separation((a, b) => {
              const aCollapsed = Boolean(a.data.ch && a.data.ch.length > 0 && !expandedIds.has(a.data.id));
              const bCollapsed = Boolean(b.data.ch && b.data.ch.length > 0 && !expandedIds.has(b.data.id));
              const base = (a.parent === b.parent ? 1.0 : 1.48) / Math.max(0.85, Math.sqrt(Math.max(1, a.depth)));
              return aCollapsed || bCollapsed ? base * 1.25 : base;
            });

    const laidOutRoot = layoutBuilder(rootHierarchy);
    const nodes = laidOutRoot.descendants();
    const links = laidOutRoot.links();

    const nodeById = new Map<string, HierarchyPointNode<TreeNode>>();
    let minX = -100;
    let maxX = 100;
    let minY = -radius;
    let maxY = 128;

    for (const n of nodes) {
      // Shift from [0, fanSpan] to [-FAN_HALF_ANGLE, +FAN_HALF_ANGLE] with 0 straight UP.
      if (!Number.isFinite(n.x)) {
        n.x = 0;
      } else {
        n.x = n.x - FAN_HALF_ANGLE;
      }
      if (!Number.isFinite(n.y)) {
        n.y = 0;
      }
      if (n.depth === 0) {
        n.x = 0;
        n.y = 0;
      }
      nodeById.set(n.data.id, n);
      const pt = toXY(n.x, n.y);
      const pad = n.depth === 0 ? 110 : 130;
      if (pt.x - pad < minX) minX = pt.x - pad;
      if (pt.x + pad > maxX) maxX = pt.x + pad;
      if (pt.y - pad < minY) minY = pt.y - pad;
      if (pt.y + 40 > maxY) maxY = pt.y + 40;
    }

    return {
      nodes,
      links,
      nodeById,
      radius,
      bounds: { minX, maxX, minY, maxY },
      visibleCount,
      visibleLanguageCount,
      canExpandMore,
      canCollapse,
      maxDepth,
    };
  }, [root, expandedIds, layoutMode]);

  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  // Track newly revealed nodes for sprout/bloom animation
  const newlyAddedIds = useMemo(() => {
    const added = new Set<string>();
    const prev = prevVisibleIdsRef.current;
    if (prev.size > 0) {
      for (const n of layout.nodes) {
        if (!prev.has(n.data.id)) {
          added.add(n.data.id);
        }
      }
    }
    return added;
  }, [layout.nodes]);

  useEffect(() => {
    const next = new Set<string>();
    for (const n of layout.nodes) {
      next.add(n.data.id);
    }
    prevVisibleIdsRef.current = next;
  }, [layout.nodes]);

  // Reset prev IDs when switching family/subtree root so initial tree loads crisply
  useEffect(() => {
    prevVisibleIdsRef.current = new Set();
  }, [root.id]);

  // Hovered ancestor chain
  const hoveredAncestorIds = useMemo(() => {
    const set = new Set<string>();
    if (!hoveredNodeId) return set;
    let cursor = layout.nodeById.get(hoveredNodeId);
    while (cursor) {
      set.add(cursor.data.id);
      cursor = cursor.parent ?? undefined;
    }
    return set;
  }, [hoveredNodeId, layout.nodeById]);

  const hasActiveFilter = Boolean(filterMatchIds && filterMatchIds.size > 0);
  const hasSelectedPath = highlightedPathIds.size > 1;
  const hasActiveHighlight =
    Boolean(comparison) || hasActiveFilter || hasSelectedPath || hoveredAncestorIds.size > 0;

  const activeLineageIds = useMemo(() => {
    const set = new Set<string>();
    if (comparison) {
      comparison.commonPrefixIds.forEach((id) => set.add(id));
      comparison.branchAIds.forEach((id) => set.add(id));
      comparison.branchBIds.forEach((id) => set.add(id));
    } else if (hasSelectedPath) {
      highlightedPathIds.forEach((id) => set.add(id));
    }
    hoveredAncestorIds.forEach((id) => set.add(id));
    return set;
  }, [comparison, hasSelectedPath, highlightedPathIds, hoveredAncestorIds]);

  // Collision-checked internal fork labels so branches never overlap
  const visibleInternalLabelIds = useMemo(() => {
    const placed: { x1: number; y1: number; x2: number; y2: number }[] = [];
    const allowed = new Set<string>();

    // Reserve root nameplate rectangle below (0, 0)
    placed.push({ x1: -115, y1: -16, x2: 115, y2: 38 });

    const candidates = layout.nodes
      .filter((n) => n.depth > 0 && Boolean(n.data.ch && n.data.ch.length > 0) && expandedIds.has(n.data.id))
      .sort((a, b) => {
        const aPriority =
          (selectedNodeId === a.data.id ? 4 : 0) +
          (hoveredNodeId === a.data.id ? 4 : 0) +
          (comparison?.mrca.id === a.data.id ? 5 : 0) +
          (activeLineageIds.has(a.data.id) ? 2 : 0);
        const bPriority =
          (selectedNodeId === b.data.id ? 4 : 0) +
          (hoveredNodeId === b.data.id ? 4 : 0) +
          (comparison?.mrca.id === b.data.id ? 5 : 0) +
          (activeLineageIds.has(b.data.id) ? 2 : 0);
        if (bPriority !== aPriority) return bPriority - aPriority;
        if (a.depth !== b.depth) return a.depth - b.depth;
        return b.data.lc - a.data.lc;
      });

    for (const node of candidates) {
      const isForced =
        selectedNodeId === node.data.id ||
        hoveredNodeId === node.data.id ||
        comparison?.mrca.id === node.data.id;
      const pos = toXY(node.x, node.y);
      const text = truncateLabel(nameOf(node.data), 22);
      const w = estimateTextWidth(text, 10) + 14;
      const h = 18;
      const box = {
        x1: pos.x - w / 2,
        y1: pos.y - h - 8,
        x2: pos.x + w / 2,
        y2: pos.y - 8,
      };
      if (
        isForced ||
        !placed.some((p) => !(box.x2 + 4 < p.x1 || box.x1 - 4 > p.x2 || box.y2 + 3 < p.y1 || box.y1 - 3 > p.y2))
      ) {
        allowed.add(node.data.id);
        placed.push(box);
      }
    }

    return allowed;
  }, [layout.nodes, expandedIds, selectedNodeId, hoveredNodeId, comparison, activeLineageIds, nameOf]);

  // Camera fit transform
  const computeFitTransform = useCallback((): ZoomTransform => {
    const { width, height } = sizeRef.current;
    const { bounds } = layoutRef.current;
    if (width <= 0 || height <= 0) return zoomIdentity;

    const isMobile = width < 768;
    const padX = isMobile ? 24 : 84;
    const padTop = isMobile ? 40 : 54;
    const padBottom = isMobile ? 128 : 116;
    const bw = Math.max(200, bounds.maxX - bounds.minX);
    const bh = Math.max(220, bounds.maxY - bounds.minY);
    const availW = Math.max(120, width - padX * 2);
    const availH = Math.max(120, height - padTop - padBottom);
    const rawScale = Math.min(availW / bw, availH / bh);
    const scale = Math.max(0.24, Math.min(1.2, rawScale));
    const cx = (bounds.minX + bounds.maxX) / 2;
    const cy = (bounds.minY + bounds.maxY) / 2;
    const targetScreenY = padTop + availH / 2;
    return zoomIdentity.translate(width / 2 - cx * scale, targetScreenY - cy * scale).scale(scale);
  }, []);

  const applyCamera = useCallback((transform: ZoomTransform, duration = 420) => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    const svg = select(svgRef.current);
    if (duration <= 0) {
      svg.call(zoomBehaviorRef.current.transform, transform);
      return;
    }
    svg.transition().duration(duration).call(zoomBehaviorRef.current.transform, transform);
  }, []);

  const fitTree = useCallback(
    (duration = 420) => {
      applyCamera(computeFitTransform(), duration);
    },
    [applyCamera, computeFitTransform],
  );

  const focusNode = useCallback(
    (nodeId: string, duration = 500, targetScaleMin = 0.85) => {
      const node = layoutRef.current.nodeById.get(nodeId);
      const { width, height } = sizeRef.current;
      if (!node || width <= 0 || height <= 0) return;

      const pos = toXY(node.x, node.y);
      const curScale = currentTransformRef.current.k || 1;
      const scale = Math.max(targetScaleMin, Math.min(1.35, curScale < 0.72 ? 0.92 : curScale));
      const verticalOffset = height < 680 ? height * 0.43 : height * 0.46;
      const next = zoomIdentity.translate(width / 2 - pos.x * scale, verticalOffset - pos.y * scale).scale(scale);
      applyCamera(next, duration);
    },
    [applyCamera],
  );

  // Initialize D3 zoom behavior
  useEffect(() => {
    if (isSingleLeafRoot) return;
    const svgEl = svgRef.current;
    const layerEl = zoomLayerRef.current;
    if (!svgEl || !layerEl) return;

    const behavior = zoom<SVGSVGElement, unknown>()
      .scaleExtent([0.16, 4.5])
      .on('zoom', (event) => {
        currentTransformRef.current = event.transform;
        layerEl.setAttribute('transform', event.transform.toString());
      });

    zoomBehaviorRef.current = behavior;
    select(svgEl)
      .call(behavior)
      .on('dblclick.zoom', null);

    if (sizeRef.current.width > 0 && sizeRef.current.height > 0 && !hasInitialFitRef.current) {
      hasInitialFitRef.current = true;
      lastRootIdRef.current = root.id;
      applyCamera(computeFitTransform(), 0);
    }

    return () => {
      select(svgEl).on('.zoom', null);
    };
  }, [isSingleLeafRoot, root.id, applyCamera, computeFitTransform]);

  // Refit on root change or explicit fitVersion bump
  useEffect(() => {
    if (isSingleLeafRoot || size.width <= 0 || size.height <= 0 || !zoomBehaviorRef.current) return;

    if (!hasInitialFitRef.current) {
      hasInitialFitRef.current = true;
      lastRootIdRef.current = root.id;
      fitTree(0);
      return;
    }

    if (lastRootIdRef.current !== root.id) {
      lastRootIdRef.current = root.id;
      fitTree(0);
      return;
    }

    if (lastFitVersionRef.current !== fitVersion) {
      lastFitVersionRef.current = fitVersion;
      fitTree(420);
    }
  }, [isSingleLeafRoot, size.width, size.height, root.id, fitVersion, fitTree]);

  // Focus selected node when focusVersion increments
  useEffect(() => {
    if (isSingleLeafRoot || !selectedNodeId) return;
    if (lastFocusVersionRef.current === focusVersion) return;
    lastFocusVersionRef.current = focusVersion;

    const raf = window.requestAnimationFrame(() => {
      focusNode(selectedNodeId, 520, 0.88);
      setPulseNodeId(selectedNodeId);
      if (pulseTimeoutRef.current !== null) {
        window.clearTimeout(pulseTimeoutRef.current);
      }
      pulseTimeoutRef.current = window.setTimeout(() => {
        setPulseNodeId(null);
      }, 2400);
    });
    return () => window.cancelAnimationFrame(raf);
  }, [isSingleLeafRoot, selectedNodeId, focusVersion, focusNode]);

  // Follow newly expanded node smoothly after React paints the sprouted children
  useEffect(() => {
    const targetId = pendingFollowNodeRef.current;
    if (!targetId) return;
    pendingFollowNodeRef.current = null;
    if (expandedIds.has(targetId) && layout.nodeById.has(targetId)) {
      const raf = window.requestAnimationFrame(() => {
        focusNode(targetId, 460, 0.72);
      });
      return () => window.cancelAnimationFrame(raf);
    }
  }, [expandedIds, layout.nodeById, focusNode]);

  useEffect(() => {
    return () => {
      if (pulseTimeoutRef.current !== null) {
        window.clearTimeout(pulseTimeoutRef.current);
      }
    };
  }, []);

  const handleZoomIn = useCallback(() => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    select(svgRef.current).transition().duration(240).call(zoomBehaviorRef.current.scaleBy, 1.32);
  }, []);

  const handleZoomOut = useCallback(() => {
    if (!svgRef.current || !zoomBehaviorRef.current) return;
    select(svgRef.current).transition().duration(240).call(zoomBehaviorRef.current.scaleBy, 0.76);
  }, []);

  const handleExportSvg = useCallback(() => {
    if (!svgRef.current || !zoomLayerRef.current) return;
    try {
      exportTreeSvg(
        svgRef.current,
        zoomLayerRef.current,
        `${familyRootId}-${root.n}-${lang === 'ru' ? 'drevo' : lang === 'en' ? 'tree' : 'arbol'}`,
        `${familyName} — ${rootName} (${t('Tree', 'Árbol', 'Дерево')})`,
        isDark,
      );
      onNotify?.(
        t('Vector SVG image downloaded', 'Imagen SVG vectorial descargada', 'Векторный файл SVG скачан'),
        'success',
      );
    } catch {
      onNotify?.(
        t('Could not export SVG image', 'No se pudo exportar la imagen SVG', 'Не удалось экспортировать SVG'),
        'info',
      );
    }
  }, [familyRootId, familyName, root.n, rootName, isDark, lang, t, onNotify]);

  const handleExportPng = useCallback(async () => {
    if (!svgRef.current || !zoomLayerRef.current) return;
    try {
      await exportTreePng(
        svgRef.current,
        zoomLayerRef.current,
        `${familyRootId}-${root.n}-${lang === 'ru' ? 'drevo' : lang === 'en' ? 'tree' : 'arbol'}`,
        `${familyName} — ${rootName} (${t('Tree', 'Árbol', 'Дерево')})`,
        isDark,
      );
      onNotify?.(
        t('HD PNG image downloaded', 'Imagen PNG en alta definición descargada', 'Изображение PNG (HD) скачано'),
        'success',
      );
    } catch {
      onNotify?.(
        t('Could not export PNG image', 'No se pudo exportar la imagen PNG', 'Не удалось экспортировать PNG'),
        'info',
      );
    }
  }, [familyRootId, familyName, root.n, rootName, isDark, lang, t, onNotify]);

  const updateTooltipPosition = useCallback((event: React.MouseEvent) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return;
    const rawX = event.clientX - rect.left;
    const rawY = event.clientY - rect.top;
    const clampedX = Math.max(12, Math.min(rect.width - 256, rawX + 16));
    const clampedY = Math.max(12, Math.min(rect.height - 150, rawY - 12));
    setTooltip((prev) => (prev ? { ...prev, x: clampedX, y: clampedY } : null));
  }, []);

  const handleNodeMouseEnter = useCallback(
    (event: React.MouseEvent, node: HierarchyPointNode<TreeNode>, color: string) => {
      setHoveredNodeId(node.data.id);
      const rect = containerRef.current?.getBoundingClientRect();
      if (!rect) return;
      const rawX = event.clientX - rect.left;
      const rawY = event.clientY - rect.top;
      setTooltip({
        node: node.data,
        depth: node.depth,
        x: Math.max(12, Math.min(rect.width - 256, rawX + 16)),
        y: Math.max(12, Math.min(rect.height - 150, rawY - 12)),
        color,
      });
    },
    [],
  );

  const handleNodeMouseLeave = useCallback(() => {
    setHoveredNodeId(null);
    setTooltip(null);
  }, []);

  // Partition links into dim / highlighted A / highlighted B layers
  const { dimLinks, branchALinks, branchBLinks } = useMemo(() => {
    const dim: HierarchyPointLink<TreeNode>[] = [];
    const hlA: HierarchyPointLink<TreeNode>[] = [];
    const hlB: HierarchyPointLink<TreeNode>[] = [];

    for (const link of layout.links) {
      const sId = link.source.data.id;
      const tId = link.target.data.id;

      if (comparison) {
        const isBranchB = comparison.branchBIds.has(sId) && comparison.branchBIds.has(tId);
        const isBranchA =
          (comparison.commonPrefixIds.has(sId) && comparison.commonPrefixIds.has(tId)) ||
          (comparison.branchAIds.has(sId) && comparison.branchAIds.has(tId));
        if (isBranchB) {
          hlB.push(link);
        } else if (isBranchA || (hoveredAncestorIds.has(sId) && hoveredAncestorIds.has(tId))) {
          hlA.push(link);
        } else {
          dim.push(link);
        }
      } else {
        const isLineage =
          (hasSelectedPath && highlightedPathIds.has(sId) && highlightedPathIds.has(tId)) ||
          (hoveredAncestorIds.has(sId) && hoveredAncestorIds.has(tId));
        if (isLineage) {
          hlA.push(link);
        } else {
          dim.push(link);
        }
      }
    }

    return { dimLinks: dim, branchALinks: hlA, branchBLinks: hlB };
  }, [layout.links, comparison, hasSelectedPath, highlightedPathIds, hoveredAncestorIds]);

  const showFloatingMap = familyGeoPoints.length > 0;

  // Solitary isolate tree view (e.g. Basque, Pirahã, Sumerian)
  if (isSingleLeafRoot) {
    const nodeColor = getNodeColor(root, colorMode, isDark, cladeColorMap);
    const aesMeta = getAesMeta(root.aes, isDark, lang);
    const levelLabel = formatLevelLabel(root.l, true, 'isolate', lang);

    return (
      <div
        ref={containerRef}
        className="relative flex h-full w-full flex-col items-center justify-center overflow-y-auto bg-[var(--bg-canvas)] px-4 pt-6 pb-28"
        style={{
          backgroundImage: isDark
            ? 'radial-gradient(circle at 50% 35%, color-mix(in srgb, #4CD4A0 10%, transparent), transparent 60%)'
            : 'radial-gradient(circle at 50% 35%, color-mix(in srgb, #C04A2E 8%, transparent), transparent 60%)',
        }}
      >
        <div
          className="flex w-full max-w-md flex-col items-center rounded-3xl border border-[var(--border-color)] px-6 py-7 text-center shadow-lg backdrop-blur-sm sm:px-8"
          style={{ backgroundColor: 'color-mix(in srgb, var(--bg-panel) 94%, transparent)' }}
        >
          {/* Illustrated solitary sapling */}
          <div className="mb-3">
            <svg
              viewBox="0 0 180 140"
              className="hero-tree-sway h-28 w-36 overflow-visible"
              aria-hidden="true"
            >
              <defs>
                <radialGradient id="isolate-glow" cx="50%" cy="42%" r="50%">
                  <stop offset="0%" stopColor={nodeColor} stopOpacity={isDark ? 0.34 : 0.22} />
                  <stop offset="100%" stopColor={nodeColor} stopOpacity={0} />
                </radialGradient>
              </defs>
              <circle cx={90} cy={56} r={54} fill="url(#isolate-glow)" />
              <ellipse cx={90} cy={123} rx={52} ry={5.5} fill={trunkColor} fillOpacity={0.18} />
              {/* Roots */}
              <path
                d="M90,115 C84,120 68,122 52,126 M90,115 C96,120 112,122 128,126 M90,116 C89,122 86,125 80,128 M90,116 C92,122 97,125 104,128"
                stroke={trunkColor}
                strokeWidth={2.2}
                strokeLinecap="round"
                fill="none"
                strokeOpacity={0.75}
              />
              {/* Trunk */}
              <path
                d="M84,116 C85,96 86,78 88,62 L92,62 C94,78 95,96 96,116 Z"
                fill={trunkColor}
              />
              {/* Side twigs */}
              <path d="M89,80 C76,74 68,66 64,58" stroke={trunkColor} strokeWidth={2.6} strokeLinecap="round" fill="none" />
              <path d="M91,76 C104,70 112,62 117,54" stroke={trunkColor} strokeWidth={2.4} strokeLinecap="round" fill="none" />
              {/* Solitary foliage crown */}
              <g className="tree-canopy-bloom">
                <ellipse cx={62} cy={56} rx={16} ry={11} transform="rotate(-24 62 56)" fill={nodeColor} fillOpacity={0.82} />
                <ellipse cx={118} cy={52} rx={16} ry={11} transform="rotate(24 118 52)" fill={nodeColor} fillOpacity={0.82} />
                <ellipse cx={90} cy={42} rx={22} ry={16} fill={nodeColor} fillOpacity={0.94} />
                <ellipse cx={80} cy={48} rx={15} ry={11} fill={nodeColor} fillOpacity={0.88} />
                <ellipse cx={102} cy={48} rx={14} ry={10} fill={nodeColor} fillOpacity={0.88} />
                <circle cx={88} cy={38} r={5} fill="#ffffff" fillOpacity={0.22} />
              </g>
            </svg>
          </div>

          <span className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-secondary)]">
            {levelLabel}
            <span className="opacity-45">·</span>
            {formatCategoryLabel(root.k, lang)}
          </span>

          <h2 className="font-serif-editorial text-3xl font-medium tracking-tight text-[var(--text-primary)]">
            {rootName}
          </h2>

          <div className="font-mono-code mt-2 flex flex-wrap items-center justify-center gap-2 text-xs text-[var(--text-secondary)]">
            <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5">{root.id}</span>
            {root.iso && (
              <span className="rounded bg-[var(--bg-subtle)] px-2 py-0.5 uppercase">
                ISO {root.iso}
              </span>
            )}
          </div>

          <div className="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-[var(--text-secondary)]">
            {root.m && <span>{getMacroareaName(root.m, lang)}</span>}
            {aesMeta && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: aesMeta.color }} />
                {aesMeta.label}
              </span>
            )}
          </div>

          {familyGeoPoints.length > 0 && (
            <div className="mt-4 w-full">
              <WorldMiniMap
                variant="embedded"
                familyPoints={familyGeoPoints}
                selectedPoints={selectedGeoPoints}
                accentColor={nodeColor}
                isDark={isDark}
                focusLabel={rootName}
                title={t('World location', 'Ubicación en el mundo', 'Положение в мире')}
              />
            </div>
          )}

          <p className="mt-4 flex items-start gap-2 rounded-xl border border-[var(--border-color)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-left text-xs leading-relaxed text-[var(--text-secondary)]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            <span>
              {root.dc > 0 && !showDialects
                ? lang === 'ru'
                  ? `Зафиксировано ${formatNumber(root.dc)} ${pluralRu(root.dc, 'диалект', 'диалекта', 'диалектов')}. Включите «Диалекты», чтобы показать его ветви.`
                  : lang === 'en'
                    ? `Has ${formatNumber(root.dc)} documented ${root.dc === 1 ? 'dialect' : 'dialects'}. Turn on "Dialects" to reveal its branches.`
                    : `Tiene ${formatNumber(root.dc)} ${root.dc === 1 ? 'dialecto registrado' : 'dialectos registrados'}. Activa «Dialectos» para desplegar sus brotes.`
                : t(
                    'A solitary tree: no proven genealogical relationship with any other language family in the world.',
                    'Un árbol solitario: no tiene parentesco genealógico demostrado con ninguna otra familia del mundo.',
                    'Одинокое древо: нет доказанного родства ни с одной другой языковой семьёй мира.',
                  )}
            </span>
          </p>

          <button
            type="button"
            onClick={() => onSelectNode(root)}
            className="mt-4 inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-[var(--accent-secondary)] px-4 py-2 text-xs font-medium text-white transition-opacity hover:opacity-90"
          >
            {t('Open details in inspector', 'Abrir ficha en el inspector', 'Открыть карточку языка')}
          </button>
        </div>

        <TreeToolbar
          mode="organic"
          visibleNodeCount={1}
          visibleLanguageCount={root.l === 'l' ? 1 : 0}
          totalFamilyLanguages={Math.max(totalFamilyLanguages, root.lc)}
          showDialects={showDialects}
          showSpecial={showSpecial}
          onToggleDialects={onToggleDialects}
          onToggleSpecial={onToggleSpecial}
          colorMode={colorMode}
          onColorModeChange={setColorMode}
          radialLayout={layoutMode}
          onRadialLayoutChange={setLayoutMode}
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
          onPlayLineage={onPlayLineage}
          isAnimatingLineage={isAnimatingLineage}
          isDark={isDark}
        />
      </div>
    );
  }

  const rootBadgeColor = isDark ? '#e8dfd1' : '#2d261e';
  const totalLangs = Math.max(totalFamilyLanguages, root.lc);
  const rootLangLabel =
    lang === 'ru'
      ? `${formatNumber(totalLangs)} ${pluralRu(totalLangs, 'язык', 'языка', 'языков')}`
      : lang === 'en'
        ? `${formatNumber(totalLangs)} ${totalLangs === 1 ? 'language' : 'languages'}`
        : `${formatNumber(totalLangs)} ${totalLangs === 1 ? 'lengua' : 'lenguas'}`;
  const rootLabelWidth = Math.max(118, estimateTextWidth(truncateLabel(rootName, 28), 14.5) + 34);
  const ambientGlowColor = isDark ? '#4CD4A0' : '#D99B52';

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden bg-[var(--bg-canvas)]"
      style={{
        backgroundImage: isDark
          ? 'radial-gradient(ellipse 70% 55% at 50% 62%, rgba(44, 72, 92, 0.24), transparent 72%), radial-gradient(circle, rgba(148,163,184,0.12) 0.75px, transparent 0.75px)'
          : 'radial-gradient(ellipse 75% 60% at 50% 65%, rgba(232, 198, 135, 0.22), transparent 72%), radial-gradient(circle, rgba(130,115,92,0.12) 0.75px, transparent 0.75px)',
        backgroundSize: '100% 100%, 32px 32px',
      }}
    >
      <svg
        ref={svgRef}
        className="tree-canvas-svg block h-full w-full cursor-grab active:cursor-grabbing"
        role="img"
        aria-label={t(
          `Organic phylogenetic tree of ${rootName}`,
          `Árbol filogenético orgánico de ${rootName}`,
          `Органическое филогенетическое древо: ${rootName}`,
        )}
      >
        <defs>
          <radialGradient id="organic-canopy-halo" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor={ambientGlowColor} stopOpacity={isDark ? 0.14 : 0.12} />
            <stop offset="55%" stopColor={ambientGlowColor} stopOpacity={isDark ? 0.05 : 0.04} />
            <stop offset="100%" stopColor={ambientGlowColor} stopOpacity={0} />
          </radialGradient>
          <linearGradient id="organic-trunk-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={trunkColor} stopOpacity={0.95} />
            <stop offset="100%" stopColor={isDark ? '#6f5946' : '#563c29'} stopOpacity={0.92} />
          </linearGradient>
        </defs>

        <g ref={zoomLayerRef}>
          {/* Soft atmospheric canopy halo */}
          <ellipse
            cx={0}
            cy={-layout.radius * 0.56}
            rx={layout.radius * 1.18}
            ry={layout.radius * 0.72}
            fill="url(#organic-canopy-halo)"
            pointerEvents="none"
          />

          {/* Subtle botanical ground arcs & grounded trunk with roots */}
          <g aria-hidden="true" pointerEvents="none">
            <ellipse
              cx={0}
              cy={115}
              rx={Math.max(150, Math.min(260, layout.radius * 0.34))}
              ry={16}
              fill={trunkColor}
              fillOpacity={isDark ? 0.12 : 0.09}
            />
            <path
              d="M-190,118 Q0,104 190,118"
              fill="none"
              stroke={trunkColor}
              strokeOpacity={0.22}
              strokeWidth={1}
              strokeDasharray="4 6"
            />
            <path
              d="M-135,124 Q0,112 135,124"
              fill="none"
              stroke={trunkColor}
              strokeOpacity={0.18}
              strokeWidth={1}
            />
            {/* 5 graceful tapered roots */}
            <path d="M-9,84 C-22,102 -50,112 -96,118 C-62,115 -28,110 -4,94 Z" fill="url(#organic-trunk-grad)" opacity={0.85} />
            <path d="M-6,90 C-14,106 -30,116 -54,122 C-30,117 -10,110 0,98 Z" fill="url(#organic-trunk-grad)" opacity={0.92} />
            <path d="M-4,94 C-2,108 0,116 -2,124 C3,116 5,108 5,94 Z" fill="url(#organic-trunk-grad)" opacity={0.9} />
            <path d="M6,90 C15,106 32,116 56,122 C31,117 11,110 0,98 Z" fill="url(#organic-trunk-grad)" opacity={0.92} />
            <path d="M9,84 C22,102 52,112 98,118 C64,115 28,110 4,94 Z" fill="url(#organic-trunk-grad)" opacity={0.85} />
            {/* Organic tapered trunk */}
            <path
              d="M-13,4 C-14,32 -18,62 -23,94 L23,94 C18,62 14,32 13,4 Z"
              fill="url(#organic-trunk-grad)"
            />
            <path
              d="M-5,10 C-6,36 -8,64 -9,90"
              stroke={isDark ? '#ead9c3' : '#fff7eb'}
              strokeOpacity={0.18}
              strokeWidth={1.6}
              strokeLinecap="round"
              fill="none"
            />
          </g>

          {/* Tapered organic branches (background / unhighlighted) */}
          <g aria-hidden="true">
            {dimLinks.map((link) => {
              const target = link.target.data;
              const isNew = newlyAddedIds.has(target.id);
              const w0 = branchHalfWidth(link.source.data.lc, proportionalBranches, link.source.depth === 0);
              const w1 = branchHalfWidth(target.lc, proportionalBranches, false);
              const d = buildTaperedOrganicBranch(link.source.x, link.source.y, link.target.x, link.target.y, w0, w1);
              const fill =
                colorMode === 'branch'
                  ? getNodeColor(target, 'branch', isDark, cladeColorMap)
                  : colorMode === 'level'
                    ? trunkColor
                    : getNodeColor(target, colorMode, isDark, cladeColorMap);
              const opacity = hasActiveHighlight ? (isDark ? 0.42 : 0.38) : isDark ? 0.78 : 0.8;
              return (
                <path
                  key={`${link.source.data.id}->${target.id}`}
                  d={d}
                  fill={fill}
                  fillOpacity={opacity}
                  className={isNew ? 'tree-branch-sprout' : undefined}
                  style={{ transition: 'fill-opacity 200ms ease, fill 220ms ease' }}
                />
              );
            })}
          </g>

          {/* Highlighted branch A / common lineage tapered branches + animated sap flow */}
          <g aria-hidden="true">
            {branchALinks.map((link) => {
              const target = link.target.data;
              const w0 = Math.max(2.6, branchHalfWidth(link.source.data.lc, proportionalBranches, link.source.depth === 0));
              const w1 = Math.max(1.8, branchHalfWidth(target.lc, proportionalBranches, false));
              const tapered = buildTaperedOrganicBranch(link.source.x, link.source.y, link.target.x, link.target.y, w0, w1);
              const spine = buildOrganicSpinePath(link.source.x, link.source.y, link.target.x, link.target.y);
              const branchColor = comparison
                ? 'var(--accent-lineage)'
                : getNodeColor(target, colorMode, isDark, cladeColorMap);
              return (
                <g key={`hla-${link.source.data.id}->${target.id}`}>
                  <path d={tapered} fill={branchColor} fillOpacity={0.96} />
                  <path
                    d={spine}
                    fill="none"
                    stroke={isDark ? '#fff7eb' : '#ffffff'}
                    strokeOpacity={0.78}
                    strokeWidth={Math.max(1.4, w1 * 0.72)}
                    strokeLinecap="round"
                    className="sap-flow-line"
                  />
                </g>
              );
            })}
          </g>

          {/* Highlighted branch B (MRCA comparison) */}
          {branchBLinks.length > 0 && (
            <g aria-hidden="true">
              {branchBLinks.map((link) => {
                const target = link.target.data;
                const w0 = Math.max(2.6, branchHalfWidth(link.source.data.lc, proportionalBranches, link.source.depth === 0));
                const w1 = Math.max(1.8, branchHalfWidth(target.lc, proportionalBranches, false));
                const tapered = buildTaperedOrganicBranch(link.source.x, link.source.y, link.target.x, link.target.y, w0, w1);
                const spine = buildOrganicSpinePath(link.source.x, link.source.y, link.target.x, link.target.y);
                return (
                  <g key={`hlb-${link.source.data.id}->${target.id}`}>
                    <path d={tapered} fill="var(--accent-secondary)" fillOpacity={0.96} />
                    <path
                      d={spine}
                      fill="none"
                      stroke="#ffffff"
                      strokeOpacity={0.75}
                      strokeWidth={Math.max(1.4, w1 * 0.7)}
                      strokeLinecap="round"
                      className="sap-flow-line"
                    />
                  </g>
                );
              })}
            </g>
          )}

          {/* Botanical nodes: forks, foliage crowns, almond leaves & buds */}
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
              const isNew = newlyAddedIds.has(data.id);
              const isMrca = comparison?.mrca.id === data.id;
              const inBranchA = Boolean(
                comparison && (comparison.commonPrefixIds.has(data.id) || comparison.branchAIds.has(data.id)),
              );
              const inBranchB = Boolean(comparison && comparison.branchBIds.has(data.id) && !isMrca);
              const inLineage = comparison
                ? inBranchA || inBranchB || hoveredAncestorIds.has(data.id)
                : activeLineageIds.has(data.id);
              const isFilterMatch = Boolean(hasActiveFilter && filterMatchIds?.has(data.id));
              const isDimmed = hasActiveHighlight && !inLineage && !isFilterMatch;
              const isDialect = data.l === 'd';
              const isLanguage = data.l === 'l';
              const baseColor = getNodeColor(data, colorMode, isDark, cladeColorMap);
              const filterAmber = isDark ? '#F59E0B' : '#D97706';
              const activeStroke = isFilterMatch || isMrca
                ? filterAmber
                : inBranchB
                  ? 'var(--accent-secondary)'
                  : baseColor;

              const pos = toXY(node.x, node.y);
              const isRightHalf = node.x >= 0;
              const deg = (node.x * 180) / Math.PI;
              const labelRot = isRightHalf ? deg - 90 : deg + 90;
              const crownR = isCollapsed ? getCanopyRadius(data.lc) : 0;
              const nodeOpacity = isDimmed ? (isDark ? 0.56 : 0.52) : 1;

              const showForkLabel = isExpanded && !isRoot && visibleInternalLabelIds.has(data.id);
              const badgeCount = isCollapsed ? formatCollapsedCount(data, showDialects, formatNumber) : '';
              const labelText = truncateLabel(nameOf(data), isCollapsed ? 28 : 30);
              const leafLabelOffset = isCollapsed ? crownR + 10 : isLanguage ? 16 : 10;

              return (
                <g
                  key={data.id}
                  transform={`translate(${pos.x.toFixed(1)},${pos.y.toFixed(1)})`}
                  className="tree-node"
                  style={{ opacity: nodeOpacity, transition: 'opacity 180ms ease' }}
                  onClick={(e) => {
                    e.stopPropagation();
                    if (isCollapsed) {
                      pendingFollowNodeRef.current = data.id;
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
                  onMouseEnter={(e) => handleNodeMouseEnter(e, node, baseColor)}
                  onMouseMove={updateTooltipPosition}
                  onMouseLeave={handleNodeMouseLeave}
                  role="treeitem"
                  aria-expanded={hasChildren ? isExpanded : undefined}
                  aria-selected={isSelected}
                  aria-label={`${nameOf(data)} (${formatLevelLabel(data.l, isRoot, undefined, lang)})`}
                >
                  {/* Inner animated wrapper so CSS transform NEVER overrides SVG translate */}
                  <g className={isNew ? 'tree-canopy-bloom' : undefined}>
                    {/* Filter match ring */}
                    {isFilterMatch && (
                      <circle
                        r={isCollapsed ? crownR + 6 : 11}
                        fill="none"
                        stroke={filterAmber}
                        strokeWidth={2.2}
                        pointerEvents="none"
                      />
                    )}

                    {/* MRCA anchor ring */}
                    {isMrca && (
                      <>
                        <circle
                          r={isCollapsed ? crownR + 7 : 13}
                          fill="color-mix(in srgb, #D97706 18%, transparent)"
                          stroke={filterAmber}
                          strokeWidth={2.2}
                          pointerEvents="none"
                        />
                        <g transform="translate(0, -24)" pointerEvents="none">
                          <rect x={-54} y={-9} width={108} height={17} rx={8.5} fill={filterAmber} />
                          <text x={0} y={3.2} textAnchor="middle" fontSize={9.5} fontWeight={600} fill="#FFFFFF">
                            {t('Common ancestor', 'Ancestro común', 'Общий предок')}
                          </text>
                        </g>
                      </>
                    )}

                    {/* Selection / Focus pulse ring */}
                    {(isSelected || isPulsing) && !isMrca && !isRoot && (
                      <circle
                        key={isPulsing ? `pulse-${focusVersion}` : `sel-${data.id}`}
                        r={isCollapsed ? crownR + 5 : 9.5}
                        fill="none"
                        stroke={activeStroke}
                        strokeWidth={isPulsing ? 2.4 : 1.7}
                        className="node-selected-pulse"
                        pointerEvents="none"
                      />
                    )}

                    {/* Root nameplate anchored smoothly at trunk collar */}
                    {isRoot ? (
                      <g>
                        <circle r={12} fill={trunkColor} stroke="var(--bg-canvas)" strokeWidth={2.5} />
                        <g transform="translate(0, 26)">
                          <rect
                            x={-rootLabelWidth / 2}
                            y={-15}
                            width={rootLabelWidth}
                            height={34}
                            rx={12}
                            fill={isDark ? '#1a202a' : '#fffdf8'}
                            stroke={trunkColor}
                            strokeWidth={1.6}
                            strokeOpacity={0.75}
                          />
                          <text
                            x={0}
                            y={-1}
                            textAnchor="middle"
                            fontSize={13.5}
                            fontWeight={600}
                            className="font-serif-editorial"
                            fill={rootBadgeColor}
                          >
                            {truncateLabel(nameOf(data), 28)}
                          </text>
                          <text
                            x={0}
                            y={12}
                            textAnchor="middle"
                            fontSize={9.5}
                            className="font-mono-code"
                            fill="var(--text-muted)"
                          >
                            {rootLangLabel}
                          </text>
                        </g>
                      </g>
                    ) : isCollapsed ? (
                      /* Lush layered foliage crown for collapsed subfamilies */
                      <g className="tree-leaf-interactive">
                        <circle
                          r={crownR + 3.2}
                          fill={baseColor}
                          fillOpacity={isDark ? 0.14 : 0.1}
                          stroke={baseColor}
                          strokeWidth={1.35}
                          strokeOpacity={isSelected || isHovered ? 0.95 : 0.72}
                          strokeDasharray="3.5 2.5"
                          pointerEvents="none"
                        />
                        <ellipse
                          cx={-crownR * 0.34}
                          cy={crownR * 0.1}
                          rx={crownR * 0.72}
                          ry={crownR * 0.56}
                          transform={`rotate(-22 ${-crownR * 0.34} ${crownR * 0.1})`}
                          fill={baseColor}
                          fillOpacity={0.78}
                        />
                        <ellipse
                          cx={crownR * 0.34}
                          cy={crownR * 0.08}
                          rx={crownR * 0.72}
                          ry={crownR * 0.56}
                          transform={`rotate(22 ${crownR * 0.34} ${crownR * 0.08})`}
                          fill={baseColor}
                          fillOpacity={0.78}
                        />
                        <ellipse
                          cx={0}
                          cy={-crownR * 0.14}
                          rx={crownR * 0.82}
                          ry={crownR * 0.68}
                          fill={baseColor}
                          fillOpacity={0.94}
                          stroke={isSelected || isHovered ? 'var(--text-primary)' : 'var(--bg-canvas)'}
                          strokeWidth={isSelected || isHovered ? 1.8 : 1.3}
                        />
                        <text
                          x={0}
                          y={3.2}
                          textAnchor="middle"
                          fontSize={crownR > 13 ? 10 : 8.5}
                          fontWeight={700}
                          className="font-mono-code"
                          fill="#ffffff"
                          style={{
                            paintOrder: 'stroke fill',
                            stroke: 'rgba(0,0,0,0.28)',
                            strokeWidth: '1.8px',
                          }}
                          pointerEvents="none"
                        >
                          {badgeCount}
                        </text>
                      </g>
                    ) : isExpanded ? (
                      /* Internal organic fork knot */
                      <g className="tree-leaf-interactive">
                        <circle
                          r={isSelected || isHovered ? 6 : 4.2}
                          fill={baseColor}
                          stroke="var(--bg-canvas)"
                          strokeWidth={1.6}
                        />
                        {(isSelected || isHovered) && (
                          <text
                            x={0}
                            y={3.1}
                            textAnchor="middle"
                            fontSize={9}
                            fontWeight={700}
                            fill="#ffffff"
                            pointerEvents="none"
                          >
                            −
                          </text>
                        )}
                      </g>
                    ) : isDialect ? (
                      /* Delicate blossom / bud diamond for dialects */
                      <g transform={`rotate(${deg})`} className="tree-leaf-interactive">
                        <path
                          d="M0,-5.5 L3.8,0 L0,4.2 L-3.8,0 Z"
                          fill={isSelected ? baseColor : 'var(--bg-canvas)'}
                          stroke={baseColor}
                          strokeWidth={1.5}
                        />
                      </g>
                    ) : (
                      /* Actual botanical almond leaf oriented along twig angle */
                      <g transform={`rotate(${deg})`} className="tree-leaf-interactive">
                        <path
                          d="M0,2 C-5.5,-2.5 -5.8,-10.5 0,-15.5 C5.8,-10.5 5.5,-2.5 0,2 Z"
                          fill={isFilterMatch ? filterAmber : baseColor}
                          stroke={
                            isSelected || isHovered
                              ? isDark ? '#ffffff' : '#1c1b18'
                              : 'var(--bg-canvas)'
                          }
                          strokeWidth={isSelected || isHovered ? 1.6 : 1.0}
                        />
                        <path
                          d="M0,0.5 L0,-11.5"
                          stroke="#ffffff"
                          strokeOpacity={0.55}
                          strokeWidth={0.9}
                          strokeLinecap="round"
                          pointerEvents="none"
                        />
                      </g>
                    )}

                    {/* Generous invisible hit target for easy touch on mobile */}
                    <circle r={isCollapsed ? Math.max(15, crownR + 4) : 13} fill="transparent" />
                  </g>

                  {/* Labels */}
                  {showForkLabel && (
                    <g transform="translate(0, -14)" pointerEvents="none">
                      {(() => {
                        const txt = truncateLabel(nameOf(data), 22);
                        const pw = estimateTextWidth(txt, 9.8) + 12;
                        return (
                          <>
                            <rect
                              x={-pw / 2}
                              y={-9}
                              width={pw}
                              height={16}
                              rx={8}
                              fill={isDark ? 'rgba(14,18,23,0.88)' : 'rgba(250,247,240,0.92)'}
                              stroke={isSelected || isHovered ? baseColor : 'var(--border-color)'}
                              strokeWidth={isSelected || isHovered ? 1.3 : 0.9}
                            />
                            <text
                              x={0}
                              y={2.8}
                              textAnchor="middle"
                              fontSize={9.6}
                              fontWeight={isSelected || isHovered || inLineage ? 600 : 500}
                              fill={isSelected || isHovered ? baseColor : 'var(--text-primary)'}
                            >
                              {txt}
                            </text>
                          </>
                        );
                      })()}
                    </g>
                  )}

                  {!isRoot && !isExpanded && (
                    <g transform={`rotate(${labelRot.toFixed(1)})`} pointerEvents="none">
                      <text
                        x={isRightHalf ? leafLabelOffset : -leafLabelOffset}
                        y={3.5}
                        textAnchor={isRightHalf ? 'start' : 'end'}
                        className="tree-node-label"
                        fontSize={isCollapsed ? 11.4 : isDialect ? 9.6 : 10.6}
                        fontWeight={
                          isCollapsed ||
                          isSelected ||
                          isHovered ||
                          isFilterMatch ||
                          comparison?.nodeA.id === data.id ||
                          comparison?.nodeB.id === data.id
                            ? 600
                            : 500
                        }
                        fontStyle={isDialect ? 'italic' : 'normal'}
                        fill={
                          isFilterMatch
                            ? filterAmber
                            : inBranchB && comparison?.nodeB.id === data.id
                              ? 'var(--accent-secondary)'
                              : isSelected || isHovered
                                ? baseColor
                                : isDialect
                                  ? 'var(--text-secondary)'
                                  : 'var(--text-primary)'
                        }
                      >
                        <title>{nameOf(data)}</title>
                        {labelText}
                        {isCollapsed && badgeCount && (
                          <tspan className="font-mono-code" fontSize={9.6} fontWeight={500} fill="var(--text-muted)">
                            {` ${badgeCount}`}
                          </tspan>
                        )}
                      </text>
                    </g>
                  )}
                </g>
              );
            })}
          </g>
        </g>
      </svg>

      {/* Subtle empty comparison / focus chip when hovering or selecting deep node */}
      {comparison && (
        <div className="pointer-events-none absolute top-3 left-3 z-10 hidden items-center gap-2 rounded-full border border-[var(--border-color)] bg-[var(--bg-panel)]/90 px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] shadow-sm backdrop-blur-md md:inline-flex">
          <Focus className="h-3 w-3 text-[#D97706] dark:text-[#F59E0B]" />
          <span>
            {t(
              'Compared branches highlighted live',
              'Ramas comparadas resaltadas en vivo',
              'Сравниваемые ветви подсвечены',
            )}
          </span>
        </div>
      )}

      {/* Floating interactive World Mini-Map: always visible on desktop (collapsible), toggled on mobile */}
      {showFloatingMap && desktopMapOpen && (
        <div className="pointer-events-none fixed bottom-[6.4rem] left-3 z-20 hidden md:block">
          <WorldMiniMap
            variant="floating"
            familyPoints={familyGeoPoints}
            selectedPoints={selectedGeoPoints}
            accentColor={activeAccentColor}
            isDark={isDark}
            focusLabel={selectedNode ? nameOf(selectedNode) : rootName}
            onSelectNodeId={onSelectNodeById}
          />
        </div>
      )}

      {showFloatingMap && mobileMapOpen && (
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

      {/* Hover Tooltip */}
      {tooltip && (
        <div
          className="pointer-events-none absolute z-30 w-60 rounded-xl border border-[var(--border-color)] px-3 py-2.5 text-xs shadow-xl backdrop-blur-md"
          style={{
            left: tooltip.x,
            top: tooltip.y,
            backgroundColor: 'color-mix(in srgb, var(--bg-panel) 95%, transparent)',
          }}
        >
          <div className="flex items-start gap-2">
            <span
              className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: tooltip.color }}
              aria-hidden="true"
            />
            <div className="min-w-0 flex-1">
              <div className="font-serif-editorial truncate text-sm font-semibold text-[var(--text-primary)]">
                {getDisplayName(tooltip.node, lang)}
              </div>
              {tooltip.node.en && (
                <div className="truncate text-[11px] text-[var(--text-muted)] italic">
                  {tooltip.node.en}
                </div>
              )}
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                {formatLevelLabel(tooltip.node.l, tooltip.depth === 0, undefined, lang)}
                {tooltip.node.iso ? ` · ${tooltip.node.iso.toUpperCase()}` : ''}
              </div>
            </div>
          </div>

          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 border-t border-[var(--border-color)] pt-1.5 text-[10px] text-[var(--text-muted)]">
            {tooltip.node.lc > 0 && (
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
            {tooltip.node.sp && tooltip.node.sp > 0 && (
              <span>
                ~{formatSpeakerCompact(tooltip.node.sp, lang)}{' '}
                {t('speakers', 'hablantes', 'нос.')}
              </span>
            )}
            {tooltip.node.m && <span>{getMacroareaName(tooltip.node.m, lang)}</span>}
            {tooltip.node.aes && getAesMeta(tooltip.node.aes, isDark, lang) && (
              <span style={{ color: getAesMeta(tooltip.node.aes, isDark, lang)!.color }}>
                {getAesMeta(tooltip.node.aes, isDark, lang)!.shortLabel}
              </span>
            )}
          </div>
          {tooltip.node.ch && tooltip.node.ch.length > 0 && (
            <div className="mt-1 text-[10px] font-medium" style={{ color: tooltip.color }}>
              {expandedIds.has(tooltip.node.id)
                ? t('Tap again to fold branch', 'Toca otra vez para recoger rama', 'Нажмите ещё раз, чтобы свернуть')
                : t('Tap to open this canopy →', 'Toca para abrir esta copa →', 'Нажмите, чтобы раскрыть крону →')}
            </div>
          )}
        </div>
      )}

      <TreeToolbar
        mode="organic"
        visibleNodeCount={layout.visibleCount}
        visibleLanguageCount={layout.visibleLanguageCount}
        totalFamilyLanguages={Math.max(totalFamilyLanguages, root.lc)}
        showDialects={showDialects}
        showSpecial={showSpecial}
        onToggleDialects={onToggleDialects}
        onToggleSpecial={onToggleSpecial}
        colorMode={colorMode}
        onColorModeChange={setColorMode}
        radialLayout={layoutMode}
        onRadialLayoutChange={setLayoutMode}
        proportionalBranches={proportionalBranches}
        onToggleProportionalBranches={() => setProportionalBranches((p) => !p)}
        hasSelection={Boolean(selectedNodeId)}
        canExpandMore={layout.canExpandMore}
        canCollapse={layout.canCollapse}
        onZoomIn={handleZoomIn}
        onZoomOut={handleZoomOut}
        onFit={() => fitTree(420)}
        onFocusSelected={() => {
          if (selectedNodeId) focusNode(selectedNodeId, 480, 0.92);
        }}
        onExpandOneLevel={onExpandOneLevel}
        onExpandAll={onExpandAll}
        onCollapseAll={onCollapseAll}
        onCopyShareLink={onCopyShareLink}
        onExportSvg={handleExportSvg}
        onExportPng={handleExportPng}
        onExportNewick={onExportNewick}
        mapOpen={size.width < 768 ? mobileMapOpen : desktopMapOpen}
        onToggleMap={
          showFloatingMap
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
