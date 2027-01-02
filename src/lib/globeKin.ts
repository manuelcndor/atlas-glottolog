import type { GlobeItem, TreeNode } from '../types/glottolog';
import { getAncestorPath } from './treeUtils';

export interface KinLink {
  /** Position in the globe's list */
  index: number;
  km: number;
  /** Branches to climb from the chosen language to the shared ancestor; 1 is a sister language */
  steps: number;
}

export interface Kin {
  /** Every located relative, closest branches first */
  relatives: KinLink[];
  /** Relatives worth drawing a thread to */
  threads: KinLink[];
  /** Relatives worth naming on the globe */
  named: KinLink[];
  farthest: KinLink | null;
}

/**
 * Groups that gather languages of a kind (sign languages, pidgins, mixed, unclassifiable) and not
 * the descendants of one ancestor: two languages that only share one of these are not relatives.
 */
export const GROUPS_WITHOUT_KINSHIP = new Set([
  'sign1238',
  'deaf1237',
  'auxi1235',
  'pidg1258',
  'mixe1287',
  'uncl1493',
]);

const EARTH_RADIUS_KM = 6371;
const CLOSE_THREADS = 14;
/** Side in degrees of the squares that get at most one distant thread each */
const SPREAD_DEG = 7;
const NAMED_LIMIT = 16;

export function distanceKm(a: GlobeItem, b: GlobeItem): number {
  const rad = Math.PI / 180;
  const dLat = (b[3] - a[3]) * rad;
  const dLon = (b[4] - a[4]) * rad;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a[3] * rad) * Math.cos(b[3] * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Relatives of a language, taken from the tree of its family. */
export function findKin(
  root: TreeNode,
  languageId: string,
  items: GlobeItem[],
  indexById: Map<string, number>,
  maxThreads: number,
): Kin {
  const origin = items[indexById.get(languageId)!];
  const path = getAncestorPath(root, languageId);
  const relatives: KinLink[] = [];

  // From the closest branch outwards, leaving aside the one already visited
  for (let i = path.length - 2; i >= 0; i -= 1) {
    if (GROUPS_WITHOUT_KINSHIP.has(path[i].id)) break;
    const skip = path[i + 1].id;
    const visit = (node: TreeNode) => {
      if (node.l === 'd' || node.id === skip) return;
      if (node.l === 'l') {
        const index = indexById.get(node.id);
        if (index !== undefined) {
          relatives.push({ index, km: distanceKm(origin, items[index]), steps: path.length - 1 - i });
        }
        return;
      }
      node.ch?.forEach(visit);
    };
    path[i].ch?.forEach(visit);
  }

  const bySpeakers = (a: KinLink, b: KinLink) => items[b.index][7] - items[a.index][7];
  const farthest = relatives.reduce<KinLink | null>(
    (best, link) => (!best || link.km > best.km ? link : best),
    null,
  );

  const threads = new Map<number, KinLink>();
  const add = (link: KinLink) => threads.size < maxThreads && threads.set(link.index, link);
  if (farthest) add(farthest);
  relatives.slice(0, CLOSE_THREADS).forEach(add);
  const cells = new Set<string>();
  for (const link of [...relatives].sort(bySpeakers)) {
    const item = items[link.index];
    const cell = `${Math.floor(item[3] / SPREAD_DEG)}:${Math.floor(item[4] / SPREAD_DEG)}`;
    if (cells.has(cell)) continue;
    cells.add(cell);
    add(link);
  }

  const named = new Map<number, KinLink>();
  if (farthest) named.set(farthest.index, farthest);
  for (const link of [...threads.values()].sort(bySpeakers)) {
    if (named.size >= NAMED_LIMIT) break;
    named.set(link.index, link);
  }

  return { relatives, threads: [...threads.values()], named: [...named.values()], farthest };
}
