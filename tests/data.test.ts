import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { QUIZ_PAIRS } from '../src/lib/kinshipQuiz';
import { START_LANGUAGES } from '../src/lib/startLanguages';
import { computeMrca, findNodeById, getAncestorPath, searchLanguoids } from '../src/lib/treeUtils';
import { CURATED_DISCOVERIES } from '../src/lib/curatedDiscoveries';
import { layoutForest } from '../src/lib/forestLayout';
import { findKin } from '../src/lib/globeKin';
import { CONCEPT_NAMES, getWord, type WordsData } from '../src/lib/words';
import type { GlobeData, OverviewData, SearchIndexFile, TreeNode } from '../src/types/glottolog';

const read = <T>(file: string): T =>
  JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8')) as T;

const overview = read<OverviewData>('overview.json');
const index = read<SearchIndexFile>('search-index.json');
const globe = read<GlobeData>('globe.json');
const words = read<WordsData>('words.json');
const isolates = read<Record<string, TreeNode>>('isolates.json');
const trees = new Map(
  overview.roots.map((root) => [
    root.id,
    root.kind === 'isolate' ? isolates[root.id] : read<TreeNode>(`trees/${root.id}.json`),
  ]),
);

function walk(node: TreeNode, visit: (node: TreeNode) => void) {
  visit(node);
  node.ch?.forEach((child) => walk(child, visit));
}

describe('dataset', () => {
  test('the trees hold exactly the languoids of the search index', () => {
    const inTrees: string[] = [];
    for (const tree of trees.values()) walk(tree, (node) => inTrees.push(node.id));
    expect(inTrees.length).toBe(overview.meta.totalLanguoids);
    expect(new Set(inTrees).size).toBe(inTrees.length);
    expect(new Set(index.items.map(([id]) => id))).toEqual(new Set(inTrees));
  });

  test('every branch adds up the speakers below it, counting nobody twice', () => {
    const wrong: string[] = [];
    const total = (node: TreeNode): number => {
      if (node.l !== 'f') return node.sp ?? 0;
      const sum = (node.ch ?? []).reduce((acc, child) => acc + total(child), 0);
      if (sum !== (node.sp ?? 0)) wrong.push(node.id);
      return sum;
    };
    for (const tree of trees.values()) total(tree);
    expect(wrong).toEqual([]);
  });
});

describe('content written by hand agrees with the dataset', () => {
  test('quiz answers', () => {
    for (const pair of QUIZ_PAIRS) {
      for (const language of [pair.a, pair.b]) {
        expect(findNodeById(trees.get(language.rootId)!, language.id)?.id).toBe(language.id);
      }
      expect({ pair: pair.id, related: pair.a.rootId === pair.b.rootId }).toEqual({
        pair: pair.id,
        related: Boolean(pair.shared),
      });
      if (pair.shared) {
        const mrca = computeMrca(trees.get(pair.a.rootId)!, pair.a.id, pair.b.id)!;
        expect([...mrca.commonPrefixIds]).toContain(pair.shared.id);
      }
    }
  });

  test('languages to start with', () => {
    for (const { id, rootId } of Object.values(START_LANGUAGES)) {
      expect(findNodeById(trees.get(rootId)!, id)?.id).toBe(id);
    }
  });
});

describe('common ancestor', () => {
  const indo = trees.get('indo1319')!;

  test('Spanish and Russian meet inside Indo-European', () => {
    const result = computeMrca(indo, 'stan1288', 'russ1263')!;
    const pathA = getAncestorPath(indo, 'stan1288').map((node) => node.id);
    const pathB = getAncestorPath(indo, 'russ1263').map((node) => node.id);
    const shared = pathA.filter((id) => pathB.includes(id));
    expect(result.mrca.id).toBe(shared.at(-1)!);
    expect(result.stepsFromA).toBe(pathA.length - shared.length);
    expect(result.stepsFromB).toBe(pathB.length - shared.length);
  });

  test('a language compared with its own branch meets at that branch', () => {
    const path = getAncestorPath(indo, 'stan1288');
    const parent = path.at(-2)!;
    const result = computeMrca(indo, 'stan1288', parent.id)!;
    expect(result.mrca.id).toBe(parent.id);
    expect([result.stepsFromA, result.stepsFromB]).toEqual([1, 0]);
  });

  test('there is none when one of them is in another family', () => {
    expect(computeMrca(indo, 'stan1288', 'basq1248')).toBeNull();
  });
});

describe('search', () => {
  const find = (query: string, includeDialects = false) =>
    searchLanguoids(index, query, { includeDialects, includeSpecial: false, limit: 5 });

  test.each([
    ['Spanish', 'stan1288'],
    ['español', 'stan1288'],
    ['ESPANOL', 'stan1288'],
    ['испанский', 'stan1288'],
    ['spa', 'stan1288'],
    ['stan1288', 'stan1288'],
    ['euskera', 'basq1248'],
    ['arahuaca', 'araw1281'],
    ['русский', 'russ1263'],
  ])('%s finds %s first', (query, id) => {
    expect(find(query)[0]?.id).toBe(id);
  });

  test('an empty or unknown query finds nothing', () => {
    expect(find('   ')).toEqual([]);
    expect(find('zzzzqqqq')).toEqual([]);
  });

  test('dialects stay out unless asked for', () => {
    const [dialect] = index.items.find((item) => item[2] === 'd')!;
    expect(find(dialect)).toEqual([]);
    expect(find(dialect, true)[0]?.id).toBe(dialect);
  });
});

describe('globe', () => {
  const indexById = new Map(globe.items.map((item, i) => [item[0], i]));
  const kinOf = (id: string, max = 110) => {
    const rootId = globe.roots[globe.items[indexById.get(id)!][2]][0];
    return findKin(trees.get(rootId)!, id, globe.items, indexById, max);
  };

  test('countries are two-letter codes', () => {
    const wrong = globe.items.filter((item) => !/^([A-Z]{2}( [A-Z]{2})*)?$/.test(item[10]));
    expect(wrong).toEqual([]);
    expect(globe.items.filter((item) => item[10].includes('PE')).length).toBeGreaterThan(100);
  });

  test('the threads of Malagasy reach Hawaii', () => {
    const kin = kinOf('plat1254');
    expect(globe.items[kin.farthest!.index][0]).toBe('hawa1245');
    expect(Math.round(kin.farthest!.km / 1000)).toBe(18);
    expect(globe.items[kin.relatives[0].index][1]).toContain('Malagasy');
  });

  test('sign languages and pidgins are not relatives for being of the same kind', () => {
    for (const rootId of ['sign1238', 'pidg1258']) {
      const members = globe.items.filter((item) => globe.roots[item[2]][0] === rootId);
      expect(members.length).toBeGreaterThan(50);
      for (const [id] of members) {
        expect(kinOf(id).relatives.length).toBeLessThan(members.length / 2);
      }
    }
  });

  test('threads are few, distinct and only tie members of the family', () => {
    for (const id of ['stan1288', 'plat1254', 'cusc1236', 'swah1253', 'nava1243']) {
      const origin = indexById.get(id)!;
      const kin = kinOf(id, 60);
      const ends = kin.threads.map(({ index }) => index);
      expect(ends.length).toBeLessThanOrEqual(60);
      expect(new Set(ends).size).toBe(ends.length);
      expect(ends).not.toContain(origin);
      expect(ends.every((i) => globe.items[i][2] === globe.items[origin][2])).toBe(true);
    }
  });
});

describe('words', () => {
  test('belong to known languages and have one form per concept', () => {
    const ids = new Set(globe.items.map(([id]) => id));
    expect(words.concepts).toEqual(Object.keys(CONCEPT_NAMES));
    for (const [id, forms] of Object.entries(words.words)) {
      expect(ids.has(id)).toBe(true);
      expect(forms.split('|')).toHaveLength(words.concepts.length);
    }
  });

  test('well-known ones', () => {
    expect(getWord(words, 'stan1288', 'two')).toEqual({ text: 'dos', borrowed: false });
    expect(getWord(words, 'russ1263', 'two')?.text).toBe('dva');
    expect(getWord(words, 'hawa1245', 'two')?.text).toBe('lua');
    expect(getWord(words, 'basq1248', 'nothing')).toBeNull();
  });
});

test('the languages of the day exist in their families', () => {
  for (const { id, familyId } of CURATED_DISCOVERIES) {
    expect(findNodeById(trees.get(familyId)!, id)?.id).toBe(id);
  }
});

test('every root gets a tree in the forest, without standing inside another', () => {
  const forest = layoutForest(overview.roots);
  // Air Matoa is the only one without a known place
  expect(forest).toHaveLength(overview.meta.totalFamilies + overview.meta.totalIsolates - 1);
  let crowded = 0;
  forest.forEach((a, i) => {
    for (const b of forest.slice(i + 1)) {
      if (Math.hypot(a.x - b.x, a.z - b.z) < (a.radius + b.radius) * 0.6) crowded += 1;
    }
  });
  expect(crowded).toBeLessThan(5);
});
