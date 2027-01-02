import type { NamedNode } from '../lib/names';

export type LanguoidLevel = 'family' | 'language' | 'dialect';
export type ShortLevel = 'f' | 'l' | 'd';
export type RootKind = 'family' | 'isolate' | 'special';
export type AesLevel = 1 | 2 | 3 | 4 | 5 | 6;
export type MedLevel = 0 | 1 | 2 | 3 | 4;

export interface DatasetMeta {
  version: string;
  releaseDate: string;
  citation: string;
  enrichmentSource?: string;
  enrichmentCitation?: string;
  totalLanguoids: number;
  totalFamilies: number;
  totalIsolates: number;
  /** Excludes bookkeeping, unattested and artificial entries and speech registers */
  totalLanguages: number;
  totalNonLanguageEntries?: number;
  totalDialects: number;
  totalSpecialGroups: number;
  totalRecordedSpeakers?: number;
  languagesWithSpeakersCount?: number;
}

export interface RootSummary {
  id: string;
  name: string;
  kind: RootKind;
  category: string;
  macroarea: string;
  countries: string[];
  languageCount: number;
  dialectCount: number;
  subfamilyCount: number;
  maxDepth: number;
  speakerCount: number;
  speakersRecordedLanguages: number;
  endonym?: string | null;
  writingSystems?: string[];
  med?: MedLevel | null;
  wikidataId?: string | null;
  iso: string | null;
  aes: AesLevel | null;
  lat: number | null;
  lon: number | null;
  /** Curated Spanish name */
  es?: string;
}

export interface OverviewData {
  meta: DatasetMeta;
  roots: RootSummary[];
}

export interface TreeNode {
  id: string;
  n: string;
  l: ShortLevel;
  k: string;
  iso?: string;
  m?: string;
  c?: string[];
  aes?: AesLevel;
  med?: MedLevel;
  sp?: number;
  spc?: number;
  /** Macrolanguage [name, figure]: source of a derived `sp`, or the only figure when `sp` is missing */
  gs?: [string, number];
  en?: string;
  /** Curated Spanish name */
  es?: string;
  ws?: string[];
  of?: string[];
  wd?: string;
  desc?: string;
  lat?: number;
  lon?: number;
  fy?: number;
  ly?: number;
  lc: number;
  dc: number;
  fc: number;
  ch?: TreeNode[];
}

export interface SearchIndexFile {
  macroareas: string[];
  rootNames: Record<string, string>;
  rootKinds: Record<string, RootKind>;
  /** The last value, a curated Spanish name, is missing in most rows */
  items: [string, string, ShortLevel, string, string, number, string, string?][];
}

export type AppView = 'panorama' | 'tree3d' | 'organic' | 'cladogram' | 'radial';
export type ColorMode = 'branch' | 'level' | 'macroarea' | 'aes';
export type BranchStyle = 'curved' | 'orthogonal';
export type RadialLayoutMode = 'cluster' | 'tree';
export type CladogramLayoutMode = 'tree' | 'cluster';
export type AesFilterMode = 'all' | 'threatened' | 'critical' | 'extinct';

export interface MrcaComparison {
  nodeA: TreeNode;
  nodeB: TreeNode;
  mrca: TreeNode;
  commonPrefixIds: Set<string>;
  branchAIds: Set<string>;
  branchBIds: Set<string>;
  stepsFromA: number;
  stepsFromB: number;
}

export interface CrossFamilyComparison {
  nodeA: NamedNode;
  familyA: NamedNode;
  nodeB: NamedNode;
  familyB: NamedNode;
}

export interface TreeCanvasProps {
  root: TreeNode;
  familyRootId: string;
  familyName: string;
  selectedNodeId: string | null;
  highlightedPathIds: Set<string>;
  expandedIds: Set<string>;
  showDialects: boolean;
  focusVersion: number;
  fitVersion: number;
  comparison?: MrcaComparison | null;
  filterMatchIds?: Set<string> | null;
  onSelectNode: (node: TreeNode) => void;
  onToggleExpand: (nodeId: string) => void;
  onExpandOneLevel: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onFocusSubtree: (node: TreeNode) => void;
  onCopyShareLink?: () => void;
  onExportNewick?: () => void;
  onNotify?: (text: string, tone?: 'info' | 'success') => void;
  totalFamilyLanguages: number;
  isDark: boolean;
  fullFamilyRoot?: TreeNode;
  selectedNode?: TreeNode | null;
  showSpecial?: boolean;
  onToggleDialects?: () => void;
  onToggleSpecial?: () => void;
  onPlayLineage?: () => void;
  isAnimatingLineage?: boolean;
  onSelectNodeById?: (nodeId: string) => void;
  activeCladeColor?: string;
}

/** [id, name, root index, lat, lon, AES level (0 = unknown), macroarea index, speakers, ISO code, Spanish name, country codes separated by spaces] */
export type GlobeItem = [
  string,
  string,
  number,
  number,
  number,
  number,
  number,
  number,
  string,
  string,
  string,
];

export interface GlobeData {
  macroareas: string[];
  /** [id, name, Spanish name] */
  roots: [string, string, string][];
  items: GlobeItem[];
}
