import type { OverviewData, RootKind, SearchIndexFile, TreeNode } from '../types/glottolog';

const cache: {
  overview: OverviewData | null;
  searchIndex: SearchIndexFile | null;
  isolates: Record<string, TreeNode> | null;
  trees: Map<string, TreeNode>;
} = {
  overview: null,
  searchIndex: null,
  isolates: null,
  trees: new Map(),
};

const inFlight: {
  overview: Promise<OverviewData> | null;
  searchIndex: Promise<SearchIndexFile> | null;
  isolates: Promise<Record<string, TreeNode>> | null;
  trees: Map<string, Promise<TreeNode>>;
} = {
  overview: null,
  searchIndex: null,
  isolates: null,
  trees: new Map(),
};

async function fetchJson<T>(url: string, label: string): Promise<T> {
  const response = await fetch(url, {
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
