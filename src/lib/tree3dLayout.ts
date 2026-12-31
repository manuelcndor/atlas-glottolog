import { hierarchy, type HierarchyNode } from 'd3-hierarchy';
import type { RadialLayoutMode, TreeNode } from '../types/glottolog';

export type Vec3 = [number, number, number];

export interface Tree3DNodeLayout {
  node: TreeNode;
  parentId: string | null;
  depth: number;
  isRoot: boolean;
  hasChildren: boolean;
  isExpanded: boolean;
  isCollapsed: boolean;
  pos: Vec3;
  dir: Vec3; // Normalized outward/upward growth direction for orienting 3D leaves
  azimuth: number;
  subtreeLeaves: number;
}

export interface Tree3DLinkLayout {
  id: string;
  sourceId: string;
  targetId: string;
  sourceNode: TreeNode;
  targetNode: TreeNode;
  sourceDepth: number;
  p0: Vec3;
  p1: Vec3;
  p2: Vec3;
  p3: Vec3;
}

export interface Tree3DLayoutResult {
  nodes: Tree3DNodeLayout[];
  links: Tree3DLinkLayout[];
  nodeById: Map<string, Tree3DNodeLayout>;
  center: Vec3;
  boundingRadius: number;
  maxDepth: number;
  leafCount: number;
  visibleCount: number;
  visibleLanguageCount: number;
  canExpandMore: boolean;
  canCollapse: boolean;
  floorY: number;
}

export const TREE3D_FLOOR_Y = -46;

function normalize3(v: Vec3): Vec3 {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len < 1e-5) return [0, 1, 0];
  return [v[0] / len, v[1] / len, v[2] / len];
}

function hashSeed(id: string): number {
  let h = 2166136261;
  for (let i = 0; i < id.length; i += 1) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return ((h >>> 0) % 1000) / 1000;
}

export function sampleCubicBezier3D(
  p0: Vec3,
  p1: Vec3,
  p2: Vec3,
  p3: Vec3,
  t: number,
): Vec3 {
  const mt = 1 - t;
  const mt2 = mt * mt;
  const mt3 = mt2 * mt;
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    mt3 * p0[0] + 3 * mt2 * t * p1[0] + 3 * mt * t2 * p2[0] + t3 * p3[0],
    mt3 * p0[1] + 3 * mt2 * t * p1[1] + 3 * mt * t2 * p2[1] + t3 * p3[1],
    mt3 * p0[2] + 3 * mt2 * t * p1[2] + 3 * mt * t2 * p2[2] + t3 * p3[2],
  ];
}

export function computeTree3DLayout(
  root: TreeNode,
  expandedIds: Set<string>,
  layoutMode: RadialLayoutMode,
): Tree3DLayoutResult {
  const rootHierarchy = hierarchy<TreeNode>(root, (d) =>
    d.ch && d.ch.length > 0 && expandedIds.has(d.id) ? d.ch : undefined,
  );

  const rawNodes = rootHierarchy.descendants();
  const visibleCount = rawNodes.length;
  const leafCount = Math.max(1, rootHierarchy.leaves().length);
  let maxDepth = 0;
  let visibleLanguageCount = 0;
  let canExpandMore = false;
  let canCollapse = false;

  for (const n of rawNodes) {
    if (n.depth > maxDepth) maxDepth = n.depth;
    if (n.data.l === 'l') visibleLanguageCount += 1;
    const hasChildren = Boolean(n.data.ch && n.data.ch.length > 0);
    if (hasChildren) {
      if (expandedIds.has(n.data.id)) {
        canCollapse = true;
      } else {
        canExpandMore = true;
      }
    }
  }

  // Compute leaf weight per visible hierarchy node for proportional 360° sectors.
  const weightMap = new Map<HierarchyNode<TreeNode>, number>();
  rootHierarchy.eachAfter((node) => {
    if (!node.children || node.children.length === 0) {
      const collapsedBonus =
        node.data.ch && node.data.ch.length > 0
          ? Math.min(3.5, 1 + Math.log10(Math.max(1, node.data.lc) + 1) * 0.9)
          : 1;
      weightMap.set(node, collapsedBonus);
    } else {
      let sum = 0;
      for (const ch of node.children) {
        sum += weightMap.get(ch) ?? 1;
      }
      weightMap.set(node, Math.max(1, sum));
    }
  });

  const safeMaxDepth = Math.max(1, maxDepth);
  const spreadRadius = Math.min(
    245,
    Math.max(92, Math.sqrt(leafCount) * 23 + maxDepth * 14),
  );
  const levelH =
    maxDepth <= 1
      ? 62
      : maxDepth <= 2
        ? 46
        : maxDepth <= 4
          ? 36
          : maxDepth <= 6
            ? 28
            : 23;
  const domeRadius = Math.min(
    225,
    Math.max(106, Math.sqrt(leafCount) * 22 + maxDepth * 9),
  );

  const posMap = new Map<HierarchyNode<TreeNode>, Vec3>();
  const azimuthMap = new Map<HierarchyNode<TreeNode>, number>();

  const placeNode = (
    node: HierarchyNode<TreeNode>,
    angleStart: number,
    angleEnd: number,
    siblingIndex: number,
    siblingCount: number,
  ) => {
    const midAngle = (angleStart + angleEnd) / 2;
    azimuthMap.set(node, midAngle);

    if (node.depth === 0) {
      posMap.set(node, [0, 0, 0]);
    } else {
      const isLeaf = !node.children || node.children.length === 0;
      const depthFrac = node.depth / safeMaxDepth;
      const seedJitter = (hashSeed(node.data.id) - 0.5) * 0.08;
      const busyFork = siblingCount >= 5;
      const tier = busyFork ? siblingIndex % 3 : 0;

      if (layoutMode === 'cluster') {
        // Even canopy shell: all tips share the same horizon so branch length implies kinship, not age.
        const rShell = isLeaf ? domeRadius : domeRadius * (0.2 + 0.72 * Math.pow(depthFrac, 0.92));
        const tierTilt = busyFork ? (tier - 1) * 0.1 : 0;
        const elevAngle = isLeaf
          ? 0.27 * Math.PI + (hashSeed(node.data.id) - 0.5) * 0.06 * Math.PI + tierTilt * 0.22
          : (0.18 + 0.09 * depthFrac) * Math.PI + tierTilt * 0.16;
        const clampedElev = Math.max(0.14 * Math.PI, Math.min(0.38 * Math.PI, elevAngle));
        const radialXZ = rShell * Math.cos(clampedElev);
        const y = rShell * Math.sin(clampedElev) + 12 + (busyFork ? tier * 5 : 0);
        const ang = midAngle + (busyFork ? (tier - 1) * 0.025 : 0);
        posMap.set(node, [radialXZ * Math.cos(ang), y, radialXZ * Math.sin(ang)]);
      } else {
        // Natural botanical crown: organic height by depth with staggered multi-tier forks.
        const baseR =
          spreadRadius *
          (0.26 + 0.74 * Math.pow(depthFrac, 0.88)) *
          (1 + seedJitter + (busyFork ? (tier - 1) * 0.14 : 0));
        const ang = midAngle + seedJitter * 0.3;
        const radialNorm = Math.min(1, baseR / Math.max(1, spreadRadius));
        const domeArch = (1 - radialNorm * radialNorm) * Math.min(28, safeMaxDepth * 6);
        const y =
          node.depth * levelH +
          domeArch +
          (busyFork ? tier * 9.5 : 0) +
          (isLeaf && node.data.l === 'd' ? 4 : 0);
        posMap.set(node, [baseR * Math.cos(ang), y, baseR * Math.sin(ang)]);
      }
    }

    const children = node.children;
    if (!children || children.length === 0) return;

    const totalWeight = children.reduce((acc, ch) => acc + (weightMap.get(ch) ?? 1), 0);
    // Keep child azimuth span slightly inside parent sector for clean 3D clade separation.
    const sectorSpan = angleEnd - angleStart;
    const inset = node.depth === 0 ? 0 : Math.min(0.12, sectorSpan * 0.06);
    let cursor = angleStart + inset;
    const usableSpan = Math.max(0.08, sectorSpan - inset * 2);

    children.forEach((child, idx) => {
      const w = weightMap.get(child) ?? 1;
      const span = (w / Math.max(1e-5, totalWeight)) * usableSpan;
      placeNode(child, cursor, cursor + span, idx, children.length);
      cursor += span;
    });
  };

  placeNode(rootHierarchy, 0, Math.PI * 2, 0, 1);

  const nodes: Tree3DNodeLayout[] = [];
  const nodeById = new Map<string, Tree3DNodeLayout>();
  const links: Tree3DLinkLayout[] = [];

  let minX = -32;
  let maxX = 32;
  let minY = TREE3D_FLOOR_Y;
  let maxY = 20;
  let minZ = -32;
  let maxZ = 32;

  for (const hNode of rawNodes) {
    const data = hNode.data;
    const pos = posMap.get(hNode) ?? [0, 0, 0];
    const parentPos = hNode.parent ? (posMap.get(hNode.parent) ?? [0, 0, 0]) : [0, -14, 0];
    const dir = normalize3([
      pos[0] - parentPos[0],
      pos[1] - parentPos[1] + 10,
      pos[2] - parentPos[2],
    ]);
    const hasChildren = Boolean(data.ch && data.ch.length > 0);
    const isExpanded = hasChildren && expandedIds.has(data.id);
    const isCollapsed = hasChildren && !isExpanded;

    const layoutItem: Tree3DNodeLayout = {
      node: data,
      parentId: hNode.parent?.data.id ?? null,
      depth: hNode.depth,
      isRoot: hNode.depth === 0,
      hasChildren,
      isExpanded,
      isCollapsed,
      pos,
      dir,
      azimuth: azimuthMap.get(hNode) ?? 0,
      subtreeLeaves: hNode.leaves().length,
    };

    nodes.push(layoutItem);
    nodeById.set(data.id, layoutItem);

    if (pos[0] < minX) minX = pos[0];
    if (pos[0] > maxX) maxX = pos[0];
    if (pos[1] < minY) minY = pos[1];
    if (pos[1] > maxY) maxY = pos[1];
    if (pos[2] < minZ) minZ = pos[2];
    if (pos[2] > maxZ) maxZ = pos[2];
  }

  for (const hLink of rootHierarchy.links()) {
    const p0 = posMap.get(hLink.source) ?? [0, 0, 0];
    const p3 = posMap.get(hLink.target) ?? [0, 10, 0];
    const dx = p3[0] - p0[0];
    const dy = p3[1] - p0[1];
    const dz = p3[2] - p0[2];
    const p1: Vec3 = [p0[0] + dx * 0.16, p0[1] + Math.max(10, dy * 0.56), p0[2] + dz * 0.16];
    const p2: Vec3 = [p0[0] + dx * 0.68, p0[1] + Math.max(8, dy * 0.84), p0[2] + dz * 0.68];

    links.push({
      id: `${hLink.source.data.id}->${hLink.target.data.id}`,
      sourceId: hLink.source.data.id,
      targetId: hLink.target.data.id,
      sourceNode: hLink.source.data,
      targetNode: hLink.target.data,
      sourceDepth: hLink.source.depth,
      p0,
      p1,
      p2,
      p3,
    });
  }

  const center: Vec3 = [
    (minX + maxX) / 2,
    (minY + maxY) / 2,
    (minZ + maxZ) / 2,
  ];
  const halfX = (maxX - minX) / 2;
  const halfY = (maxY - minY) / 2;
  const halfZ = (maxZ - minZ) / 2;
  const boundingRadius = Math.max(68, Math.hypot(halfX, halfY, halfZ));

  return {
    nodes,
    links,
    nodeById,
    center,
    boundingRadius,
    maxDepth,
    leafCount,
    visibleCount,
    visibleLanguageCount,
    canExpandMore,
    canCollapse,
    floorY: TREE3D_FLOOR_Y,
  };
}
