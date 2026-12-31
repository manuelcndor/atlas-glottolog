import { lazy, Suspense, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import {
  hierarchy,
  treemap,
  treemapSquarify,
  type HierarchyRectangularNode,
} from 'd3-hierarchy';
import {
  ArrowRight,
  Check,
  Copy,
  Eye,
  EyeOff,
  Map as MapIcon,
  Search,
} from 'lucide-react';
import { fitLines } from '../lib/fitLines';
import { pluralRu, useLang, type UiLang } from '../lib/i18n';
import { RUSSIAN_ALIASES } from '../lib/russianAliases';
import {
  MACROAREA_ORDER,
  formatLevelLabel,
  formatSpeakerCompact,
  getMacroareaColor,
  getMacroareaName,
} from '../lib/theme';
import { normalizeSearch } from '../lib/treeUtils';
import type {
  AppView,
  OverviewData,
  RootKind,
  RootSummary,
} from '../types/glottolog';
import { AstrolabeWanderButton } from './controls/AstrolabeWanderButton';
import {
  Canopy3DIcon,
  CladogramCombIcon,
  LaurelWreath,
  LineageMergeIcon,
  OrganicBranchIcon,
  OriginsGlobeIcon,
  RadialAstrolabeIcon,
  TreemapMosaicIcon,
} from './icons/AtlasIcons';
import {
  FloatingScriptTiles,
  MobileScriptSealsRow,
} from './landing/FloatingScriptTiles';
import { KinshipQuiz } from './landing/KinshipQuiz';
import { LineageRelaySection } from './landing/LineageRelaySection';
import { StartWithYourLanguage } from './landing/StartWithYourLanguage';
import { WORLD_LAND_PATHS, projectWorldPoint } from './WorldMiniMap';

const LanguageGlobe = lazy(() => import('./landing/LanguageGlobe'));

export interface PanoramaJourney {
  familyId: string;
  nodeId?: string;
  compareNodeId?: string;
  view?: 'tree3d' | 'organic' | 'cladogram' | 'radial';
  /** Replay the lineage step by step instead of jumping to the node */
  growLineage?: boolean;
}

interface PanoramaViewProps {
  overview: OverviewData;
  showDialects: boolean;
  showSpecial: boolean;
  isDark: boolean;
  onOpenFamily: (rootId: string, view: Exclude<AppView, 'panorama'>) => void;
  onOpenSearch: () => void;
  onSurpriseMe: () => void;
  onStartJourney: (journey: PanoramaJourney) => void;
}

type DirectoryTab = 'all' | RootKind;
type SortOption = 'languages' | 'speakers' | 'depth' | 'subfamilies' | 'alpha';
type OriginsView = 'globe' | 'map' | 'treemap';
type TreemapMetric = 'languages' | 'speakers';

interface HeroCanopySpec {
  id: string;
  label: Record<UiLang, string>;
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  color: string;
  branchPath: string;
}

// 8 generously spaced global language families floating above the braided trunk (viewBox 0 0 540 440)
const HERO_CANOPIES: HeroCanopySpec[] = [
  {
    id: 'atla1278',
    label: { en: 'Atlantic-Congo', es: 'Atlántico-Congo', ru: 'Атлант.-конго' },
    cx: 270,
    cy: 66,
    rx: 58,
    ry: 34,
    color: '#e59f57',
    branchPath: 'M270,322 C268,236 270,152 270,96',
  },
  {
    id: 'indo1319',
    label: { en: 'Indo-European', es: 'Indoeuropea', ru: 'Индоевропейские' },
    cx: 146,
    cy: 126,
    rx: 60,
    ry: 34,
    color: '#ec7c60',
    branchPath: 'M266,326 C242,248 192,188 152,154',
  },
  {
    id: 'aust1307',
    label: { en: 'Austronesian', es: 'Austronesia', ru: 'Австронезийские' },
    cx: 394,
    cy: 126,
    rx: 60,
    ry: 34,
    color: '#52c7cf',
    branchPath: 'M274,326 C298,248 348,188 388,154',
  },
  {
    id: 'afro1255',
    label: { en: 'Afro-Asiatic', es: 'Afroasiática', ru: 'Афразийские' },
    cx: 84,
    cy: 214,
    rx: 52,
    ry: 29,
    color: '#d8aa54',
    branchPath: 'M262,334 C202,298 134,264 94,236',
  },
  {
    id: 'sino1245',
    label: { en: 'Sino-Tibetan', es: 'Sino-Tibetana', ru: 'Сино-тибетские' },
    cx: 456,
    cy: 214,
    rx: 56,
    ry: 29,
    color: '#6eb4f7',
    branchPath: 'M278,334 C338,298 406,264 446,236',
  },
  {
    id: 'quec1387',
    label: { en: 'Quechuan', es: 'Quechua', ru: 'Кечуанские' },
    cx: 270,
    cy: 212,
    rx: 48,
    ry: 26,
    color: '#53c995',
    branchPath: 'M270,320 C272,286 270,256 270,236',
  },
  {
    id: 'otom1299',
    label: { en: 'Otomanguean', es: 'Oto-mangue', ru: 'Ото-мангские' },
    cx: 164,
    cy: 288,
    rx: 52,
    ry: 27,
    color: '#b59ad6',
    branchPath: 'M262,346 C228,334 198,320 174,308',
  },
  {
    id: 'pama1250',
    label: { en: 'Pama-Nyungan', es: 'Pama-ñungana', ru: 'Пама-ньюнга' },
    cx: 376,
    cy: 288,
    rx: 52,
    ry: 27,
    color: '#c8b665',
    branchPath: 'M278,346 C312,334 342,320 366,308',
  },
];

interface HeroIsolateSpec {
  id: string;
  label: Record<UiLang, string>;
  cx: number;
  cy: number;
  color: string;
  stemPath: string;
  labelAlign: 'start' | 'end' | 'middle';
  labelDx: number;
  labelDy: number;
}

const HERO_ISOLATES: HeroIsolateSpec[] = [
  {
    id: 'basq1248',
    label: { en: 'Basque', es: 'Euskera', ru: 'Баскский' },
    cx: 108,
    cy: 368,
    color: '#d98a6c',
    stemPath: 'M246,380 C196,382 146,378 112,368',
    labelAlign: 'middle',
    labelDx: 0,
    labelDy: 23,
  },
  {
    id: 'pira1253',
    label: { en: 'Pirahã', es: 'Pirahã', ru: 'Пирахан' },
    cx: 204,
    cy: 406,
    color: '#6ec49e',
    stemPath: 'M256,386 C236,396 218,402 206,406',
    labelAlign: 'middle',
    labelDx: 0,
    labelDy: 20,
  },
  {
    id: 'sume1241',
    label: { en: 'Sumerian', es: 'Sumerio', ru: 'Шумерский' },
    cx: 432,
    cy: 368,
    color: '#e8b85c',
    stemPath: 'M294,380 C344,382 394,378 428,368',
    labelAlign: 'middle',
    labelDx: 0,
    labelDy: 23,
  },
];

const FLAGSHIP_BY_MACROAREA: Record<string, string> = {
  all: 'indo1319',
  Eurasia: 'indo1319',
  Africa: 'atla1278',
  Papunesia: 'aust1307',
  'South America': 'quec1387',
  'North America': 'otom1299',
  Australia: 'pama1250',
};

interface StorySpec extends PanoramaJourney {
  id: string;
  featured?: boolean;
  eyebrow: Record<UiLang, string>;
  title: Record<UiLang, string>;
  subtitle: Record<UiLang, string>;
  pairLabels?: [Record<UiLang, string>, Record<UiLang, string>];
  mrcaLabel?: Record<UiLang, string>;
  accent: string;
  accentSecondary?: string;
}

const HERO_STORIES: StorySpec[] = [
  {
    id: 'malagasy-hawaiian',
    featured: true,
    familyId: 'aust1307',
    nodeId: 'plat1254',
    compareNodeId: 'hawa1245',
    view: 'tree3d',
    eyebrow: {
      en: 'Austronesian voyage · 13,000 km apart',
      es: 'Travesía austronesia · a 13 000 km',
      ru: 'Австронезийский мост · 13 000 км',
    },
    title: {
      en: 'Madagascar ↔ Hawaii',
      es: 'Madagascar ↔ Hawái',
      ru: 'Мадагаскар ↔ Гавайи',
    },
    subtitle: {
      en: 'Outrigger canoes carried one language family from Taiwan across the Indian Ocean and the Pacific. Trace Malagasy and Hawaiian back to their shared ancestor.',
      es: 'Una sola familia lingüística cruzó el Índico y el Pacífico en canoas de balancín. Sigue el malgache y el hawaiano hasta su ancestro común.',
      ru: 'Одна языковая семья пересекла Индийский и Тихий океаны на аутригерах. Проследите путь от малагасийского и гавайского до их общего предка.',
    },
    pairLabels: [
      { en: 'Malagasy', es: 'Malgache', ru: 'Малагасийский' },
      { en: 'Hawaiian', es: 'Hawaiano', ru: 'Гавайский' },
    ],
    mrcaLabel: {
      en: 'Malayo-Polynesian',
      es: 'Malayo-polinesio',
      ru: 'Малайско-полинезийский',
    },
    accent: '#197B85',
    accentSecondary: '#C04A2E',
  },
  {
    id: 'russian-spanish',
    featured: true,
    familyId: 'indo1319',
    nodeId: 'russ1263',
    compareNodeId: 'stan1288',
    view: 'tree3d',
    eyebrow: {
      en: 'Indo-European kinship · Shared roots',
      es: 'Parentesco indoeuropeo · Raíces comunes',
      ru: 'Индоевропейское родство · Общие корни',
    },
    title: {
      en: 'Russian ↔ Spanish',
      es: 'Ruso ↔ Español',
      ru: 'Русский ↔ Испанский',
    },
    subtitle: {
      en: 'Separated by millennia, Balto-Slavic and Romance still echo common Indo-European roots—matʹ / madre, brat / hermano, voda / agua. Compare both branches side by side.',
      es: 'Separadas por milenios, las ramas eslava y romance aún comparten raíces indoeuropeas. Compara el ruso y el español rama por rama en un mismo árbol.',
      ru: 'Разделённые тысячелетиями, славянская и романская ветви сохраняют общие корни: мать / madre, брат / hermano, три / tres. Сравните обе ветви на одном дереве.',
    },
    pairLabels: [
      { en: 'Russian', es: 'Ruso', ru: 'Русский' },
      { en: 'Spanish', es: 'Español', ru: 'Испанский' },
    ],
    mrcaLabel: {
      en: 'Indo-European',
      es: 'Indoeuropeo',
      ru: 'Индоевропейский',
    },
    accent: '#2563A6',
    accentSecondary: '#C04A2E',
  },
];

const FOCUSED_STORIES: StorySpec[] = [
  {
    id: 'es-hi',
    familyId: 'indo1319',
    nodeId: 'stan1288',
    compareNodeId: 'hind1269',
    view: 'tree3d',
    eyebrow: { en: 'Comparison', es: 'Comparación', ru: 'Сравнение' },
    title: { en: 'Spanish ↔ Hindi', es: 'Español ↔ Hindi', ru: 'Испанский ↔ Хинди' },
    subtitle: {
      en: 'Distant Indo-European cousins from Iberia to North India.',
      es: 'Primos lejanos del tronco indoeuropeo, de Iberia a la India.',
      ru: 'Далёкие индоевропейские родственники от Иберии до Индии.',
    },
    accent: '#C47D1A',
  },
  {
    id: 'cusco-quechua',
    familyId: 'quec1387',
    nodeId: 'cusc1236',
    view: 'radial',
    eyebrow: { en: 'Radial wheel', es: 'Rueda radial', ru: 'Радиальная схема' },
    title: { en: 'Cusco Quechua', es: 'Quechua cusqueño', ru: 'Кечуа Куско' },
    subtitle: {
      en: 'Explore the Andean branches spreading from the highlands.',
      es: 'Explora las ramas andinas que irradian desde la sierra.',
      ru: 'Исследуйте андские ветви, расходящиеся из высокогорья.',
    },
    accent: '#1F7A5A',
  },
  {
    id: 'basque-isolate',
    familyId: 'basq1248',
    view: 'tree3d',
    eyebrow: { en: 'Living isolate', es: 'Aislada viva', ru: 'Живой изолят' },
    title: { en: 'Basque', es: 'Euskera', ru: 'Баскский язык' },
    subtitle: {
      en: 'Europe’s solitary tree, predating every Indo-European arrival.',
      es: 'Un árbol solitario en Europa anterior a la llegada indoeuropea.',
      ru: 'Одинокое древо Европы, древнее индоевропейской экспансии.',
    },
    accent: '#B84A32',
  },
  {
    id: 'sumerian-isolate',
    familyId: 'sume1241',
    view: 'tree3d',
    eyebrow: { en: 'Ancient isolate', es: 'Aislada antigua', ru: 'Древний изолят' },
    title: { en: 'Sumerian', es: 'Sumerio', ru: 'Шумерский язык' },
    subtitle: {
      en: 'One of humanity’s first written languages, unrelated to any known family.',
      es: 'Una de las primeras lenguas escritas, sin familia conocida.',
      ru: 'Один из первых письменных языков человечества без доказанных родичей.',
    },
    accent: '#9A6D20',
  },
];

type TreemapDatum =
  | { id: string; isContainer: true; children: TreemapLeafDatum[] }
  | TreemapLeafDatum;

interface TreemapLeafDatum {
  id: string;
  isContainer: false;
  root: RootSummary;
  value: number;
}

const PAGE_SIZE = 60;

function truncateLabel(text: string, maxChars: number): string {
  if (maxChars <= 3) return '';
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars - 1).trimEnd()}…`;
}

// Slightly darkened editorial fills for WCAG AA (>= 4.95:1) contrast with white text on light mode treemap
const LIGHT_TREEMAP_FILLS: Record<string, string> = {
  Africa: '#9A5416',
  Eurasia: '#234E70',
  Papunesia: '#2A746C',
  'South America': '#A8412B',
  'North America': '#6B4E8A',
  Australia: '#6F6022',
};

function getTreemapFillColor(macroarea: string | undefined, isDark: boolean): string {
  if (isDark) return getMacroareaColor(macroarea, true);
  if (macroarea && macroarea in LIGHT_TREEMAP_FILLS) {
    return LIGHT_TREEMAP_FILLS[macroarea];
  }
  return '#6E685E';
}

function getLocaleCode(lang: UiLang): string {
  if (lang === 'ru') return 'ru';
  if (lang === 'es') return 'es';
  return 'en';
}

export function PanoramaView({
  overview,
  showDialects,
  showSpecial,
  isDark,
  onOpenFamily,
  onOpenSearch,
  onSurpriseMe,
  onStartJourney,
}: PanoramaViewProps) {
  const { lang, t, formatNumber } = useLang();
  const { meta, roots } = overview;

  const [isMac, setIsMac] = useState(true);
  const [hoveredHeroId, setHoveredHeroId] = useState<string | null>(null);
  const [selectedHeroId, setSelectedHeroId] = useState<string>('indo1319');

  const [originsView, setOriginsView] = useState<OriginsView>('globe');
  const [globeUnavailable, setGlobeUnavailable] = useState(false);
  const [originsNear, setOriginsNear] = useState(false);
  const [treemapMetric, setTreemapMetric] = useState<TreemapMetric>('languages');
  const [showMapIsolates, setShowMapIsolates] = useState(true);
  const [hoveredMapRoot, setHoveredMapRoot] = useState<{
    root: RootSummary;
    x: number;
    y: number;
  } | null>(null);

  const [selectedMacroarea, setSelectedMacroarea] = useState<string>('all');
  const [activeTab, setActiveTab] = useState<DirectoryTab>('all');
  const [localQuery, setLocalQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('languages');
  const [visibleLimit, setVisibleLimit] = useState(PAGE_SIZE);
  const [copiedCitation, setCopiedCitation] = useState(false);

  // Treemap measurement & tooltip state
  const treemapContainerRef = useRef<HTMLDivElement>(null);
  const [treemapSize, setTreemapSize] = useState<{ width: number; height: number }>({
    width: 960,
    height: 390,
  });
  const [hoveredCell, setHoveredCell] = useState<{
    root: RootSummary;
    x: number;
    y: number;
  } | null>(null);

  const pageScopeRef = useRef<HTMLDivElement>(null);
  const heroSectionRef = useRef<HTMLElement>(null);
  const landingHeadingRef = useRef<HTMLHeadingElement>(null);
  const originsAtlasRef = useRef<HTMLElement>(null);

  // The globe brings WebGL and its own data: load them only when the reader gets close
  useEffect(() => {
    const section = originsAtlasRef.current;
    if (!section || originsNear) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setOriginsNear(true);
      },
      { rootMargin: '600px 0px' },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, [originsNear]);

  const heroTitleLines: Record<UiLang, [string, string]> = {
    en: ['Every human language,', 'one living tree'],
    es: ['Todas las lenguas,', 'un árbol vivo'],
    ru: ['Все языки мира —', 'в одном живом древе'],
  };
  const heroFit = fitLines(heroTitleLines[lang], heroTitleLines.en);

  const scriptHeadingLines: Record<UiLang, [string, string]> = {
    en: ['Every script.', 'Every continent.'],
    es: ['Cada escritura.', 'Cada continente.'],
    ru: ['Каждая письменность.', 'Каждый континент.'],
  };
  const scriptFit = fitLines(scriptHeadingLines[lang], scriptHeadingLines.en, 0.9);

  const macroareaCards = useMemo(() => {
    const specs: {
      key: (typeof MACROAREA_ORDER)[number];
      code: string;
      rot: string;
      sizeClass: string;
      offsetClass: string;
    }[] = [
      { key: 'Africa', code: 'AF', rot: '-6deg', sizeClass: 'h-24 w-24 sm:h-28 sm:w-28', offsetClass: 'sm:mt-3' },
      { key: 'Eurasia', code: 'EA', rot: '5deg', sizeClass: 'h-20 w-20 sm:h-24 sm:w-24', offsetClass: 'sm:mt-11' },
      { key: 'Papunesia', code: 'PP', rot: '-10deg', sizeClass: 'h-20 w-20 sm:h-22 sm:w-22', offsetClass: 'sm:mt-1' },
      { key: 'South America', code: 'SA', rot: '7deg', sizeClass: 'h-22 w-22 sm:h-26 sm:w-26', offsetClass: 'sm:mt-8' },
      { key: 'North America', code: 'NA', rot: '-4deg', sizeClass: 'h-20 w-20 sm:h-22 sm:w-22', offsetClass: 'sm:mt-0' },
      { key: 'Australia', code: 'AU', rot: '9deg', sizeClass: 'h-22 w-22 sm:h-26 sm:w-26', offsetClass: 'sm:mt-6' },
    ];
    return specs.map((spec) => {
      const matching = roots.filter(
        (r) => r.macroarea === spec.key && (showSpecial || r.kind !== 'special'),
      );
      const langs = matching.reduce((acc, r) => acc + r.languageCount, 0);
      return {
        ...spec,
        rootCount: matching.length,
        langCount: langs,
        color: getMacroareaColor(spec.key, isDark),
      };
    });
  }, [roots, showSpecial, isDark]);

  useEffect(() => {
    const platform =
      typeof navigator !== 'undefined'
        ? `${navigator.platform ?? ''} ${navigator.userAgent ?? ''}`
        : '';
    setIsMac(/mac|iphone|ipad|ipod/i.test(platform));
  }, []);

  useEffect(() => {
    if (originsView !== 'treemap') return;
    const el = treemapContainerRef.current;
    if (!el) return;

    const updateSize = (width: number) => {
      const clampedWidth = Math.max(280, Math.floor(width));
      const height = clampedWidth < 520 ? 320 : clampedWidth < 820 ? 360 : 410;
      setTreemapSize((prev) =>
        prev.width === clampedWidth && prev.height === height
          ? prev
          : { width: clampedWidth, height },
      );
    };

    updateSize(el.clientWidth || 960);

    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        updateSize(entry.contentRect.width);
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [originsView]);

  useEffect(() => {
    if (!showSpecial && activeTab === 'special') {
      setActiveTab('all');
    }
  }, [showSpecial, activeTab]);

  useEffect(() => {
    setVisibleLimit(PAGE_SIZE);
  }, [selectedMacroarea, activeTab, localQuery, sortBy, showSpecial]);

  const rootsById = useMemo(() => {
    const map = new Map<string, RootSummary>();
    for (const root of roots) {
      map.set(root.id, root);
    }
    return map;
  }, [roots]);

  const activeHeroId = hoveredHeroId ?? selectedHeroId;
  const activeHeroRoot = rootsById.get(activeHeroId) ?? rootsById.get('indo1319') ?? roots[0];
  const heroPrimaryId = rootsById.has('indo1319') ? 'indo1319' : (roots[0]?.id ?? 'indo1319');

  const activeHeroSpec = useMemo(() => {
    const canopy = HERO_CANOPIES.find((c) => c.id === activeHeroId);
    if (canopy) return { color: canopy.color, label: canopy.label[lang] };
    const isolate = HERO_ISOLATES.find((c) => c.id === activeHeroId);
    if (isolate) return { color: isolate.color, label: isolate.label[lang] };
    return {
      color: '#ec7c60',
      label: activeHeroRoot?.name ?? 'Indo-European',
    };
  }, [activeHeroId, activeHeroRoot, lang]);

  // Located origins for Act 2 World Map
  const allLocatedRoots = useMemo(() => {
    return roots.filter((r) => {
      if (!showSpecial && r.kind === 'special') return false;
      return r.lat != null && r.lon != null;
    });
  }, [roots, showSpecial]);

  const locatedIsolateCount = useMemo(
    () => allLocatedRoots.filter((r) => r.kind === 'isolate').length,
    [allLocatedRoots],
  );

  const mapFamilyRoots = useMemo(() => {
    return allLocatedRoots
      .filter((r) => r.kind !== 'isolate')
      .sort((a, b) => b.languageCount - a.languageCount);
  }, [allLocatedRoots]);

  const mapIsolateRoots = useMemo(() => {
    return allLocatedRoots.filter((r) => r.kind === 'isolate');
  }, [allLocatedRoots]);

  const macroareaBreakdown = useMemo(() => {
    return MACROAREA_ORDER.map((key) => {
      const items = roots.filter(
        (r) => (showSpecial || r.kind !== 'special') && r.macroarea === key,
      );
      return {
        key,
        families: items.filter((r) => r.kind === 'family').length,
        isolates: items.filter((r) => r.kind === 'isolate').length,
        languages: items.reduce((sum, r) => sum + r.languageCount, 0),
      };
    });
  }, [roots, showSpecial]);

  // Treemap layout
  const treemapLimit = treemapSize.width < 520 ? 20 : 40;
  const treemapLeaves = useMemo<HierarchyRectangularNode<TreemapDatum>[]>(() => {
    const locale = getLocaleCode(lang);
    const getMetricValue = (r: RootSummary) =>
      treemapMetric === 'speakers' ? r.speakerCount : r.languageCount;
    const eligible = roots
      .filter((r) => {
        if (!showSpecial && r.kind === 'special') return false;
        if (selectedMacroarea !== 'all' && r.macroarea !== selectedMacroarea) return false;
        return getMetricValue(r) > 0;
      })
      .sort(
        (a, b) =>
          getMetricValue(b) - getMetricValue(a) ||
          b.languageCount - a.languageCount ||
          a.name.localeCompare(b.name, locale),
      )
      .slice(0, treemapLimit);

    if (eligible.length === 0) return [];

    const data: TreemapDatum = {
      id: '__root__',
      isContainer: true,
      children: eligible.map((root) => ({
        id: root.id,
        isContainer: false,
        root,
        value: getMetricValue(root),
      })),
    };

    const rootHierarchy = hierarchy<TreemapDatum>(data)
      .sum((d) => (d.isContainer ? 0 : d.value))
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));

    const layout = treemap<TreemapDatum>()
      .size([treemapSize.width, treemapSize.height])
      .paddingInner(2.5)
      .paddingOuter(0)
      .round(true)
      .tile(treemapSquarify.ratio(1.25));

    return layout(rootHierarchy).leaves();
  }, [
    roots,
    showSpecial,
    selectedMacroarea,
    treemapSize.width,
    treemapSize.height,
    treemapLimit,
    treemapMetric,
    lang,
  ]);

  const treemapTotalLanguages = useMemo(() => {
    return treemapLeaves.reduce(
      (sum, leaf) => sum + (leaf.data.isContainer ? 0 : leaf.data.root.languageCount),
      0,
    );
  }, [treemapLeaves]);

  const treemapTotalValue = useMemo(() => {
    return treemapLeaves.reduce(
      (sum, leaf) =>
        sum +
        (leaf.data.isContainer
          ? 0
          : treemapMetric === 'speakers'
            ? leaf.data.root.speakerCount
            : leaf.data.root.languageCount),
      0,
    );
  }, [treemapLeaves, treemapMetric]);

  // Directory tab counts & filtering
  const tabCounts = useMemo(() => {
    const macroFiltered = roots.filter((r) =>
      selectedMacroarea === 'all' ? true : r.macroarea === selectedMacroarea,
    );
    const families = macroFiltered.filter((r) => r.kind === 'family').length;
    const isolates = macroFiltered.filter((r) => r.kind === 'isolate').length;
    const special = macroFiltered.filter((r) => r.kind === 'special').length;
    return {
      all: families + isolates + (showSpecial ? special : 0),
      family: families,
      isolate: isolates,
      special,
    };
  }, [roots, selectedMacroarea, showSpecial]);

  const filteredRoots = useMemo(() => {
    const locale = getLocaleCode(lang);
    const q = normalizeSearch(localQuery);
    const result = roots.filter((r) => {
      if (!showSpecial && r.kind === 'special') return false;
      if (activeTab !== 'all' && r.kind !== activeTab) return false;
      if (selectedMacroarea !== 'all' && r.macroarea !== selectedMacroarea) return false;
      if (q) {
        const nameMatch = normalizeSearch(r.name).includes(q);
        const endonymMatch = r.endonym ? normalizeSearch(r.endonym).includes(q) : false;
        const idMatch = normalizeSearch(r.id).includes(q);
        const isoMatch = r.iso ? normalizeSearch(r.iso).includes(q) : false;
        const ruAlias = RUSSIAN_ALIASES[r.id];
        const ruMatch = ruAlias ? normalizeSearch(ruAlias).includes(q) : false;
        const macroMatch =
          normalizeSearch(getMacroareaName(r.macroarea, 'en')).includes(q) ||
          normalizeSearch(getMacroareaName(r.macroarea, 'es')).includes(q) ||
          normalizeSearch(getMacroareaName(r.macroarea, 'ru')).includes(q);
        if (!nameMatch && !endonymMatch && !idMatch && !isoMatch && !ruMatch && !macroMatch) {
          return false;
        }
      }
      return true;
    });

    result.sort((a, b) => {
      if (sortBy === 'speakers') {
        return (
          b.speakerCount - a.speakerCount ||
          b.languageCount - a.languageCount ||
          a.name.localeCompare(b.name, locale)
        );
      }
      if (sortBy === 'languages') {
        return b.languageCount - a.languageCount || a.name.localeCompare(b.name, locale);
      }
      if (sortBy === 'depth') {
        return (
          b.maxDepth - a.maxDepth ||
          b.languageCount - a.languageCount ||
          a.name.localeCompare(b.name, locale)
        );
      }
      if (sortBy === 'subfamilies') {
        return (
          b.subfamilyCount - a.subfamilyCount ||
          b.languageCount - a.languageCount ||
          a.name.localeCompare(b.name, locale)
        );
      }
      return a.name.localeCompare(b.name, locale);
    });

    return result;
  }, [roots, showSpecial, activeTab, selectedMacroarea, localQuery, sortBy, lang]);

  const visibleRoots = useMemo(
    () => filteredRoots.slice(0, visibleLimit),
    [filteredRoots, visibleLimit],
  );
  const remainingCount = Math.max(0, filteredRoots.length - visibleRoots.length);

  const flagshipId =
    FLAGSHIP_BY_MACROAREA[selectedMacroarea] ??
    (rootsById.has('indo1319') ? 'indo1319' : (roots[0]?.id ?? 'indo1319'));
  const flagshipRoot = rootsById.get(flagshipId) ?? rootsById.get(heroPrimaryId);

  const formatLangWord = (n: number) =>
    lang === 'ru'
      ? pluralRu(n, 'язык', 'языка', 'языков')
      : n === 1
        ? t('language', 'lengua', 'язык')
        : t('languages', 'lenguas', 'языков');

  const formatSubfamWord = (n: number) =>
    lang === 'ru'
      ? pluralRu(n, 'подсемья', 'подсемьи', 'подсемей')
      : n === 1
        ? t('subfamily', 'subfamilia', 'подсемья')
        : t('subfamilies', 'subfamilias', 'подсемей');

  async function handleCopyCitation() {
    const fullCitation = [meta.citation, meta.enrichmentCitation].filter(Boolean).join('\n');
    try {
      await navigator.clipboard.writeText(fullCitation);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = fullCitation;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedCitation(true);
    window.setTimeout(() => setCopiedCitation(false), 1800);
  }

  const treemapTooltipLeft = hoveredCell
    ? hoveredCell.x > treemapSize.width - 260
      ? Math.max(8, hoveredCell.x - 248)
      : hoveredCell.x + 14
    : 0;
  const treemapTooltipTop = hoveredCell
    ? hoveredCell.y > treemapSize.height - 145
      ? Math.max(8, hoveredCell.y - 134)
      : hoveredCell.y + 14
    : 0;

  const mapOceanFill = isDark ? '#0e141a' : '#ece7db';
  const mapLandFill = isDark ? '#1e2733' : '#dad0bd';
  const mapLandStroke = isDark ? '#2e3c4e' : '#c2b59b';
  const mapGraticule = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(92, 80, 60, 0.13)';

  const globePlaceholder = (
    <div className="mt-5 h-[820px] rounded-2xl border border-[var(--border-color)] bg-[#04080d] lg:h-[620px]" />
  );

  return (
    <div ref={pageScopeRef} className="min-h-[calc(100vh-3.5rem)] bg-[var(--bg-canvas)]">
      {/* ACT 1 — Full-Bleed Obsidian Gallery Hero (adapts uniformly to Warm Parchment in Light mode) */}
      <section
        ref={heroSectionRef}
        className="relative overflow-x-clip border-b border-[var(--border-color)] bg-[#f6f1e6] text-[#1c1b18] dark:border-white/10 dark:bg-black dark:text-[#f5f0e6]"
        style={{
          backgroundImage: isDark
            ? 'radial-gradient(ellipse 46% 52% at 76% 42%, rgba(82, 199, 207, 0.13), transparent 68%), radial-gradient(ellipse 40% 44% at 14% 16%, rgba(232, 184, 92, 0.10), transparent 64%), radial-gradient(ellipse 40% 42% at 22% 94%, rgba(192, 74, 46, 0.12), transparent 65%)'
            : 'radial-gradient(ellipse 46% 52% at 76% 42%, rgba(42, 116, 108, 0.09), transparent 68%), radial-gradient(ellipse 40% 44% at 14% 16%, rgba(184, 107, 37, 0.08), transparent 64%), radial-gradient(ellipse 40% 42% at 22% 94%, rgba(192, 74, 46, 0.08), transparent 65%)',
        }}
      >
        {/* Physics-enabled floating script seal anchors (desktop) */}
        <FloatingScriptTiles
          heroRef={heroSectionRef}
          landingRef={landingHeadingRef}
          scopeRef={pageScopeRef}
          onSelectTile={onStartJourney}
        />

        <div className="relative z-10 mx-auto max-w-[1440px] px-4 pt-9 pb-10 sm:px-6 sm:pt-12 sm:pb-12 lg:px-8 lg:pt-14 lg:pb-14">
          <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-[minmax(0,1.02fr)_minmax(420px,1.08fr)] lg:gap-12">
            {/* Editorial Title & Primary Actions */}
            <div className="min-w-0">
              <p
                className="atlas-rise font-mono-code text-[11px] font-medium tracking-[0.14em] text-[#b45309] uppercase dark:text-[#e8b85c]/90"
                style={{ '--d': '0ms' } as CSSProperties}
              >
                {t(
                  `Glottolog ${meta.version} · World Language Phylogeny`,
                  `Glottolog ${meta.version} · Filogenia lingüística mundial`,
                  `Glottolog ${meta.version} · Филогения языков мира`,
                )}
              </p>

              <h1
                className="atlas-rise font-serif-editorial mt-3.5 font-medium tracking-[-0.03em] text-[#1c1b18] dark:text-[#f6f1e7]"
                style={
                  {
                    '--d': '60ms',
                    fontSize: `calc(clamp(2.35rem, 5.2vw, 4.35rem) * ${heroFit})`,
                    lineHeight: 0.98,
                  } as CSSProperties
                }
              >
                <span className="block">{heroTitleLines[lang][0]}</span>
                <span className="block italic text-[#b45309] dark:text-[#e8b85c]">{heroTitleLines[lang][1]}</span>
              </h1>

              <p
                className="atlas-rise mt-4 max-w-xl text-[0.95rem] leading-relaxed text-[#4f4a41] sm:text-[1.02rem] dark:text-[#c6c1b6]"
                style={{ '--d': '120ms' } as CSSProperties}
              >
                {lang === 'ru'
                  ? `Проследите, как ${formatNumber(meta.totalFamilies)} ${pluralRu(meta.totalFamilies, 'независимая семья', 'независимые семьи', 'независимых семей')} и ${formatNumber(meta.totalIsolates)} ${pluralRu(meta.totalIsolates, 'изолят', 'изолята', 'изолятов')} ветвятся по всем континентам.`
                  : t(
                      `Trace how ${formatNumber(meta.totalFamilies)} independent language families and ${formatNumber(meta.totalIsolates)} solitary isolates branch across every continent—built directly from the global linguistic record.`,
                      `Recorre cómo se ramifican ${formatNumber(meta.totalFamilies)} familias independientes y ${formatNumber(meta.totalIsolates)} lenguas aisladas en todos los continentes.`,
                      `Проследите, как ${formatNumber(meta.totalFamilies)} независимых семей и ${formatNumber(meta.totalIsolates)} изолята ветвятся по всем континентам.`,
                    )}
              </p>

              <div className="atlas-rise mt-6" style={{ '--d': '150ms' } as CSSProperties}>
                <StartWithYourLanguage
                  kindOf={(rootId) =>
                    overview.roots.find((root) => root.id === rootId)?.kind ?? 'family'
                  }
                  onOpen={(familyId, nodeId, growLineage) =>
                    onStartJourney({ familyId, nodeId, view: 'tree3d', growLineage })
                  }
                  onOpenSearch={onOpenSearch}
                />
              </div>

              <div
                className="atlas-rise mt-6 flex flex-wrap items-center gap-3"
                style={{ '--d': '180ms' } as CSSProperties}
              >
                <button
                  type="button"
                  onClick={() => onOpenFamily(heroPrimaryId, 'tree3d')}
                  className="inline-flex h-11 cursor-pointer items-center gap-2 rounded-full bg-[#1c1b18] px-5.5 text-sm font-medium text-[#faf7f0] shadow-md transition-all hover:scale-[1.02] hover:bg-[#2e2c27] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309] dark:bg-[#f6f1e7] dark:text-[#12191d] dark:hover:bg-white dark:focus-visible:outline-[#e8b85c]"
                >
                  <Canopy3DIcon className="h-4.5 w-4.5 text-[#f08a6c] dark:text-[#c04a2e]" />
                  <span>
                    {t(
                      'Enter 3D Living Tree',
                      'Explorar árbol 3D',
                      'Открыть 3D-древо',
                    )}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </button>

                <AstrolabeWanderButton onClick={onSurpriseMe} variant="hero" />
              </div>

              {/* Translucent Hero Search Trigger */}
              <button
                type="button"
                onClick={onOpenSearch}
                className="atlas-rise group mt-5 flex h-12 w-full max-w-[480px] cursor-pointer items-center justify-between gap-3 rounded-full border border-[#1c1b18]/15 bg-white/80 pr-3 pl-4 text-left text-sm text-[#4f4a41] backdrop-blur-sm transition-colors hover:border-[#1c1b18]/30 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309] dark:border-white/15 dark:bg-white/[0.06] dark:text-[#d4cfc3] dark:hover:border-white/30 dark:hover:bg-white/[0.1] dark:focus-visible:outline-[#e8b85c]"
                style={{ '--d': '220ms' } as CSSProperties}
              >
                <span className="flex min-w-0 items-center gap-2.5">
                  <Search className="h-4 w-4 shrink-0 text-[#b45309] dark:text-[#e8b85c]" />
                  <span className="truncate">
                    {t(
                      `Search ${formatNumber(meta.totalLanguoids)} languages, families, ISO…`,
                      `Buscar ${formatNumber(meta.totalLanguoids)} lenguas, familias, ISO…`,
                      `Поиск по ${formatNumber(meta.totalLanguoids)} языкам, семьям, ISO…`,
                    )}
                  </span>
                </span>
                <kbd className="font-mono-code hidden shrink-0 rounded-full border border-[#1c1b18]/15 bg-[#f1ece0] px-2.5 py-0.5 text-[10px] font-medium text-[#5a554c] sm:inline-flex dark:border-white/15 dark:bg-white/10 dark:text-[#d4cfc3]">
                  {isMac ? '⌘K' : 'Ctrl K'}
                </kbd>
              </button>

              {/* Scholarly Laurel Credential Emblem (inspired by t3.codes award wreath) */}
              <div
                className="atlas-rise mt-6 inline-flex items-center gap-3 text-[#1c1b18] dark:text-[#f5f0e6]"
                style={{ '--d': '260ms' } as CSSProperties}
              >
                <LaurelWreath side="left" className="h-12 w-auto text-[#b45309] dark:text-[#e8b85c]" />
                <div className="text-center leading-tight">
                  <div className="font-serif-editorial text-sm font-semibold tracking-tight text-[#1c1b18] dark:text-[#f6f1e7]">
                    Glottolog {meta.version}
                  </div>
                  <div className="font-mono-code mt-0.5 text-[9.5px] tracking-[0.06em] text-[#6e675b] uppercase dark:text-[#a6aeb4]">
                    Max Planck Institute
                  </div>
                </div>
                <LaurelWreath side="right" className="h-12 w-auto text-[#b45309] dark:text-[#e8b85c]" />
              </div>

              {/* Mobile / Tablet clickable script seals row */}
              <MobileScriptSealsRow onSelectTile={onStartJourney} />

              {/* Hairline 4-Metric Ledger */}
              <dl className="mt-7 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-[#1c1b18]/12 pt-5 sm:grid-cols-4 dark:border-white/12">
                {[
                  {
                    value: meta.totalFamilies,
                    label: t('Families', 'Familias', 'Семей'),
                  },
                  {
                    value: meta.totalIsolates,
                    label: t('Isolates', 'Aisladas', 'Изолятов'),
                  },
                  {
                    value: meta.totalLanguages,
                    label: t('Languages', 'Lenguas', 'Языков'),
                  },
                  {
                    value: meta.totalLanguoids,
                    label: t('Languoids', 'Languoids', 'Записей'),
                  },
                ].map((stat) => (
                  <div key={stat.label}>
                    <dd className="font-serif-editorial text-[1.85rem] leading-none font-medium tracking-tight text-[#1c1b18] tabular-nums sm:text-[2rem] dark:text-[#f6f1e7]">
                      {formatNumber(stat.value)}
                    </dd>
                    <dt className="font-mono-code mt-1.5 text-[10px] tracking-[0.08em] text-[#6e675b] uppercase dark:text-[#98a2a8]">
                      {stat.label}
                    </dt>
                  </div>
                ))}
              </dl>
            </div>

            {/* Right — Floating Interactive Botanical World-Tree (No Card Frame) */}
            <div className="min-w-0 lg:self-start lg:pt-10">
              <div className="relative">
                <svg
                  viewBox="0 0 540 440"
                  className="mx-auto block h-auto w-full max-w-[560px] select-none"
                  role="group"
                  aria-label={t(
                    'Interactive tree of eight major language families and three isolates',
                    'Árbol interactivo de ocho grandes familias y tres lenguas aisladas',
                    'Интерактивное древо восьми крупнейших семей и трёх языков-изолятов',
                  )}
                  onMouseLeave={() => setHoveredHeroId(null)}
                >
                  <defs>
                    <linearGradient id="gallery-trunk-grad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={isDark ? '#9d7b5c' : '#8b684a'} />
                      <stop offset="100%" stopColor={isDark ? '#58402e' : '#5e432e'} />
                    </linearGradient>
                    <radialGradient id="gallery-canopy-aura" cx="50%" cy="46%" r="50%">
                      <stop offset="0%" stopColor={isDark ? '#e8b85c' : '#c08420'} stopOpacity={isDark ? 0.14 : 0.1} />
                      <stop offset="55%" stopColor={isDark ? '#52c7cf' : '#2a746c'} stopOpacity={isDark ? 0.06 : 0.05} />
                      <stop offset="100%" stopColor={isDark ? '#000000' : '#f6f1e6'} stopOpacity="0" />
                    </radialGradient>
                  </defs>

                  {/* Soft breathing canopy aura */}
                  <ellipse
                    cx={270}
                    cy={192}
                    rx={230}
                    ry={156}
                    fill="url(#gallery-canopy-aura)"
                    className="hero-canopy-glow"
                    pointerEvents="none"
                  />

                  {/* Subtle horizon arcs (cartographic astrolabe feel) */}
                  <g aria-hidden="true" fill="none" stroke={isDark ? '#f6f1e7' : '#3a332a'} strokeOpacity={isDark ? 0.075 : 0.1} pointerEvents="none">
                    <path d="M52,382 A218,218 0 0,1 488,382" strokeDasharray="3 6" strokeWidth={0.9} />
                    <path d="M116,382 A154,154 0 0,1 424,382" strokeDasharray="2 7" strokeWidth={0.8} />
                    <path d="M36,386 Q270,372 504,386" strokeOpacity={isDark ? 0.14 : 0.18} strokeWidth={1} />
                  </g>

                  {/* Isolate stems & braided roots */}
                  <g aria-hidden="true" pointerEvents="none">
                    {/* Root tendrils */}
                    <path
                      d="M254,378 C222,390 176,396 132,396 M286,378 C318,390 364,396 408,396 M262,380 C248,398 228,412 204,420 M278,380 C292,398 312,412 338,420 M270,382 C268,402 266,416 262,428"
                      stroke="#7a5b42"
                      strokeWidth={2.2}
                      strokeLinecap="round"
                      fill="none"
                      opacity={isDark ? 0.45 : 0.55}
                    />
                    {/* Isolate connecting roots */}
                    {HERO_ISOLATES.map((iso) => {
                      const isActive = activeHeroId === iso.id;
                      const isDimmed = hoveredHeroId !== null && !isActive;
                      return (
                        <g
                          key={`iso-stem-${iso.id}`}
                          className={isDimmed ? 'hero-branch-dim' : 'hero-branch-active'}
                        >
                          <path
                            d={iso.stemPath}
                            fill="none"
                            stroke={iso.color}
                            strokeWidth={isActive ? 2.4 : 1.5}
                            strokeDasharray="3 5"
                            strokeLinecap="round"
                            opacity={isActive ? 0.9 : 0.55}
                          />
                        </g>
                      );
                    })}
                  </g>

                  {/* Main braided trunk */}
                  <g aria-hidden="true" pointerEvents="none">
                    <path
                      d="M254,384 C258,360 262,340 264,316 L276,316 C278,340 282,360 286,384 Z"
                      fill="url(#gallery-trunk-grad)"
                    />
                    <path
                      d="M266,378 C268,354 269,336 270,318"
                      stroke="#f6f1e7"
                      strokeOpacity={isDark ? 0.14 : 0.28}
                      strokeWidth={1.6}
                      strokeLinecap="round"
                      fill="none"
                    />
                  </g>

                  {/* Canopy branches */}
                  <g aria-hidden="true" pointerEvents="none">
                    {HERO_CANOPIES.map((c) => {
                      const isActive = activeHeroId === c.id;
                      const isDimmed = hoveredHeroId !== null && !isActive;
                      return (
                        <g
                          key={`branch-${c.id}`}
                          className={isDimmed ? 'hero-branch-dim' : 'hero-branch-active'}
                        >
                          <path
                            d={c.branchPath}
                            stroke={c.color}
                            strokeWidth={isActive ? 6.5 : 4.2}
                            strokeLinecap="round"
                            fill="none"
                            opacity={isActive ? 0.95 : 0.7}
                          />
                          {isActive && (
                            <path
                              d={c.branchPath}
                              stroke={isDark ? '#fff7eb' : '#1c1b18'}
                              strokeWidth={1.7}
                              strokeLinecap="round"
                              fill="none"
                              opacity={isDark ? 0.85 : 0.6}
                              className="sap-flow-line"
                            />
                          )}
                        </g>
                      );
                    })}
                  </g>

                  {/* 8 Interactive Family Canopies */}
                  <g>
                    {HERO_CANOPIES.map((c) => {
                      const root = rootsById.get(c.id);
                      const isActive = activeHeroId === c.id;
                      const isDimmed = hoveredHeroId !== null && !isActive;
                      const label = c.label[lang];
                      return (
                        <g
                          key={c.id}
                          className={`cursor-pointer ${isDimmed ? 'hero-branch-dim' : 'hero-branch-active'}`}
                          role="button"
                          tabIndex={0}
                          aria-label={t(
                            `Open ${label} family tree`,
                            `Abrir árbol de la familia ${label}`,
                            `Открыть древо семьи ${label}`,
                          )}
                          onMouseEnter={() => {
                            setHoveredHeroId(c.id);
                            setSelectedHeroId(c.id);
                          }}
                          onFocus={() => {
                            setHoveredHeroId(c.id);
                            setSelectedHeroId(c.id);
                          }}
                          onClick={() => onOpenFamily(c.id, 'tree3d')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onOpenFamily(c.id, 'tree3d');
                            }
                          }}
                        >
                          {/* Subtle active halo */}
                          <ellipse
                            cx={c.cx}
                            cy={c.cy}
                            rx={c.rx + (isActive ? 10 : 5)}
                            ry={c.ry + (isActive ? 9 : 4)}
                            fill={c.color}
                            fillOpacity={isActive ? 0.2 : 0.09}
                          />
                          {/* Layered botanical petals */}
                          <ellipse
                            cx={c.cx - c.rx * 0.36}
                            cy={c.cy + c.ry * 0.14}
                            rx={c.rx * 0.62}
                            ry={c.ry * 0.72}
                            fill={c.color}
                            fillOpacity={0.34}
                          />
                          <ellipse
                            cx={c.cx + c.rx * 0.36}
                            cy={c.cy + c.ry * 0.14}
                            rx={c.rx * 0.62}
                            ry={c.ry * 0.72}
                            fill={c.color}
                            fillOpacity={0.34}
                          />
                          {/* Main canopy plate */}
                          <ellipse
                            cx={c.cx}
                            cy={c.cy}
                            rx={c.rx}
                            ry={c.ry}
                            fill={c.color}
                            fillOpacity={isActive ? 0.96 : 0.88}
                            stroke={isActive ? (isDark ? '#fff9ee' : '#1c1b18') : (isDark ? '#12191d' : '#f6f1e6')}
                            strokeWidth={isActive ? 2.1 : 1.3}
                          />
                          <text
                            x={c.cx}
                            y={c.cy - 3}
                            textAnchor="middle"
                            fontSize={label.length >= 14 ? 8.8 : 9.4}
                            fontWeight={700}
                            fill="#0e1418"
                            pointerEvents="none"
                          >
                            {label}
                          </text>
                          {root && (
                            <text
                              x={c.cx}
                              y={c.cy + 10.5}
                              textAnchor="middle"
                              fontSize={8.5}
                              fontWeight={600}
                              className="font-mono-code"
                              fill="#0e1418"
                              fillOpacity={0.78}
                              pointerEvents="none"
                            >
                              {formatNumber(root.languageCount)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </g>

                  {/* 3 Interactive Isolate Shoots Near Roots */}
                  <g>
                    {HERO_ISOLATES.map((iso) => {
                      const isActive = activeHeroId === iso.id;
                      const isDimmed = hoveredHeroId !== null && !isActive;
                      const label = iso.label[lang];
                      return (
                        <g
                          key={iso.id}
                          className={`cursor-pointer ${isDimmed ? 'hero-branch-dim' : 'hero-branch-active'}`}
                          role="button"
                          tabIndex={0}
                          aria-label={t(
                            `Open isolate ${label}`,
                            `Abrir lengua aislada ${label}`,
                            `Открыть изолят ${label}`,
                          )}
                          onMouseEnter={() => {
                            setHoveredHeroId(iso.id);
                            setSelectedHeroId(iso.id);
                          }}
                          onFocus={() => {
                            setHoveredHeroId(iso.id);
                            setSelectedHeroId(iso.id);
                          }}
                          onClick={() => onOpenFamily(iso.id, 'tree3d')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onOpenFamily(iso.id, 'tree3d');
                            }
                          }}
                        >
                          <circle
                            cx={iso.cx}
                            cy={iso.cy}
                            r={isActive ? 14 : 9}
                            fill={iso.color}
                            fillOpacity={isActive ? 0.24 : 0.14}
                          />
                          <polygon
                            points={`${iso.cx},${iso.cy - 6.5} ${iso.cx + 6.5},${iso.cy} ${iso.cx},${iso.cy + 6.5} ${iso.cx - 6.5},${iso.cy}`}
                            fill={iso.color}
                            stroke={isActive ? (isDark ? '#fff9ee' : '#1c1b18') : (isDark ? '#12191d' : '#f6f1e6')}
                            strokeWidth={isActive ? 1.8 : 1.1}
                          />
                          <text
                            x={iso.cx + iso.labelDx}
                            y={iso.cy + iso.labelDy}
                            textAnchor={iso.labelAlign}
                            fontSize={9.5}
                            fontWeight={600}
                            fill={isDark ? (isActive ? '#f6f1e7' : '#d2ccc0') : (isActive ? '#1c1b18' : '#4a453c')}
                            pointerEvents="none"
                          >
                            {label}
                          </text>
                        </g>
                      );
                    })}
                  </g>
                </svg>

                {/* Live Specimen Readout Bar */}
                {activeHeroRoot && (
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[#1c1b18]/12 pt-3.5 dark:border-white/12">
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className="h-3 w-3 shrink-0 rounded-full"
                        style={{
                          backgroundColor: activeHeroSpec.color,
                          boxShadow: `0 0 12px ${activeHeroSpec.color}`,
                        }}
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-baseline gap-x-2">
                          <span className="font-serif-editorial truncate text-base font-medium text-[#1c1b18] dark:text-[#f6f1e7]">
                            {activeHeroSpec.label}
                          </span>
                          <span className="font-mono-code text-[11px] text-[#6e675b] dark:text-[#98a2a8]">
                            {activeHeroRoot.id}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#5a554c] dark:text-[#b4bcc1]">
                          {getMacroareaName(activeHeroRoot.macroarea, lang)}
                          {' · '}
                          {activeHeroRoot.kind === 'isolate'
                            ? t('Language isolate', 'Lengua aislada', 'Язык-изолят')
                            : `${formatNumber(activeHeroRoot.languageCount)} ${formatLangWord(activeHeroRoot.languageCount)} · ${formatNumber(activeHeroRoot.subfamilyCount)} ${formatSubfamWord(activeHeroRoot.subfamilyCount)} · ${t('depth', 'prof.', 'глубина')} ${activeHeroRoot.maxDepth}`}
                          {activeHeroRoot.speakerCount > 0 && (
                            <>
                              {' · '}
                              <span>
                                ~{formatSpeakerCompact(activeHeroRoot.speakerCount, lang)}{' '}
                                {t('speakers', 'hablantes', 'нос.')}
                              </span>
                            </>
                          )}
                        </p>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onOpenFamily(activeHeroRoot.id, 'tree3d')}
                        className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-[#b45309]/45 bg-[#b45309]/10 px-3.5 text-xs font-medium text-[#1c1b18] transition-colors hover:border-[#b45309] hover:bg-[#b45309]/18 dark:border-[#e8b85c]/55 dark:bg-[#e8b85c]/14 dark:text-[#f6f1e7] dark:hover:border-[#e8b85c] dark:hover:bg-[#e8b85c]/25"
                      >
                        <Canopy3DIcon className="h-3.5 w-3.5 text-[#b45309] dark:text-[#e8b85c]" />
                        <span>{t('Open 3D', 'Abrir 3D', 'Открыть 3D')}</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenFamily(activeHeroRoot.id, 'organic')}
                        className="font-mono-code inline-flex h-8 cursor-pointer items-center rounded-full border border-[#1c1b18]/15 bg-[#1c1b18]/[0.04] px-2.5 text-[11px] font-medium text-[#4f4a41] transition-colors hover:border-[#1c1b18]/35 hover:text-[#1c1b18] dark:border-white/15 dark:bg-white/[0.05] dark:text-[#c9c3b6] dark:hover:border-white/30 dark:hover:text-white"
                      >
                        2D
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ACT 2 — Monumental Script & Continent Strip (t3.codes BringYourOwn-inspired landing target for physics seals) */}
      <section className="relative border-b border-[var(--border-color)] bg-[var(--bg-canvas)] py-14 sm:py-20">
        <div className="mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
          <p className="font-mono-code mb-3 text-[11px] font-medium tracking-[0.14em] text-[var(--accent-lineage)] uppercase">
            {t('Global macroareas', 'Macroáreas del mundo', 'Макрорегионы мира')}
          </p>
          <h2
            ref={landingHeadingRef}
            data-physics-landing="true"
            className="font-serif-editorial font-medium tracking-[-0.045em] text-[var(--text-primary)] select-none"
            style={
              {
                fontSize: `calc(clamp(2.85rem, 8.8vw, 7.25rem) * ${scriptFit})`,
                lineHeight: 0.9,
              } as CSSProperties
            }
          >
            <span className="block w-max max-w-full">{scriptHeadingLines[lang][0]}</span>
            <span className="mt-1 block w-max max-w-full text-[var(--accent-lineage)] sm:ml-[0.85em]">
              {scriptHeadingLines[lang][1]}
            </span>
          </h2>

          <ul className="mt-12 grid grid-cols-2 gap-x-4 gap-y-8 sm:mt-14 sm:grid-cols-3 lg:flex lg:items-start lg:justify-between lg:gap-4">
            {macroareaCards.map((card) => {
              const isSelected = selectedMacroarea === card.key;
              return (
                <li key={card.key} className={`flex flex-col items-start ${card.offsetClass}`}>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedMacroarea(card.key);
                      originsAtlasRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }}
                    className="atlas-tilt atlas-tilt-interactive group cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--accent-lineage)]"
                    style={{ '--r': card.rot } as CSSProperties}
                  >
                    <span
                      className={`atlas-squircle relative mb-3.5 flex flex-col items-center justify-center border shadow-md transition-colors ${card.sizeClass} ${
                        isSelected
                          ? 'border-[var(--accent-lineage)] bg-[var(--bg-subtle)]'
                          : 'border-[var(--border-color)] bg-[var(--bg-panel)] group-hover:border-[var(--text-muted)] dark:border-white/15 dark:bg-[#0e1116]'
                      }`}
                      style={{
                        backgroundImage: `radial-gradient(circle at 28% 24%, ${card.color}2e, transparent 66%)`,
                      }}
                    >
                      <span
                        className="font-serif-editorial text-2xl font-semibold tracking-tight sm:text-3xl"
                        style={{ color: card.color }}
                      >
                        {card.code}
                      </span>
                      <span className="font-mono-code mt-0.5 text-[10px] font-medium text-[var(--text-muted)] tabular-nums">
                        {formatNumber(card.rootCount)}
                      </span>
                    </span>
                    <strong className="block text-sm font-semibold text-[var(--text-primary)]">
                      {getMacroareaName(card.key, lang)}
                    </strong>
                    <code className="font-mono-code block text-[11px] text-[var(--text-muted)]">
                      {formatNumber(card.langCount)} {t('langs', 'lenguas', 'яз.')}
                    </code>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </section>

      {/* ACT 3 — Scroll-Driven Sticky Phylogenetic Relay + Interactive PromptBox */}
      <LineageRelaySection onStartJourney={onStartJourney} />

      <KinshipQuiz onStartJourney={onStartJourney} />

      <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
        {/* ACT 4 — Interactive Global Origins Atlas (World Map | Size Treemap) */}
        <section ref={originsAtlasRef} className="scroll-mt-16 border-b border-[var(--border-color)] py-12 sm:py-16">
          <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <p className="font-mono-code text-[11px] font-medium tracking-[0.12em] text-[var(--accent-lineage)] uppercase">
                {t('World geography', 'Geografía mundial', 'Мировая география')}
              </p>
              <h2 className="font-serif-editorial mt-1.5 text-2xl font-medium tracking-tight text-[var(--text-primary)] sm:text-[2rem]">
                {originsView === 'globe'
                  ? t(
                      'The world, one light per language',
                      'El mundo, una luz por cada lengua',
                      'Мир, где каждый язык — огонёк',
                    )
                  : t(
                      `${formatNumber(allLocatedRoots.length)} language origins across every continent`,
                      `${formatNumber(allLocatedRoots.length)} orígenes lingüísticos en todos los continentes`,
                      `${formatNumber(allLocatedRoots.length)} языковых истоков на всех континентах`,
                    )}
              </h2>
              <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
                {originsView === 'globe'
                  ? t(
                      'Drag to turn the globe and click a light to meet the language. Then watch which ones could go out.',
                      'Arrastra para girar el globo y pulsa una luz para conocer la lengua. Después mira cuáles podrían apagarse.',
                      'Поверните глобус и нажмите на огонёк, чтобы узнать язык. А потом посмотрите, какие могут погаснуть.',
                    )
                  : t(
                      'Circle size shows family language count; diamonds mark solitary isolates with no proven relatives. Click any point to launch its tree.',
                      'El tamaño de cada círculo refleja el número de lenguas; los rombos señalan lenguas aisladas. Haz clic en cualquier punto para abrir su árbol.',
                      'Размер круга отражает число языков в семье; ромбы обозначают языки-изоляты без доказанного родства. Нажмите на любую точку, чтобы открыть дерево.',
                    )}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {originsView === 'map' && (
                <button
                  type="button"
                  onClick={() => setShowMapIsolates((v) => !v)}
                  aria-pressed={showMapIsolates}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                    showMapIsolates
                      ? 'border-[var(--accent-lineage)]/45 bg-[var(--accent-lineage)]/10 text-[var(--accent-lineage)]'
                      : 'border-[var(--border-color)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
                  }`}
                >
                  {showMapIsolates ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  <span>
                    {showMapIsolates
                      ? t(
                          `Isolates (${formatNumber(locatedIsolateCount)})`,
                          `Aisladas (${formatNumber(locatedIsolateCount)})`,
                          `Изоляты (${formatNumber(locatedIsolateCount)})`,
                        )
                      : t(
                          `Show ${formatNumber(locatedIsolateCount)} isolates`,
                          `Mostrar ${formatNumber(locatedIsolateCount)} aisladas`,
                          `Показать ${formatNumber(locatedIsolateCount)} изолятов`,
                        )}
                  </span>
                </button>
              )}

              {originsView === 'treemap' && (
                <div
                  role="tablist"
                  aria-label={t('Treemap metric', 'Métrica del mapa', 'Метрика диаграммы')}
                  className="inline-flex items-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-0.5"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={treemapMetric === 'languages'}
                    onClick={() => setTreemapMetric('languages')}
                    className={`inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium transition-colors ${
                      treemapMetric === 'languages'
                        ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {t('By languages', 'Por lenguas', 'По языкам')}
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={treemapMetric === 'speakers'}
                    onClick={() => setTreemapMetric('speakers')}
                    className={`inline-flex h-7 cursor-pointer items-center rounded-md px-2.5 text-xs font-medium transition-colors ${
                      treemapMetric === 'speakers'
                        ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {t('By speakers', 'Por hablantes', 'По носителям')}
                  </button>
                </div>
              )}

              <div
                role="tablist"
                aria-label={t('Atlas view mode', 'Modo del atlas', 'Режим атласа')}
                className="inline-flex items-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] p-0.5"
              >
                {!globeUnavailable && (
                  <button
                    type="button"
                    role="tab"
                    aria-selected={originsView === 'globe'}
                    onClick={() => setOriginsView('globe')}
                    className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                      originsView === 'globe'
                        ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <OriginsGlobeIcon className="h-3.5 w-3.5" />
                    <span>{t('Globe', 'Globo', 'Глобус')}</span>
                  </button>
                )}
                <button
                  type="button"
                  role="tab"
                  aria-selected={originsView === 'map'}
                  onClick={() => setOriginsView('map')}
                  className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                    originsView === 'map'
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <MapIcon className="h-3.5 w-3.5" />
                  <span>{t('Map', 'Mapa', 'Карта')}</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={originsView === 'treemap'}
                  onClick={() => setOriginsView('treemap')}
                  className={`inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors ${
                    originsView === 'treemap'
                      ? 'bg-[var(--bg-panel)] text-[var(--text-primary)] shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <TreemapMosaicIcon className="h-3.5 w-3.5" />
                  <span>{t('Sizes', 'Tamaños', 'Размеры')}</span>
                </button>
              </div>
            </div>
          </div>

          {/* Synced Macroarea Filter Ribbon */}
          <div className="mt-5 flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedMacroarea('all')}
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3.5 text-xs font-medium transition-colors ${
                selectedMacroarea === 'all'
                  ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                  : 'border-[var(--border-color)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:border-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              {t('All regions', 'Todas las regiones', 'Все регионы')}
            </button>
            {MACROAREA_ORDER.map((key) => {
              const active = selectedMacroarea === key;
              const dotColor = getMacroareaColor(key, isDark);
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSelectedMacroarea(active ? 'all' : key)}
                  className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors ${
                    active
                      ? 'border-[var(--text-primary)] bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                      : 'border-[var(--border-color)] bg-[var(--bg-panel)] text-[var(--text-secondary)] hover:border-[var(--text-muted)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: dotColor }}
                    aria-hidden="true"
                  />
                  <span>{getMacroareaName(key, lang)}</span>
                </button>
              );
            })}
          </div>

          {/* Globe / Map / Treemap Stage */}
          {originsView === 'globe' ? (
            <Suspense fallback={globePlaceholder}>
              {originsNear ? (
                <LanguageGlobe
                  selectedMacroarea={selectedMacroarea}
                  onOpenLanguage={(familyId, nodeId) =>
                    onStartJourney({ familyId, nodeId, view: 'tree3d' })
                  }
                  onUnavailable={() => {
                    setGlobeUnavailable(true);
                    setOriginsView('map');
                  }}
                />
              ) : (
                globePlaceholder
              )}
            </Suspense>
          ) : originsView === 'map' ? (
            <div className="mt-5 overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] shadow-sm">
              <div className="relative">
                <svg
                  viewBox="0 8 360 144"
                  className="block h-auto w-full select-none"
                  style={{ backgroundColor: mapOceanFill }}
                  role="img"
                  aria-label={t(
                    'Interactive global map of language family and isolate origins',
                    'Mapa mundial interactivo de orígenes de familias y lenguas aisladas',
                    'Интерактивная карта мира с истоками языковых семей и изолятов',
                  )}
                  onMouseLeave={() => setHoveredMapRoot(null)}
                >
                  {/* Subtle latitude / longitude graticule */}
                  <g aria-hidden="true" stroke={mapGraticule} strokeWidth={0.45} fill="none">
                    <line x1={0} y1={90} x2={360} y2={90} strokeDasharray="3 3" />
                    <line x1={0} y1={66.5} x2={360} y2={66.5} strokeDasharray="2 4" />
                    <line x1={0} y1={113.5} x2={360} y2={113.5} strokeDasharray="2 4" />
                    <line x1={180} y1={8} x2={180} y2={152} strokeDasharray="2 4" />
                  </g>

                  {/* Landmass silhouettes */}
                  <g aria-hidden="true">
                    {WORLD_LAND_PATHS.map((d, idx) => (
                      <path
                        key={idx}
                        d={d}
                        fill={mapLandFill}
                        stroke={mapLandStroke}
                        strokeWidth={0.5}
                        strokeLinejoin="round"
                      />
                    ))}
                  </g>

                  {/* Isolate diamonds */}
                  {showMapIsolates && (
                    <g>
                      {mapIsolateRoots.map((root) => {
                        const { x, y } = projectWorldPoint(root.lat!, root.lon!);
                        const inFilter =
                          selectedMacroarea === 'all' || root.macroarea === selectedMacroarea;
                        const color = getMacroareaColor(root.macroarea, isDark);
                        return (
                          <polygon
                            key={root.id}
                            points={`${x},${y - 1.75} ${x + 1.75},${y} ${x},${y + 1.75} ${x - 1.75},${y}`}
                            fill={color}
                            fillOpacity={inFilter ? 0.72 : 0.14}
                            stroke={isDark ? '#0e141a' : '#ffffff'}
                            strokeWidth={0.35}
                            strokeOpacity={inFilter ? 0.85 : 0.2}
                            className="cursor-pointer atlas-origin-dot"
                            onMouseEnter={() => setHoveredMapRoot({ root, x, y })}
                            onClick={() => onOpenFamily(root.id, 'tree3d')}
                          />
                        );
                      })}
                    </g>
                  )}

                  {/* Family proportional circles */}
                  <g>
                    {mapFamilyRoots.map((root) => {
                      const { x, y } = projectWorldPoint(root.lat!, root.lon!);
                      const inFilter =
                        selectedMacroarea === 'all' || root.macroarea === selectedMacroarea;
                      const color = getMacroareaColor(root.macroarea, isDark);
                      const r = 1.6 + Math.min(7.5, Math.sqrt(root.languageCount) * 0.21);
                      const isHovered = hoveredMapRoot?.root.id === root.id;
                      return (
                        <circle
                          key={root.id}
                          cx={x}
                          cy={y}
                          r={r}
                          fill={color}
                          fillOpacity={isHovered ? 0.96 : inFilter ? 0.78 : 0.14}
                          stroke={isHovered ? (isDark ? '#ffffff' : '#1c1b18') : isDark ? '#0e141a' : '#ffffff'}
                          strokeWidth={isHovered ? 0.9 : 0.45}
                          strokeOpacity={inFilter || isHovered ? 0.92 : 0.2}
                          className="cursor-pointer atlas-origin-dot"
                          onMouseEnter={() => setHoveredMapRoot({ root, x, y })}
                          onClick={() => onOpenFamily(root.id, 'tree3d')}
                        />
                      );
                    })}
                  </g>

                  {/* Hover beacon ring */}
                  {hoveredMapRoot && (
                    <g
                      transform={`translate(${hoveredMapRoot.x},${hoveredMapRoot.y})`}
                      pointerEvents="none"
                    >
                      <circle
                        r={5}
                        fill="none"
                        stroke={getMacroareaColor(hoveredMapRoot.root.macroarea, isDark)}
                        strokeWidth={0.95}
                        className="map-beacon-ring"
                      />
                    </g>
                  )}
                </svg>

                {/* Floating Map Tooltip */}
                {hoveredMapRoot && (
                  <div
                    className="pointer-events-none absolute z-20 w-56 rounded-xl border border-[var(--border-color)] bg-[var(--bg-panel)]/95 p-3 shadow-xl backdrop-blur-md"
                    style={{
                      left:
                        hoveredMapRoot.x > 220
                          ? undefined
                          : `${Math.min(72, (hoveredMapRoot.x / 360) * 100 + 2.5)}%`,
                      right:
                        hoveredMapRoot.x > 220
                          ? `${Math.min(72, ((360 - hoveredMapRoot.x) / 360) * 100 + 2.5)}%`
                          : undefined,
                      top:
                        hoveredMapRoot.y > 95
                          ? undefined
                          : `${Math.min(65, ((hoveredMapRoot.y - 8) / 144) * 100 + 4)}%`,
                      bottom:
                        hoveredMapRoot.y > 95
                          ? `${Math.min(65, ((152 - hoveredMapRoot.y) / 144) * 100 + 4)}%`
                          : undefined,
                    }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="font-serif-editorial text-sm leading-tight font-semibold text-[var(--text-primary)]">
                        {hoveredMapRoot.root.name}
                      </span>
                      <span
                        className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{
                          backgroundColor: getMacroareaColor(hoveredMapRoot.root.macroarea, isDark),
                        }}
                        aria-hidden="true"
                      />
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-[var(--text-secondary)]">
                      <span>
                        {formatLevelLabel(
                          hoveredMapRoot.root.kind === 'isolate' ? 'l' : 'f',
                          true,
                          hoveredMapRoot.root.kind,
                          lang,
                        )}
                      </span>
                      <span>·</span>
                      <span>{getMacroareaName(hoveredMapRoot.root.macroarea, lang)}</span>
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--border-color)] pt-1.5 text-[11px]">
                      <div className="min-w-0">
                        <div className="font-mono-code text-[var(--text-primary)]">
                          {formatNumber(hoveredMapRoot.root.languageCount)}{' '}
                          {formatLangWord(hoveredMapRoot.root.languageCount)}
                        </div>
                        {hoveredMapRoot.root.speakerCount > 0 && (
                          <div className="font-mono-code text-[10px] text-[var(--text-muted)]">
                            ~{formatSpeakerCompact(hoveredMapRoot.root.speakerCount, lang)}{' '}
                            {t('speakers', 'hablantes', 'нос.')}
                          </div>
                        )}
                      </div>
                      <span className="shrink-0 font-medium text-[var(--accent-lineage)]">
                        {t('Open tree →', 'Abrir →', 'Открыть →')}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* Compact Regional Breakdown Footer */}
              <div className="grid grid-cols-2 divide-x divide-y divide-[var(--border-color)] border-t border-[var(--border-color)] bg-[var(--bg-subtle)]/40 sm:grid-cols-3 lg:grid-cols-6 lg:divide-y-0">
                {macroareaBreakdown.map((item) => {
                  const active = selectedMacroarea === item.key;
                  const dotColor = getMacroareaColor(item.key, isDark);
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setSelectedMacroarea(active ? 'all' : item.key)}
                      className={`cursor-pointer px-4 py-3 text-left transition-colors ${
                        active
                          ? 'bg-[var(--bg-panel)] ring-1 ring-[var(--border-color)] ring-inset'
                          : 'hover:bg-[var(--bg-panel)]/70'
                      }`}
                    >
                      <div className="flex items-center gap-1.5">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full"
                          style={{ backgroundColor: dotColor }}
                          aria-hidden="true"
                        />
                        <span className="truncate text-xs font-medium text-[var(--text-primary)]">
                          {getMacroareaName(item.key, lang)}
                        </span>
                      </div>
                      <div className="font-serif-editorial mt-1 text-lg leading-none font-medium text-[var(--text-primary)] tabular-nums">
                        {formatNumber(item.languages)}
                      </div>
                      <div className="mt-1 text-[10px] text-[var(--text-muted)]">
                        {formatNumber(item.families)}{' '}
                        {t('fam.', 'fam.', 'сем.')} · {formatNumber(item.isolates)}{' '}
                        {t('iso.', 'ais.', 'изол.')}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Size Treemap tab */
            <div className="mt-5">
              <div
                ref={treemapContainerRef}
                className="relative overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-2 shadow-sm"
                onMouseLeave={() => setHoveredCell(null)}
              >
                {treemapLeaves.length === 0 ? (
                  <div className="flex h-64 items-center justify-center text-sm text-[var(--text-muted)]">
                    {t(
                      'No families available for this region.',
                      'No hay familias disponibles para esta región.',
                      'Для этого региона нет доступных семей.',
                    )}
                  </div>
                ) : (
                  <svg
                    width="100%"
                    height={treemapSize.height}
                    viewBox={`0 0 ${treemapSize.width} ${treemapSize.height}`}
                    className="block select-none"
                    role="group"
                    aria-label={t(
                      'Proportional treemap of largest language families',
                      'Mapa proporcional de las mayores familias lingüísticas',
                      'Пропорциональная диаграмма крупнейших языковых семей',
                    )}
                  >
                    {treemapLeaves.map((leaf) => {
                      if (leaf.data.isContainer) return null;
                      const root = leaf.data.root;
                      const w = Math.max(0, leaf.x1 - leaf.x0);
                      const h = Math.max(0, leaf.y1 - leaf.y0);
                      const fill = getTreemapFillColor(root.macroarea, isDark);
                      const isHovered = hoveredCell?.root.id === root.id;
                      const canShowTitle = w >= 48 && h >= 26;
                      const canShowCount = w >= 54 && h >= 42;
                      const maxChars = Math.max(4, Math.floor((w - 14) / 7));

                      return (
                        <g
                          key={root.id}
                          transform={`translate(${leaf.x0},${leaf.y0})`}
                          className="cursor-pointer"
                          role="button"
                          tabIndex={0}
                          aria-label={
                            treemapMetric === 'speakers'
                              ? `${root.name} (~${formatSpeakerCompact(root.speakerCount, lang)} ${t('speakers', 'hablantes', 'нос.')})`
                              : `${root.name} (${formatNumber(root.languageCount)} ${formatLangWord(root.languageCount)})`
                          }
                          onMouseMove={(e) => {
                            const rect = treemapContainerRef.current?.getBoundingClientRect();
                            if (!rect) return;
                            setHoveredCell({
                              root,
                              x: e.clientX - rect.left,
                              y: e.clientY - rect.top,
                            });
                          }}
                          onClick={() => onOpenFamily(root.id, 'tree3d')}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              onOpenFamily(root.id, 'tree3d');
                            }
                          }}
                        >
                          <rect
                            width={w}
                            height={h}
                            rx={5}
                            fill={fill}
                            fillOpacity={isHovered ? 1 : 0.9}
                            stroke={isHovered ? '#fff9ee' : isDark ? '#0e1217' : '#faf7f0'}
                            strokeWidth={isHovered ? 1.8 : 0.9}
                          />
                          {canShowTitle && (
                            <text
                              x={8}
                              y={18}
                              fontSize={w > 110 && h > 56 ? 12 : 10.5}
                              fontWeight={600}
                              fill={isDark ? '#0e1217' : '#ffffff'}
                              pointerEvents="none"
                            >
                              {truncateLabel(root.name, maxChars)}
                            </text>
                          )}
                          {canShowCount && (
                            <text
                              x={8}
                              y={33}
                              fontSize={10}
                              className="font-mono-code"
                              fill={isDark ? '#0e1217' : '#ffffff'}
                              fillOpacity={0.86}
                              pointerEvents="none"
                            >
                              {treemapMetric === 'speakers'
                                ? formatSpeakerCompact(root.speakerCount, lang)
                                : formatNumber(root.languageCount)}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                )}

                {hoveredCell && (
                  <div
                    className="pointer-events-none absolute z-20 w-60 rounded-xl border border-[var(--border-color)] bg-[var(--bg-panel)]/95 p-3 shadow-xl backdrop-blur-md"
                    style={{ left: treemapTooltipLeft, top: treemapTooltipTop }}
                  >
                    <div className="font-serif-editorial text-sm font-semibold text-[var(--text-primary)]">
                      {hoveredCell.root.name}
                    </div>
                    <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                      {getMacroareaName(hoveredCell.root.macroarea, lang)}
                    </div>
                    <div className="mt-2 flex items-center justify-between gap-2 border-t border-[var(--border-color)] pt-1.5 text-[11px]">
                      <div className="min-w-0">
                        <div className="font-mono-code text-[var(--text-primary)]">
                          {formatNumber(hoveredCell.root.languageCount)}{' '}
                          {formatLangWord(hoveredCell.root.languageCount)}
                        </div>
                        {hoveredCell.root.speakerCount > 0 && (
                          <div className="font-mono-code text-[10px] text-[var(--text-muted)]">
                            ~{formatSpeakerCompact(hoveredCell.root.speakerCount, lang)}{' '}
                            {t('speakers (L1+L2)', 'hablantes (L1+L2)', 'нос. (L1+L2)')}
                          </div>
                        )}
                      </div>
                      <span className="shrink-0 font-mono-code text-[var(--text-muted)]">
                        {treemapTotalValue > 0
                          ? `${Math.round(
                              ((treemapMetric === 'speakers'
                                ? hoveredCell.root.speakerCount
                                : hoveredCell.root.languageCount) /
                                treemapTotalValue) *
                                100,
                            )}%`
                          : ''}
                      </span>
                    </div>
                  </div>
                )}
              </div>
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                {treemapMetric === 'speakers'
                  ? t(
                      `Showing top ${formatNumber(treemapLeaves.length)} families by population (~${formatSpeakerCompact(treemapTotalValue, lang)} combined L1+L2 estimates · LinguaMeta).`,
                      `Mostrando las ${formatNumber(treemapLeaves.length)} mayores familias por población (~${formatSpeakerCompact(treemapTotalValue, lang)} estimaciones L1+L2 combinadas · LinguaMeta).`,
                      `Показаны ${formatNumber(treemapLeaves.length)} крупнейших семей по числу носителей (~${formatSpeakerCompact(treemapTotalValue, lang)} суммарные оценки L1+L2 · LinguaMeta).`,
                    )
                  : t(
                      `Showing top ${formatNumber(treemapLeaves.length)} families covering ${formatNumber(treemapTotalLanguages)} languages.`,
                      `Mostrando las ${formatNumber(treemapLeaves.length)} mayores familias (${formatNumber(treemapTotalLanguages)} lenguas).`,
                      `Показаны ${formatNumber(treemapLeaves.length)} крупнейших семей (${formatNumber(treemapTotalLanguages)} языков).`,
                    )}
              </p>
            </div>
          )}
        </section>

        {/* ACT 5 — Asymmetric Editorial Stories Wall (t3.codes Wall.astro feel) */}
        <section className="border-b border-[var(--border-color)] py-14 sm:py-20">
          <div className="mb-8">
            <p className="font-mono-code text-[11px] font-medium tracking-[0.12em] text-[var(--accent-lineage)] uppercase">
              {t('Curated stories', 'Historias destacadas', 'Избранные истории')}
            </p>
            <h2 className="font-serif-editorial mt-1.5 text-3xl font-medium tracking-[-0.025em] text-[var(--text-primary)] sm:text-[2.35rem]">
              {t(
                'Unexpected bridges across the family tree',
                'Puentes inesperados a través del árbol',
                'Неожиданные связи на древе языков',
              )}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-[var(--text-secondary)]">
              {t(
                'Launch directly into live side-by-side comparisons, ancient isolates, and radial lineage wheels.',
                'Abre directamente comparaciones lado a lado, lenguas aisladas antiguas y ruedas radiales.',
                'Открывайте готовые сравнения родства, древние изоляты и радиальные схемы одним нажатием.',
              )}
            </p>
          </div>

          {/* 2 Hero Story Cards — gently tilted like desk folios */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2 lg:gap-8">
            {HERO_STORIES.map((story, idx) => (
              <button
                key={story.id}
                type="button"
                onClick={() => onStartJourney(story)}
                className={`atlas-tilt atlas-tilt-interactive group relative flex cursor-pointer flex-col justify-between overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-6 text-left shadow-sm transition-all hover:border-[var(--text-muted)]/60 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] dark:border-white/14 dark:bg-[#0d1015] sm:p-7 ${
                  idx === 1 ? 'lg:mt-6' : ''
                }`}
                style={{ '--r': idx === 0 ? '-1.6deg' : '1.4deg' } as CSSProperties}
              >
                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-code text-[10px] font-medium tracking-[0.08em] text-[var(--text-muted)] uppercase">
                      {story.eyebrow[lang]}
                    </span>
                    <span className="atlas-squircle flex h-8 w-8 items-center justify-center border border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-muted)] transition-colors group-hover:border-[var(--accent-lineage)]/45 group-hover:text-[var(--accent-lineage)]">
                      <LineageMergeIcon className="h-4 w-4 shrink-0" />
                    </span>
                  </div>
                  <h3 className="font-serif-editorial mt-2.5 text-2xl font-medium tracking-tight text-[var(--text-primary)] sm:text-[1.8rem]">
                    {story.title[lang]}
                  </h3>
                  <p className="mt-2 max-w-lg text-sm leading-relaxed text-[var(--text-secondary)]">
                    {story.subtitle[lang]}
                  </p>
                </div>

                {/* Inline twin-branch MRCA schematic */}
                {story.pairLabels && story.mrcaLabel && (
                  <div className="mt-6 flex flex-col justify-between gap-4 border-t border-[var(--border-color)]/80 pt-4 sm:flex-row sm:items-end">
                    <svg
                      viewBox="0 0 260 54"
                      className="h-13 w-64 max-w-full"
                      aria-hidden="true"
                    >
                      <path
                        d="M16,44 C56,44 68,16 112,16"
                        fill="none"
                        stroke={story.accent}
                        strokeWidth={2.2}
                        strokeLinecap="round"
                      />
                      <path
                        d="M244,44 C204,44 192,16 148,16"
                        fill="none"
                        stroke={story.accentSecondary ?? '#C04A2E'}
                        strokeWidth={2.2}
                        strokeLinecap="round"
                      />
                      <line x1={112} y1={16} x2={148} y2={16} stroke="var(--border-color)" strokeWidth={1.5} strokeDasharray="3 3" />
                      <circle cx={130} cy={16} r={4.5} fill="#D97706" stroke="var(--bg-panel)" strokeWidth={1.5} />
                      <circle cx={16} cy={44} r={4} fill={story.accent} />
                      <circle cx={244} cy={44} r={4} fill={story.accentSecondary ?? '#C04A2E'} />
                      <text x={130} y={8} textAnchor="middle" fontSize={7.8} fontWeight={600} fill="var(--text-muted)">
                        {story.mrcaLabel[lang]}
                      </text>
                      <text x={24} y={50} textAnchor="start" fontSize={8.5} fontWeight={600} fill="var(--text-primary)">
                        {story.pairLabels[0][lang]}
                      </text>
                      <text x={236} y={50} textAnchor="end" fontSize={8.5} fontWeight={600} fill="var(--text-primary)">
                        {story.pairLabels[1][lang]}
                      </text>
                    </svg>

                    <span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-medium text-[var(--accent-lineage)] transition-transform group-hover:translate-x-0.5">
                      <span>{t('Compare live', 'Comparar en vivo', 'Сравнить ветви')}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </span>
                  </div>
                )}
              </button>
            ))}
          </div>

          {/* 4 Focused Story Cards — staggered editorial wall */}
          <div className="mt-7 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-start lg:gap-5">
            {FOCUSED_STORIES.map((story, idx) => {
              const tilts = ['1.8deg', '-2.2deg', '1.2deg', '-1.8deg'];
              const offsets = ['lg:mt-2', 'lg:mt-7', 'lg:mt-0', 'lg:mt-5'];
              return (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => onStartJourney(story)}
                  className={`atlas-tilt atlas-tilt-interactive group flex cursor-pointer flex-col justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-4.5 text-left transition-all hover:border-[var(--text-muted)]/60 hover:bg-[var(--bg-subtle)]/40 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] dark:border-white/12 dark:bg-[#0d1015] ${offsets[idx % offsets.length]}`}
                  style={{ '--r': tilts[idx % tilts.length] } as CSSProperties}
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className="h-2 w-2 shrink-0 rounded-full"
                        style={{ backgroundColor: story.accent }}
                        aria-hidden="true"
                      />
                      <span className="font-mono-code text-[10px] tracking-[0.06em] text-[var(--text-muted)] uppercase">
                        {story.eyebrow[lang]}
                      </span>
                    </div>
                    <h3 className="font-serif-editorial mt-2 text-lg font-medium text-[var(--text-primary)]">
                      {story.title[lang]}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {story.subtitle[lang]}
                    </p>
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[var(--text-secondary)] transition-colors group-hover:text-[var(--text-primary)]">
                    <span>{t('Explore', 'Explorar', 'Открыть')}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* ACT 6 — Four Ways to Read Phylogeny (Tilted Desk Composition + Mobile Snap Carousel) */}
        <section className="border-b border-[var(--border-color)] py-14 sm:py-20">
          <div className="mb-8 flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono-code text-[11px] font-medium tracking-[0.12em] text-[var(--accent-lineage)] uppercase">
                {t('Interactive lenses', 'Vistas interactivas', 'Режимы визуализации')}
              </p>
              <h2 className="font-serif-editorial mt-1.5 text-3xl font-medium tracking-[-0.025em] text-[var(--text-primary)] sm:text-[2.35rem]">
                {t(
                  'Four ways to read the same family',
                  'Cuatro formas de leer la misma familia',
                  'Четыре способа увидеть одну семью',
                )}
              </h2>
            </div>
            {flagshipRoot && (
              <p className="text-xs text-[var(--text-muted)]">
                {t('Preview launches:', 'Al abrir verás:', 'Откроется семья:')}{' '}
                <strong className="font-medium text-[var(--text-primary)]">
                  {flagshipRoot.name}
                </strong>
              </p>
            )}
          </div>

          <div className="atlas-scroll-fade -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pt-3 pb-6 lg:mx-0 lg:grid lg:grid-cols-4 lg:items-start lg:gap-5 lg:overflow-visible lg:px-0 lg:pt-2 lg:pb-4">
            {/* 3D Living Canopy */}
            <button
              type="button"
              onClick={() => onOpenFamily(flagshipId, 'tree3d')}
              className="atlas-tilt atlas-tilt-interactive group flex w-[80vw] max-w-[300px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-2xl border border-[#b45309]/45 bg-[var(--bg-panel)] p-5 text-left text-[var(--text-primary)] shadow-md transition-all hover:border-[#b45309] hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#b45309] lg:mt-6 lg:w-auto lg:max-w-none dark:border-[#e8b85c]/50 dark:bg-[#0d1216] dark:text-[#f5f0e6] dark:shadow-lg dark:hover:border-[#e8b85c] dark:hover:shadow-xl dark:focus-visible:outline-[#e8b85c]"
              style={{ '--r': '-2.6deg' } as CSSProperties}
            >
              <div className="flex h-36 items-center justify-center rounded-xl bg-[#11161b] dark:bg-white/[0.04]">
                <svg viewBox="0 0 220 120" className="h-28 w-48" aria-hidden="true">
                  <ellipse cx={110} cy={100} rx={58} ry={11} fill="none" stroke="#e8b85c" strokeOpacity={0.35} strokeDasharray="3 3" />
                  <ellipse cx={110} cy={100} rx={36} ry={6.5} fill="none" stroke="#e8b85c" strokeOpacity={0.5} />
                  <path d="M107,100 C108,82 109,68 109,54 L111,54 C111,68 112,82 113,100 Z" fill="#9d7b5c" />
                  <path d="M110,68 C88,58 72,50 58,40" fill="none" stroke="#ec7c60" strokeWidth={2.6} strokeLinecap="round" />
                  <path d="M110,60 C98,44 92,30 88,20" fill="none" stroke="#e59f57" strokeWidth={2.4} strokeLinecap="round" />
                  <path d="M110,60 C126,42 138,32 146,24" fill="none" stroke="#52c7cf" strokeWidth={2.4} strokeLinecap="round" />
                  <path d="M110,68 C132,58 148,52 166,46" fill="none" stroke="#6eb4f7" strokeWidth={2.6} strokeLinecap="round" />
                  <path d="M110,58 C108,46 112,38 116,32" fill="none" stroke="#53c995" strokeWidth={2.2} strokeLinecap="round" />
                  <circle cx={58} cy={40} r={10} fill="#ec7c60" fillOpacity={0.9} />
                  <circle cx={88} cy={20} r={8.5} fill="#e59f57" fillOpacity={0.92} />
                  <circle cx={146} cy={24} r={9.5} fill="#52c7cf" fillOpacity={0.9} />
                  <circle cx={166} cy={46} r={9} fill="#6eb4f7" fillOpacity={0.86} />
                  <circle cx={116} cy={32} r={7} fill="#53c995" fillOpacity={0.92} />
                  <ellipse cx={110} cy={48} rx={24} ry={5} fill="none" stroke="#f5d487" strokeOpacity={0.55} transform="rotate(-14 110 48)" />
                </svg>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <h3 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)] dark:text-[#f6f1e7]">
                  {t('3D Living Canopy', 'Copa viva 3D', '3D-древо')}
                </h3>
                <span className="atlas-squircle flex h-8 w-8 shrink-0 items-center justify-center border border-[#b45309]/40 bg-[#b45309]/12 text-[#b45309] dark:border-[#e8b85c]/40 dark:bg-[#e8b85c]/14 dark:text-[#e8b85c]">
                  <Canopy3DIcon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[var(--text-secondary)] dark:text-[#b7bfc4]">
                {t(
                  'Orbit a sculptural 3D tree with rising sap, almond leaves, camera presets, and gyroscope comparison rings.',
                  'Orbita un árbol escultórico 3D con savia animada, copas desplegables y anillos de ancestro común.',
                  'Вращайте объёмное 3D-древо с потоком частиц, раскрывающимися кронами и кольцами общего предка.',
                )}
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[#b45309] dark:text-[#e8b85c]">
                <span>{t('Open 3D Canopy', 'Abrir en 3D', 'Открыть 3D')}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>

            {/* 2D Living Tree */}
            <button
              type="button"
              onClick={() => onOpenFamily(flagshipId, 'organic')}
              className="atlas-tilt atlas-tilt-interactive group flex w-[80vw] max-w-[300px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-5 text-left transition-all hover:border-[var(--text-muted)]/60 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] dark:border-white/12 dark:bg-[#0d1015] lg:mt-0 lg:w-auto lg:max-w-none"
              style={{ '--r': '2deg' } as CSSProperties}
            >
              <div className="flex h-36 items-center justify-center rounded-xl bg-[var(--bg-subtle)]/75">
                <svg viewBox="0 0 220 120" className="h-28 w-48" aria-hidden="true">
                  <path d="M106,108 C108,88 109,74 109,58 L111,58 C111,74 112,88 114,108 Z" fill={isDark ? '#b39174' : '#7a583e'} />
                  <path d="M110,72 C88,60 66,54 48,48" fill="none" stroke={isDark ? '#e07a5f' : '#c04a2e'} strokeWidth={3.5} strokeLinecap="round" />
                  <path d="M110,64 C94,48 84,36 78,24" fill="none" stroke={isDark ? '#e59f57' : '#b86b25'} strokeWidth={3.2} strokeLinecap="round" />
                  <path d="M110,64 C126,48 136,36 142,24" fill="none" stroke={isDark ? '#5bb8ae' : '#2a746c'} strokeWidth={3.2} strokeLinecap="round" />
                  <path d="M110,72 C132,60 154,54 172,48" fill="none" stroke={isDark ? '#6ea8d6' : '#234e70'} strokeWidth={3.5} strokeLinecap="round" />
                  <ellipse cx={48} cy={46} rx={20} ry={12} fill={isDark ? '#e07a5f' : '#c04a2e'} fillOpacity={0.9} />
                  <ellipse cx={78} cy={22} rx={18} ry={11} fill={isDark ? '#e59f57' : '#b86b25'} fillOpacity={0.9} />
                  <ellipse cx={142} cy={22} rx={18} ry={11} fill={isDark ? '#5bb8ae' : '#2a746c'} fillOpacity={0.9} />
                  <ellipse cx={172} cy={46} rx={20} ry={12} fill={isDark ? '#6ea8d6' : '#234e70'} fillOpacity={0.9} />
                </svg>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <h3 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)]">
                  {t('2D Living Tree', 'Árbol vivo 2D', '2D-древо')}
                </h3>
                <span className="atlas-squircle flex h-8 w-8 shrink-0 items-center justify-center border border-[#1F7A5A]/35 bg-[#1F7A5A]/12 text-[#22c55e] dark:text-[#4ade80]">
                  <OrganicBranchIcon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'Organic upward canopy with tapered branches, blooming subfamilies, and live sap-flow lineages.',
                  'Copa orgánica hacia arriba con ramas cónicas, subfamilias que florecen y linajes animados.',
                  'Органическая крона с сужающимися ветвями, раскрывающимися подсемьями и живой подсветкой линий.',
                )}
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-lineage)]">
                <span>{t('Open Living Tree', 'Abrir árbol vivo', 'Открыть древо')}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>

            {/* Cladogram */}
            <button
              type="button"
              onClick={() => onOpenFamily(flagshipId, 'cladogram')}
              className="atlas-tilt atlas-tilt-interactive group flex w-[80vw] max-w-[300px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-5 text-left transition-all hover:border-[var(--text-muted)]/60 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] dark:border-white/12 dark:bg-[#0d1015] lg:mt-10 lg:w-auto lg:max-w-none"
              style={{ '--r': '-1.8deg' } as CSSProperties}
            >
              <div className="flex h-36 items-center justify-center rounded-xl bg-[var(--bg-subtle)]/75">
                <svg viewBox="0 0 220 120" className="h-28 w-48" aria-hidden="true">
                  <g fill="none" strokeLinecap="round" strokeWidth={2.2}>
                    <path d="M24,60 C54,60 54,30 84,30" stroke={isDark ? '#6eb4f7' : '#2563a6'} />
                    <path d="M24,60 C54,60 54,90 84,90" stroke={isDark ? '#e07a5f' : '#c04a2e'} />
                    <path d="M84,30 C116,30 116,18 148,18" stroke={isDark ? '#6eb4f7' : '#2563a6'} />
                    <path d="M84,30 C116,30 116,42 148,42" stroke={isDark ? '#5bb8ae' : '#2a746c'} />
                    <path d="M84,90 C116,90 116,74 148,74" stroke={isDark ? '#e07a5f' : '#c04a2e'} />
                    <path d="M84,90 C116,90 116,102 148,102" stroke={isDark ? '#e59f57' : '#b86b25'} />
                  </g>
                  <circle cx={24} cy={60} r={4.5} fill="var(--text-primary)" />
                  <circle cx={84} cy={30} r={3.5} fill={isDark ? '#6eb4f7' : '#2563a6'} />
                  <circle cx={84} cy={90} r={3.5} fill={isDark ? '#e07a5f' : '#c04a2e'} />
                  {[
                    [148, 18, isDark ? '#6eb4f7' : '#2563a6'],
                    [148, 42, isDark ? '#5bb8ae' : '#2a746c'],
                    [148, 74, isDark ? '#e07a5f' : '#c04a2e'],
                    [148, 102, isDark ? '#e59f57' : '#b86b25'],
                  ].map(([x, y, c]) => (
                    <g key={`${x}-${y}`}>
                      <circle cx={x as number} cy={y as number} r={3.2} fill={c as string} />
                      <rect x={(x as number) + 8} y={(y as number) - 2.5} width={38} height={5} rx={2.5} fill="var(--text-muted)" fillOpacity={0.35} />
                    </g>
                  ))}
                </svg>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <h3 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)]">
                  {t('Cladogram', 'Cladograma', 'Кладограмма')}
                </h3>
                <span className="atlas-squircle flex h-8 w-8 shrink-0 items-center justify-center border border-[var(--accent-secondary)]/35 bg-[var(--accent-secondary)]/12 text-[var(--accent-secondary)]">
                  <CladogramCombIcon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  'Classic left-to-right taxonomic chart with curved or orthogonal branches, aligned leaves, and ISO codes.',
                  'Diagrama taxonómico clásico de izquierda a derecha con ramas curvas u ortogonales y códigos ISO.',
                  'Классическая схема слева направо с изогнутыми или прямоугольными ветвями и кодами ISO.',
                )}
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[var(--accent-secondary)]">
                <span>{t('Open Cladogram', 'Abrir cladograma', 'Открыть кладограмму')}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>

            {/* Radial Wheel */}
            <button
              type="button"
              onClick={() => onOpenFamily(flagshipId, 'radial')}
              className="atlas-tilt atlas-tilt-interactive group mr-6 flex w-[80vw] max-w-[300px] shrink-0 snap-start cursor-pointer flex-col overflow-hidden rounded-2xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-5 text-left transition-all hover:border-[var(--text-muted)]/60 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] dark:border-white/12 dark:bg-[#0d1015] lg:mt-3 lg:mr-0 lg:w-auto lg:max-w-none"
              style={{ '--r': '3deg' } as CSSProperties}
            >
              <div className="flex h-36 items-center justify-center rounded-xl bg-[var(--bg-subtle)]/75">
                <svg viewBox="0 0 140 120" className="h-28 w-36" aria-hidden="true">
                  <circle cx={70} cy={60} r={44} fill="none" stroke="var(--border-color)" strokeDasharray="3 4" />
                  <circle cx={70} cy={60} r={24} fill="none" stroke="var(--border-color)" strokeDasharray="2 4" />
                  {[
                    [0, isDark ? '#e07a5f' : '#c04a2e'],
                    [45, isDark ? '#e59f57' : '#b86b25'],
                    [90, isDark ? '#5bb8ae' : '#2a746c'],
                    [135, isDark ? '#6eb4f7' : '#2563a6'],
                    [180, isDark ? '#b094ce' : '#6b4e8a'],
                    [225, isDark ? '#c8b665' : '#7e6e2b'],
                    [270, isDark ? '#e07a5f' : '#c04a2e'],
                    [315, isDark ? '#5bb8ae' : '#2a746c'],
                  ].map(([deg, color]) => {
                    const rad = ((deg as number) * Math.PI) / 180;
                    const x2 = 70 + Math.cos(rad) * 44;
                    const y2 = 60 + Math.sin(rad) * 44;
                    const cx = 70 + Math.cos(rad + 0.16) * 24;
                    const cy = 60 + Math.sin(rad + 0.16) * 24;
                    return (
                      <g key={deg as number}>
                        <path
                          d={`M70,60 Q${cx},${cy} ${x2},${y2}`}
                          fill="none"
                          stroke={color as string}
                          strokeWidth={1.8}
                          strokeOpacity={0.85}
                        />
                        <circle cx={x2} cy={y2} r={3.2} fill={color as string} />
                      </g>
                    );
                  })}
                  <circle cx={70} cy={60} r={5} fill="var(--text-primary)" />
                </svg>
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <h3 className="font-serif-editorial text-xl font-medium text-[var(--text-primary)]">
                  {t('Radial Wheel', 'Rueda radial', 'Радиальная схема')}
                </h3>
                <span className="atlas-squircle flex h-8 w-8 shrink-0 items-center justify-center border border-[var(--border-color)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <RadialAstrolabeIcon className="h-4 w-4" />
                </span>
              </div>
              <p className="mt-1.5 flex-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                {t(
                  '360° circular layout ideal for spotting the full symmetry of vast families like Austronesian or Atlantic-Congo.',
                  'Vista circular de 360° ideal para apreciar de un vistazo la amplitud de grandes familias.',
                  'Круговая раскладка 360° позволяет охватить взглядом всю симметрию крупнейших семей.',
                )}
              </p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-[var(--text-primary)]">
                <span>{t('Open Radial Wheel', 'Abrir vista radial', 'Открыть радиальную')}</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </span>
            </button>
          </div>
        </section>

        {/* ACT 7 — Complete World Directory */}
        <section className="py-12 sm:py-16">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div>
              <p className="font-mono-code text-[11px] font-medium tracking-[0.12em] text-[var(--accent-lineage)] uppercase">
                {t('Complete catalog', 'Catálogo completo', 'Полный каталог')}
              </p>
              <h2 className="font-serif-editorial mt-1.5 text-2xl font-medium tracking-tight text-[var(--text-primary)] sm:text-[2rem]">
                {t('All families and isolates', 'Todas las familias y aisladas', 'Все семьи и изоляты')}
              </h2>
              <p className="mt-1 text-sm text-[var(--text-secondary)]">
                {t(
                  `${formatNumber(filteredRoots.length)} matching ${filteredRoots.length === 1 ? 'entry' : 'entries'} from Glottolog ${meta.version}.`,
                  `${formatNumber(filteredRoots.length)} ${filteredRoots.length === 1 ? 'resultado' : 'resultados'} en Glottolog ${meta.version}.`,
                  `Найдено ${formatNumber(filteredRoots.length)} ${pluralRu(filteredRoots.length, 'запись', 'записи', 'записей')} из Glottolog ${meta.version}.`,
                )}
              </p>
            </div>

            {/* Search & Sort Controls */}
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[var(--text-muted)]" />
                <input
                  type="search"
                  value={localQuery}
                  onChange={(e) => setLocalQuery(e.target.value)}
                  placeholder={t(
                    'Filter by name, ISO, or region…',
                    'Filtrar por nombre, ISO o región…',
                    'Фильтр по названию, ISO или региону…',
                  )}
                  aria-label={t('Filter catalog', 'Filtrar catálogo', 'Фильтр каталога')}
                  className="h-9 w-full rounded-lg border border-[var(--border-color)] bg-[var(--bg-panel)] pr-3 pl-9 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-secondary)] focus:outline-none sm:w-64"
                />
              </div>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortOption)}
                aria-label={t('Sort directory', 'Ordenar directorio', 'Сортировка каталога')}
                className="h-9 cursor-pointer rounded-lg border border-[var(--border-color)] bg-[var(--bg-panel)] px-3 text-xs font-medium text-[var(--text-primary)] focus:border-[var(--accent-secondary)] focus:outline-none"
              >
                <option value="languages">
                  {t('Most languages', 'Más lenguas', 'По числу языков')}
                </option>
                <option value="speakers">
                  {t('Most speakers', 'Más hablantes', 'По числу носителей')}
                </option>
                <option value="depth">
                  {t('Deepest tree', 'Mayor profundidad', 'По глубине дерева')}
                </option>
                <option value="subfamilies">
                  {t('Most subfamilies', 'Más subfamilias', 'По числу подсемей')}
                </option>
                <option value="alpha">
                  {t('Alphabetical (A–Z)', 'Alfabético (A–Z)', 'По алфавиту (A–Z)')}
                </option>
              </select>
            </div>
          </div>

          {/* Kind Tabs + Active Macroarea Badge */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-color)] pb-3">
            <div className="flex flex-wrap items-center gap-1" role="tablist">
              {(
                [
                  { id: 'all', label: t('All', 'Todas', 'Все'), count: tabCounts.all },
                  { id: 'family', label: t('Families', 'Familias', 'Семьи'), count: tabCounts.family },
                  { id: 'isolate', label: t('Isolates', 'Aisladas', 'Изоляты'), count: tabCounts.isolate },
                  ...(showSpecial
                    ? [{ id: 'special' as DirectoryTab, label: t('Special', 'Especiales', 'Особые'), count: tabCounts.special }]
                    : []),
                ] as { id: DirectoryTab; label: string; count: number }[]
              ).map((tab) => {
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-xs font-medium transition-colors ${
                      active
                        ? 'bg-[var(--text-primary)] text-[var(--bg-canvas)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <span>{tab.label}</span>
                    <span
                      className={`font-mono-code text-[10px] ${
                        active ? 'opacity-80' : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {formatNumber(tab.count)}
                    </span>
                  </button>
                );
              })}
            </div>

            {selectedMacroarea !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedMacroarea('all')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-panel)] px-3 py-1 text-[11px] font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: getMacroareaColor(selectedMacroarea, isDark) }}
                />
                <span>{getMacroareaName(selectedMacroarea, lang)}</span>
                <span className="text-[var(--text-muted)]">×</span>
              </button>
            )}
          </div>

          {/* Directory Cards Grid */}
          {visibleRoots.length === 0 ? (
            <div className="py-16 text-center">
              <p className="font-serif-editorial text-lg text-[var(--text-primary)]">
                {t(
                  'No matching families or isolates found.',
                  'No se encontraron familias ni lenguas aisladas.',
                  'Подходящих семей или изолятов не найдено.',
                )}
              </p>
              <button
                type="button"
                onClick={() => {
                  setLocalQuery('');
                  setSelectedMacroarea('all');
                  setActiveTab('all');
                }}
                className="mt-3 inline-flex cursor-pointer items-center rounded-lg border border-[var(--border-color)] bg-[var(--bg-panel)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]"
              >
                {t('Reset filters', 'Restablecer filtros', 'Сбросить фильтры')}
              </button>
            </div>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {visibleRoots.map((root) => {
                  const macroColor = getMacroareaColor(root.macroarea, isDark);
                  const ruAlias = lang === 'ru' ? RUSSIAN_ALIASES[root.id]?.split(',')[0]?.trim() : null;
                  return (
                    <article
                      key={root.id}
                      className="flex flex-col justify-between rounded-xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-4 transition-colors hover:border-[var(--text-muted)]/60"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <h3 className="font-serif-editorial truncate text-base font-medium text-[var(--text-primary)]">
                              {root.name}
                            </h3>
                            {ruAlias && ruAlias.toLowerCase() !== root.name.toLowerCase() ? (
                              <p className="truncate text-[11px] text-[var(--text-muted)] italic">
                                {ruAlias}
                              </p>
                            ) : (
                              root.endonym && (
                                <p className="truncate text-[11px] text-[var(--text-muted)] italic">
                                  {root.endonym}
                                </p>
                              )
                            )}
                          </div>
                          <span className="font-mono-code shrink-0 text-[10px] text-[var(--text-muted)]">
                            {root.iso ?? root.id}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--text-secondary)]">
                          <span className="inline-flex items-center gap-1">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: macroColor }}
                              aria-hidden="true"
                            />
                            {getMacroareaName(root.macroarea, lang)}
                          </span>
                          <span>·</span>
                          <span>
                            {formatLevelLabel(
                              root.kind === 'isolate' ? 'l' : 'f',
                              true,
                              root.kind,
                              lang,
                            )}
                          </span>
                        </div>

                        <dl className="mt-3 grid grid-cols-3 gap-2 border-t border-[var(--border-color)]/70 pt-2.5 text-[11px]">
                          <div>
                            <dd className="font-mono-code font-medium text-[var(--text-primary)]">
                              {formatNumber(root.languageCount)}
                            </dd>
                            <dt className="text-[10px] text-[var(--text-muted)]">
                              {t('Langs', 'Lenguas', 'Языки')}
                            </dt>
                          </div>
                          <div>
                            <dd className="font-mono-code font-medium text-[var(--text-primary)]">
                              {root.speakerCount > 0
                                ? formatSpeakerCompact(root.speakerCount, lang)
                                : '—'}
                            </dd>
                            <dt className="text-[10px] text-[var(--text-muted)]">
                              {t('Speakers', 'Hablantes', 'Носители')}
                            </dt>
                          </div>
                          {sortBy === 'subfamilies' ? (
                            <div>
                              <dd className="font-mono-code font-medium text-[var(--text-primary)]">
                                {formatNumber(root.subfamilyCount)}
                              </dd>
                              <dt className="text-[10px] text-[var(--text-muted)]">
                                {t('Subfam.', 'Subfam.', 'Подсем.')}
                              </dt>
                            </div>
                          ) : (
                            <div>
                              <dd className="font-mono-code font-medium text-[var(--text-primary)]">
                                {root.maxDepth}
                              </dd>
                              <dt className="text-[10px] text-[var(--text-muted)]">
                                {t('Depth', 'Prof.', 'Глуб.')}
                              </dt>
                            </div>
                          )}
                        </dl>
                      </div>

                      <div className="mt-3.5 grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenFamily(root.id, 'tree3d')}
                          className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/85 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-lineage)]/65 hover:bg-[var(--accent-lineage)]/10"
                        >
                          <Canopy3DIcon className="h-3.5 w-3.5 text-[var(--accent-lineage)]" />
                          <span>{t('3D Tree', 'Árbol 3D', '3D')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenFamily(root.id, 'organic')}
                          className="inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-transparent text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
                        >
                          <OrganicBranchIcon className="h-3.5 w-3.5 text-[#1F7A5A]" />
                          <span>2D</span>
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>

              {remainingCount > 0 && (
                <div className="mt-7 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((prev) => prev + PAGE_SIZE)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-panel)] px-5 py-2.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                  >
                    <span>{t('Show more', 'Mostrar más', 'Показать ещё')}</span>
                    <span className="font-mono-code text-[11px] text-[var(--text-muted)]">
                      ({formatNumber(remainingCount)}{' '}
                      {t('remaining', 'restantes', 'осталось')})
                    </span>
                  </button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Academic footer */}
        <footer className="mt-4 border-t border-[var(--border-color)] pt-7 pb-10">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div className="max-w-3xl space-y-3">
              <div>
                <p className="font-serif-editorial text-sm font-medium text-[var(--text-primary)]">
                  Glottolog {meta.version} — Max Planck Institute for Evolutionary Anthropology
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {meta.citation}
                </p>
                <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                  {t(
                    `Phylogeny, macroareas, geography, AES vitality, and MED documentation depth · Release ${meta.releaseDate}`,
                    `Filogenia, macroáreas, geografía, vitalidad AES y documentación MED · Edición ${meta.releaseDate}`,
                    `Филогения, макрорегионы, география, сохранность AES и глубина документации MED · Выпуск ${meta.releaseDate}`,
                  )}
                </p>
                {meta.totalNonLanguageEntries ? (
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    {t(
                      `The total of ${formatNumber(meta.totalLanguages)} languages leaves out ${formatNumber(meta.totalNonLanguageEntries)} retired, unattested, artificial, or speech-register entries.`,
                      `El total de ${formatNumber(meta.totalLanguages)} lenguas deja fuera ${formatNumber(meta.totalNonLanguageEntries)} entradas retiradas, no atestiguadas, artificiales o de registros de habla.`,
                      `В общее число языков (${formatNumber(meta.totalLanguages)}) не входят исключённые, незасвидетельствованные и искусственные языки и речевые регистры (всего ${formatNumber(meta.totalNonLanguageEntries)}).`,
                    )}
                  </p>
                ) : null}
              </div>

              {meta.enrichmentSource && (
                <div className="border-t border-[var(--border-color)]/70 pt-2.5">
                  <p className="font-serif-editorial text-sm font-medium text-[var(--text-primary)]">
                    {meta.enrichmentSource}
                  </p>
                  {meta.enrichmentCitation && (
                    <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                      {meta.enrichmentCitation}
                    </p>
                  )}
                  <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                    {meta.languagesWithSpeakersCount
                      ? t(
                          `Estimated L1+L2 speaker counts (${formatNumber(meta.languagesWithSpeakersCount)} of ${formatNumber(meta.totalLanguages)} languages), native endonyms, writing systems, official status, and Wikidata links.`,
                          `Estimaciones L1+L2 de hablantes (${formatNumber(meta.languagesWithSpeakersCount)} de ${formatNumber(meta.totalLanguages)} lenguas), endónimos nativos, sistemas de escritura, estatus oficial y enlaces a Wikidata.`,
                          `Оценки числа носителей L1+L2 (${formatNumber(meta.languagesWithSpeakersCount)} из ${formatNumber(meta.totalLanguages)} языков), самоназвания, системы письма, официальный статус и ссылки на Викиданные.`,
                        )
                      : t(
                          'Estimated L1+L2 speaker counts, native endonyms, writing systems, official status, and Wikidata links.',
                          'Estimaciones L1+L2 de hablantes, endónimos nativos, sistemas de escritura, estatus oficial y enlaces a Wikidata.',
                          'Оценки числа носителей L1+L2, самоназвания, системы письма, официальный статус и ссылки на Викиданные.',
                        )}
                  </p>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleCopyCitation}
              className="inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 self-start rounded-md border border-[var(--border-color)] bg-[var(--bg-panel)] px-3 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              {copiedCitation ? (
                <>
                  <Check className="h-3.5 w-3.5 text-[var(--accent-secondary)]" />
                  <span>{t('Citations copied', 'Citas copiadas', 'Ссылки скопированы')}</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>{t('Copy citations', 'Copiar citas', 'Копировать ссылки')}</span>
                </>
              )}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
