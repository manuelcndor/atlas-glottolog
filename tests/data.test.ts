import { describe, expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { QUIZ_PAIRS } from '../src/lib/kinshipQuiz';
import { START_LANGUAGES } from '../src/lib/startLanguages';
import { computeMrca, findNodeById, getAncestorPath, searchLanguoids } from '../src/lib/treeUtils';
import type { OverviewData, SearchIndexFile, TreeNode } from '../src/types/glottolog';

const read = <T>(file: string): T =>
  JSON.parse(readFileSync(new URL(`../public/data/${file}`, import.meta.url), 'utf8')) as T;

const overview = read<OverviewData>('overview.json');
const index = read<SearchIndexFile>('search-index.json');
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
