import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import {
  BookOpen,
  Calendar,
  Check,
  ChevronRight,
  Copy,
  ExternalLink,
  Feather,
  Focus,
  FoldVertical,
  GitCompareArrows,
  Globe2,
  MapPin,
  Play,
  ShieldCheck,
  Square,
  UnfoldVertical,
  Users,
  X,
} from 'lucide-react';
import { useLang, type UiLang } from '../lib/i18n';
import {
  AES_META,
  MED_META,
  formatCategoryLabel,
  formatCountryName,
  formatLevelLabel,
  formatScriptName,
  getAesMeta,
  getMacroareaColor,
  getMacroareaName,
  getMedMeta,
  parseOfficialTag,
} from '../lib/theme';
import { getDisplayName } from '../lib/names';
import { formatSpeakersInWords, summarizeNode } from '../lib/nodeSummary';
import { collectGeoPoints } from '../lib/treeUtils';
import { isTopModal, useModalFocus } from '../lib/useModalFocus';
import type { AesLevel, MedLevel, RootKind, TreeNode } from '../types/glottolog';
import { WorldMiniMap } from './WorldMiniMap';

interface InspectorPanelProps {
  isOpen: boolean;
  node: TreeNode;
  familyRoot?: TreeNode;
  familyRootId: string;
  familyRootKind: RootKind;
  activeTreeRootId: string;
  lineagePath: TreeNode[];
  isExpanded: boolean;
  isDark: boolean;
  accentColor?: string;
  isAnimatingLineage?: boolean;
  onClose: () => void;
  onSelectNode: (node: TreeNode) => void;
  onToggleExpand: (nodeId: string) => void;
  onFocusSubtree: (node: TreeNode) => void;
  onStartCompare: (node: TreeNode) => void;
  onPlayLineage?: () => void;
}

const AES_LEVELS: AesLevel[] = [1, 2, 3, 4, 5, 6];
const MED_BAR_ORDER: MedLevel[] = [4, 3, 2, 1, 0];
const INITIAL_COUNTRIES_LIMIT = 12;
const INITIAL_OFFICIAL_LIMIT = 8;

function formatCoordinates(lat: number, lon: number, lang: UiLang): string {
  const latDir = lat >= 0 ? (lang === 'ru' ? 'С' : 'N') : lang === 'ru' ? 'Ю' : 'S';
  const lonDir = lon >= 0 ? (lang === 'ru' ? 'В' : 'E') : lang === 'ru' ? 'З' : lang === 'en' ? 'W' : 'O';
  return `${Math.abs(lat).toFixed(4)}° ${latDir}, ${Math.abs(lon).toFixed(4)}° ${lonDir}`;
}

function formatYear(year: number, lang: UiLang): string {
  if (year < 0) {
    if (lang === 'ru') return `${Math.abs(year)} до н. э.`;
    return lang === 'en' ? `${Math.abs(year)} BCE` : `${Math.abs(year)} a. C.`;
  }
  return `${year}`;
}

function formatPeriod(fy: number | undefined, ly: number | undefined, lang: UiLang): string | null {
  if (fy == null && ly == null) return null;
  if (fy != null && ly != null) {
    return fy === ly ? formatYear(fy, lang) : `${formatYear(fy, lang)} – ${formatYear(ly, lang)}`;
  }
  if (fy != null) {
    if (lang === 'ru') return `с ${formatYear(fy, lang)}`;
    return lang === 'en' ? `from ${formatYear(fy, lang)}` : `desde ${formatYear(fy, lang)}`;
  }
  if (lang === 'ru') return `до ${formatYear(ly!, lang)}`;
  return lang === 'en' ? `until ${formatYear(ly!, lang)}` : `hasta ${formatYear(ly!, lang)}`;
}

/** Button that reopens the panel on small screens */
export const OPEN_DETAILS_ID = 'open-details';

// Below this width the panel slides over the tree and behaves as a modal
const drawerQuery = window.matchMedia('(max-width: 1023.98px)');

function subscribeToDrawer(onChange: () => void) {
  drawerQuery.addEventListener('change', onChange);
  return () => drawerQuery.removeEventListener('change', onChange);
}

export function InspectorPanel({
  isOpen,
  node,
  familyRoot,
  familyRootId,
  familyRootKind,
  activeTreeRootId,
  lineagePath,
  isExpanded,
  isDark,
  accentColor,
  isAnimatingLineage = false,
  onClose,
  onSelectNode,
  onToggleExpand,
  onFocusSubtree,
  onStartCompare,
  onPlayLineage,
}: InspectorPanelProps) {
  const { lang, t, formatNumber } = useLang();
  const [copiedKey, setCopiedKey] = useState<'glotto' | 'iso' | null>(null);
  const [showAllCountries, setShowAllCountries] = useState(false);
  const [showAllOfficial, setShowAllOfficial] = useState(false);
  const panelRef = useRef<HTMLElement>(null);
  const isDrawer = useSyncExternalStore(subscribeToDrawer, () => drawerQuery.matches);
  useModalFocus(panelRef, isOpen && isDrawer, OPEN_DETAILS_ID);

  useEffect(() => {
    setShowAllCountries(false);
    setShowAllOfficial(false);
    setCopiedKey(null);
  }, [node.id]);

  useEffect(() => {
    if (!isOpen) return;
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape' && !event.defaultPrevented && isTopModal(panelRef.current)) {
        onClose();
      }
    }
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [isOpen, onClose]);

  const summary = useMemo(
    () => (isOpen ? summarizeNode(node, lineagePath, familyRootKind, lang) : ''),
    [isOpen, node, lineagePath, familyRootKind, lang],
  );

  if (!isOpen) return null;

  const isRoot = node.id === familyRootId;
  const displayName = getDisplayName(node, lang);
  const otherNames = [node.n, node.en].filter(
    (name, idx, all): name is string =>
      Boolean(name) &&
      name!.toLowerCase() !== displayName.toLowerCase() &&
      all.findIndex((other) => other?.toLowerCase() === name!.toLowerCase()) === idx,
  );
  const levelLabel = formatLevelLabel(node.l, isRoot, familyRootKind, lang);
  const categoryLabel = formatCategoryLabel(node.k, lang);
  const aesMeta = getAesMeta(node.aes, isDark, lang);
  const medMeta = getMedMeta(node.med, isDark, lang);
  const macroColor = getMacroareaColor(node.m, isDark);
  const mapAccentColor = accentColor ?? (node.l === 'f' ? '#2563A6' : '#C04A2E');
  const familyGeoPoints = familyRoot ? collectGeoPoints(familyRoot, 220, node.id) : [];
  const selectedGeoPoints = collectGeoPoints(node, 100, node.id);
  const hasVisibleChildren = Boolean(node.ch && node.ch.length > 0);
  const canFocusSubtree =
    node.l === 'f' && hasVisibleChildren && node.id !== activeTreeRootId;
  const periodLabel = formatPeriod(node.fy, node.ly, lang);
  const countries = node.c ?? [];
  const displayedCountries = showAllCountries
    ? countries
    : countries.slice(0, INITIAL_COUNTRIES_LIMIT);
  const hiddenCountriesCount = Math.max(0, countries.length - displayedCountries.length);
  const writingSystems = node.ws ?? [];
  const officialEntries = node.of ?? [];
  const displayedOfficial = showAllOfficial
    ? officialEntries
    : officialEntries.slice(0, INITIAL_OFFICIAL_LIMIT);
  const hiddenOfficialCount = Math.max(0, officialEntries.length - displayedOfficial.length);

  async function copyCode(value: string, key: 'glotto' | 'iso') {
    try {
      await navigator.clipboard.writeText(value);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = value;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((current) => (current === key ? null : current));
    }, 1600);
  }

  return (
    <>
      {/* Backdrop on mobile / tablet (< 1024px) */}
      <div
        className="fixed inset-0 z-40 bg-black/35 backdrop-blur-[1px] lg:hidden"
        onClick={onClose}
        aria-hidden="true"
      />

      <aside
        ref={panelRef}
        tabIndex={-1}
        role={isDrawer ? 'dialog' : undefined}
        aria-modal={isDrawer || undefined}
        aria-label={t(
          `Details for ${displayName}`,
          `Ficha de ${displayName}`,
          `Справка: ${displayName}`,
        )}
        className="fixed inset-y-0 right-0 z-50 flex w-[min(340px,92vw)] shrink-0 flex-col outline-none border-l border-[var(--border-color)] bg-[var(--bg-panel)] shadow-2xl lg:static lg:z-auto lg:h-full lg:w-[340px] lg:shadow-none"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-2 border-b border-[var(--border-color)] px-5 pt-4 pb-3.5">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <span
                className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-medium ${
                  node.l === 'f'
                    ? 'bg-[var(--accent-secondary)]/12 text-[var(--accent-secondary)]'
                    : node.l === 'l'
                      ? 'bg-[var(--accent-lineage)]/12 text-[var(--accent-lineage)]'
                      : 'bg-[var(--bg-subtle)] text-[var(--text-secondary)]'
                }`}
              >
                {levelLabel}
              </span>
              {node.l !== 'f' &&
                node.k !== 'Spoken L1 Language' &&
                categoryLabel &&
                categoryLabel.toLowerCase() !== levelLabel.toLowerCase() && (
                  <span className="inline-flex items-center rounded border border-[var(--border-color)] bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[10px] text-[var(--text-secondary)]">
                    {categoryLabel}
                  </span>
                )}
            </div>
            <h2 className="font-serif-editorial mt-2 text-[1.5rem] leading-[1.15] font-medium text-[var(--text-primary)]">
              {displayName}
            </h2>
            {otherNames.length > 0 && (
              <p className="mt-0.5 text-sm text-[var(--text-secondary)] italic">
                {otherNames.join(' · ')}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label={t('Close details panel', 'Cerrar panel inspector', 'Закрыть панель сведений')}
            className="mt-0.5 inline-flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-md text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {summary && (
            <p className="text-[13.5px] leading-relaxed text-[var(--text-primary)]">{summary}</p>
          )}
          {lang === 'en' && node.desc && (
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">{node.desc}</p>
          )}
          {/* Branch contents */}
          {node.l === 'f' && (
            <div>
              <h3 className="text-[11px] font-semibold tracking-[0.06em] text-[var(--text-muted)] uppercase">
                {t('What it contains', 'Qué contiene', 'Что в неё входит')}
              </h3>
              <dl className="mt-2 grid grid-cols-3 divide-x divide-[var(--border-color)] overflow-hidden rounded-lg border border-[var(--border-color)] bg-[var(--bg-canvas)]">
                <div className="px-2 py-2.5 text-center">
                  <dd className="font-mono-code text-sm font-medium text-[var(--text-primary)]">
                    {formatNumber(node.fc)}
                  </dd>
                  <dt className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                    {t('Subfamilies', 'Subfamilias', 'Подсемьи')}
                  </dt>
                </div>
                <div className="px-2 py-2.5 text-center">
                  <dd className="font-mono-code text-sm font-medium text-[var(--text-primary)]">
                    {formatNumber(node.lc)}
                  </dd>
                  <dt className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                    {t('Languages', 'Lenguas', 'Языки')}
                  </dt>
                </div>
                <div className="px-2 py-2.5 text-center">
                  <dd className="font-mono-code text-sm font-medium text-[var(--text-primary)]">
                    {formatNumber(node.dc)}
                  </dd>
                  <dt className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                    {t('Dialects', 'Dialectos', 'Диалекты')}
                  </dt>
                </div>
              </dl>
            </div>
          )}

          {/* Estimated Speakers (LinguaMeta L1+L2) */}
          {node.sp && node.sp > 0 ? (
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/45 p-3">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-[0.05em] text-[var(--text-muted)] uppercase">
                  <Users className="h-3.5 w-3.5 shrink-0" />
                  {t('Estimated speakers', 'Hablantes estimados', 'Число носителей')}
                </span>
                <span className="text-[10px] text-[var(--text-muted)]">LinguaMeta</span>
              </div>
              <div className="mt-2 flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-[1.15rem] leading-none font-semibold text-[var(--text-primary)]">
                  {formatSpeakersInWords(node.sp, lang)}
                </span>
                {node.sp >= 10_000 && (
                  <span className="font-mono-code text-[10.5px] text-[var(--text-muted)] tabular-nums">
                    {formatNumber(node.sp)}
                  </span>
                )}
              </div>
              {node.l !== 'f' && (
                <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {t(
                    'Counts people who use it as a first or second language.',
                    'Cuenta a quienes la usan como primera o segunda lengua.',
                    'Учтены те, для кого язык первый или второй.',
                  )}
                </p>
              )}
              {node.l === 'f' && node.spc != null && node.spc > 0 && (
                <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {t(
                    `Sum of ${formatNumber(node.spc)} of its ${formatNumber(node.lc)} languages, as a first or second language. Someone who speaks several is counted once in each.`,
                    `Suma de ${formatNumber(node.spc)} de sus ${formatNumber(node.lc)} lenguas, como primera o segunda lengua. Quien habla varias cuenta en cada una.`,
                    `Сумма по ${formatNumber(node.spc)} из ${formatNumber(node.lc)} языков как первому или второму. Кто говорит на нескольких, учтён в каждом.`,
                  )}
                </p>
              )}
              {node.gs && (
                <p className="mt-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                  {node.gs[1] === node.sp
                    ? t(
                        `LinguaMeta records this figure under “${node.gs[0]}”.`,
                        `LinguaMeta registra esta cifra en la entrada «${node.gs[0]}».`,
                        `В LinguaMeta эта оценка указана для записи «${node.gs[0]}».`,
                      )
                    : t(
                        `Derived: LinguaMeta’s joint figure for “${node.gs[0]}” (${formatNumber(node.gs[1])}) minus the other languages in the group that have their own estimate.`,
                        `Derivado: cifra conjunta de LinguaMeta para «${node.gs[0]}» (${formatNumber(node.gs[1])}) menos las demás lenguas del grupo con estimación propia.`,
                        `Расчёт: общая оценка LinguaMeta для «${node.gs[0]}» (${formatNumber(node.gs[1])}) за вычетом других языков группы с собственной оценкой.`,
                      )}
                </p>
              )}
            </div>
          ) : node.gs ? (
            <div className="rounded-lg border border-dashed border-[var(--border-color)] px-3 py-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              {t(
                `LinguaMeta only gives a joint figure for “${node.gs[0]}”: ${formatNumber(node.gs[1])} speakers, with no breakdown by language.`,
                `LinguaMeta solo da una cifra conjunta para «${node.gs[0]}»: ${formatNumber(node.gs[1])} hablantes, sin desglose por lengua.`,
                `LinguaMeta даёт только общую оценку для «${node.gs[0]}»: ${formatNumber(node.gs[1])}, без разбивки по языкам.`,
              )}
            </div>
          ) : (
            node.l === 'l' && (
              <div className="rounded-lg border border-dashed border-[var(--border-color)] px-3 py-2 text-xs text-[var(--text-muted)]">
                {t(
                  'No speaker estimate recorded in LinguaMeta.',
                  'Sin estimación de hablantes registrada en LinguaMeta.',
                  'Оценка числа носителей отсутствует в LinguaMeta.',
                )}
              </div>
            )
          )}

          {/* AES Vitality (1..6) */}
          {aesMeta ? (
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/40 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold tracking-[0.05em] text-[var(--text-muted)] uppercase">
                  {t('How alive is it?', '¿Qué tan viva está?', 'Насколько он жив?')}
                </span>
                <span
                  className="inline-flex items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${aesMeta.color} 16%, transparent)`,
                    color: aesMeta.color,
                  }}
                >
                  <span>{aesMeta.label}</span>
                </span>
              </div>

              <div
                className="mt-2.5 grid grid-cols-6 gap-1"
                role="meter"
                aria-valuemin={1}
                aria-valuemax={6}
                aria-valuenow={aesMeta.level}
                aria-valuetext={`${aesMeta.level}/6: ${aesMeta.label}`}
              >
                {AES_LEVELS.map((seg) => {
                  const active = seg === aesMeta.level;
                  const segColor = isDark ? AES_META[seg].dark : AES_META[seg].light;
                  const segLabel =
                    lang === 'ru'
                      ? AES_META[seg].labelRu
                      : lang === 'en'
                        ? AES_META[seg].labelEn
                        : AES_META[seg].label;
                  return (
                    <span
                      key={seg}
                      className="h-2 rounded-xs transition-opacity"
                      style={{
                        backgroundColor: active ? segColor : 'var(--border-color)',
                        opacity: active ? 1 : 0.45,
                      }}
                      title={`${seg}: ${segLabel}`}
                    />
                  );
                })}
              </div>

              <div className="mt-1 flex justify-between text-[10px] text-[var(--text-muted)]">
                <span>{t('Safe', 'Segura', 'Стабилен')}</span>
                <span>{t('Extinct', 'Extinta', 'Вымер')}</span>
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {aesMeta.description}
              </p>
            </div>
          ) : (
            node.l !== 'f' && (
              <div className="rounded-lg border border-dashed border-[var(--border-color)] px-3 py-2 text-xs text-[var(--text-muted)]">
                {t(
                  'No one has assessed how alive it is yet.',
                  'Aún no se ha evaluado qué tan viva está.',
                  'Состояние языка пока не оценено.',
                )}
              </div>
            )
          )}

          {/* Glottolog Documentation Depth (MED) */}
          {medMeta && node.l !== 'f' && (
            <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/40 p-3">
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1.5">
                <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-semibold tracking-[0.05em] text-[var(--text-muted)] uppercase">
                  <BookOpen className="h-3.5 w-3.5 shrink-0" />
                  {t('How well studied', 'Cuánto se ha estudiado', 'Насколько изучен')}
                </span>
                <span
                  className="inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px] font-medium"
                  style={{
                    backgroundColor: `color-mix(in srgb, ${medMeta.color} 16%, transparent)`,
                    color: medMeta.color,
                  }}
                >
                  <span className="truncate">{medMeta.label}</span>
                </span>
              </div>

              <div
                className="mt-2.5 grid grid-cols-5 gap-1"
                role="meter"
                aria-valuemin={1}
                aria-valuemax={5}
                aria-valuenow={medMeta.bars}
                aria-valuetext={`${medMeta.bars}/5: ${medMeta.label}`}
              >
                {MED_BAR_ORDER.map((lvl) => {
                  const meta = MED_META[lvl];
                  const active = meta.bars <= medMeta.bars;
                  const segColor = isDark ? meta.dark : meta.light;
                  const segLabel =
                    lang === 'ru' ? meta.labelRu : lang === 'en' ? meta.labelEn : meta.label;
                  return (
                    <span
                      key={lvl}
                      className="h-2 rounded-xs transition-opacity"
                      style={{
                        backgroundColor: active ? segColor : 'var(--border-color)',
                        opacity: active ? 1 : 0.45,
                      }}
                      title={`${meta.bars}/5: ${segLabel}`}
                    />
                  );
                })}
              </div>

              <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {medMeta.description}
              </p>
            </div>
          )}

          {/* Embedded World Mini-Map */}
          {familyGeoPoints.length > 0 && selectedGeoPoints.length > 0 && (
            <div className="border-t border-[var(--border-color)] pt-4">
              <WorldMiniMap
                variant="embedded"
                familyPoints={familyGeoPoints}
                selectedPoints={selectedGeoPoints}
                accentColor={mapAccentColor}
                isDark={isDark}
                focusLabel={displayName}
                title={t('Geographic location', 'Ubicación geográfica', 'Географическое положение')}
                onSelectNodeId={(targetId) => {
                  if (!familyRoot) return;
                  const stack: TreeNode[] = [familyRoot];
                  while (stack.length > 0) {
                    const cur = stack.pop()!;
                    if (cur.id === targetId) {
                      onSelectNode(cur);
                      return;
                    }
                    if (cur.ch) stack.push(...cur.ch);
                  }
                }}
              />
            </div>
          )}

          {/* Geographic, writing, official & chronological metadata */}
          {(node.m ||
            countries.length > 0 ||
            writingSystems.length > 0 ||
            officialEntries.length > 0 ||
            periodLabel) && (
            <div className="space-y-3 border-t border-[var(--border-color)] pt-4">
              {node.m && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                    <Globe2 className="h-3.5 w-3.5 shrink-0" />
                    {t('Region', 'Región', 'Регион')}
                  </span>
                  <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-primary)]">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: macroColor }}
                      aria-hidden="true"
                    />
                    {getMacroareaName(node.m, lang)}
                  </span>
                </div>
              )}

              {periodLabel && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                    <Calendar className="h-3.5 w-3.5 shrink-0" />
                    {t('Written records', 'Testimonios escritos', 'Памятники')}
                  </span>
                  <span className="font-mono-code text-[11px] text-[var(--text-primary)]">
                    {periodLabel}
                  </span>
                </div>
              )}

              {writingSystems.length > 0 && (
                <div className="pt-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                    <Feather className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {t('Writing systems', 'Sistemas de escritura', 'Системы письма')} ({writingSystems.length})
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {writingSystems.map((code) => (
                      <span
                        key={code}
                        className="inline-flex items-center gap-1 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)]/70 px-2 py-0.5 text-[11px] text-[var(--text-primary)]"
                      >
                        <span>{formatScriptName(code, lang)}</span>
                        <span className="font-mono-code text-[9.5px] text-[var(--text-muted)]">
                          {code}
                        </span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {officialEntries.length > 0 && (
                <div className="pt-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {t('Official status', 'Estatus oficial', 'Официальный статус')} ({officialEntries.length})
                    </span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {displayedOfficial.map((tag) => {
                      const info = parseOfficialTag(tag, lang);
                      return (
                        <span
                          key={tag}
                          className="inline-flex items-center gap-1 rounded border border-[var(--accent-secondary)]/30 bg-[var(--accent-secondary)]/8 px-2 py-0.5 text-[11px] text-[var(--text-primary)]"
                        >
                          <span>{info.countryName}</span>
                          {info.tier !== 'O' && (
                            <span className="text-[9.5px] text-[var(--text-muted)]">
                              · {info.tierLabel}
                            </span>
                          )}
                        </span>
                      );
                    })}
                    {hiddenOfficialCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAllOfficial(true)}
                        className="cursor-pointer rounded border border-[var(--border-color)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
                      >
                        +{hiddenOfficialCount} {t('more', 'más', 'ещё')}
                      </button>
                    )}
                  </div>
                </div>
              )}

              {countries.length > 0 && (
                <div className="pt-1">
                  <div className="text-[11px] font-medium text-[var(--text-muted)]">
                    {t('Countries', 'Países', 'Страны')} ({countries.length})
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {displayedCountries.map((code) => (
                      <span
                        key={code}
                        className="rounded border border-[var(--border-color)] bg-[var(--bg-subtle)]/70 px-2 py-0.5 text-[11px] text-[var(--text-secondary)]"
                      >
                        {formatCountryName(code, lang)}
                      </span>
                    ))}
                    {hiddenCountriesCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAllCountries(true)}
                        className="cursor-pointer rounded border border-[var(--border-color)] bg-[var(--bg-panel)] px-2 py-0.5 text-[11px] font-medium text-[var(--accent-secondary)] transition-colors hover:bg-[var(--bg-subtle)]"
                      >
                        +{hiddenCountriesCount} {t('more', 'más', 'ещё')}
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Full ancestral lineage */}
          {lineagePath.length > 1 && (
            <div className="border-t border-[var(--border-color)] pt-4">
              <h3 className="text-[11px] font-semibold tracking-[0.06em] text-[var(--text-muted)] uppercase">
                {t('Where it comes from', 'De dónde viene', 'Откуда он происходит')} ({lineagePath.length})
              </h3>
              <ol className="relative mt-2.5 space-y-0.5">
                {lineagePath.map((ancestor, idx) => {
                  const isCurrent = ancestor.id === node.id;
                  const isLast = idx === lineagePath.length - 1;
                  const ancestorName = getDisplayName(ancestor, lang);
                  return (
                    <li key={ancestor.id} className="relative">
                      {!isLast && (
                        <span
                          className="absolute top-5 bottom-0 left-[7px] w-px bg-[var(--border-color)]"
                          aria-hidden="true"
                        />
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectNode(ancestor)}
                        className={`group flex w-full cursor-pointer items-center gap-2 rounded-md px-1 py-1 text-left text-xs transition-colors ${
                          isCurrent
                            ? 'bg-[var(--accent-lineage)]/10 font-medium text-[var(--accent-lineage)]'
                            : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        <span
                          className={`relative z-10 h-2 w-2 shrink-0 rounded-full ${
                            isCurrent
                              ? 'bg-[var(--accent-lineage)] ring-2 ring-[var(--accent-lineage)]/25'
                              : ancestor.l === 'f'
                                ? 'bg-[var(--accent-secondary)]/70'
                                : 'bg-[var(--text-muted)]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="min-w-0 flex-1 truncate" title={ancestorName}>
                          {ancestorName}
                        </span>
                        {!isCurrent && (
                          <ChevronRight className="h-3 w-3 shrink-0 text-[var(--text-muted)] opacity-0 transition-opacity group-hover:opacity-100" />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}

          {/* Identifiers for specialists */}
          <div className="space-y-2.5 border-t border-[var(--border-color)] pt-4">
            <h3 className="text-[11px] font-semibold tracking-[0.06em] text-[var(--text-muted)] uppercase">
              {t('Reference codes', 'Códigos de referencia', 'Справочные коды')}
            </h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-2">
              <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/55 px-3 py-2">
                <div className="text-[10px] font-medium tracking-[0.04em] text-[var(--text-muted)] uppercase">
                  Glottocode
                </div>
                <div className="mt-1 flex items-center justify-between gap-1">
                  <span className="font-mono-code text-xs font-medium text-[var(--text-primary)]">
                    {node.id}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyCode(node.id, 'glotto')}
                    className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-panel)] hover:text-[var(--text-primary)]"
                    title={t('Copy Glottocode', 'Copiar Glottocode', 'Копировать Glottocode')}
                  >
                    {copiedKey === 'glotto' ? (
                      <>
                        <Check className="h-3 w-3 text-[var(--accent-secondary)]" />
                        <span className="text-[var(--accent-secondary)]">
                          {t('Copied', 'Copiado', 'Скопировано')}
                        </span>
                      </>
                    ) : (
                      <Copy className="h-3 w-3" />
                    )}
                  </button>
                </div>
              </div>

              {node.iso ? (
                <div className="rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)]/55 px-3 py-2">
                  <div className="text-[10px] font-medium tracking-[0.04em] text-[var(--text-muted)] uppercase">
                    ISO 639-3
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-1">
                    <span className="font-mono-code text-xs font-medium text-[var(--text-primary)]">
                      {node.iso}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyCode(node.iso!, 'iso')}
                      className="inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-[10px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-panel)] hover:text-[var(--text-primary)]"
                      title={t('Copy ISO 639-3 code', 'Copiar código ISO 639-3', 'Копировать код ISO 639-3')}
                    >
                      {copiedKey === 'iso' ? (
                        <>
                          <Check className="h-3 w-3 text-[var(--accent-secondary)]" />
                          <span className="text-[var(--accent-secondary)]">
                            {t('Copied', 'Copiado', 'Скопировано')}
                          </span>
                        </>
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-lg border border-dashed border-[var(--border-color)] px-3 py-2">
                  <div className="text-[10px] font-medium tracking-[0.04em] text-[var(--text-muted)] uppercase">
                    ISO 639-3
                  </div>
                  <div className="mt-1 text-xs text-[var(--text-muted)]">
                    {t('Unassigned', 'No asignado', 'Не назначен')}
                  </div>
                </div>
              )}
            </div>
            {node.lat != null && node.lon != null && (
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 text-[var(--text-muted)]">
                    <MapPin className="h-3.5 w-3.5 shrink-0" />
                    {t('Coordinates', 'Coordenadas', 'Координаты')}
                  </span>
                  <span className="font-mono-code text-[11px] text-[var(--text-primary)]">
                    {formatCoordinates(node.lat, node.lon, lang)}
                  </span>
                </div>
              )}
          </div>
        </div>

        {/* Footer actions */}
        <div className="space-y-2 border-t border-[var(--border-color)] bg-[var(--bg-subtle)]/35 px-5 py-3.5">
          {hasVisibleChildren && (
            <button
              type="button"
              onClick={() => onToggleExpand(node.id)}
              className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--border-color)] bg-[var(--bg-panel)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
            >
              {isExpanded ? (
                <>
                  <FoldVertical className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  <span>{t('Fold branch', 'Recoger rama', 'Свернуть ветвь')}</span>
                </>
              ) : (
                <>
                  <UnfoldVertical className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                  <span>{t('Open branch', 'Abrir rama', 'Раскрыть ветвь')}</span>
                </>
              )}
            </button>
          )}

          {canFocusSubtree && (
            <button
              type="button"
              onClick={() => onFocusSubtree(node)}
              className="flex h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[var(--accent-secondary)]/45 bg-[var(--accent-secondary)]/10 px-3 text-xs font-medium text-[var(--accent-secondary)] transition-colors hover:bg-[var(--accent-secondary)] hover:text-white"
            >
              <Focus className="h-3.5 w-3.5" />
              <span>{t('Focus this subtree', 'Enfocar este subárbol', 'Фокус на поддереве')}</span>
            </button>
          )}

          <div className={onPlayLineage && lineagePath.length >= 2 ? 'grid grid-cols-2 gap-2' : ''}>
            {onPlayLineage && lineagePath.length >= 2 && (
              <button
                type="button"
                onClick={onPlayLineage}
                className={`flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-2 text-xs font-medium transition-colors ${
                  isAnimatingLineage
                    ? 'border-[var(--accent-secondary)] bg-[var(--accent-secondary)] text-white'
                    : 'border-[var(--accent-secondary)]/45 bg-[var(--accent-secondary)]/8 text-[var(--accent-secondary)] hover:bg-[var(--accent-secondary)] hover:text-white'
                }`}
              >
                {isAnimatingLineage ? (
                  <>
                    <Square className="h-3 w-3 fill-current" />
                    <span>{t('Stop', 'Detener', 'Стоп')}</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>{t('Replay', 'Recorrer', 'Повтор')}</span>
                  </>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => onStartCompare(node)}
              className="flex h-9 w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[var(--accent-lineage)]/40 bg-[var(--accent-lineage)]/8 px-2 text-xs font-medium text-[var(--accent-lineage)] transition-colors hover:bg-[var(--accent-lineage)] hover:text-white"
            >
              <GitCompareArrows className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                {onPlayLineage && lineagePath.length >= 2
                  ? t('Compare', 'Comparar', 'Сравнить')
                  : t('Compare kinship', 'Comparar parentesco', 'Сравнить родство')}
              </span>
            </button>
          </div>

          <div className={node.wd ? 'grid grid-cols-[1fr_auto] gap-2' : ''}>
            <a
              href={`https://glottolog.org/resource/languoid/id/${encodeURIComponent(node.id)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border border-transparent bg-[var(--text-primary)] px-3 text-xs font-medium text-[var(--bg-canvas)] transition-opacity hover:opacity-90"
            >
              <span className="truncate">
                {node.wd
                  ? 'Glottolog.org'
                  : t('View entry on Glottolog.org', 'Ver ficha en Glottolog.org', 'Открыть на Glottolog.org')}
              </span>
              <ExternalLink className="h-3.5 w-3.5 shrink-0" />
            </a>
            {node.wd && (
              <a
                href={`https://www.wikidata.org/wiki/${encodeURIComponent(node.wd)}`}
                target="_blank"
                rel="noopener noreferrer"
                title={`Wikidata ${node.wd}`}
                className="flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-panel)] px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
              >
                <span>Wikidata</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              </a>
            )}
          </div>
        </div>
      </aside>
    </>
  );
}
