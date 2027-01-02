import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { Box, Focus, Info } from 'lucide-react';
import { exportCanvasPng } from '../../lib/exportUtils';
import { pluralRu, useLang } from '../../lib/i18n';
import {
  TRUNK_COLORS,
  computeCladeColorMap,
  formatCategoryLabel,
  formatLevelLabel,
  formatSpeakerCompact,
  getAesMeta,
  getMacroareaColor,
  getMacroareaName,
  getNodeColor,
} from '../../lib/theme';
import { getDisplayName, getShortName } from '../../lib/names';
import {
  buildAlmondLeafGeometry,
  buildMergedTaperedBranches,
  buildTrunkAndRootsGeometry,
  createRadialGlowTexture,
} from '../../lib/tree3dGeometry';
import {
  TREE3D_FLOOR_Y,
  computeTree3DLayout,
  sampleCubicBezier3D,
  type Tree3DLinkLayout,
  type Tree3DNodeLayout,
  type Vec3,
} from '../../lib/tree3dLayout';
import { collectGeoPoints } from '../../lib/treeUtils';
import type {
  ColorMode,
  RadialLayoutMode,
  TreeCanvasProps,
  TreeNode,
} from '../../types/glottolog';
import { WorldMiniMap } from '../WorldMiniMap';
import {
  TreeToolbar,
  type Camera3DPreset,
  type Label3DDensity,
} from './TreeToolbar';

export interface Tree3DViewProps extends TreeCanvasProps {
  onSwitchTo2D?: () => void;
}

interface TooltipState {
  node: TreeNode;
  depth: number;
  x: number;
  y: number;
  color: string;
}

interface LabelEntry {
  id: string;
  el: HTMLButtonElement;
  worldPos: THREE.Vector3;
  priority: number;
  width: number;
  height: number;
  alwaysShow: boolean;
  /** Moves aside to keep its place on screen instead of giving way */
  canShift: boolean;
}

const NO_LABEL_SHIFT = [0];
const LABEL_SHIFTS = [0, -27, 40, -54, 67];
/** Languages a branch needs for its name to be worth moving aside */
const BIG_BRANCH = 40;

interface SapParticleData {
  links: Tree3DLinkLayout[];
  t: Float32Array;
  speed: Float32Array;
  linkIndex: Uint16Array;
  colors: Float32Array;
}

const UP_VEC = new THREE.Vector3(0, 1, 0);

function truncateLabel(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

function getLinkRadius(lc: number, proportional: boolean, isRoot = false): number {
  if (isRoot) return proportional ? 3.2 : 1.7;
  if (!proportional) return 0.72;
  return 0.34 + Math.min(2.1, Math.pow(Math.log10(Math.max(1, lc) + 1), 1.25) * 0.62);
}

function getCanopyRadius3D(lc: number): number {
  return 3.2 + Math.min(6.4, Math.log10(Math.max(1, lc) + 1) * 2.2);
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
  if (node.lc > 0) return `+${fmt(node.lc)}`;
  if (showDialects && node.dc > 0) return `+${fmt(node.dc)}d`;
  return `+${fmt(childCount)}`;
}

function getPresetCameraPose(
  preset: Camera3DPreset,
  center: Vec3,
  radius: number,
  isIsolate: boolean,
  aspect = 1.5,
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const safeAspect = Math.max(0.42, aspect || 1.5);
  const isPortrait = safeAspect < 1;

  if (isIsolate) {
    const isoScale = isPortrait ? Math.min(2.0, 0.96 / safeAspect) : 1;
    const targetX = isPortrait ? 0 : -12;
    if (preset === 'canopy') {
      return {
        pos: new THREE.Vector3(0, 128 * isoScale, 92 * isoScale),
        target: new THREE.Vector3(targetX, 16, 0),
      };
    }
    if (preset === 'understory') {
      return {
        pos: new THREE.Vector3(86 * isoScale, -10, 108 * isoScale),
        target: new THREE.Vector3(targetX, 16, 0),
      };
    }
    return {
      pos: new THREE.Vector3(
        106 * isoScale,
        48 * (isPortrait ? Math.min(1.4, isoScale) : 1),
        152 * isoScale,
      ),
      target: new THREE.Vector3(targetX, 14, 0),
    };
  }

  const aspectScale = isPortrait ? Math.min(2.2, 1.05 / safeAspect) : 1;
  const dist = Math.max(165, radius * 2.38) * aspectScale;
  const cx = center[0];
  const cy = center[1];
  const cz = center[2];

  if (preset === 'canopy') {
    return {
      pos: new THREE.Vector3(cx + dist * 0.18, cy + dist * 0.96, cz + dist * 0.42),
      target: new THREE.Vector3(cx, cy + 4, cz),
    };
  }
  if (preset === 'understory') {
    return {
      pos: new THREE.Vector3(cx + dist * 0.48, TREE3D_FLOOR_Y + 26, cz + dist * 0.56),
      target: new THREE.Vector3(cx, cy + 16, cz),
    };
  }
  if (isPortrait) {
    // The crown is wide and flat: seen from higher up it fills a tall screen better
    return {
      pos: new THREE.Vector3(cx + dist * 0.42, cy + dist * 0.72, cz + dist * 0.6),
      target: new THREE.Vector3(cx, cy - 2, cz),
    };
  }
  return {
    pos: new THREE.Vector3(cx + dist * 0.58, cy + dist * 0.34, cz + dist * 0.82),
    target: new THREE.Vector3(cx, cy - 2, cz),
  };
}

const FOG_DENSITY = { dark: 0.00062, light: 0.00048 };
/** Farther than this, fog thins out so a wide tree on a narrow screen keeps its colors. */
const FOG_FULL_DISTANCE = 420;

/** Entrance: the tree grows from its roots while the camera swings in. */
const INTRO_SECONDS = 2.2;
const INTRO_SWING = 0.75;
const INTRO_PULLBACK = 0.5;
const FULLY_GROWN_Y = 1e6;

const easeOutCubic = (k: number) => 1 - Math.pow(1 - k, 3);

/**
 * Keep a preset's viewing angle but move as close as the real tree allows,
 * leaving room for name labels, the hint and the toolbar.
 */
function fitPoseToTree(
  pose: { pos: THREE.Vector3; target: THREE.Vector3 },
  nodes: Tree3DNodeLayout[],
  fov: number,
  width: number,
  height: number,
): { pos: THREE.Vector3; target: THREE.Vector3 } {
  const back = pose.pos.clone().sub(pose.target).normalize();
  const right = new THREE.Vector3(0, 1, 0).cross(back).normalize();
  const up = back.clone().cross(right);
  const tanV = Math.tan(THREE.MathUtils.degToRad(fov / 2));
  const tanH = tanV * (width / height);

  const small = width < 768;
  const side = Math.min(0.3, (small ? 30 : 84) / width) * 2;
  const xMax = (1 - side) * tanH;
  const yMax = (1 - Math.min(0.25, 76 / height) * 2) * tanV;
  const yMin = -(1 - Math.min(0.3, (small ? 132 : 84) / height) * 2) * tanV;

  // Each point p must satisfy yMin <= (p.up - shift) / (dist - p.back) <= yMax, same for x
  let highX = -Infinity;
  let lowX = Infinity;
  let highY = -Infinity;
  let lowY = Infinity;
  const p = new THREE.Vector3();
  const add = (x: number, y: number, z: number) => {
    p.set(x, y, z).sub(pose.target);
    const px = p.dot(right);
    const py = p.dot(up);
    const pz = p.dot(back);
    highX = Math.max(highX, px + xMax * pz);
    lowX = Math.min(lowX, px - xMax * pz);
    highY = Math.max(highY, py + yMax * pz);
    lowY = Math.min(lowY, py + yMin * pz);
  };
  for (const { pos } of nodes) add(pos[0], pos[1], pos[2]);
  add(0, TREE3D_FLOOR_Y, 0);

  const dist = Math.min(
    1700,
    Math.max(90, (highX - lowX) / (2 * xMax), (highY - lowY) / (yMax - yMin)),
  );
  const shiftX = (highX + lowX) / 2;
  const shiftY = (highY - yMax * dist + lowY - yMin * dist) / 2;
  const target = pose.target
    .clone()
    .addScaledVector(right, shiftX)
    .addScaledVector(up, shiftY);
  return { pos: target.clone().addScaledVector(back, dist), target };
}

function buildAstrolabePedestal(isDark: boolean): THREE.Group {
  const group = new THREE.Group();
  const ringColor = isDark ? 0xe8b85c : 0x7a583e;
  const discColor = isDark ? 0x101822 : 0xe4dccb;

  // Soft ground disc
  const discGeo = new THREE.CircleGeometry(98, 64);
  discGeo.rotateX(-Math.PI / 2);
  const discMat = new THREE.MeshBasicMaterial({
    color: discColor,
    transparent: true,
    opacity: isDark ? 0.5 : 0.42,
    depthWrite: false,
  });
  const disc = new THREE.Mesh(discGeo, discMat);
  disc.position.y = TREE3D_FLOOR_Y - 0.35;
  group.add(disc);

  // 3 concentric engraved astrolabe rings
  const ringSpecs = [
    { r: 34, w: 0.45, opacity: isDark ? 0.42 : 0.34 },
    { r: 64, w: 0.38, opacity: isDark ? 0.28 : 0.24 },
    { r: 96, w: 0.55, opacity: isDark ? 0.36 : 0.28 },
  ];
  for (const spec of ringSpecs) {
    const rGeo = new THREE.RingGeometry(spec.r - spec.w, spec.r + spec.w, 96);
    rGeo.rotateX(-Math.PI / 2);
    const rMat = new THREE.MeshBasicMaterial({
      color: ringColor,
      transparent: true,
      opacity: spec.opacity,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const ring = new THREE.Mesh(rGeo, rMat);
    ring.position.y = TREE3D_FLOOR_Y;
    group.add(ring);
  }

  // 8 cardinal / diagonal compass ticks on the pedestal floor
  const tickPts: number[] = [];
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * Math.PI * 2;
    const isCardinal = i % 2 === 0;
    const inner = isCardinal ? 34 : 64;
    const outer = 96;
    tickPts.push(
      Math.cos(angle) * inner,
      TREE3D_FLOOR_Y + 0.08,
      Math.sin(angle) * inner,
      Math.cos(angle) * outer,
      TREE3D_FLOOR_Y + 0.08,
      Math.sin(angle) * outer,
    );
  }
  const tickGeo = new THREE.BufferGeometry();
  tickGeo.setAttribute('position', new THREE.Float32BufferAttribute(tickPts, 3));
  const tickMat = new THREE.LineBasicMaterial({
    color: ringColor,
    transparent: true,
    opacity: isDark ? 0.22 : 0.2,
  });
  group.add(new THREE.LineSegments(tickGeo, tickMat));

  return group;
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    if (
      child instanceof THREE.Mesh ||
      child instanceof THREE.Line ||
      child instanceof THREE.LineSegments ||
      child instanceof THREE.Points
    ) {
      child.geometry?.dispose();
      const mat = child.material;
      if (Array.isArray(mat)) {
        mat.forEach((m) => m.dispose());
      } else {
        mat?.dispose();
      }
      // instanceMatrix/instanceColor GPU buffers are only released by the mesh's own dispose event
      if (child instanceof THREE.InstancedMesh) {
        child.dispose();
      }
    }
  });
}

export function Tree3DView({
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
  onSwitchTo2D,
}: Tree3DViewProps) {
  const { lang, t, formatNumber } = useLang();
  const nameOf = useCallback((node: TreeNode) => getShortName(node, lang), [lang]);
  const rootName = nameOf(root);

  const [colorMode, setColorMode] = useState<ColorMode>('branch');
  const [layoutMode, setLayoutMode] = useState<RadialLayoutMode>('cluster');
  const [proportionalBranches, setProportionalBranches] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<Camera3DPreset>('gallery');
  const [autoOrbit, setAutoOrbit] = useState(false);
  const [labelDensity, setLabelDensity] = useState<Label3DDensity>('smart');
  const [showSapFlow, setShowSapFlow] = useState(true);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<TooltipState | null>(null);
  const [showHint, setShowHint] = useState(true);
  const [webglError, setWebglError] = useState<string | null>(null);
  const [mobileMapOpen, setMobileMapOpen] = useState(false);
  const [desktopMapOpen, setDesktopMapOpen] = useState(true);
  const [containerWidth, setContainerWidth] = useState(1024);

  const containerRef = useRef<HTMLDivElement>(null);
  const labelLayerRef = useRef<HTMLDivElement>(null);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const treeGroupRef = useRef<THREE.Group | null>(null);
  const pedestalGroupRef = useRef<THREE.Group | null>(null);
  const haloGroupRef = useRef<THREE.Group | null>(null);
  const sapPointsRef = useRef<THREE.Points | null>(null);
  const sapDataRef = useRef<SapParticleData | null>(null);
  const hitMeshRef = useRef<THREE.InstancedMesh | null>(null);
  const hitNodeIdsRef = useRef<string[]>([]);
  const labelsRef = useRef<LabelEntry[]>([]);
  const labelPoolRef = useRef<HTMLButtonElement[]>([]);

  const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
  const dirLightRef = useRef<THREE.DirectionalLight | null>(null);
  const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
  const underGlowLightRef = useRef<THREE.PointLight | null>(null);
  const glowTexRef = useRef<THREE.CanvasTexture | null>(null);

  const flyGoalRef = useRef<{ pos: THREE.Vector3; target: THREE.Vector3 } | null>(null);
  const introRef = useRef<{ elapsed: number; moveCamera: boolean } | null>(null);
  const [frameRequest, setFrameRequest] = useState<{ id: string } | null>(null);
  const lastActivationRef = useRef(-Infinity);
  const bloomStartRef = useRef<number>(0);
  const lastRootIdRef = useRef<string | null>(null);
  const lastFocusVersionRef = useRef(focusVersion);
  const lastFitVersionRef = useRef(fitVersion);
  const prevVisibleIdsRef = useRef<Set<string>>(new Set());
  const labelDensityRef = useRef<Label3DDensity>(labelDensity);
  const showSapFlowRef = useRef(showSapFlow);
  const reducedMotionRef = useRef(false);

  const pointerDownPosRef = useRef<{ x: number; y: number } | null>(null);
  const hoveredIdRef = useRef<string | null>(null);
  const selectedIdRef = useRef<string | null>(selectedNodeId);

  labelDensityRef.current = labelDensity;
  showSapFlowRef.current = showSapFlow;
  hoveredIdRef.current = hoveredNodeId;
  selectedIdRef.current = selectedNodeId;

  const isSingleLeafRoot = !root.ch || root.ch.length === 0;
  const trunkColor = isDark ? TRUNK_COLORS.dark : TRUNK_COLORS.light;

  const cladeColorMap = useMemo(
    () => computeCladeColorMap(root, isDark),
    [root, isDark],
  );

  const layout = useMemo(
    () => computeTree3DLayout(root, expandedIds, layoutMode),
    [root, expandedIds, layoutMode],
  );

  const layoutRef = useRef(layout);
  layoutRef.current = layout;

  const getFramedPose = useCallback(
    (preset: Camera3DPreset) => {
      const el = containerRef.current;
      const width = el?.clientWidth || 1200;
      const height = el?.clientHeight || 800;
      const { center, boundingRadius, nodes } = layoutRef.current;
      const pose = getPresetCameraPose(
        preset,
        center,
        boundingRadius,
        isSingleLeafRoot,
        width / height,
      );
      return isSingleLeafRoot
        ? pose
        : fitPoseToTree(pose, nodes, cameraRef.current?.fov ?? 44, width, height);
    },
    [isSingleLeafRoot],
  );
  const getFramedPoseRef = useRef(getFramedPose);
  getFramedPoseRef.current = getFramedPose;

  // Geo points for WorldMiniMap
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

  // Shared by crowns and labels: open a branch and move into it, or fold it when already selected
  const activateNode = useCallback((id: string) => {
    const item = layoutRef.current.nodeById.get(id);
    if (!item) return;

    // The second half of a double click must not undo the first, nor hit what moved under the pointer
    const now = performance.now();
    const sinceLast = now - lastActivationRef.current;
    lastActivationRef.current = now;
    if (sinceLast < 350) return;

    const cb = callbacksRef.current;
    setShowHint(false);
    setAutoOrbit(false);
    setTooltip(null);

    if (item.isExpanded && !item.isRoot && cb.selectedNodeId === id) {
      cb.onToggleExpand(id);
      return;
    }
    cb.onSelectNode(item.node);
    if (item.isCollapsed) cb.onToggleExpand(id);
    if (item.hasChildren) setFrameRequest({ id });
  }, []);

  // Keep latest callbacks in refs for imperative DOM / pointer handlers
  const callbacksRef = useRef({
    onSelectNode,
    onToggleExpand,
    selectedNodeId,
    expandedIds,
    root,
    colorMode,
    isDark,
    cladeColorMap,
    lang,
  });
  callbacksRef.current = {
    onSelectNode,
    onToggleExpand,
    selectedNodeId,
    expandedIds,
    root,
    colorMode,
    isDark,
    cladeColorMap,
    lang,
  };

  // Detect reduced motion preference
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    reducedMotionRef.current = mq.matches;
    const onChange = (e: MediaQueryListEvent) => {
      reducedMotionRef.current = e.matches;
    };
    mq.addEventListener?.('change', onChange);
    return () => mq.removeEventListener?.('change', onChange);
  }, []);

  // Track hovered ancestors
  const hoveredAncestorIds = useMemo(() => {
    const set = new Set<string>();
    if (!hoveredNodeId) return set;
    let cursor = layout.nodeById.get(hoveredNodeId);
    while (cursor) {
      set.add(cursor.node.id);
      cursor = cursor.parentId ? layout.nodeById.get(cursor.parentId) : undefined;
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

  // Initialize Three.js WebGL scene once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: true,
      });
    } catch {
      setWebglError(
        t(
          'WebGL 3D rendering is unavailable in this browser.',
          'El renderizado WebGL 3D no está disponible en este navegador.',
          '3D-рендеринг WebGL недоступен в этом браузере.',
        ),
      );
      return;
    }

    const width = Math.max(200, container.clientWidth);
    const height = Math.max(200, container.clientHeight);
    setContainerWidth(width);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.06;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'none';
    renderer.domElement.setAttribute(
      'aria-label',
      t(
        'Interactive 3D phylogenetic tree canvas',
        'Lienzo interactivo del árbol filogenético 3D',
        'Интерактивное 3D филогенетическое древо',
      ),
    );
    container.prepend(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglError(
        t(
          'The 3D graphics context was interrupted.',
          'Se interrumpió el contexto gráfico 3D.',
          'Контекст 3D-графики был прерван.',
        ),
      );
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(44, width / height, 2, 2600);
    camera.position.set(160, 120, 260);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.075;
    controls.minDistance = 42;
    controls.maxDistance = 1800;
    controls.maxPolarAngle = Math.PI * 0.84;
    controls.autoRotateSpeed = 0.55;

    // Kept for good and only moved: adding or removing a plane would recompile every shader
    const growthPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), FULLY_GROWN_Y);
    renderer.clippingPlanes = [growthPlane];

    controls.addEventListener('start', () => {
      if (introRef.current) introRef.current.moveCamera = false;
      setShowHint(false);
      setAutoOrbit(false);
    });

    // Studio botanical lighting
    const hemiLight = new THREE.HemisphereLight(0xfff9ee, 0x7c6a56, 1.15);
    const dirLight = new THREE.DirectionalLight(0xfff1dc, 1.45);
    dirLight.position.set(180, 290, 210);
    const rimLight = new THREE.DirectionalLight(0x9ec6f0, 0.72);
    rimLight.position.set(-220, 120, -190);
    const underGlowLight = new THREE.PointLight(0xe8b85c, 22, 280, 1.6);
    underGlowLight.position.set(0, -16, 18);

    scene.add(hemiLight, dirLight, rimLight, underGlowLight);

    const treeGroup = new THREE.Group();
    const haloGroup = new THREE.Group();
    scene.add(treeGroup, haloGroup);

    const glowTex = createRadialGlowTexture();

    sceneRef.current = scene;
    cameraRef.current = camera;
    rendererRef.current = renderer;
    controlsRef.current = controls;
    treeGroupRef.current = treeGroup;
    haloGroupRef.current = haloGroup;
    hemiLightRef.current = hemiLight;
    dirLightRef.current = dirLight;
    rimLightRef.current = rimLight;
    underGlowLightRef.current = underGlowLight;
    glowTexRef.current = glowTex;

    const resizeObserver = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(200, Math.round(entry.contentRect.width));
        const h = Math.max(200, Math.round(entry.contentRect.height));
        setContainerWidth(w);
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
      }
    });
    resizeObserver.observe(container);

    // Raycasting helpers
    const raycaster = new THREE.Raycaster();
    const pointerNdc = new THREE.Vector2();
    const tmpVec = new THREE.Vector3();
    const tmpPlaced: { x1: number; y1: number; x2: number; y2: number }[] = [];

    const pickNodeAt = (clientX: number, clientY: number): string | null => {
      const hitMesh = hitMeshRef.current;
      if (!hitMesh) return null;
      const rect = renderer.domElement.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObject(hitMesh, false);
      if (hits.length === 0) return null;
      const instId = hits[0].instanceId;
      if (instId == null) return null;
      return hitNodeIdsRef.current[instId] ?? null;
    };

    const handlePointerDown = (e: PointerEvent) => {
      pointerDownPosRef.current = { x: e.clientX, y: e.clientY };
    };

    const handlePointerMove = (e: PointerEvent) => {
      const start = pointerDownPosRef.current;
      if (start && e.buttons > 0) {
        // A real drag takes over the camera; a plain press does not interrupt its flight
        if (Math.hypot(e.clientX - start.x, e.clientY - start.y) >= 6) flyGoalRef.current = null;
        return; // Avoid raycasting during active drag orbit
      }
      const id = pickNodeAt(e.clientX, e.clientY);
      if (id !== hoveredIdRef.current) {
        hoveredIdRef.current = id;
        setHoveredNodeId(id);
        renderer.domElement.style.cursor = id ? 'pointer' : 'grab';
      }
      if (id) {
        const rect = container.getBoundingClientRect();
        const layoutItem = layoutRef.current.nodeById.get(id);
        if (layoutItem) {
          const cb = callbacksRef.current;
          setTooltip({
            node: layoutItem.node,
            depth: layoutItem.depth,
            x: Math.max(12, Math.min(rect.width - 252, e.clientX - rect.left + 16)),
            y: Math.max(12, Math.min(rect.height - 140, e.clientY - rect.top - 14)),
            color: getNodeColor(layoutItem.node, cb.colorMode, cb.isDark, cb.cladeColorMap),
          });
        }
      } else {
        setTooltip(null);
      }
    };

    const handlePointerUp = (e: PointerEvent) => {
      const start = pointerDownPosRef.current;
      pointerDownPosRef.current = null;
      if (!start) return;
      if (Math.hypot(e.clientX - start.x, e.clientY - start.y) >= 6) return;

      const id = pickNodeAt(e.clientX, e.clientY);
      if (id) activateNode(id);
    };

    const handleWheel = () => {
      if (introRef.current) introRef.current.moveCamera = false;
      flyGoalRef.current = null;
    };

    const handlePointerLeave = () => {
      hoveredIdRef.current = null;
      setHoveredNodeId(null);
      setTooltip(null);
    };

    renderer.domElement.addEventListener('pointerdown', handlePointerDown);
    renderer.domElement.addEventListener('pointermove', handlePointerMove);
    renderer.domElement.addEventListener('pointerup', handlePointerUp);
    renderer.domElement.addEventListener('pointerleave', handlePointerLeave);
    renderer.domElement.addEventListener('wheel', handleWheel, { passive: true });

    let rafId = 0;
    let lastTime = performance.now();

    const animate = (now: number) => {
      rafId = requestAnimationFrame(animate);
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      const goal = flyGoalRef.current;
      const intro = introRef.current;
      if (intro) {
        intro.elapsed += dt;
        const k = reducedMotionRef.current ? 1 : Math.min(1, intro.elapsed / INTRO_SECONDS);
        // Any other camera move (search, replay, a click) wins over the entrance
        if (goal) intro.moveCamera = false;
        if (intro.moveCamera) {
          const pose = getFramedPoseRef.current('gallery');
          const rest = 1 - easeOutCubic(k);
          const offset = pose.pos
            .sub(pose.target)
            .applyAxisAngle(camera.up, -INTRO_SWING * rest)
            .multiplyScalar(1 + INTRO_PULLBACK * rest);
          controls.target.copy(pose.target);
          camera.position.copy(pose.target).add(offset);
        }
        let top = TREE3D_FLOOR_Y;
        for (const item of layoutRef.current.nodes) top = Math.max(top, item.pos[1]);
        // Crowns and halos rise above their node
        top += 60;
        growthPlane.constant =
          k >= 1 ? FULLY_GROWN_Y : TREE3D_FLOOR_Y + 4 + (top - TREE3D_FLOOR_Y) * Math.min(1, k * 1.15);
        if (k >= 1) introRef.current = null;
      }

      // Smooth camera fly-to transition
      if (goal) {
        const lerpAlpha = reducedMotionRef.current ? 1 : 1 - Math.exp(-5.5 * dt);
        camera.position.lerp(goal.pos, lerpAlpha);
        controls.target.lerp(goal.target, lerpAlpha);
        if (
          camera.position.distanceTo(goal.pos) < 0.8 &&
          controls.target.distanceTo(goal.target) < 0.8
        ) {
          flyGoalRef.current = null;
        }
      }

      controls.update();

      if (scene.fog instanceof THREE.FogExp2) {
        const density = callbacksRef.current.isDark ? FOG_DENSITY.dark : FOG_DENSITY.light;
        const distance = camera.position.distanceTo(controls.target);
        scene.fog.density = density * Math.min(1, FOG_FULL_DISTANCE / distance);
      }

      // Gentle 3D bloom ease-in on newly built tree transitions
      const elapsedBloom = (now - bloomStartRef.current) / 420;
      if (!reducedMotionRef.current && elapsedBloom >= 0 && elapsedBloom < 1) {
        const s = 0.86 + 0.14 * (1 - Math.pow(1 - elapsedBloom, 3));
        treeGroup.scale.set(s, s, s);
      } else {
        treeGroup.scale.set(1, 1, 1);
      }

      // Animate rotating 3D orbital halos & MRCA gyroscope rings
      for (const child of haloGroup.children) {
        if (child.userData.spinY) {
          child.rotation.y += dt * (child.userData.spinY as number);
        }
        if (child.userData.spinX) {
          child.rotation.x += dt * (child.userData.spinX as number);
        }
      }

      // Animate rising luminous sap particles
      const sapPoints = sapPointsRef.current;
      const sapData = sapDataRef.current;
      if (sapPoints && sapData) {
        sapPoints.visible = showSapFlowRef.current;
        if (showSapFlowRef.current && !reducedMotionRef.current && sapData.links.length > 0) {
          const posAttr = sapPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
          const arr = posAttr.array as Float32Array;
          const count = sapData.t.length;
          for (let i = 0; i < count; i += 1) {
            let nextT = sapData.t[i] + sapData.speed[i] * dt;
            if (nextT > 1) nextT -= 1;
            sapData.t[i] = nextT;
            const link = sapData.links[sapData.linkIndex[i]];
            const p = sampleCubicBezier3D(link.p0, link.p1, link.p2, link.p3, nextT);
            arr[i * 3] = p[0];
            arr[i * 3 + 1] = p[1];
            arr[i * 3 + 2] = p[2];
          }
          posAttr.needsUpdate = true;
        }
      }

      renderer.render(scene, camera);

      // Update projected HTML 3D labels directly in DOM (zero React re-renders per frame)
      const labelEntries = labelsRef.current;
      if (labelEntries.length > 0) {
        const vw = renderer.domElement.clientWidth;
        const vh = renderer.domElement.clientHeight;
        const density = labelDensityRef.current;
        const isNarrow = vw < 640;
        const maxCount =
          density === 'off' ? 0 : density === 'dense' ? (isNarrow ? 22 : 72) : isNarrow ? 8 : 30;
        // On a phone names need air around them to be read and tapped
        const gapX = isNarrow ? 12 : 6;
        const gapY = isNarrow ? 12 : 4;
        const safeBottom = vh - (vw < 768 ? 112 : 92);

        const projected: {
          entry: LabelEntry;
          sx: number;
          sy: number;
          ndcZ: number;
        }[] = [];

        for (let i = 0; i < labelEntries.length; i += 1) {
          const entry = labelEntries[i];
          tmpVec.copy(entry.worldPos).project(camera);
          if (tmpVec.z > 1 || tmpVec.z < -1 || entry.worldPos.y > growthPlane.constant) {
            entry.el.style.opacity = '0';
            entry.el.style.pointerEvents = 'none';
            continue;
          }
          const nodeX = (tmpVec.x * 0.5 + 0.5) * vw;
          // A name near the edge slides inward instead of being cut off
          const halfLabel = entry.width * 0.5 + 6;
          const sx =
            nodeX >= 0 && nodeX <= vw && vw > halfLabel * 2
              ? Math.max(halfLabel, Math.min(vw - halfLabel, nodeX))
              : nodeX;
          const sy = (-tmpVec.y * 0.5 + 0.5) * vh;
          if (sx < -40 || sx > vw + 40 || sy < 12 || sy > safeBottom + 10) {
            entry.el.style.opacity = '0';
            entry.el.style.pointerEvents = 'none';
            continue;
          }
          projected.push({ entry, sx, sy, ndcZ: tmpVec.z });
        }

        projected.sort((a, b) => {
          if (b.entry.priority !== a.entry.priority) return b.entry.priority - a.entry.priority;
          return a.ndcZ - b.ndcZ;
        });

        tmpPlaced.length = 0;
        let placedNonPriority = 0;

        for (let i = 0; i < projected.length; i += 1) {
          const { entry, sx, sy, ndcZ } = projected[i];
          if (!entry.alwaysShow && placedNonPriority >= maxCount) {
            entry.el.style.opacity = '0';
            entry.el.style.pointerEvents = 'none';
            continue;
          }

          const hw = entry.width * 0.5;
          const hh = entry.height * 0.5;
          const x1 = sx - hw;
          const x2 = sx + hw;
          // The names that matter most stack above or below their node instead of disappearing
          const shift = entry.alwaysShow
            ? 0
            : (entry.canShift ? LABEL_SHIFTS : NO_LABEL_SHIFT).find(
                (dy) =>
                  !tmpPlaced.some(
                    (b) =>
                      !(
                        x2 + gapX < b.x1 ||
                        x1 - gapX > b.x2 ||
                        sy + hh - 10 + dy + gapY < b.y1 ||
                        sy - hh - 10 + dy - gapY > b.y2
                      ),
                  ),
              );

          if (shift === undefined) {
            entry.el.style.opacity = '0';
            entry.el.style.pointerEvents = 'none';
            continue;
          }

          tmpPlaced.push({ x1, y1: sy - hh - 10 + shift, x2, y2: sy + hh - 10 + shift });
          if (!entry.alwaysShow) placedNonPriority += 1;

          const depthFade = entry.alwaysShow
            ? 1
            : Math.max(0.55, Math.min(1, 1.35 - ndcZ * 0.55));
          entry.el.style.opacity = depthFade.toFixed(2);
          entry.el.style.pointerEvents = 'auto';
          entry.el.style.zIndex = String(entry.alwaysShow ? 20 : 10);
          entry.el.style.transform = `translate3d(${(sx - hw).toFixed(1)}px, ${(sy - hh - 12 + shift).toFixed(1)}px, 0)`;
        }
      }
    };

    rafId = requestAnimationFrame(animate);

    return () => {
      cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
      renderer.domElement.removeEventListener('pointermove', handlePointerMove);
      renderer.domElement.removeEventListener('pointerup', handlePointerUp);
      renderer.domElement.removeEventListener('pointerleave', handlePointerLeave);
      renderer.domElement.removeEventListener('wheel', handleWheel);
      controls.dispose();
      disposeObject3D(scene);
      glowTex.dispose();
      renderer.dispose();
      renderer.domElement.remove();
      sceneRef.current = null;
      cameraRef.current = null;
      rendererRef.current = null;
      controlsRef.current = null;
      treeGroupRef.current = null;
      haloGroupRef.current = null;
      sapPointsRef.current = null;
      hitMeshRef.current = null;
    };
  }, []);

  // Update theme sky, fog, lighting & astrolabe pedestal WITHOUT resetting camera
  useEffect(() => {
    const scene = sceneRef.current;
    const renderer = rendererRef.current;
    if (!scene || !renderer) return;

    const bgHex = isDark ? 0x06090e : 0xf4eee0;
    scene.background = new THREE.Color(bgHex);
    scene.fog = new THREE.FogExp2(bgHex, isDark ? FOG_DENSITY.dark : FOG_DENSITY.light);
    renderer.toneMappingExposure = isDark ? 1.15 : 1.03;

    if (hemiLightRef.current) {
      hemiLightRef.current.color.setHex(isDark ? 0xbdd4ef : 0xfff8eb);
      hemiLightRef.current.groundColor.setHex(isDark ? 0x1a1510 : 0x8b755d);
      hemiLightRef.current.intensity = isDark ? 1.15 : 1.2;
    }
    if (dirLightRef.current) {
      dirLightRef.current.color.setHex(isDark ? 0xffdfb3 : 0xfff3de);
      dirLightRef.current.intensity = isDark ? 1.35 : 1.48;
    }
    if (rimLightRef.current) {
      rimLightRef.current.color.setHex(isDark ? 0x7cb5f2 : 0xa3c5e6);
      rimLightRef.current.intensity = isDark ? 0.85 : 0.65;
    }
    if (underGlowLightRef.current) {
      underGlowLightRef.current.color.setHex(isDark ? 0xe8b85c : 0xd4964c);
      underGlowLightRef.current.intensity = isDark ? 34 : 12;
    }

    if (pedestalGroupRef.current) {
      scene.remove(pedestalGroupRef.current);
      disposeObject3D(pedestalGroupRef.current);
    }
    const pedestal = buildAstrolabePedestal(isDark);
    pedestalGroupRef.current = pedestal;
    scene.add(pedestal);
  }, [isDark]);

  // Sync autoOrbit turntable toggle
  useEffect(() => {
    if (controlsRef.current) {
      controlsRef.current.autoRotate = autoOrbit;
    }
  }, [autoOrbit]);

  // Rebuild 3D geometry & instanced meshes when layout, pigment, comparison, or theme changes
  useEffect(() => {
    const treeGroup = treeGroupRef.current;
    const haloGroup = haloGroupRef.current;
    const glowTex = glowTexRef.current;
    if (!treeGroup || !haloGroup) return;

    // Clear previous meshes cleanly
    while (treeGroup.children.length > 0) {
      const child = treeGroup.children[0];
      treeGroup.remove(child);
      disposeObject3D(child);
    }
    while (haloGroup.children.length > 0) {
      const child = haloGroup.children[0];
      haloGroup.remove(child);
      disposeObject3D(child);
    }
    sapPointsRef.current = null;
    sapDataRef.current = null;
    hitMeshRef.current = null;
    hitNodeIdsRef.current = [];

    // Trigger subtle bloom animation only when visible node set changes
    const currentIdSet = new Set(layout.nodes.map((n) => n.node.id));
    if (currentIdSet.size !== prevVisibleIdsRef.current.size) {
      bloomStartRef.current = performance.now();
    }
    prevVisibleIdsRef.current = currentIdSet;

    // 1. Sculpted Trunk & 5 Root Buttresses
    const trunkGeo = buildTrunkAndRootsGeometry(trunkColor);
    const trunkMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.78,
      metalness: 0.08,
    });
    treeGroup.add(new THREE.Mesh(trunkGeo, trunkMat));

    // Special 3D Bonsai sculpture for solitary isolates (e.g. Basque, Sumerian, Pirahã)
    if (isSingleLeafRoot) {
      const accentHex =
        colorMode === 'branch'
          ? root.m
            ? getMacroareaColor(root.m, isDark)
            : isDark
              ? '#4CD4A0'
              : '#1F7A5A'
          : getNodeColor(root, colorMode, isDark, cladeColorMap);
      const accentColor = new THREE.Color(accentHex);

      const twigs: Tree3DLinkLayout[] = [
        {
          id: 'tw1',
          sourceId: root.id,
          targetId: 't1',
          sourceNode: root,
          targetNode: root,
          sourceDepth: 0,
          p0: [0, 0, 0],
          p1: [-6, 12, -2],
          p2: [-14, 20, -6],
          p3: [-18, 25, -8],
        },
        {
          id: 'tw2',
          sourceId: root.id,
          targetId: 't2',
          sourceNode: root,
          targetNode: root,
          sourceDepth: 0,
          p0: [0, 0, 0],
          p1: [7, 13, 3],
          p2: [15, 22, 8],
          p3: [18, 27, 9],
        },
        {
          id: 'tw3',
          sourceId: root.id,
          targetId: 't3',
          sourceNode: root,
          targetNode: root,
          sourceDepth: 0,
          p0: [0, 0, 0],
          p1: [1, 14, -5],
          p2: [2, 26, -8],
          p3: [0, 34, -2],
        },
      ];
      const twigGeo = buildMergedTaperedBranches(
        twigs,
        () => 2.2,
        () => 0.75,
        () => trunkColor,
        8,
        10,
      );
      treeGroup.add(
        new THREE.Mesh(
          twigGeo,
          new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.1 }),
        ),
      );

      // Multi-lobe sculpted bonsai crown
      const lobeSpecs: [number, number, number, number, number][] = [
        [0, 36, -1, 15, 1.0],
        [-17, 27, -7, 11, 0.92],
        [17, 29, 8, 11.5, 0.95],
        [-8, 32, 9, 9.5, 0.88],
        [9, 31, -10, 9.5, 0.86],
        [0, 44, -2, 10, 1.06],
      ];
      const sphereGeo = new THREE.SphereGeometry(1, 20, 16);
      lobeSpecs.forEach(([x, y, z, r, shade]) => {
        const mat = new THREE.MeshStandardMaterial({
          color: accentColor.clone().multiplyScalar(shade),
          roughness: 0.45,
          metalness: 0.08,
          emissive: isDark ? accentColor.clone().multiplyScalar(0.18) : new THREE.Color(0x000000),
        });
        const mesh = new THREE.Mesh(sphereGeo, mat);
        mesh.position.set(x, y, z);
        mesh.scale.set(r * 1.18, r * 0.78, r * 1.08);
        treeGroup.add(mesh);
      });

      // Gentle halo around bonsai crown
      const haloGeo = new THREE.TorusGeometry(28, 0.45, 10, 64);
      const haloMat = new THREE.MeshBasicMaterial({
        color: isDark ? 0xe8b85c : accentHex,
        transparent: true,
        opacity: 0.42,
      });
      const haloRing = new THREE.Mesh(haloGeo, haloMat);
      haloRing.position.set(0, 32, 0);
      haloRing.rotation.x = Math.PI * 0.42;
      haloRing.userData.spinY = 0.25;
      haloGroup.add(haloRing);

      // Gentle rising pollen motes
      if (glowTex) {
        const count = 36;
        const pos = new Float32Array(count * 3);
        const tArr = new Float32Array(count);
        const speedArr = new Float32Array(count);
        const idxArr = new Uint16Array(count);
        const colArr = new Float32Array(count * 3);
        const pColor = new THREE.Color(isDark ? 0xf5d487 : accentHex);
        for (let i = 0; i < count; i += 1) {
          tArr[i] = Math.random();
          speedArr[i] = 0.08 + Math.random() * 0.14;
          idxArr[i] = i % twigs.length;
          colArr[i * 3] = pColor.r;
          colArr[i * 3 + 1] = pColor.g;
          colArr[i * 3 + 2] = pColor.b;
        }
        const pGeo = new THREE.BufferGeometry();
        pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
        pGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
        const pMat = new THREE.PointsMaterial({
          size: 5.5,
          map: glowTex,
          vertexColors: true,
          transparent: true,
          opacity: isDark ? 0.85 : 0.65,
          depthWrite: false,
          blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
        });
        const points = new THREE.Points(pGeo, pMat);
        sapPointsRef.current = points;
        sapDataRef.current = {
          links: twigs,
          t: tArr,
          speed: speedArr,
          linkIndex: idxArr,
          colors: colArr,
        };
        treeGroup.add(points);
      }

      setAutoOrbit(true);
      return;
    }

    // 2. Partition links into background / lineage A / comparison B
    const dimLinks: Tree3DLinkLayout[] = [];
    const hlALinks: Tree3DLinkLayout[] = [];
    const hlBLinks: Tree3DLinkLayout[] = [];

    for (const link of layout.links) {
      const sId = link.sourceId;
      const tId = link.targetId;
      if (comparison) {
        const isB = comparison.branchBIds.has(sId) && comparison.branchBIds.has(tId);
        const isA =
          (comparison.commonPrefixIds.has(sId) && comparison.commonPrefixIds.has(tId)) ||
          (comparison.branchAIds.has(sId) && comparison.branchAIds.has(tId));
        if (isB) {
          hlBLinks.push(link);
        } else if (isA || (hoveredAncestorIds.has(sId) && hoveredAncestorIds.has(tId))) {
          hlALinks.push(link);
        } else {
          dimLinks.push(link);
        }
      } else {
        const isLineage =
          (hasSelectedPath && highlightedPathIds.has(sId) && highlightedPathIds.has(tId)) ||
          (hoveredAncestorIds.has(sId) && hoveredAncestorIds.has(tId));
        if (isLineage) {
          hlALinks.push(link);
        } else {
          dimLinks.push(link);
        }
      }
    }

    const lineageHex = isDark ? '#f08a6c' : '#c04a2e';
    const branchBHex = isDark ? '#6eb4f7' : '#2563a6';
    const filterAmberHex = isDark ? '#f59e0b' : '#d97706';

    if (dimLinks.length > 0) {
      const dimGeo = buildMergedTaperedBranches(
        dimLinks,
        (l) => getLinkRadius(l.sourceNode.lc, proportionalBranches, l.sourceDepth === 0),
        (l) => getLinkRadius(l.targetNode.lc, proportionalBranches, false),
        (l) =>
          colorMode === 'level'
            ? trunkColor
            : getNodeColor(l.targetNode, colorMode, isDark, cladeColorMap),
        layout.visibleCount > 450 ? 5 : 7,
        layout.visibleCount > 450 ? 7 : 10,
      );
      const dimMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.62,
        metalness: 0.08,
        transparent: hasActiveHighlight,
        opacity: hasActiveHighlight ? (isDark ? 0.44 : 0.34) : 0.96,
      });
      treeGroup.add(new THREE.Mesh(dimGeo, dimMat));
    }

    if (hlALinks.length > 0) {
      const aGeo = buildMergedTaperedBranches(
        hlALinks,
        (l) => Math.max(1.25, getLinkRadius(l.sourceNode.lc, proportionalBranches, l.sourceDepth === 0) * 1.08),
        (l) => Math.max(0.95, getLinkRadius(l.targetNode.lc, proportionalBranches, false) * 1.08),
        (l) =>
          comparison
            ? lineageHex
            : getNodeColor(l.targetNode, colorMode, isDark, cladeColorMap),
        8,
        12,
      );
      const aMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.38,
        metalness: 0.14,
        emissive: new THREE.Color(comparison ? lineageHex : '#e8b85c'),
        emissiveIntensity: isDark ? 0.42 : 0.18,
      });
      treeGroup.add(new THREE.Mesh(aGeo, aMat));
    }

    if (hlBLinks.length > 0) {
      const bGeo = buildMergedTaperedBranches(
        hlBLinks,
        (l) => Math.max(1.25, getLinkRadius(l.sourceNode.lc, proportionalBranches, l.sourceDepth === 0) * 1.08),
        (l) => Math.max(0.95, getLinkRadius(l.targetNode.lc, proportionalBranches, false) * 1.08),
        () => branchBHex,
        8,
        12,
      );
      const bMat = new THREE.MeshStandardMaterial({
        vertexColors: true,
        roughness: 0.38,
        metalness: 0.14,
        emissive: new THREE.Color(branchBHex),
        emissiveIntensity: isDark ? 0.46 : 0.2,
      });
      treeGroup.add(new THREE.Mesh(bGeo, bMat));
    }

    // 3. Bucket nodes for InstancedMeshes
    const leafNodes: Tree3DNodeLayout[] = [];
    const dialectNodes: Tree3DNodeLayout[] = [];
    const forkNodes: Tree3DNodeLayout[] = [];
    const collapsedNodes: Tree3DNodeLayout[] = [];

    for (const item of layout.nodes) {
      if (item.isRoot) {
        forkNodes.push(item);
      } else if (item.isCollapsed) {
        collapsedNodes.push(item);
      } else if (item.isExpanded) {
        forkNodes.push(item);
      } else if (item.node.l === 'd') {
        dialectNodes.push(item);
      } else {
        leafNodes.push(item);
      }
    }

    const dummy = new THREE.Object3D();
    const tmpQuat = new THREE.Quaternion();
    const dirVec = new THREE.Vector3();
    const tmpColor = new THREE.Color();

    const getEffectiveNodeHex = (item: Tree3DNodeLayout): string => {
      const id = item.node.id;
      if (hasActiveFilter && filterMatchIds?.has(id)) return filterAmberHex;
      if (comparison?.mrca.id === id) return filterAmberHex;
      if (comparison && comparison.branchBIds.has(id) && comparison.mrca.id !== id) {
        return branchBHex;
      }
      if (comparison && comparison.branchAIds.has(id)) {
        return lineageHex;
      }
      return getNodeColor(item.node, colorMode, isDark, cladeColorMap);
    };

    const getNodeShadeMultiplier = (item: Tree3DNodeLayout): number => {
      if (!hasActiveHighlight) return 1.0;
      const inFocus =
        activeLineageIds.has(item.node.id) ||
        Boolean(hasActiveFilter && filterMatchIds?.has(item.node.id));
      return inFocus ? 1.15 : isDark ? 0.5 : 0.65;
    };

    // Sculpted 3D Almond Leaves (languages)
    if (leafNodes.length > 0) {
      const leafGeo = buildAlmondLeafGeometry();
      const leafMat = new THREE.MeshStandardMaterial({
        roughness: 0.36,
        metalness: 0.14,
      });
      const leafMesh = new THREE.InstancedMesh(leafGeo, leafMat, leafNodes.length);
      leafNodes.forEach((item, i) => {
        const isSel = item.node.id === selectedNodeId || item.node.id === hoveredNodeId;
        const sc = isSel ? 1.48 : item.node.l === 'l' ? 1.08 : 0.9;
        dirVec.set(item.dir[0], item.dir[1], item.dir[2]).normalize();
        tmpQuat.setFromUnitVectors(UP_VEC, dirVec);
        dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
        dummy.quaternion.copy(tmpQuat);
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        leafMesh.setMatrixAt(i, dummy.matrix);
        tmpColor.set(getEffectiveNodeHex(item)).multiplyScalar(getNodeShadeMultiplier(item));
        leafMesh.setColorAt(i, tmpColor);
      });
      leafMesh.instanceMatrix.needsUpdate = true;
      if (leafMesh.instanceColor) leafMesh.instanceColor.needsUpdate = true;
      treeGroup.add(leafMesh);
    }

    // Delicate Octahedron Dialect Buds
    if (dialectNodes.length > 0) {
      const dGeo = new THREE.OctahedronGeometry(1.75, 0);
      const dMat = new THREE.MeshStandardMaterial({
        roughness: 0.42,
        metalness: 0.22,
      });
      const dMesh = new THREE.InstancedMesh(dGeo, dMat, dialectNodes.length);
      dialectNodes.forEach((item, i) => {
        const isSel = item.node.id === selectedNodeId || item.node.id === hoveredNodeId;
        dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
        dummy.quaternion.identity();
        dummy.scale.setScalar(isSel ? 1.45 : 1.0);
        dummy.updateMatrix();
        dMesh.setMatrixAt(i, dummy.matrix);
        tmpColor.set(getEffectiveNodeHex(item)).multiplyScalar(getNodeShadeMultiplier(item));
        dMesh.setColorAt(i, tmpColor);
      });
      dMesh.instanceMatrix.needsUpdate = true;
      if (dMesh.instanceColor) dMesh.instanceColor.needsUpdate = true;
      treeGroup.add(dMesh);
    }

    // Internal Fork Knots & Root Collar
    if (forkNodes.length > 0) {
      const fGeo = new THREE.SphereGeometry(1, 14, 12);
      const fMat = new THREE.MeshStandardMaterial({
        roughness: 0.5,
        metalness: 0.14,
      });
      const fMesh = new THREE.InstancedMesh(fGeo, fMat, forkNodes.length);
      forkNodes.forEach((item, i) => {
        const isMrca = comparison?.mrca.id === item.node.id;
        const r = item.isRoot ? 4.4 : isMrca ? 3.8 : 2.15;
        dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
        dummy.quaternion.identity();
        dummy.scale.setScalar(r);
        dummy.updateMatrix();
        fMesh.setMatrixAt(i, dummy.matrix);
        tmpColor.set(getEffectiveNodeHex(item)).multiplyScalar(getNodeShadeMultiplier(item));
        fMesh.setColorAt(i, tmpColor);
      });
      fMesh.instanceMatrix.needsUpdate = true;
      if (fMesh.instanceColor) fMesh.instanceColor.needsUpdate = true;
      treeGroup.add(fMesh);
    }

    // Multi-lobe 3D Foliage Crowns for Collapsed Subfamilies (3 lobes per crown!)
    if (collapsedNodes.length > 0) {
      const lobesPerCrown = 3;
      const cGeo = new THREE.SphereGeometry(1, 16, 12);
      const cMat = new THREE.MeshStandardMaterial({
        roughness: 0.44,
        metalness: 0.08,
      });
      const cMesh = new THREE.InstancedMesh(cGeo, cMat, collapsedNodes.length * lobesPerCrown);
      let idx = 0;
      collapsedNodes.forEach((item) => {
        const baseR = getCanopyRadius3D(item.node.lc);
        const isSel = item.node.id === selectedNodeId || item.node.id === hoveredNodeId;
        const mult = (isSel ? 1.16 : 1.0) * getNodeShadeMultiplier(item);
        const baseColor = new THREE.Color(getEffectiveNodeHex(item));
        const offsets: [number, number, number, number, number, number, number][] = [
          [0, baseR * 0.14, 0, baseR * 1.05, baseR * 0.72, baseR * 0.98, 1.0],
          [-baseR * 0.46, -baseR * 0.12, baseR * 0.24, baseR * 0.72, baseR * 0.54, baseR * 0.68, 0.88],
          [baseR * 0.46, -baseR * 0.08, -baseR * 0.22, baseR * 0.72, baseR * 0.56, baseR * 0.66, 0.92],
        ];
        offsets.forEach(([ox, oy, oz, sx, sy, sz, shade]) => {
          dummy.position.set(item.pos[0] + ox, item.pos[1] + oy, item.pos[2] + oz);
          dummy.quaternion.identity();
          dummy.scale.set(
            sx * (isSel ? 1.12 : 1),
            sy * (isSel ? 1.12 : 1),
            sz * (isSel ? 1.12 : 1),
          );
          dummy.updateMatrix();
          cMesh.setMatrixAt(idx, dummy.matrix);
          tmpColor.copy(baseColor).multiplyScalar(shade * mult);
          cMesh.setColorAt(idx, tmpColor);
          idx += 1;
        });
      });
      cMesh.instanceMatrix.needsUpdate = true;
      if (cMesh.instanceColor) cMesh.instanceColor.needsUpdate = true;
      treeGroup.add(cMesh);
    }

    // 4. Forgiving invisible raycast hit-spheres (1 per visible node)
    const hitGeo = new THREE.SphereGeometry(1, 8, 6);
    const hitMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0,
      depthWrite: false,
      colorWrite: false,
    });
    const hitMesh = new THREE.InstancedMesh(hitGeo, hitMat, layout.nodes.length);
    const hitIds: string[] = [];
    layout.nodes.forEach((item, i) => {
      const r = item.isCollapsed
        ? Math.max(7.5, getCanopyRadius3D(item.node.lc) * 1.25)
        : item.isRoot
          ? 7.5
          : 5.5;
      dummy.position.set(item.pos[0], item.pos[1], item.pos[2]);
      dummy.quaternion.identity();
      dummy.scale.setScalar(r);
      dummy.updateMatrix();
      hitMesh.setMatrixAt(i, dummy.matrix);
      hitIds.push(item.node.id);
    });
    hitMesh.instanceMatrix.needsUpdate = true;
    treeGroup.add(hitMesh);
    hitMeshRef.current = hitMesh;
    hitNodeIdsRef.current = hitIds;

    // 5. Spinning 3D Orbital Halos for Selection, Hover & MRCA Common Ancestor
    const addHalo = (
      pos: Vec3,
      radius: number,
      hex: string,
      doubleGyro = false,
    ) => {
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(hex),
        transparent: true,
        opacity: 0.85,
      });
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.42, 10, 48), mat);
      ringA.position.set(pos[0], pos[1], pos[2]);
      ringA.rotation.x = Math.PI * 0.46;
      ringA.userData.spinY = 0.7;
      haloGroup.add(ringA);

      if (doubleGyro) {
        const ringB = new THREE.Mesh(
          new THREE.TorusGeometry(radius + 2.8, 0.36, 10, 48),
          mat.clone(),
        );
        ringB.position.set(pos[0], pos[1], pos[2]);
        ringB.rotation.z = Math.PI * 0.38;
        ringB.userData.spinX = 0.85;
        ringB.userData.spinY = -0.5;
        haloGroup.add(ringB);
      }
    };

    if (comparison?.mrca) {
      const mrcaItem = layout.nodeById.get(comparison.mrca.id);
      if (mrcaItem) {
        addHalo(mrcaItem.pos, mrcaItem.isCollapsed ? getCanopyRadius3D(mrcaItem.node.lc) + 4 : 8.5, filterAmberHex, true);
      }
    }
    if (selectedNodeId) {
      const selItem = layout.nodeById.get(selectedNodeId);
      if (selItem && selItem.node.id !== comparison?.mrca.id) {
        const selR = selItem.isCollapsed ? getCanopyRadius3D(selItem.node.lc) + 3.2 : 6.2;
        addHalo(selItem.pos, selR, getEffectiveNodeHex(selItem), false);
      }
    }
    if (hoveredNodeId && hoveredNodeId !== selectedNodeId) {
      const hovItem = layout.nodeById.get(hoveredNodeId);
      if (hovItem) {
        const hovR = hovItem.isCollapsed ? getCanopyRadius3D(hovItem.node.lc) + 2.8 : 5.6;
        addHalo(hovItem.pos, hovR, isDark ? '#fff7eb' : '#1c1b18', false);
      }
    }

    // 6. Rising luminous sap particles (follow active lineage or primary boughs)
    const sapSourceLinks =
      hlALinks.length > 0 || hlBLinks.length > 0
        ? [...hlALinks, ...hlBLinks]
        : layout.links.slice(0, Math.min(24, layout.links.length));

    if (glowTex && sapSourceLinks.length > 0) {
      const particleCount = Math.min(140, Math.max(24, sapSourceLinks.length * 6));
      const posArr = new Float32Array(particleCount * 3);
      const tArr = new Float32Array(particleCount);
      const speedArr = new Float32Array(particleCount);
      const idxArr = new Uint16Array(particleCount);
      const colArr = new Float32Array(particleCount * 3);

      for (let i = 0; i < particleCount; i += 1) {
        const linkIdx = i % sapSourceLinks.length;
        const link = sapSourceLinks[linkIdx];
        const isBranchB = hlBLinks.includes(link);
        const col = new THREE.Color(
          isBranchB ? branchBHex : comparison ? lineageHex : isDark ? '#f5d487' : '#d97706',
        );
        tArr[i] = Math.random();
        speedArr[i] = 0.2 + Math.random() * 0.22;
        idxArr[i] = linkIdx;
        colArr[i * 3] = col.r;
        colArr[i * 3 + 1] = col.g;
        colArr[i * 3 + 2] = col.b;
        const p = sampleCubicBezier3D(link.p0, link.p1, link.p2, link.p3, tArr[i]);
        posArr[i * 3] = p[0];
        posArr[i * 3 + 1] = p[1];
        posArr[i * 3 + 2] = p[2];
      }

      const pGeo = new THREE.BufferGeometry();
      pGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      pGeo.setAttribute('color', new THREE.BufferAttribute(colArr, 3));
      const pMat = new THREE.PointsMaterial({
        size: isDark ? 6.2 : 5.0,
        map: glowTex,
        vertexColors: true,
        transparent: true,
        opacity: isDark ? 0.88 : 0.7,
        depthWrite: false,
        blending: isDark ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const points = new THREE.Points(pGeo, pMat);
      points.visible = showSapFlowRef.current;
      sapPointsRef.current = points;
      sapDataRef.current = {
        links: sapSourceLinks,
        t: tArr,
        speed: speedArr,
        linkIndex: idxArr,
        colors: colArr,
      };
      treeGroup.add(points);
    }
  }, [
    layout,
    root,
    isSingleLeafRoot,
    trunkColor,
    colorMode,
    proportionalBranches,
    isDark,
    cladeColorMap,
    comparison,
    highlightedPathIds,
    hoveredAncestorIds,
    activeLineageIds,
    hasActiveHighlight,
    hasActiveFilter,
    hasSelectedPath,
    filterMatchIds,
    selectedNodeId,
    hoveredNodeId,
  ]);

  // Build / reuse projected HTML 3D label pills
  useEffect(() => {
    const layer = labelLayerRef.current;
    if (!layer) return;

    // Recycle old DOM buttons cleanly
    for (const el of labelPoolRef.current) {
      el.remove();
    }
    labelPoolRef.current = [];
    labelsRef.current = [];

    if (isSingleLeafRoot) return;

    const isNarrow = layer.clientWidth < 640;
    const entries: LabelEntry[] = [];
    // One step down or up from the selection must stay readable, so both are clickable
    const selectedParentId = selectedNodeId ? layout.nodeById.get(selectedNodeId)?.parentId : null;
    const isNextStep = (item: Tree3DNodeLayout) =>
      Boolean(selectedNodeId) &&
      (item.parentId === selectedNodeId || item.node.id === selectedParentId);
    const sortedNodes = [...layout.nodes].sort((a, b) => {
      const score = (item: Tree3DNodeLayout) => {
        if (comparison?.mrca.id === item.node.id) return 100;
        if (item.node.id === selectedNodeId) return 95;
        if (item.node.id === hoveredNodeId) return 92;
        if (item.isRoot) return 90;
        if (comparison?.nodeA.id === item.node.id || comparison?.nodeB.id === item.node.id) return 88;
        if (hasActiveFilter && filterMatchIds?.has(item.node.id)) return 82;
        if (isNextStep(item)) return 81;
        if (item.isCollapsed) return 60 + Math.min(20, Math.log10(item.node.lc + 1) * 7);
        if (activeLineageIds.has(item.node.id)) return 52;
        if (item.node.l === 'l') return 35;
        return 18;
      };
      return score(b) - score(a);
    });

    // Cap DOM nodes at 110 for buttery 60fps DOM transform updates
    const candidates = sortedNodes.slice(0, 110);

    for (const item of candidates) {
      const id = item.node.id;
      const isMrca = comparison?.mrca.id === id;
      const isSel = id === selectedNodeId;
      const isHov = id === hoveredNodeId;
      const isCompEnd = comparison?.nodeA.id === id || comparison?.nodeB.id === id;
      const isFilter = Boolean(hasActiveFilter && filterMatchIds?.has(id));
      const alwaysShow = isMrca || isSel || isHov || item.isRoot || isCompEnd || isFilter;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `tree3d-label-pill cursor-pointer rounded-full border ${isNarrow ? 'px-2.5 py-1 text-[13px]' : 'px-2 py-0.5 text-[11px]'} leading-tight whitespace-nowrap backdrop-blur-sm transition-colors`;
      btn.style.opacity = '0';
      btn.style.pointerEvents = 'none';

      const colorHex = getNodeColor(item.node, colorMode, isDark, cladeColorMap);
      const shortName = truncateLabel(nameOf(item.node), item.isRoot ? 26 : isNarrow ? 20 : 22);
      const countText = item.isCollapsed
        ? ` ${formatCollapsedCount(item.node, showDialects, formatNumber)}`
        : '';

      btn.style.borderStyle = item.isCollapsed && !isMrca && !item.isRoot ? 'dashed' : 'solid';
      if (isMrca) {
        btn.style.backgroundColor = isDark ? '#d97706' : '#b45309';
        btn.style.borderColor = '#fcd34d';
        btn.style.color = '#ffffff';
        btn.style.fontWeight = '700';
        btn.textContent = `${t('Common ancestor', 'Ancestro común', 'Общий предок')}: ${shortName}`;
      } else if (item.isRoot) {
        btn.style.backgroundColor = isDark ? 'rgba(18,24,33,0.92)' : 'rgba(255,253,247,0.95)';
        btn.style.borderColor = trunkColor;
        btn.style.color = isDark ? '#f6f1e7' : '#1c1b18';
        btn.style.fontWeight = '600';
        btn.textContent = shortName;
        btn.classList.add('font-serif-editorial');
      } else if (isSel || isHov || isCompEnd) {
        btn.style.backgroundColor = isDark ? 'rgba(15,21,29,0.94)' : 'rgba(255,253,248,0.96)';
        btn.style.borderColor = isCompEnd && comparison?.nodeB.id === id
          ? (isDark ? '#6eb4f7' : '#2563a6')
          : colorHex;
        btn.style.color = isDark ? '#f6f1e7' : '#1c1b18';
        btn.style.fontWeight = '600';
        btn.textContent = `${shortName}${countText}`;
      } else if (isFilter) {
        btn.style.backgroundColor = isDark ? 'rgba(217,119,6,0.22)' : 'rgba(245,158,11,0.16)';
        btn.style.borderColor = '#d97706';
        btn.style.color = isDark ? '#fde68a' : '#78350f';
        btn.style.fontWeight = '600';
        btn.textContent = `${shortName}${countText}`;
      } else {
        btn.style.backgroundColor = isDark ? 'rgba(12,17,24,0.78)' : 'rgba(255,252,246,0.86)';
        btn.style.borderColor = item.isCollapsed
          ? colorHex
          : isDark
            ? 'rgba(148,163,184,0.22)'
            : 'rgba(122,88,62,0.22)';
        btn.style.color = isDark ? '#e5e0d6' : '#27241e';
        btn.style.fontWeight = item.isCollapsed ? '600' : '500';
        btn.textContent = `${shortName}${countText}`;
      }

      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        activateNode(id);
      });

      layer.appendChild(btn);
      labelPoolRef.current.push(btn);

      const yLift = item.isCollapsed ? getCanopyRadius3D(item.node.lc) + 4 : item.isRoot ? 10 : 5;
      entries.push({
        id,
        el: btn,
        worldPos: new THREE.Vector3(item.pos[0], item.pos[1] + yLift, item.pos[2]),
        priority: alwaysShow
          ? 100
          : isNextStep(item)
            ? 80
            : item.isCollapsed
              ? 55 + Math.min(20, Math.log10(item.node.lc + 1) * 7)
              : activeLineageIds.has(id)
                ? 50
                : 20,
        width: 0,
        height: isNarrow ? 27 : 22,
        alwaysShow,
        canShift: isNextStep(item) || (item.isCollapsed && item.node.lc >= BIG_BRANCH),
      });
    }

    // Measured once they are all in place, so the page is laid out a single time
    for (const entry of entries) entry.width = entry.el.offsetWidth;
    labelsRef.current = entries;
  }, [
    layout,
    isSingleLeafRoot,
    selectedNodeId,
    hoveredNodeId,
    comparison,
    colorMode,
    isDark,
    cladeColorMap,
    trunkColor,
    showDialects,
    formatNumber,
    hasActiveFilter,
    filterMatchIds,
    activeLineageIds,
    nameOf,
    t,
  ]);

  // Initial / root-change camera framing
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;

    const rootChanged = lastRootIdRef.current !== root.id;
    const fitChanged = lastFitVersionRef.current !== fitVersion;

    if (rootChanged) {
      lastRootIdRef.current = root.id;
      lastFitVersionRef.current = fitVersion;
      const pose = getFramedPose('gallery');
      camera.position.copy(pose.pos);
      controls.target.copy(pose.target);
      controls.update();
      flyGoalRef.current = null;
      introRef.current = { elapsed: 0, moveCamera: true };
      setCameraPreset('gallery');
      return;
    }

    if (fitChanged) {
      lastFitVersionRef.current = fitVersion;
      flyGoalRef.current = getFramedPose(cameraPreset);
    }
  }, [root.id, fitVersion, layout, getFramedPose, cameraPreset]);

  // Smooth fly-to on explicit focusVersion bumps (search, breadcrumbs, replay)
  useEffect(() => {
    if (isSingleLeafRoot || !selectedNodeId) return;
    if (lastFocusVersionRef.current === focusVersion) return;
    lastFocusVersionRef.current = focusVersion;

    const item = layout.nodeById.get(selectedNodeId);
    if (!item || !cameraRef.current || !controlsRef.current) return;

    const target = new THREE.Vector3(item.pos[0], item.pos[1], item.pos[2]);
    const dir = cameraRef.current.position.clone().sub(controlsRef.current.target);
    if (dir.lengthSq() < 1) dir.set(1, 0.6, 1.2);
    dir.normalize();
    let focusDist = item.isCollapsed ? 92 : 76;
    if (isAnimatingLineage) {
      // Step back to show the split being told, and aim above the node to clear the tour card
      focusDist *= 1.6;
      target.y += focusDist * 0.12;
    }
    flyGoalRef.current = {
      pos: target.clone().add(dir.multiplyScalar(focusDist)),
      target,
    };
  }, [focusVersion, selectedNodeId, layout.nodeById, isSingleLeafRoot, isAnimatingLineage]);

  // Frame a branch the user just opened together with its children and parent
  useEffect(() => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!frameRequest || !camera || !controls) return;
    const { nodeById, nodes } = layoutRef.current;
    const item = nodeById.get(frameRequest.id);
    if (!item) return;

    if (item.isRoot) {
      flyGoalRef.current = getFramedPose('gallery');
      return;
    }

    const box = new THREE.Box3().expandByPoint(new THREE.Vector3(...item.pos));
    for (const other of nodes) {
      if (other.parentId === item.node.id || other.node.id === item.parentId) {
        box.expandByPoint(new THREE.Vector3(...other.pos));
      }
    }
    const target = box.getCenter(new THREE.Vector3());
    // Margin leaves room for crowns and name labels
    const radius = box.getSize(new THREE.Vector3()).length() / 2 + 12;
    const halfV = THREE.MathUtils.degToRad(camera.fov / 2);
    const halfH = Math.atan(Math.tan(halfV) * camera.aspect);
    const dist = Math.min(1800, Math.max(56, radius / Math.sin(Math.min(halfV, halfH))));
    const dir = camera.position.clone().sub(controls.target);
    if (dir.lengthSq() < 1) dir.set(1, 0.6, 1.2);
    flyGoalRef.current = { pos: target.clone().add(dir.setLength(dist)), target };
  }, [frameRequest, getFramedPose]);

  const handleCameraPreset = useCallback(
    (preset: Camera3DPreset) => {
      setCameraPreset(preset);
      setAutoOrbit(false);
      flyGoalRef.current = getFramedPose(preset);
    },
    [getFramedPose],
  );

  const handleZoomBy = useCallback((factor: number) => {
    const camera = cameraRef.current;
    const controls = controlsRef.current;
    if (!camera || !controls) return;
    flyGoalRef.current = null;
    if (introRef.current) introRef.current.moveCamera = false;
    const offset = camera.position.clone().sub(controls.target);
    const nextDist = Math.max(42, Math.min(1800, offset.length() * factor));
    offset.setLength(nextDist);
    camera.position.copy(controls.target).add(offset);
  }, []);

  const handleFocusSelected = useCallback(() => {
    if (!selectedNodeId) return;
    const item = layoutRef.current.nodeById.get(selectedNodeId);
    if (!item || !cameraRef.current || !controlsRef.current) return;
    const target = new THREE.Vector3(item.pos[0], item.pos[1], item.pos[2]);
    const dir = cameraRef.current.position.clone().sub(controlsRef.current.target).normalize();
    flyGoalRef.current = {
      pos: target.clone().add(dir.multiplyScalar(82)),
      target,
    };
  }, [selectedNodeId]);

  const handleExportPng = useCallback(() => {
    const canvas = rendererRef.current?.domElement;
    if (!canvas) return;
    try {
      exportCanvasPng(
        canvas,
        `${familyRootId}-${root.n}-3d`,
        `${familyName} — ${rootName}`,
        isDark,
      );
      onNotify?.(
        t('HD 3D PNG downloaded', 'Imagen 3D PNG (HD) descargada', '3D-изображение PNG (HD) скачано'),
        'success',
      );
    } catch {
      onNotify?.(
        t('Could not export 3D image', 'No se pudo exportar la imagen 3D', 'Не удалось экспортировать 3D-изображение'),
        'info',
      );
    }
  }, [familyRootId, familyName, root.n, rootName, isDark, t, onNotify]);

  const selectedTreeNode = selectedNodeId ? layout.nodeById.get(selectedNodeId)?.node ?? null : null;
  const canFocusSelectedSubtree = Boolean(
    selectedTreeNode &&
      selectedTreeNode.id !== root.id &&
      selectedTreeNode.l === 'f' &&
      selectedTreeNode.ch &&
      selectedTreeNode.ch.length > 0,
  );

  // WebGL unsupported fallback
  if (webglError) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-4 bg-[var(--bg-canvas)] px-6 text-center">
        <Box className="h-9 w-9 text-[var(--accent-lineage)]" />
        <h2 className="font-serif-editorial text-2xl font-medium text-[var(--text-primary)]">
          {t('3D Canopy unavailable', 'Vista 3D no disponible', '3D-режим недоступен')}
        </h2>
        <p className="max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
          {webglError}
        </p>
        {onSwitchTo2D && (
          <button
            type="button"
            onClick={onSwitchTo2D}
            className="inline-flex h-9 cursor-pointer items-center rounded-lg bg-[var(--text-primary)] px-4 text-xs font-medium text-[var(--bg-canvas)] hover:opacity-90"
          >
            {t('Open 2D Living Tree', 'Abrir Árbol 2D', 'Открыть 2D-древо')}
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full overflow-hidden select-none"
      style={{ backgroundColor: isDark ? '#06090e' : '#f4eee0' }}
    >
      {/* GPU-projected crisp HTML label overlay */}
      <div
        ref={labelLayerRef}
        className="pointer-events-none absolute inset-0 overflow-hidden"
        aria-hidden="false"
      />

      {/* Serene floating card for solitary 3D isolate bonsai */}
      {isSingleLeafRoot && (
        <div className="pointer-events-none absolute top-4 left-4 z-20 hidden w-72 sm:block">
          <div className="instrument-console pointer-events-auto rounded-xl p-4 backdrop-blur-md">
            <span className="inline-flex items-center gap-1.5 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
              {formatLevelLabel(root.l, true, 'isolate', lang)}
              <span className="opacity-45">·</span>
              {formatCategoryLabel(root.k, lang)}
            </span>
            <h2 className="font-serif-editorial mt-2 text-2xl font-medium text-[var(--text-primary)]">
              {rootName}
            </h2>
            {root.en && (
              <p className="mt-0.5 text-sm text-[var(--text-secondary)] italic">
                {root.en}
              </p>
            )}
            <div className="font-mono-code mt-1.5 flex items-center gap-1.5 text-[11px] text-[var(--text-muted)]">
              <span>{root.id}</span>
              {root.iso && (
                <>
                  <span>·</span>
                  <span className="uppercase">{root.iso}</span>
                </>
              )}
              {root.m && (
                <>
                  <span>·</span>
                  <span>{getMacroareaName(root.m, lang)}</span>
                </>
              )}
            </div>
            {((root.sp && root.sp > 0) || (root.ws && root.ws.length > 0)) && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                {root.sp && root.sp > 0 && (
                  <span className="font-mono-code rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2 py-0.5 font-medium text-[var(--text-primary)]">
                    ~{formatSpeakerCompact(root.sp, lang)}{' '}
                    {t('speakers', 'hablantes', 'нос.')}
                  </span>
                )}
                {root.ws && root.ws.length > 0 && (
                  <span className="font-mono-code rounded-full border border-[var(--border-color)] bg-[var(--bg-panel)] px-2 py-0.5 text-[10px] text-[var(--text-secondary)]">
                    {root.ws.slice(0, 3).join(' · ')}
                  </span>
                )}
              </div>
            )}
            {getAesMeta(root.aes, isDark, lang) && (
              <div className="mt-2 inline-flex items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: getAesMeta(root.aes, isDark, lang)!.color }}
                />
                <span>{getAesMeta(root.aes, isDark, lang)!.label}</span>
              </div>
            )}
            <p className="mt-3 flex items-start gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/75 p-2.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              <span>
                {root.dc > 0 && !showDialects
                  ? lang === 'ru'
                    ? `Зафиксировано ${formatNumber(root.dc)} ${pluralRu(root.dc, 'диалект', 'диалекта', 'диалектов')}. Включите слой «Диалекты», чтобы раскрыть крону.`
                    : t(
                        `Has ${formatNumber(root.dc)} documented dialects. Enable Dialects in Layers to reveal its branches.`,
                        `Tiene ${formatNumber(root.dc)} dialectos registrados. Activa Dialectos en Capas para desplegar sus brotes.`,
                        '',
                      )
                  : t(
                      'A solitary 3D bonsai: no proven genealogical ties to any other language family.',
                      'Un bonsái solitario en 3D: sin parentesco demostrado con ninguna otra familia.',
                      'Одинокий 3D-бонсай: нет доказанного родства ни с одной другой семьёй мира.',
                    )}
              </span>
            </p>
            <button
              type="button"
              onClick={() => onSelectNode(root)}
              className="mt-3 inline-flex h-8 w-full cursor-pointer items-center justify-center rounded-lg bg-[var(--text-primary)] text-xs font-medium text-[var(--bg-canvas)] hover:opacity-90"
            >
              {t('Open details', 'Abrir ficha', 'Открыть карточку')}
            </button>
          </div>
        </div>
      )}

      {/* Subtle 3D interaction hint (auto-hides on first drag or click) */}
      {showHint && !isSingleLeafRoot && !isAnimatingLineage && (
        <div className="pointer-events-none absolute top-3 left-3 z-20 hidden rounded-full border border-[var(--border-color)] bg-[var(--bg-panel)]/85 px-3 py-1 text-[10.5px] font-medium text-[var(--text-secondary)] shadow-sm backdrop-blur-md sm:inline-flex">
          {t(
            'Drag to orbit · Scroll to zoom · Click a crown or name to go in',
            'Arrastra para orbitar · Rueda para zoom · Pulsa una copa o un nombre para entrar',
            'Тяните для вращения · Колесо — зум · Нажмите на крону или название',
          )}
        </div>
      )}

      {/* Contextual Focus Subtree pill */}
      {canFocusSelectedSubtree && selectedTreeNode && (
        <div className="pointer-events-auto absolute top-3 right-3 z-20 hidden sm:block">
          <button
            type="button"
            onClick={() => onFocusSubtree(selectedTreeNode)}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-panel)]/90 px-3 py-1 text-xs font-medium text-[var(--text-secondary)] shadow-sm backdrop-blur-md transition-colors hover:border-[var(--accent-secondary)] hover:text-[var(--text-primary)]"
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

      {/* Hover Tooltip */}
      {tooltip && (
        <div
          className="instrument-console pointer-events-none absolute z-30 hidden w-60 rounded-xl px-3 py-2.5 text-xs backdrop-blur-md sm:block"
          style={{ left: tooltip.x, top: tooltip.y }}
        >
          <div className="flex items-start gap-2">
            <span
              className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
              style={{ backgroundColor: tooltip.color }}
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
          <div className="mt-1.5 flex flex-wrap gap-x-2.5 border-t border-[var(--border-color)] pt-1.5 text-[10px] text-[var(--text-muted)]">
            {tooltip.node.lc > 0 && (
              <span>
                {formatNumber(tooltip.node.lc)}{' '}
                {lang === 'ru'
                  ? pluralRu(tooltip.node.lc, 'язык', 'языка', 'языков')
                  : tooltip.node.lc === 1
                    ? t('language', 'lengua', 'язык')
                    : t('languages', 'lenguas', 'языков')}
              </span>
            )}
            {tooltip.node.sp && tooltip.node.sp > 0 && (
              <span>
                ~{formatSpeakerCompact(tooltip.node.sp, lang)}{' '}
                {t('speakers', 'hablantes', 'нос.')}
              </span>
            )}
            {tooltip.node.m && <span>{getMacroareaName(tooltip.node.m, lang)}</span>}
          </div>
          {tooltip.node.ch && tooltip.node.ch.length > 0 && (
            <div className="mt-1 text-[10px] font-medium" style={{ color: tooltip.color }}>
              {expandedIds.has(tooltip.node.id)
                ? t('Click again to fold', 'Pulsa de nuevo para recoger', 'Нажмите ещё раз — свернуть')
                : t('Click to bloom canopy →', 'Pulsa para abrir esta copa →', 'Нажмите, чтобы раскрыть →')}
            </div>
          )}
        </div>
      )}

      {/* Upgraded Cartographic Instrument Console Toolbar */}
      <TreeToolbar
        mode="tree3d"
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
        onZoomIn={() => handleZoomBy(0.76)}
        onZoomOut={() => handleZoomBy(1.32)}
        onFit={() => handleCameraPreset(cameraPreset)}
        onFocusSelected={handleFocusSelected}
        onExpandOneLevel={onExpandOneLevel}
        onExpandAll={onExpandAll}
        onCollapseAll={onCollapseAll}
        onCopyShareLink={onCopyShareLink}
        onExportPng={handleExportPng}
        onExportNewick={onExportNewick}
        mapOpen={containerWidth < 768 ? mobileMapOpen : desktopMapOpen}
        onToggleMap={
          familyGeoPoints.length > 0
            ? () => {
                if (containerWidth < 768) {
                  setMobileMapOpen((prev) => !prev);
                } else {
                  setDesktopMapOpen((prev) => !prev);
                }
              }
            : undefined
        }
        onPlayLineage={onPlayLineage}
        isAnimatingLineage={isAnimatingLineage}
        cameraPreset={cameraPreset}
        onCameraPreset={handleCameraPreset}
        autoOrbit={autoOrbit}
        onToggleAutoOrbit={() => setAutoOrbit((v) => !v)}
        labelDensity={labelDensity}
        onCycleLabelDensity={() =>
          setLabelDensity((d) => (d === 'smart' ? 'dense' : d === 'dense' ? 'off' : 'smart'))
        }
        showSapFlow={showSapFlow}
        onToggleSapFlow={() => setShowSapFlow((v) => !v)}
        isDark={isDark}
      />
    </div>
  );
}

export default Tree3DView;
