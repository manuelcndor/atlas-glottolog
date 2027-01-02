import { pluralRu, type UiLang } from '../../lib/i18n';
import { getLocalizedName } from '../../lib/names';
import { formatSpeakersInWords } from '../../lib/nodeSummary';
import type { GlobeData, GlobeItem, TreeNode } from '../../types/glottolog';

/** Just enough of a tree node to reuse the shared naming rules. */
function toNode(id: string, name: string, level: 'f' | 'l', iso: string, es: string): TreeNode {
  return { id, n: name, l: level, iso: iso || undefined, es: es || undefined } as TreeNode;
}

export function nameOfItem(item: GlobeItem, lang: UiLang): string {
  return getLocalizedName(toNode(item[0], item[1], 'l', item[8], item[9]), lang) ?? item[1];
}

export function nameOfRoot(root: GlobeData['roots'][number], lang: UiLang): string {
  return getLocalizedName(toNode(root[0], root[1], 'f', '', root[2]), lang) ?? root[1];
}

export function isIsolate(item: GlobeItem, data: GlobeData): boolean {
  return data.roots[item[2]][0] === item[0];
}

export function formatSpeakerLabel(count: number, lang: UiLang): string {
  const amount = formatSpeakersInWords(count, lang);
  if (lang === 'es') {
    if (count === 1) return '1 hablante';
    return `${amount} ${/mill[oó]n/i.test(amount) ? 'de hablantes' : 'hablantes'}`;
  }
  if (lang === 'ru') {
    const noun =
      count < 10_000
        ? pluralRu(Number(count.toPrecision(3)), 'носитель', 'носителя', 'носителей')
        : 'носителей';
    return `${amount} ${noun}`;
  }
  return `${amount} ${count === 1 ? 'speaker' : 'speakers'}`;
}

/** Families that get their own color where color means kinship; the rest stay grey. */
export const FAMILY_COLORS: Record<string, string> = {
  indo1319: '#f08a6c',
  aust1307: '#52c7cf',
  atla1278: '#e8b85c',
  afro1255: '#d7dd78',
  sino1245: '#6eb4f7',
  turk1311: '#f29bc1',
  drav1251: '#9fd88a',
  quec1387: '#53c995',
  maya1287: '#c4a3ee',
  pama1250: '#d9a066',
  nucl1709: '#8fa7e8',
};
export const OTHER_FAMILY_COLOR = '#9fb0c0';

/** Keeps the best-placed language of each square, so names cover the map instead of one corner. */
export function spreadOut(items: GlobeItem[], indices: number[], degrees: number): number[] {
  const taken = new Set<string>();
  const first: number[] = [];
  const rest: number[] = [];
  for (const index of indices) {
    const item = items[index];
    const cell = `${Math.floor(item[3] / degrees)}:${Math.floor(item[4] / degrees)}`;
    if (taken.has(cell)) rest.push(index);
    else {
      taken.add(cell);
      first.push(index);
    }
  }
  return [...first, ...rest];
}

/** Where to look from, and from how far, to see all these places at once. */
export function frameItems(
  items: GlobeItem[],
  indices: number[],
  anchor?: number,
  /** Get as close as possible, leaving out the few places that lie far away */
  close = false,
): { lat: number; lon: number; distance: number } {
  const rad = Math.PI / 180;
  const vectors = indices.map((index) => {
    const [, , , lat, lon] = items[index];
    return [
      Math.cos(lat * rad) * Math.sin(lon * rad),
      Math.sin(lat * rad),
      Math.cos(lat * rad) * Math.cos(lon * rad),
    ];
  });
  const normalize = (v: number[]) => {
    const length = Math.hypot(...v) || 1;
    return v.map((x) => x / length);
  };
  const angleTo = (a: number[], b: number[]) =>
    Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / rad;
  let center = normalize(
    vectors.reduce((sum, v) => sum.map((x, i) => x + v[i]), [0, 0, 0]),
  );
  const fixed = anchor === undefined ? null : vectors[indices.indexOf(anchor)];
  // The chosen language has to stay on the visible side
  for (let i = 0; fixed && i < 12 && angleTo(center, fixed) > 42; i += 1) {
    center = normalize(center.map((x, k) => x + fixed[k] * 0.3));
  }
  const angles = vectors.map((v) => angleTo(center, v)).sort((a, b) => a - b);
  const reach = angles[Math.floor((angles.length - 1) * (close ? 0.8 : 0.92))] ?? 0;
  return {
    lat: Math.max(-60, Math.min(60, Math.asin(center[1]) / rad)),
    lon: Math.atan2(center[0], center[2]) / rad,
    distance: Math.max(close ? 1.7 : 1.95, Math.min(3.9, (close ? 1.5 : 1.85) + reach * 0.036)),
  };
}
