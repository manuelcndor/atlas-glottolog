import type { WordsData } from './words';
import type { GlobeData, OverviewData, RootKind, SearchIndexFile, TreeNode } from '../types/glottolog';

const cache: {
  globe: GlobeData | null;
  overview: OverviewData | null;
  searchIndex: SearchIndexFile | null;
  isolates: Record<string, TreeNode> | null;
  trees: Map<string, TreeNode>;
} = {
  globe: null,
  overview: null,
  searchIndex: null,
  isolates: null,
  trees: new Map(),
};

const inFlight: {
  globe: Promise<GlobeData> | null;
  overview: Promise<OverviewData> | null;
  searchIndex: Promise<SearchIndexFile> | null;
  isolates: Promise<Record<string, TreeNode>> | null;
  trees: Map<string, Promise<TreeNode>>;
} = {
  globe: null,
  overview: null,
  searchIndex: null,
  isolates: null,
  trees: new Map(),
};

/** Filled in by vite.config.ts with a hash of public/data */
declare const __DATA_VERSION__: string;

async function fetchJson<T>(url: string, label: string): Promise<T> {
  const response = await fetch(`${url}?v=${__DATA_VERSION__}`, {
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`Could not load ${label} (HTTP ${response.status}).`);
  }
  return (await response.json()) as T;
}

export function loadOverview(): Promise<OverviewData> {
  if (cache.overview) {
    return Promise.resolve(cache.overview);
  }
  if (!inFlight.overview) {
    inFlight.overview = fetchJson<OverviewData>('/data/overview.json', 'the atlas overview')
      .then((data) => {
        cache.overview = data;
        return data;
      })
      .finally(() => {
        inFlight.overview = null;
      });
  }
  return inFlight.overview;
}

export function loadSearchIndex(): Promise<SearchIndexFile> {
  if (cache.searchIndex) {
    return Promise.resolve(cache.searchIndex);
  }
  if (!inFlight.searchIndex) {
    inFlight.searchIndex = fetchJson<SearchIndexFile>(
      '/data/search-index.json',
      'the search index',
    )
      .then((data) => {
        cache.searchIndex = data;
        return data;
      })
      .finally(() => {
        inFlight.searchIndex = null;
      });
  }
  return inFlight.searchIndex;
}

export function loadGlobe(): Promise<GlobeData> {
  if (cache.globe) {
    return Promise.resolve(cache.globe);
  }
  if (!inFlight.globe) {
    inFlight.globe = fetchJson<GlobeData>('/data/globe.json', 'the language globe')
      .then((data) => {
        cache.globe = data;
        return data;
      })
      .finally(() => {
        inFlight.globe = null;
      });
  }
  return inFlight.globe;
}

let words: Promise<WordsData> | null = null;

export function loadWords(): Promise<WordsData> {
  words ??= fetchJson<WordsData>('/data/words.json', 'the word lists').catch((error: unknown) => {
    words = null;
    throw error;
  });
  return words;
}

export function loadIsolates(): Promise<Record<string, TreeNode>> {
  if (cache.isolates) {
    return Promise.resolve(cache.isolates);
  }
  if (!inFlight.isolates) {
    inFlight.isolates = fetchJson<Record<string, TreeNode>>(
      '/data/isolates.json',
      'language isolates',
    )
      .then((data) => {
        cache.isolates = data;
        return data;
      })
      .finally(() => {
        inFlight.isolates = null;
      });
  }
  return inFlight.isolates;
}

export async function loadTree(rootId: string, kind: RootKind): Promise<TreeNode> {
  const cached = cache.trees.get(rootId);
  if (cached) {
    return cached;
  }

  if (kind === 'isolate') {
    const isolates = await loadIsolates();
    const isolateNode = isolates[rootId];
    if (!isolateNode) {
      throw new Error(`Language isolate "${rootId}" was not found in Glottolog 5.4.`);
    }
    cache.trees.set(rootId, isolateNode);
    return isolateNode;
  }

  let promise = inFlight.trees.get(rootId);
  if (!promise) {
    const safeId = encodeURIComponent(rootId);
    promise = fetchJson<TreeNode>(`/data/trees/${safeId}.json`, `tree "${rootId}"`)
      .then((tree) => {
        cache.trees.set(rootId, tree);
        return tree;
      })
      .finally(() => {
        inFlight.trees.delete(rootId);
      });
    inFlight.trees.set(rootId, promise);
  }
  return promise;
}
