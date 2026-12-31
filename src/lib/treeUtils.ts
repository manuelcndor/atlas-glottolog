import { getLocalizedName, type NamedNode } from './names';
import { RUSSIAN_ALIASES } from './russianAliases';
import { formatCountryName } from './theme';
import type {
  AesFilterMode,
  MrcaComparison,
  RootKind,
  SearchIndexFile,
  ShortLevel,
  TreeNode,
} from '../types/glottolog';

export interface SearchResult {
  id: string;
  name: string;
  level: ShortLevel;
  rootId: string;
  rootName: string;
  rootKind: RootKind;
  iso: string;
  macroarea: string;
  alt: string;
  score: number;
  node: NamedNode;
  rootNode: NamedNode;
}

export interface SearchOptions {
  includeDialects: boolean;
  includeSpecial: boolean;
  limit?: number;
}

export function filterTreeByDialects(node: TreeNode, showDialects: boolean): TreeNode {
  if (showDialects || !node.ch || node.ch.length === 0) {
    return node;
  }

  const filteredChildren: TreeNode[] = [];
  for (const child of node.ch) {
    if (child.l === 'd') continue;
    filteredChildren.push(filterTreeByDialects(child, false));
  }

  if (filteredChildren.length === 0) {
    const { ch: _removed, ...rest } = node;
    return rest;
  }

  return {
    ...node,
    ch: filteredChildren,
  };
}

export function findNodeById(root: TreeNode, id: string): TreeNode | null {
  if (root.id === id) return root;
  const children = root.ch;
  if (!children) return null;
  for (const child of children) {
    const found = findNodeById(child, id);
    if (found) return found;
  }
  return null;
}

export function getAncestorPath(root: TreeNode, targetId: string): TreeNode[] {
  const path: TreeNode[] = [];

  function dfs(node: TreeNode): boolean {
    path.push(node);
    if (node.id === targetId) return true;
    const children = node.ch;
    if (children) {
      for (const child of children) {
        if (dfs(child)) return true;
      }
    }
    path.pop();
    return false;
  }

  return dfs(root) ? path : [];
}

function countAllNodes(root: TreeNode): number {
  let count = 0;
  const stack: TreeNode[] = [root];
  while (stack.length > 0) {
    const current = stack.pop()!;
    count += 1;
    if (current.ch) {
      for (let i = 0; i < current.ch.length; i += 1) {
        stack.push(current.ch[i]);
      }
    }
  }
  return count;
}

export function computeInitialExpandedIds(
  root: TreeNode,
  maxVisibleNodes = 65,
): Set<string> {
  const expanded = new Set<string>();
  if (!root.ch || root.ch.length === 0) {
    return expanded;
  }

  const totalNodes = countAllNodes(root);
  if (totalNodes <= 85) {
    const stack: TreeNode[] = [root];
    while (stack.length > 0) {
      const node = stack.pop()!;
      if (node.ch && node.ch.length > 0) {
        expanded.add(node.id);
        for (const child of node.ch) {
          stack.push(child);
        }
      }
    }
    return expanded;
  }

  // Always expand the root node so the user sees its primary branches.
  expanded.add(root.id);
  let visibleCount = 1 + root.ch.length;
  const targetSoftCap = Math.max(maxVisibleNodes + 10, 75);

  let currentLevel: TreeNode[] = root.ch.filter(
    (child) => Boolean(child.ch && child.ch.length > 0),
  );

  while (currentLevel.length > 0 && visibleCount < maxVisibleNodes) {
    // Expand largest subfamilies first at each depth level.
    const orderedLevel = [...currentLevel].sort((a, b) => b.lc - a.lc || a.n.localeCompare(b.n));
    const nextLevel: TreeNode[] = [];

    for (const node of orderedLevel) {
      const childCount = node.ch!.length;
      const withinStrictCap = visibleCount + childCount <= maxVisibleNodes;
      const withinBalancedCap = visibleCount < 45 && visibleCount + childCount <= targetSoftCap;

      if (withinStrictCap || withinBalancedCap) {
        expanded.add(node.id);
        visibleCount += childCount;
        for (const child of node.ch!) {
          if (child.ch && child.ch.length > 0) {
            nextLevel.push(child);
          }
        }
      }
    }

    currentLevel = nextLevel;
  }

  return expanded;
}

export function expandPathToNode(
  root: TreeNode,
  targetId: string,
  currentExpanded?: Set<string>,
): Set<string> {
  const next = new Set<string>(currentExpanded);
  const path = getAncestorPath(root, targetId);
  if (path.length <= 1) {
    return next;
  }
  for (let i = 0; i < path.length - 1; i += 1) {
    const ancestor = path[i];
    if (ancestor.ch && ancestor.ch.length > 0) {
      next.add(ancestor.id);
    }
  }
  return next;
}

export function expandOneLevel(
  root: TreeNode,
  currentExpanded: Set<string>,
): Set<string> {
  const next = new Set<string>(currentExpanded);

  function walk(node: TreeNode): void {
    const children = node.ch;
    if (!children || children.length === 0) return;

    if (currentExpanded.has(node.id)) {
      for (const child of children) {
        walk(child);
      }
    } else {
      next.add(node.id);
    }
  }

  walk(root);
  return next;
}

export function collectAllExpandableIds(
  root: TreeNode,
  limit = 1200,
): { ids: Set<string>; truncated: boolean; totalNodes: number } {
  const totalNodes = countAllNodes(root);
  const ids = new Set<string>();

  if (!root.ch || root.ch.length === 0) {
    return { ids, truncated: false, totalNodes };
  }

  let visible = 1 + root.ch.length;
  ids.add(root.id);
  let truncated = false;

  const queue: TreeNode[] = [];
  for (const child of root.ch) {
    if (child.ch && child.ch.length > 0) {
      queue.push(child);
    }
  }

  let head = 0;
  while (head < queue.length) {
    const node = queue[head];
    head += 1;
    const childCount = node.ch!.length;

    if (ids.size < limit && visible + childCount <= limit) {
      ids.add(node.id);
      visible += childCount;
      for (const child of node.ch!) {
        if (child.ch && child.ch.length > 0) {
          queue.push(child);
        }
      }
    } else {
      truncated = true;
    }
  }

  return { ids, truncated, totalNodes };
}

export function countVisibleNodes(root: TreeNode, expandedIds: Set<string>): number {
  let count = 0;
  const stack: TreeNode[] = [root];

  while (stack.length > 0) {
    const node = stack.pop()!;
    count += 1;
    if (expandedIds.has(node.id) && node.ch) {
      for (let i = 0; i < node.ch.length; i += 1) {
        stack.push(node.ch[i]);
      }
    }
  }

  return count;
}

export function normalizeSearch(str: string): string {
  return str
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

interface NormalizedIndexItem {
  id: string;
  idNorm: string;
  name: string;
  nameNorm: string;
  level: ShortLevel;
  rootId: string;
  rootName: string;
  rootKind: RootKind;
  iso: string;
  isoNorm: string;
  macroarea: string;
  alt: string;
  altNorm: string;
  altTokens: string[];
  haystack: string;
  node: NamedNode;
  rootNode: NamedNode;
}

const normalizedIndexCache = new WeakMap<SearchIndexFile, NormalizedIndexItem[]>();

function getNormalizedItems(index: SearchIndexFile): NormalizedIndexItem[] {
  const cached = normalizedIndexCache.get(index);
  if (cached) return cached;

  const nodes = new Map<string, NamedNode>(
    index.items.map(([id, n, l, , iso, , , es]) => [id, { id, n, l, iso: iso || undefined, es }]),
  );

  const normalized: NormalizedIndexItem[] = index.items.map((item) => {
    const [id, name, level, rootId, iso, macroIdx, alt] = item;
    const node = nodes.get(id)!;
    const ruAlias = RUSSIAN_ALIASES[id] ?? '';
    // Any name shown on screen must also be found by typing it
    const localizedCandidates = [getLocalizedName(node, 'es'), getLocalizedName(node, 'ru')].filter(
      (shown): shown is string => Boolean(shown),
    );
    let shownNames: string[] = [];
    if (localizedCandidates.length > 0) {
      const existingTokens = new Set(
        [alt, ruAlias]
          .filter(Boolean)
          .join(', ')
          .split(/[|,;/]+|\s{2,}/)
          .map((token) => normalizeSearch(token))
          .filter(Boolean),
      );
      shownNames = localizedCandidates.filter((shown) => {
        const shownNorm = normalizeSearch(shown);
        if (!shownNorm || existingTokens.has(shownNorm)) return false;
        existingTokens.add(shownNorm);
        return true;
      });
    }
    const combinedAlt = [alt, ruAlias, ...shownNames].filter(Boolean).join(', ');
    const idNorm = normalizeSearch(id);
    const nameNorm = normalizeSearch(name);
    const isoNorm = normalizeSearch(iso);
    const altNorm = normalizeSearch(combinedAlt);
    const macroarea = macroIdx >= 0 ? (index.macroareas[macroIdx] ?? '') : '';
    const rootName = index.rootNames[rootId] ?? rootId;
    const rootKind: RootKind = index.rootKinds[rootId] ?? 'family';
    const altTokens = altNorm
      ? altNorm
          .split(/[|,;/]+|\s{2,}/)
          .map((token) => token.trim())
          .filter(Boolean)
      : [];

    return {
      id,
      idNorm,
      name,
      nameNorm,
      level,
      rootId,
      rootName,
      rootKind,
      iso,
      isoNorm,
      macroarea,
      alt: combinedAlt,
      altNorm,
      altTokens,
      haystack: `${nameNorm} ${altNorm} ${idNorm} ${isoNorm}`,
      node,
      rootNode: nodes.get(rootId) ?? { id: rootId, n: rootName, l: 'f' },
    };
  });

  normalizedIndexCache.set(index, normalized);
  return normalized;
}

function scoreItem(
  item: NormalizedIndexItem,
  q: string,
  tokens: string[],
): number {
  let base = 0;

  if (item.idNorm === q) {
    base = 1000;
  } else if (item.isoNorm && item.isoNorm === q) {
    base = 950;
  } else if (item.nameNorm === q) {
    base = 900;
  } else if (item.altNorm && item.altTokens.includes(q)) {
    base = 860;
  } else if (item.idNorm.startsWith(q)) {
    base = 800;
  } else if (item.isoNorm && item.isoNorm.startsWith(q)) {
    base = 780;
  } else if (item.nameNorm.startsWith(q)) {
    base = 700;
  } else if (
    item.altNorm &&
    (item.altNorm.startsWith(q) || item.altTokens.some((t) => t.startsWith(q)))
  ) {
    base = 660;
  } else if (item.nameNorm.includes(` ${q}`)) {
    base = 630;
  } else if (item.nameNorm.includes(q)) {
    base = 520;
  } else if (item.altNorm && item.altNorm.includes(q)) {
    base = 480;
  } else if (tokens.length > 1 && tokens.every((tok) => item.haystack.includes(tok))) {
    base = 400;
  } else {
    return 0;
  }

  // Prioritize families and languages over dialects, and root entries subtly.
  if (item.level === 'f') {
    base += 40;
  } else if (item.level === 'l') {
    base += 25;
  }

  if (item.id === item.rootId) {
    base += 10;
  }

  if (item.rootKind === 'special' && item.idNorm !== q && item.isoNorm !== q) {
    base -= 35;
  }

  return base;
}

export function searchLanguoids(
  index: SearchIndexFile,
  query: string,
  options: SearchOptions,
): SearchResult[] {
  const q = normalizeSearch(query);
  if (!q) return [];

  const { includeDialects, includeSpecial, limit = 40 } = options;
  const tokens = q.split(' ').filter(Boolean);
  const items = getNormalizedItems(index);
  const matches: SearchResult[] = [];

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    if (!includeDialects && item.level === 'd') continue;
    if (!includeSpecial && item.rootKind === 'special') continue;

    const score = scoreItem(item, q, tokens);
    if (score <= 0) continue;

    matches.push({
      id: item.id,
      name: item.name,
      level: item.level,
      rootId: item.rootId,
      rootName: item.rootName,
      rootKind: item.rootKind,
      iso: item.iso,
      macroarea: item.macroarea,
      alt: item.alt,
      score,
      node: item.node,
      rootNode: item.rootNode,
    });
  }

  matches.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (a.name.length !== b.name.length) return a.name.length - b.name.length;
    return a.name.localeCompare(b.name, 'en');
  });

  return matches.slice(0, limit);
}

export function countHiddenMatches(
  index: SearchIndexFile,
  query: string,
  options: Pick<SearchOptions, 'includeDialects' | 'includeSpecial'>,
): { dialects: number; special: number } {
  const q = normalizeSearch(query);
  if (!q) return { dialects: 0, special: 0 };

  const tokens = q.split(' ').filter(Boolean);
  const items = getNormalizedItems(index);
  let dialects = 0;
  let special = 0;

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i];
    const isHiddenDialect = !options.includeDialects && item.level === 'd';
    const isHiddenSpecial = !options.includeSpecial && item.rootKind === 'special';
    if (!isHiddenDialect && !isHiddenSpecial) continue;

    if (scoreItem(item, q, tokens) > 0) {
      if (isHiddenDialect) dialects += 1;
      if (isHiddenSpecial) special += 1;
    }
  }

  return { dialects, special };
}

export function computeMrca(
  root: TreeNode,
  nodeAId: string,
  nodeBId: string,
): MrcaComparison | null {
  const pathA = getAncestorPath(root, nodeAId);
  const pathB = getAncestorPath(root, nodeBId);
  if (pathA.length === 0 || pathB.length === 0) return null;

  const minLen = Math.min(pathA.length, pathB.length);
  let lcaIdx = 0;
  for (let i = 0; i < minLen; i += 1) {
    if (pathA[i].id === pathB[i].id) {
      lcaIdx = i;
    } else {
      break;
    }
  }

  const mrca = pathA[lcaIdx];
  const nodeA = pathA[pathA.length - 1];
  const nodeB = pathB[pathB.length - 1];

  const commonPrefixIds = new Set<string>();
  for (let i = 0; i <= lcaIdx; i += 1) {
    commonPrefixIds.add(pathA[i].id);
  }

  const branchAIds = new Set<string>();
  for (let i = lcaIdx; i < pathA.length; i += 1) {
    branchAIds.add(pathA[i].id);
  }

  const branchBIds = new Set<string>();
  for (let i = lcaIdx; i < pathB.length; i += 1) {
    branchBIds.add(pathB[i].id);
  }

  return {
    nodeA,
    nodeB,
    mrca,
    commonPrefixIds,
    branchAIds,
    branchBIds,
    stepsFromA: pathA.length - 1 - lcaIdx,
    stepsFromB: pathB.length - 1 - lcaIdx,
  };
}

const countryNormCache = new Map<string, string>();

function getNormalizedCountry(code: string): string {
  const cached = countryNormCache.get(code);
  if (cached !== undefined) return cached;
  const norm = normalizeSearch(`${code} ${formatCountryName(code)}`);
  countryNormCache.set(code, norm);
  return norm;
}

function matchesAesFilter(node: TreeNode, aesFilter: AesFilterMode): boolean {
  if (aesFilter === 'all') return true;
  if (!node.aes) return false;
  if (aesFilter === 'threatened') return node.aes >= 2 && node.aes <= 6;
  if (aesFilter === 'critical') return node.aes === 4 || node.aes === 5;
  if (aesFilter === 'extinct') return node.aes === 6;
  return true;
}

export function findMatchingNodesInTree(
  root: TreeNode,
  options: { query?: string; aesFilter?: AesFilterMode },
): TreeNode[] {
  const q = normalizeSearch(options.query ?? '');
  const aesFilter = options.aesFilter ?? 'all';
  if (!q && aesFilter === 'all') return [];

  const matches: TreeNode[] = [];
  const stack: TreeNode[] = [root];

  while (stack.length > 0) {
    const node = stack.pop()!;
    let ok = matchesAesFilter(node, aesFilter);

    if (ok && q) {
      const nameMatch = [node.n, getLocalizedName(node, 'es'), getLocalizedName(node, 'ru')].some(
        (name) => name && normalizeSearch(name).includes(q),
      );
      const idMatch = normalizeSearch(node.id).includes(q);
      const isoMatch = node.iso ? normalizeSearch(node.iso).includes(q) : false;
      const countryMatch =
        node.c && node.c.length > 0
          ? node.c.some((code) => getNormalizedCountry(code).includes(q))
          : false;
      ok = nameMatch || idMatch || isoMatch || countryMatch;
    }

    if (ok) {
      matches.push(node);
    }

    if (node.ch) {
      for (let i = node.ch.length - 1; i >= 0; i -= 1) {
        stack.push(node.ch[i]);
      }
    }
  }

  return matches;
}

export function expandPathsToNodes(
  root: TreeNode,
  targetIds: string[],
  baseExpanded?: Set<string>,
  maxTargets = 45,
): Set<string> {
  const next = new Set<string>(baseExpanded);
  const limit = Math.min(targetIds.length, maxTargets);
  for (let i = 0; i < limit; i += 1) {
    const path = getAncestorPath(root, targetIds[i]);
    for (let j = 0; j < path.length - 1; j += 1) {
      const ancestor = path[j];
      if (ancestor.ch && ancestor.ch.length > 0) {
        next.add(ancestor.id);
      }
    }
  }
  return next;
}

export interface GeoPoint {
  id: string;
  node: NamedNode;
  lat: number;
  lon: number;
  level: ShortLevel;
}

export function collectGeoPoints(
  root: TreeNode,
  limit = 320,
  preserveId?: string | null,
): GeoPoint[] {
  const languages: GeoPoint[] = [];
  const others: GeoPoint[] = [];
  const stack: TreeNode[] = [root];

  while (stack.length > 0) {
    const node = stack.pop()!;
    if (
      typeof node.lat === 'number' &&
      typeof node.lon === 'number' &&
      Number.isFinite(node.lat) &&
      Number.isFinite(node.lon)
    ) {
      const pt: GeoPoint = {
        id: node.id,
        node,
        lat: node.lat,
        lon: node.lon,
        level: node.l,
      };
      if (node.l === 'l') {
        languages.push(pt);
      } else {
        others.push(pt);
      }
    }
    if (node.ch) {
      for (let i = node.ch.length - 1; i >= 0; i -= 1) {
        stack.push(node.ch[i]);
      }
    }
  }

  const ordered = [...languages, ...others];
  if (ordered.length <= limit) {
    return ordered;
  }

  const result: GeoPoint[] = [];
  const included = new Set<string>();

  const ensureNode = (id?: string | null) => {
    if (!id) return;
    const found = ordered.find((pt) => pt.id === id);
    if (found && !included.has(found.id)) {
      included.add(found.id);
      result.push(found);
    }
  };

  ensureNode(root.id);
  ensureNode(preserveId);

  const remainingSlots = Math.max(0, limit - result.length);
  if (remainingSlots > 0) {
    const step = ordered.length / remainingSlots;
    for (let i = 0; i < remainingSlots; i += 1) {
      const idx = Math.min(ordered.length - 1, Math.floor(i * step));
      const candidate = ordered[idx];
      if (candidate && !included.has(candidate.id)) {
        included.add(candidate.id);
        result.push(candidate);
      }
    }
  }

  return result;
}
