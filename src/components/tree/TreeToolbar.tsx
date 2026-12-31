import { useEffect, useRef, useState } from 'react';
import {
  AlignRight,
  ChevronDown,
  ChevronRight,
  CircleDot,
  CornerDownRight,
  Crosshair,
  Download,
  Droplets,
  FoldVertical,
  GitBranch,
  GitFork,
  Globe2,
  Image as ImageIcon,
  Link2,
  Maximize2,
  Network,
  Orbit,
  Play,
  Share2,
  SlidersHorizontal,
  Square,
  Tag,
  UnfoldVertical,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { pluralRu, useLang, type UiLang } from '../../lib/i18n';
import {
  AES_META,
  CLADE_PALETTE,
  LEVEL_COLORS,
  MACROAREA_META,
  MACROAREA_ORDER,
} from '../../lib/theme';
import type {
  AesLevel,
  BranchStyle,
  CladogramLayoutMode,
  ColorMode,
  RadialLayoutMode,
} from '../../types/glottolog';

export type Camera3DPreset = 'gallery' | 'canopy' | 'understory';
export type Label3DDensity = 'smart' | 'dense' | 'off';

export interface TreeToolbarProps {
  mode: 'tree3d' | 'organic' | 'cladogram' | 'radial';
  visibleNodeCount: number;
  visibleLanguageCount: number;
  totalFamilyLanguages: number;
  showDialects: boolean;
  showSpecial?: boolean;
  onToggleDialects?: () => void;
  onToggleSpecial?: () => void;
  colorMode: ColorMode;
  onColorModeChange: (mode: ColorMode) => void;
  branchStyle?: BranchStyle;
  onBranchStyleChange?: (style: BranchStyle) => void;
  cladogramLayout?: CladogramLayoutMode;
  onCladogramLayoutChange?: (layout: CladogramLayoutMode) => void;
  radialLayout?: RadialLayoutMode;
  onRadialLayoutChange?: (layout: RadialLayoutMode) => void;
  proportionalBranches: boolean;
  onToggleProportionalBranches: () => void;
  hasSelection: boolean;
  canExpandMore: boolean;
  canCollapse: boolean;
  onZoomIn: () => void;
  onZoomOut: () => void;
  onFit: () => void;
  onFocusSelected: () => void;
  onExpandOneLevel: () => void;
  onExpandAll: () => void;
  onCollapseAll: () => void;
  onCopyShareLink?: () => void;
  onExportSvg?: () => void;
  onExportPng?: () => void;
  onExportNewick?: () => void;
  mapOpen?: boolean;
  onToggleMap?: () => void;
  onPlayLineage?: () => void;
  isAnimatingLineage?: boolean;
  // 3D-specific instrument controls
  cameraPreset?: Camera3DPreset;
  onCameraPreset?: (preset: Camera3DPreset) => void;
  autoOrbit?: boolean;
  onToggleAutoOrbit?: () => void;
  labelDensity?: Label3DDensity;
  onCycleLabelDensity?: () => void;
  showSapFlow?: boolean;
  onToggleSapFlow?: () => void;
  isDark: boolean;
}

const COLOR_MODE_OPTIONS: {
  id: ColorMode;
  label: Record<UiLang, string>;
  mobileLabel?: Record<UiLang, string>;
  title: Record<UiLang, string>;
}[] = [
  {
    id: 'branch',
    label: { en: 'Branches', es: 'Ramas', ru: 'Ветви' },
    title: {
      en: 'Color each branch and subfamily with its own hue',
      es: 'Colorear cada rama y subfamilia con su propio color',
      ru: 'Раскрасить каждую ветвь и подсемью своим цветом',
    },
  },
  {
    id: 'level',
    label: { en: 'Level', es: 'Nivel', ru: 'Уровень' },
    title: {
      en: 'Color by taxonomic level',
      es: 'Colorear por nivel taxonómico',
      ru: 'Раскрасить по таксономическому уровню',
    },
  },
  {
    id: 'macroarea',
    label: { en: 'Region', es: 'Región', ru: 'Регион' },
    title: {
      en: 'Color by geographic macroarea',
      es: 'Colorear por macro-área geográfica',
      ru: 'Раскрасить по географическому макрорегиону',
    },
  },
  {
    id: 'aes',
    label: { en: 'Vitality', es: 'Vitalidad', ru: 'Статус' },
    title: {
      en: 'Color by AES language vitality',
      es: 'Colorear por vitalidad lingüística AES',
      ru: 'Раскрасить по шкале сохранности языков AES',
    },
  },
];

const CAMERA_PRESETS: { id: Camera3DPreset; label: Record<UiLang, string> }[] = [
  { id: 'gallery', label: { en: 'Gallery', es: 'Galería', ru: 'Обзор' } },
  { id: 'canopy', label: { en: 'Canopy', es: 'Copa', ru: 'Крона' } },
  { id: 'understory', label: { en: 'Roots', es: 'Raíces', ru: 'Корни' } },
];

export function TreeToolbar({
  mode,
  visibleNodeCount,
  visibleLanguageCount,
  totalFamilyLanguages,
  showDialects,
  showSpecial = false,
  onToggleDialects,
  onToggleSpecial,
  colorMode,
  onColorModeChange,
  branchStyle = 'curved',
  onBranchStyleChange,
  cladogramLayout = 'cluster',
  onCladogramLayoutChange,
  radialLayout = 'cluster',
  onRadialLayoutChange,
  proportionalBranches,
  onToggleProportionalBranches,
  hasSelection,
  canExpandMore,
  canCollapse,
  onZoomIn,
  onZoomOut,
  onFit,
  onFocusSelected,
  onExpandOneLevel,
  onExpandAll,
  onCollapseAll,
  onCopyShareLink,
  onExportSvg,
  onExportPng,
  onExportNewick,
  mapOpen = false,
  onToggleMap,
  onPlayLineage,
  isAnimatingLineage = false,
  cameraPreset = 'gallery',
  onCameraPreset,
  autoOrbit = false,
  onToggleAutoOrbit,
  labelDensity = 'smart',
  onCycleLabelDensity,
  showSapFlow = true,
  onToggleSapFlow,
  isDark,
}: TreeToolbarProps) {
  const { lang, t, formatNumber } = useLang();
  const [legendOpen, setLegendOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const toolbarContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!legendOpen && !exportOpen && !optionsOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setLegendOpen(false);
        setExportOpen(false);
        setOptionsOpen(false);
      }
    };
    const onPointerDown = (event: MouseEvent) => {
      if (
        toolbarContainerRef.current &&
        !toolbarContainerRef.current.contains(event.target as Node)
      ) {
        setLegendOpen(false);
        setExportOpen(false);
        setOptionsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('mousedown', onPointerDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('mousedown', onPointerDown);
    };
  }, [legendOpen, exportOpen, optionsOpen]);

  const levelPalette = isDark ? LEVEL_COLORS.dark : LEVEL_COLORS.light;
  const cladePalette = isDark ? CLADE_PALETTE.dark : CLADE_PALETTE.light;
  const activeLegendDot =
    colorMode === 'branch'
      ? cladePalette[0]
      : colorMode === 'level'
        ? levelPalette.l
        : colorMode === 'macroarea'
          ? isDark
            ? MACROAREA_META.Eurasia.dark
            : MACROAREA_META.Eurasia.light
          : isDark
            ? AES_META[1].dark
            : AES_META[1].light;

  const hasCustomOptions =
    colorMode !== 'branch' ||
    !proportionalBranches ||
    (mode === 'cladogram' && (branchStyle !== 'curved' || cladogramLayout !== 'cluster')) ||
    (mode !== 'cladogram' && radialLayout !== 'cluster');

  const isEvenLayout =
    mode === 'cladogram' ? cladogramLayout === 'cluster' : radialLayout === 'cluster';
  const scaleNoteText = isEvenLayout
    ? t(
        'Shows kinship (Glottolog 5.4), not age or complexity',
        'Muestra parentesco (Glottolog 5.4), no antigüedad ni evolución',
        'Показывает родство (Glottolog 5.4), а не возраст или сложность',
      )
    : t(
        'Branch length = classification levels in Glottolog, not age',
        'Largo = pasos de clasificación en Glottolog, no antigüedad',
        'Длина ветви = уровни классификации в Glottolog, не возраст',
      );

  const counterText = (() => {
    const nodeWord =
      lang === 'ru'
        ? pluralRu(visibleNodeCount, 'узел', 'узла', 'узлов')
        : lang === 'es'
          ? visibleNodeCount === 1
            ? 'nodo'
            : 'nodos'
          : visibleNodeCount === 1
            ? 'node'
            : 'nodes';
    const base = `${formatNumber(visibleNodeCount)} ${nodeWord}`;
    if (totalFamilyLanguages <= 0) return base;
    const langWord =
      lang === 'ru'
        ? pluralRu(totalFamilyLanguages, 'язык', 'языка', 'языков')
        : lang === 'es'
          ? totalFamilyLanguages === 1
            ? 'lengua'
            : 'lenguas'
          : totalFamilyLanguages === 1
            ? 'language'
            : 'languages';
    if (visibleLanguageCount > 0 && visibleLanguageCount < totalFamilyLanguages) {
      return `${base} · ${formatNumber(visibleLanguageCount)}/${formatNumber(totalFamilyLanguages)} ${langWord}`;
    }
    return `${base} · ${formatNumber(totalFamilyLanguages)} ${langWord}`;
  })();

  const labelDensityText =
    labelDensity === 'dense'
      ? t('All', 'Todas', 'Все')
      : labelDensity === 'off'
        ? t('Off', 'No', 'Выкл')
        : t('Smart', 'Auto', 'Авто');

  const renderSwatch = (id: ColorMode) => {
    if (id === 'branch') {
      return (
        <span className="flex items-center -space-x-1" aria-hidden="true">
          <span className="h-2 w-2 rounded-full ring-1 ring-[var(--bg-panel)]" style={{ backgroundColor: cladePalette[0] }} />
          <span className="h-2 w-2 rounded-full ring-1 ring-[var(--bg-panel)]" style={{ backgroundColor: cladePalette[1] }} />
          <span className="h-2 w-2 rounded-full ring-1 ring-[var(--bg-panel)]" style={{ backgroundColor: cladePalette[2] }} />
        </span>
      );
    }
    if (id === 'level') {
      return (
        <span className="flex items-center -space-x-0.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full ring-1 ring-[var(--bg-panel)]" style={{ backgroundColor: levelPalette.f }} />
          <span className="h-2 w-2 rounded-full ring-1 ring-[var(--bg-panel)]" style={{ backgroundColor: levelPalette.l }} />
        </span>
      );
    }
    if (id === 'macroarea') {
      return (
        <span className="flex items-center -space-x-0.5" aria-hidden="true">
          <span className="h-2 w-2 rounded-full ring-1 ring-[var(--bg-panel)]" style={{ backgroundColor: isDark ? MACROAREA_META.Africa.dark : MACROAREA_META.Africa.light }} />
          <span className="h-2 w-2 rounded-full ring-1 ring-[var(--bg-panel)]" style={{ backgroundColor: isDark ? MACROAREA_META.Papunesia.dark : MACROAREA_META.Papunesia.light }} />
        </span>
      );
    }
    return (
      <span className="flex items-center -space-x-0.5" aria-hidden="true">
        <span className="h-2 w-2 rounded-full ring-1 ring-[var(--bg-panel)]" style={{ backgroundColor: isDark ? AES_META[1].dark : AES_META[1].light }} />
        <span className="h-2 w-2 rounded-full ring-1 ring-[var(--bg-panel)]" style={{ backgroundColor: isDark ? AES_META[4].dark : AES_META[4].light }} />
      </span>
    );
  };

  // The 3D view keeps everyday controls in the bar and the rest in the options panel
  const is3D = mode === 'tree3d';
  const colorTextClass = !is3D
    ? 'hidden xl:inline'
    : lang === 'ru'
      ? 'hidden 2xl:inline'
      : 'hidden min-[1440px]:inline';
  const wideTextClass = is3D ? 'hidden xl:inline' : 'hidden lg:inline';

  const iconButtonClass =
    'inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-secondary)] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[var(--text-secondary)]';

  const textButtonClass =
    'inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2 text-xs font-medium whitespace-nowrap text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-secondary)] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:bg-transparent disabled:hover:text-[var(--text-secondary)]';

  const hasExportActions = Boolean(
    onCopyShareLink || onExportPng || onExportSvg || onExportNewick,
  );

  const renderLegendItems = () => (
    <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-[var(--text-primary)]">
      {colorMode === 'branch' && (
        <span className="inline-flex items-center gap-1.5">
          <span className="flex items-center -space-x-1" aria-hidden="true">
            {cladePalette.slice(0, 4).map((hex) => (
              <span
                key={hex}
                className="h-2.5 w-2.5 rounded-full ring-1 ring-[var(--bg-panel)]"
                style={{ backgroundColor: hex }}
              />
            ))}
          </span>
          <span>
            {t(
              'Each pigment marks a major branch or subfamily',
              'Cada pigmento identifica una gran rama o subfamilia',
              'Каждый оттенок обозначает крупную ветвь или подсемью',
            )}
          </span>
        </span>
      )}

      {colorMode === 'level' && (
        <>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: levelPalette.f }} />
            {t('Family / Subfamily', 'Familia / Subfamilia', 'Семья / Подсемья')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: levelPalette.l }} />
            {t('Language', 'Lengua', 'Язык')}
          </span>
          {showDialects && (
            <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
              <span
                className="h-2.5 w-2.5 rotate-45 border-[1.5px]"
                style={{ borderColor: levelPalette.d, backgroundColor: 'var(--bg-canvas)' }}
              />
              {t('Dialect', 'Dialecto', 'Диалект')}
            </span>
          )}
        </>
      )}

      {colorMode === 'macroarea' && (
        <>
          {MACROAREA_ORDER.map((key) => {
            const meta = MACROAREA_META[key];
            return (
              <span key={key} className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: isDark ? meta.dark : meta.light }} />
                {lang === 'ru' ? meta.labelRu : lang === 'en' ? meta.labelEn : meta.label}
              </span>
            );
          })}
          <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: levelPalette.unknown }} />
            {t('No data', 'Sin dato', 'Нет данных')}
          </span>
        </>
      )}

      {colorMode === 'aes' && (
        <>
          {([1, 2, 3, 4, 5, 6] as AesLevel[]).map((level) => {
            const meta = AES_META[level];
            return (
              <span
                key={level}
                className="inline-flex items-center gap-1.5"
                title={
                  lang === 'ru'
                    ? meta.descriptionRu
                    : lang === 'en'
                      ? meta.descriptionEn
                      : meta.description
                }
              >
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: isDark ? meta.dark : meta.light }} />
                {lang === 'ru' ? meta.labelRu : lang === 'en' ? meta.labelEn : meta.label}
              </span>
            );
          })}
          <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: levelPalette.unknown }} />
            {t('No data', 'Sin dato', 'Нет данных')}
          </span>
        </>
      )}

      <span className="hidden h-3.5 w-px bg-[var(--border-color)] sm:inline-block" aria-hidden="true" />
      <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
        <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: 'var(--accent-lineage)' }} />
        {t('Lineage / Branch A', 'Linaje / Rama A', 'Линия / Ветвь A')}
      </span>
      <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
        <span className="h-0.5 w-4 rounded-full" style={{ backgroundColor: 'var(--accent-secondary)' }} />
        {t('Branch B', 'Rama B', 'Ветвь B')}
      </span>
      <span className="inline-flex items-center gap-1.5 text-[var(--text-secondary)]">
        <span className="h-2.5 w-2.5 rounded-full border border-dashed border-[var(--text-muted)]" aria-hidden="true" />
        {t('Folded branch (+N inside)', 'Rama plegada (+N dentro)', 'Свёрнутая ветвь (+N внутри)')}
      </span>
    </div>
  );

  const renderExportMenuItems = (onDone: () => void) => (
    <div className="flex flex-col py-1">
      {onCopyShareLink && (
        <button
          type="button"
          onClick={() => {
            onCopyShareLink();
            onDone();
          }}
          className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-xs text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <Link2 className="h-3.5 w-3.5 shrink-0 text-[var(--accent-secondary)]" />
          <span>{t('Copy direct link', 'Copiar enlace directo', 'Скопировать прямую ссылку')}</span>
        </button>
      )}
      {onExportPng && (
        <button
          type="button"
          onClick={() => {
            onExportPng();
            onDone();
          }}
          className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-xs text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <ImageIcon className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
          <span>{t('Download PNG (HD)', 'Descargar PNG (HD)', 'Скачать PNG (HD)')}</span>
        </button>
      )}
      {onExportSvg && (
        <button
          type="button"
          onClick={() => {
            onExportSvg();
            onDone();
          }}
          className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-left text-xs text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <Download className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
          <span>{t('Download vector SVG', 'Descargar SVG vectorial', 'Скачать векторный SVG')}</span>
        </button>
      )}
      {onExportNewick && (
        <button
          type="button"
          onClick={() => {
            onExportNewick();
            onDone();
          }}
          className="flex cursor-pointer items-center gap-2.5 border-t border-[var(--border-color)]/70 px-3 py-2 text-left text-xs text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
        >
          <Share2 className="h-3.5 w-3.5 shrink-0 text-[var(--text-secondary)]" />
          <span>{t('Download Newick (.nwk)', 'Descargar Newick (.nwk)', 'Скачать Newick (.nwk)')}</span>
        </button>
      )}
    </div>
  );

  return (
    <div
      ref={toolbarContainerRef}
      className="pointer-events-none absolute inset-x-2 bottom-1.5 z-[35] flex flex-col items-center gap-1 sm:inset-x-4 sm:bottom-2 sm:gap-1.5"
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      {/* Desktop Legend popover */}
      {legendOpen && (
        <div
          role="region"
          aria-label={t('Color legend', 'Leyenda de colores', 'Цветовая легенда')}
          className="instrument-console pointer-events-auto hidden max-w-[min(92vw,760px)] rounded-xl px-3.5 py-2.5 backdrop-blur-md md:block"
        >
          <div className="mb-2 flex items-center justify-between gap-4">
            <span className="font-mono-code text-[10px] font-medium tracking-[0.08em] text-[var(--text-secondary)] uppercase">
              {colorMode === 'branch' && t('Branch pigments', 'Pigmentos de ramas', 'Оттенки ветвей')}
              {colorMode === 'level' && t('Taxonomic level', 'Nivel taxonómico', 'Таксономический уровень')}
              {colorMode === 'macroarea' && t('Geographic macroarea', 'Macro-área geográfica', 'Географический макрорегион')}
              {colorMode === 'aes' &&
                t(
                  'Language vitality (AES scale)',
                  'Vitalidad lingüística (escala AES)',
                  'Сохранность языков (шкала AES)',
                )}
            </span>
            <button
              type="button"
              onClick={() => setLegendOpen(false)}
              className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              aria-label={t('Close legend', 'Cerrar leyenda', 'Закрыть легенду')}
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          {renderLegendItems()}
        </div>
      )}

      {/* Export popover */}
      {exportOpen && hasExportActions && (
        <div
          role="menu"
          aria-label={t('Export and share options', 'Opciones de exportación y enlace', 'Экспорт и ссылка')}
          className="instrument-console pointer-events-auto w-56 overflow-hidden rounded-xl backdrop-blur-md md:mr-2 md:self-end"
        >
          <div className="flex items-center justify-between border-b border-[var(--border-color)] px-3 py-2">
            <span className="font-mono-code text-[10px] font-medium tracking-[0.08em] text-[var(--text-muted)] uppercase">
              {t('Share & export', 'Compartir y exportar', 'Поделиться и экспорт')}
            </span>
            <button
              type="button"
              onClick={() => setExportOpen(false)}
              className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
              aria-label={t('Close export menu', 'Cerrar menú exportar', 'Закрыть меню экспорта')}
            >
              <X className="h-3 w-3" />
            </button>
          </div>
          {renderExportMenuItems(() => setExportOpen(false))}
        </div>
      )}

      {/* Options sheet (< md, and every width in 3D) */}
      {optionsOpen && (
        <div
          role="region"
          aria-label={t('View options', 'Opciones de visualización', 'Настройки отображения')}
          className={`instrument-console pointer-events-auto max-h-[68vh] w-[min(94vw,400px)] space-y-3 overflow-y-auto rounded-xl p-3.5 backdrop-blur-md ${
            is3D ? 'md:w-[340px] md:self-end' : 'md:hidden'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="font-mono-code text-[10.5px] font-medium tracking-[0.08em] text-[var(--text-secondary)] uppercase">
              {t('View options', 'Opciones de vista', 'Настройки вида')}
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono-code text-[10px] text-[var(--text-muted)] tabular-nums">
                {counterText}
              </span>
              <button
                type="button"
                onClick={() => setOptionsOpen(false)}
                className="inline-flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[var(--text-muted)] hover:bg-[var(--bg-subtle)]"
                aria-label={t('Close options', 'Cerrar opciones', 'Закрыть настройки')}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* 3D Camera Presets & Instruments */}
          {mode === 'tree3d' && onCameraPreset && (
            <div className="space-y-2 border-b border-[var(--border-color)]/70 pb-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-[var(--text-secondary)]">
                  {t('Angle', 'Ángulo', 'Ракурс')}
                </span>
                <div className="flex items-center gap-1">
                  {CAMERA_PRESETS.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onCameraPreset(p.id)}
                      className={`h-7 cursor-pointer rounded border px-2 text-[11px] font-medium ${
                        cameraPreset === p.id
                          ? 'border-[var(--accent-lineage)] bg-[var(--accent-lineage)]/12 text-[var(--accent-lineage)]'
                          : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {p.label[lang]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {onToggleAutoOrbit && (
                  <button
                    type="button"
                    aria-pressed={autoOrbit}
                    onClick={onToggleAutoOrbit}
                    className={`inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded border text-[11px] font-medium ${
                      autoOrbit
                        ? 'border-[var(--accent-secondary)] bg-[var(--accent-secondary)]/12 text-[var(--accent-secondary)]'
                        : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Orbit className="h-3 w-3" />
                    <span>{t('Orbit', 'Órbita', 'Орбита')}</span>
                  </button>
                )}
                {onCycleLabelDensity && (
                  <button
                    type="button"
                    onClick={onCycleLabelDensity}
                    className="inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded border border-[var(--border-color)] text-[11px] font-medium text-[var(--text-secondary)]"
                  >
                    <Tag className="h-3 w-3" />
                    <span>{labelDensityText}</span>
                  </button>
                )}
                {onToggleSapFlow && (
                  <button
                    type="button"
                    aria-pressed={showSapFlow}
                    onClick={onToggleSapFlow}
                    className={`inline-flex h-7 cursor-pointer items-center justify-center gap-1 rounded border text-[11px] font-medium ${
                      showSapFlow
                        ? 'border-[#1F7A5A] bg-[#1F7A5A]/12 text-[#1F7A5A] dark:text-[#4CD4A0]'
                        : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                    }`}
                  >
                    <Droplets className="h-3 w-3" />
                    <span>{t('Sap', 'Savia', 'Поток')}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          {mode === 'cladogram' && (
            <div className="space-y-2">
              {onBranchStyleChange && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[var(--text-secondary)]">
                    {t('Branches', 'Ramas', 'Ветви')}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onBranchStyleChange('curved')}
                      className={`h-7 cursor-pointer rounded border px-2.5 text-xs font-medium ${
                        branchStyle === 'curved'
                          ? 'border-[var(--accent-lineage)] bg-[var(--accent-lineage)]/10 text-[var(--text-primary)]'
                          : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {t('Curved', 'Curvas', 'Изогнутые')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onBranchStyleChange('orthogonal')}
                      className={`h-7 cursor-pointer rounded border px-2.5 text-xs font-medium ${
                        branchStyle === 'orthogonal'
                          ? 'border-[var(--accent-lineage)] bg-[var(--accent-lineage)]/10 text-[var(--text-primary)]'
                          : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {t('Orthogonal', 'Ortogonal', 'Прямые')}
                    </button>
                  </div>
                </div>
              )}

              {onCladogramLayoutChange && (
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs text-[var(--text-secondary)]">
                    {t('Leaves', 'Hojas', 'Листья')}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onCladogramLayoutChange('cluster')}
                      title={t(
                        'Align all branch tips on the same edge',
                        'Alinear todas las puntas en el mismo borde',
                        'Выровнять все концы ветвей по одному краю',
                      )}
                      className={`h-7 cursor-pointer rounded border px-2.5 text-xs font-medium ${
                        cladogramLayout === 'cluster'
                          ? 'border-[var(--accent-lineage)] bg-[var(--accent-lineage)]/10 text-[var(--text-primary)]'
                          : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {t('Aligned', 'Alineadas', 'В ряд')}
                    </button>
                    <button
                      type="button"
                      onClick={() => onCladogramLayoutChange('tree')}
                      title={t(
                        'Place nodes by Glottolog classification level',
                        'Ubicar nodos según su nivel de clasificación en Glottolog',
                        'Разместить узлы по уровню классификации в Glottolog',
                      )}
                      className={`h-7 cursor-pointer rounded border px-2.5 text-xs font-medium ${
                        cladogramLayout === 'tree'
                          ? 'border-[var(--accent-lineage)] bg-[var(--accent-lineage)]/10 text-[var(--text-primary)]'
                          : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {t('By levels', 'Por niveles', 'По уровням')}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {(mode === 'radial' || mode === 'organic' || mode === 'tree3d') && onRadialLayoutChange && (
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-[var(--text-secondary)]">
                {t('Crown shape', 'Forma de copa', 'Форма кроны')}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onRadialLayoutChange('cluster')}
                  title={t(
                    'All tips end on the same horizon (kinship, not age)',
                    'Todas las puntas llegan al mismo borde (parentesco, no antigüedad)',
                    'Все концы ветвей на одном уровне (родство, не возраст)',
                  )}
                  className={`h-7 cursor-pointer rounded border px-2.5 text-xs font-medium ${
                    radialLayout === 'cluster'
                      ? 'border-[var(--accent-lineage)] bg-[var(--accent-lineage)]/10 text-[var(--text-primary)]'
                      : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                  }`}
                >
                  {mode === 'radial'
                    ? t('Ring', 'Anillo', 'Кольцо')
                    : t('Even canopy', 'Copa pareja', 'Ровная крона')}
                </button>
                <button
                  type="button"
                  onClick={() => onRadialLayoutChange('tree')}
                  title={t(
                    'Branch length reflects Glottolog classification levels, not age',
                    'El largo refleja niveles de clasificación en Glottolog, no antigüedad',
                    'Длина ветви отражает уровни классификации в Glottolog, не возраст',
                  )}
                  className={`h-7 cursor-pointer rounded border px-2.5 text-xs font-medium ${
                    radialLayout === 'tree'
                      ? 'border-[var(--accent-lineage)] bg-[var(--accent-lineage)]/10 text-[var(--text-primary)]'
                      : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                  }`}
                >
                  {t('By levels', 'Por niveles', 'По уровням')}
                </button>
              </div>
            </div>
          )}

          {/* Pigment Swatch Color Mode */}
          <div className="space-y-1.5 md:hidden">
            <span className="text-xs text-[var(--text-secondary)]">
              {t('Pigment', 'Pigmento', 'Палитра')}
            </span>
            <div className="grid grid-cols-2 gap-1.5">
              {COLOR_MODE_OPTIONS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onColorModeChange(option.id)}
                  className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded border px-2 text-xs font-medium ${
                    colorMode === option.id
                      ? 'border-[var(--text-primary)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                      : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                  }`}
                >
                  {renderSwatch(option.id)}
                  <span>{option.label[lang]}</span>
                </button>
              ))}
            </div>
          </div>

          {(onToggleDialects || onToggleSpecial) && (
            <div className="grid grid-cols-2 gap-2 border-t border-[var(--border-color)]/70 pt-2.5">
              {onToggleDialects && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={showDialects}
                  onClick={onToggleDialects}
                  className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded border px-2 text-xs font-medium transition-colors ${
                    showDialects
                      ? 'border-[var(--accent-secondary)]/55 bg-[var(--accent-secondary)]/12 text-[var(--text-primary)]'
                      : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      showDialects ? 'bg-[var(--accent-secondary)]' : 'border border-[var(--text-muted)]'
                    }`}
                  />
                  <span>{t('Dialects', 'Dialectos', 'Диалекты')}</span>
                </button>
              )}
              {onToggleSpecial && (
                <button
                  type="button"
                  role="switch"
                  aria-checked={showSpecial}
                  onClick={onToggleSpecial}
                  className={`inline-flex h-8 cursor-pointer items-center justify-center gap-1.5 rounded border px-2 text-xs font-medium transition-colors ${
                    showSpecial
                      ? 'border-[var(--accent-lineage)]/55 bg-[var(--accent-lineage)]/12 text-[var(--text-primary)]'
                      : 'border-[var(--border-color)] text-[var(--text-secondary)]'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      showSpecial ? 'bg-[var(--accent-lineage)]' : 'border border-[var(--text-muted)]'
                    }`}
                  />
                  <span>{t('Special', 'Especiales', 'Особые')}</span>
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-2 border-t border-[var(--border-color)]/70 pt-2.5">
            <button
              type="button"
              role="switch"
              aria-checked={proportionalBranches}
              onClick={onToggleProportionalBranches}
              className={`inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded border px-2 text-xs font-medium transition-colors ${
                proportionalBranches
                  ? 'border-[var(--accent-secondary)]/50 bg-[var(--accent-secondary)]/10 text-[var(--text-primary)]'
                  : 'border-[var(--border-color)] text-[var(--text-secondary)]'
              }`}
            >
              <GitFork className="h-3.5 w-3.5" />
              <span>{t('Proportional width', 'Grosor proporcional', 'Пропорц. толщина')}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onExpandAll();
                setOptionsOpen(false);
              }}
              disabled={!canExpandMore}
              className="md:hidden inline-flex h-8 cursor-pointer items-center justify-center gap-1 rounded border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2.5 text-xs font-medium text-[var(--text-primary)] disabled:opacity-40"
            >
              <UnfoldVertical className="h-3.5 w-3.5" />
              <span>{t('All', 'Todo', 'Все')}</span>
            </button>
          </div>

          <div className="border-t border-[var(--border-color)]/70 pt-2.5 md:hidden">
            {renderLegendItems()}
          </div>
        </div>
      )}

      {/* Mobile compact single-row dock (< md) */}
      <div
        role="toolbar"
        aria-label={t('Quick tree controls', 'Controles rápidos del árbol', 'Быстрые команды дерева')}
        className="instrument-console pointer-events-auto flex h-11 max-w-full items-center gap-0.5 rounded-xl px-1.5 backdrop-blur-md md:hidden"
      >
        <button type="button" onClick={onZoomIn} className={iconButtonClass} aria-label={t('Zoom in', 'Acercar', 'Приблизить')}>
          <ZoomIn className="h-4 w-4" />
        </button>
        <button type="button" onClick={onZoomOut} className={iconButtonClass} aria-label={t('Zoom out', 'Alejar', 'Отдалить')}>
          <ZoomOut className="h-4 w-4" />
        </button>
        <button type="button" onClick={onFit} className={iconButtonClass} aria-label={t('Fit to view', 'Ajustar a vista', 'Вписать в экран')}>
          <Maximize2 className="h-4 w-4" />
        </button>

        <span className="mx-0.5 h-5 w-px bg-[var(--border-color)]" aria-hidden="true" />

        <button
          type="button"
          onClick={onExpandOneLevel}
          disabled={!canExpandMore}
          className="inline-flex h-7 cursor-pointer items-center gap-0.5 rounded px-1.5 text-xs font-medium whitespace-nowrap text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] disabled:opacity-35"
          aria-label={t('Expand one level', 'Expandir un nivel', 'Раскрыть уровень')}
        >
          <ChevronRight className="h-3.5 w-3.5" />
          <span>+1</span>
        </button>
        <button
          type="button"
          onClick={onCollapseAll}
          disabled={!canCollapse}
          className={iconButtonClass}
          aria-label={t('Fold branches', 'Recoger ramas', 'Свернуть ветви')}
          title={t('Fold open branches', 'Recoger ramas abiertas', 'Свернуть открытые ветви')}
        >
          <FoldVertical className="h-4 w-4" />
        </button>

        {onPlayLineage && (
          <button
            type="button"
            onClick={onPlayLineage}
            className={`${iconButtonClass} ${
              isAnimatingLineage ? 'bg-[var(--accent-lineage)]/15 text-[var(--accent-lineage)]' : ''
            }`}
            aria-label={
              isAnimatingLineage
                ? t('Stop replay', 'Detener recorrido', 'Остановить повтор')
                : t('Replay lineage', 'Recorrer linaje', 'Повторить путь')
            }
          >
            {isAnimatingLineage ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Play className="h-3.5 w-3.5" />
            )}
          </button>
        )}

        {onToggleMap && (
          <button
            type="button"
            onClick={() => {
              setOptionsOpen(false);
              setExportOpen(false);
              onToggleMap();
            }}
            aria-pressed={mapOpen}
            className={`${iconButtonClass} ${
              mapOpen ? 'bg-[var(--accent-secondary)]/15 text-[var(--accent-secondary)]' : ''
            }`}
            aria-label={t('Toggle world map', 'Mostrar u ocultar mapa mundial', 'Показать или скрыть карту')}
          >
            <Globe2 className="h-4 w-4" />
          </button>
        )}

        <span className="mx-0.5 h-5 w-px bg-[var(--border-color)]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            setExportOpen(false);
            setOptionsOpen((prev) => !prev);
          }}
          aria-expanded={optionsOpen}
          className={`relative inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2 text-xs font-medium transition-colors ${
            optionsOpen
              ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
          }`}
          aria-label={t('View options', 'Opciones de visualización', 'Настройки отображения')}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          <span className="hidden min-[390px]:inline">{t('Dial', 'Ajuste', 'Вид')}</span>
          {hasCustomOptions && (
            <span
              className="absolute top-0.5 right-0.5 h-1.5 w-1.5 rounded-full bg-[var(--accent-lineage)]"
              aria-hidden="true"
            />
          )}
        </button>

        {hasExportActions && (
          <button
            type="button"
            onClick={() => {
              setOptionsOpen(false);
              setExportOpen((prev) => !prev);
            }}
            aria-expanded={exportOpen}
            className={`${iconButtonClass} ${exportOpen ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]' : ''}`}
            aria-label={t('Share & export', 'Compartir y exportar', 'Поделиться и экспорт')}
          >
            <Download className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Desktop Cartographic Instrument Console (>= md) */}
      <div
        role="toolbar"
        aria-label={t('Phylogenetic tree controls', 'Controles del árbol filogenético', 'Управление филогенетическим деревом')}
        className="instrument-console pointer-events-auto hidden max-w-full flex-wrap items-center justify-center gap-x-1.5 gap-y-1 rounded-xl px-2.5 py-1.5 backdrop-blur-md md:flex"
      >
        {/* Camera Zoom & Fit */}
        <div className="flex items-center gap-0.5" role="group" aria-label={t('Zoom & camera', 'Zoom y cámara', 'Масштаб и камера')}>
          <button type="button" onClick={onZoomIn} className={iconButtonClass} aria-label={t('Zoom in', 'Acercar', 'Приблизить')} title={t('Zoom in', 'Acercar', 'Приблизить')}>
            <ZoomIn className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={onZoomOut} className={iconButtonClass} aria-label={t('Zoom out', 'Alejar', 'Отдалить')} title={t('Zoom out', 'Alejar', 'Отдалить')}>
            <ZoomOut className="h-3.5 w-3.5" />
          </button>
          <button type="button" onClick={onFit} className={iconButtonClass} aria-label={t('Fit to view', 'Ajustar a vista', 'Вписать в экран')} title={t('Fit to view', 'Ajustar a vista', 'Вписать в экран')}>
            <Maximize2 className="h-3.5 w-3.5" />
          </button>
          {!is3D && (
            <button
              type="button"
              onClick={onFocusSelected}
              disabled={!hasSelection}
              className={iconButtonClass}
              aria-label={t('Center on selected', 'Centrar en seleccionado', 'Центрировать на выбранном')}
              title={
                hasSelection
                  ? t('Center on selected node', 'Centrar en nodo seleccionado', 'Центрировать на выбранном узле')
                  : t('Select a node to center', 'Selecciona un nodo para centrar', 'Выберите узел для центрирования')
              }
            >
              <Crosshair className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <span className="h-4 w-px bg-[var(--border-color)]" aria-hidden="true" />

        {/* Branch expansion */}
        <div className="flex items-center gap-0.5" role="group" aria-label={t('Branch expansion', 'Expansión de ramas', 'Раскрытие ветвей')}>
          <button
            type="button"
            onClick={onExpandOneLevel}
            disabled={!canExpandMore}
            className={textButtonClass}
            title={t('Open one more level', 'Abrir un nivel más', 'Раскрыть ещё один уровень')}
            aria-label={t('Open one more level', 'Abrir un nivel más', 'Раскрыть ещё один уровень')}
          >
            <ChevronRight className="h-3.5 w-3.5" />
            <span className={is3D ? 'lg:max-xl:hidden' : undefined}>
              {is3D ? t('Open more', 'Abrir más', 'Раскрыть') : '+1'}
            </span>
          </button>
          <button
            type="button"
            onClick={onExpandAll}
            disabled={!canExpandMore}
            className={textButtonClass}
            title={t('Open all visible branches', 'Abrir todas las ramas visibles', 'Раскрыть все видимые ветви')}
          >
            <UnfoldVertical className="h-3.5 w-3.5" />
            <span className={wideTextClass}>{is3D ? t('Open all', 'Abrir todo', 'Все ветви') : t('All', 'Todo', 'Все')}</span>
          </button>
          <button
            type="button"
            onClick={onCollapseAll}
            disabled={!canCollapse}
            className={textButtonClass}
            title={t('Fold open branches', 'Recoger ramas abiertas', 'Свернуть открытые ветви')}
          >
            <FoldVertical className="h-3.5 w-3.5" />
            <span className={wideTextClass}>{t('Fold', 'Recoger', 'Свернуть')}</span>
          </button>
        </div>

        {(onPlayLineage || onToggleMap) && (
          <>
            <span className="h-4 w-px bg-[var(--border-color)]" aria-hidden="true" />
            <div className="flex items-center gap-0.5">
              {onPlayLineage && (
                <button
                  type="button"
                  onClick={onPlayLineage}
                  title={
                    isAnimatingLineage
                      ? t('Stop replay', 'Detener recorrido', 'Остановить повтор')
                      : t('Watch the lineage grow step by step', 'Ver crecer el linaje paso a paso', 'Показать рост ветви шаг за шагом')
                  }
                  className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    isAnimatingLineage
                      ? 'bg-[var(--accent-lineage)]/15 text-[var(--accent-lineage)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {isAnimatingLineage ? (
                    <Square className="h-3 w-3 fill-current" />
                  ) : (
                    <Play className="h-3.5 w-3.5" />
                  )}
                  <span className={wideTextClass}>
                    {isAnimatingLineage ? t('Stop', 'Detener', 'Стоп') : t('Replay', 'Recorrer', 'Повтор')}
                  </span>
                </button>
              )}
              {onToggleMap && (
                <button
                  type="button"
                  onClick={onToggleMap}
                  aria-pressed={mapOpen}
                  title={t('Toggle world map', 'Mostrar u ocultar mapa mundial', 'Показать или скрыть карту')}
                  className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded border px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                    mapOpen
                      ? 'border-[var(--accent-secondary)]/45 bg-[var(--accent-secondary)]/12 text-[var(--accent-secondary)]'
                      : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Globe2 className="h-3.5 w-3.5" />
                  <span className={wideTextClass}>{t('Map', 'Mapa', 'Карта')}</span>
                </button>
              )}
            </div>
          </>
        )}

        <span className="h-4 w-px bg-[var(--border-color)]" aria-hidden="true" />

        {/* Contextual geometry */}
        {mode === 'cladogram' && onBranchStyleChange && (
          <div className="flex items-center gap-0.5" role="group" aria-label={t('Branch style', 'Estilo de ramas', 'Стиль ветвей')}>
            <button
              type="button"
              onClick={() => onBranchStyleChange('curved')}
              aria-pressed={branchStyle === 'curved'}
              className={`relative inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                branchStyle === 'curved'
                  ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/70'
              }`}
            >
              <GitBranch className="h-3 w-3" />
              <span>{t('Curved', 'Curvas', 'Изогнутые')}</span>
              {branchStyle === 'curved' && (
                <span className="absolute inset-x-1.5 bottom-0 h-[1.5px] rounded-full bg-[var(--accent-lineage)]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onBranchStyleChange('orthogonal')}
              aria-pressed={branchStyle === 'orthogonal'}
              className={`relative inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                branchStyle === 'orthogonal'
                  ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/70'
              }`}
            >
              <CornerDownRight className="h-3 w-3" />
              <span>{t('Orthogonal', 'Ortogonal', 'Прямые')}</span>
              {branchStyle === 'orthogonal' && (
                <span className="absolute inset-x-1.5 bottom-0 h-[1.5px] rounded-full bg-[var(--accent-lineage)]" />
              )}
            </button>
          </div>
        )}

        {mode === 'cladogram' && onCladogramLayoutChange && (
          <button
            type="button"
            onClick={() => onCladogramLayoutChange(cladogramLayout === 'cluster' ? 'tree' : 'cluster')}
            aria-pressed={cladogramLayout === 'cluster'}
            title={
              cladogramLayout === 'cluster'
                ? t(
                    'All tips aligned on the same edge (click for classification levels)',
                    'Todas las puntas alineadas en el mismo borde (pulsa para ver por niveles)',
                    'Все концы ветвей на одном краю (нажмите для просмотра по уровням)',
                  )
                : t(
                    'Laid out by classification levels (click to align all tips)',
                    'Distribuido por niveles de clasificación (pulsa para alinear puntas)',
                    'По уровням классификации (нажмите, чтобы выровнять ветви)',
                  )
            }
            className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded border px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
              cladogramLayout === 'cluster'
                ? 'border-[var(--accent-secondary)]/50 bg-[var(--accent-secondary)]/10 text-[var(--text-primary)]'
                : 'border-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
          >
            <AlignRight className="h-3.5 w-3.5" />
            <span className="hidden xl:inline">
              {cladogramLayout === 'cluster'
                ? t('Aligned', 'Alineadas', 'В ряд')
                : t('Levels', 'Niveles', 'Уровни')}
            </span>
          </button>
        )}

        {(mode === 'radial' || mode === 'organic') && onRadialLayoutChange && (
          <div className="flex items-center gap-0.5" role="group" aria-label={t('Canopy layout', 'Distribución de la copa', 'Форма кроны')}>
            <button
              type="button"
              onClick={() => onRadialLayoutChange('cluster')}
              aria-pressed={radialLayout === 'cluster'}
              title={t(
                'All tips end on the same horizon (kinship, not age)',
                'Todas las puntas llegan al mismo borde (parentesco, no antigüedad)',
                'Все концы ветвей на одном уровне (родство, не возраст)',
              )}
              className={`relative inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                radialLayout === 'cluster'
                  ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/70'
              }`}
            >
              <CircleDot className="h-3 w-3" />
              <span>
                {mode === 'organic'
                  ? t('Even', 'Pareja', 'Ровная')
                  : t('Ring', 'Anillo', 'Кольцо')}
              </span>
              {radialLayout === 'cluster' && (
                <span className="absolute inset-x-1.5 bottom-0 h-[1.5px] rounded-full bg-[var(--accent-lineage)]" />
              )}
            </button>
            <button
              type="button"
              onClick={() => onRadialLayoutChange('tree')}
              aria-pressed={radialLayout === 'tree'}
              title={t(
                'Branch length reflects Glottolog classification levels, not age',
                'El largo refleja niveles de clasificación en Glottolog, no antigüedad',
                'Длина ветви отражает уровни классификации в Glottolog, не возраст',
              )}
              className={`relative inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                radialLayout === 'tree'
                  ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/70'
              }`}
            >
              <Network className="h-3 w-3" />
              <span>{t('Levels', 'Niveles', 'Уровни')}</span>
              {radialLayout === 'tree' && (
                <span className="absolute inset-x-1.5 bottom-0 h-[1.5px] rounded-full bg-[var(--accent-lineage)]" />
              )}
            </button>
          </div>
        )}

        {!is3D && (
          <button
            type="button"
            onClick={onToggleProportionalBranches}
            aria-pressed={proportionalBranches}
            title={t('Branch width proportional to language count', 'Grosor de ramas proporcional al número de lenguas', 'Толщина ветвей пропорциональна числу языков')}
            className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded border transition-colors ${
              proportionalBranches
                ? 'border-[var(--accent-secondary)]/45 bg-[var(--accent-secondary)]/10 text-[var(--accent-secondary)]'
                : 'border-transparent text-[var(--text-muted)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
            aria-label={t('Proportional branch width', 'Grosor proporcional de ramas', 'Пропорциональная толщина ветвей')}
          >
            <GitFork className="h-3.5 w-3.5" />
          </button>
        )}

        {/* Tactile Pigment Swatch Color Selector */}
        <div className="flex items-center gap-0.5" role="group" aria-label={t('Color pigment', 'Pigmento', 'Палитра')}>
          {COLOR_MODE_OPTIONS.map((option) => {
            const active = colorMode === option.id;
            return (
              <button
                key={option.id}
                type="button"
                onClick={() => onColorModeChange(option.id)}
                aria-pressed={active}
                title={option.title[lang]}
                className={`relative inline-flex h-7 cursor-pointer items-center gap-1.5 rounded px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]/70 hover:text-[var(--text-primary)]'
                }`}
              >
                {renderSwatch(option.id)}
                <span className={colorTextClass}>{option.label[lang]}</span>
                {active && (
                  <span className="absolute inset-x-1.5 bottom-0 h-[1.5px] rounded-full bg-[var(--text-primary)]/70" />
                )}
              </button>
            );
          })}
        </div>

        <span className="h-4 w-px bg-[var(--border-color)]" aria-hidden="true" />

        <button
          type="button"
          onClick={() => {
            setExportOpen(false);
            setOptionsOpen(false);
            setLegendOpen((open) => !open);
          }}
          aria-expanded={legendOpen}
          title={t('Color legend', 'Leyenda de colores', 'Цветовая легенда')}
          className={`inline-flex h-7 cursor-pointer items-center gap-1 rounded px-2 text-[11px] font-medium whitespace-nowrap transition-colors ${
            legendOpen
              ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
              : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
          }`}
        >
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: activeLegendDot }} />
          <ChevronDown className={`h-3 w-3 transition-transform ${legendOpen ? 'rotate-180' : ''}`} />
        </button>

        {is3D && (
          <button
            type="button"
            onClick={() => {
              setLegendOpen(false);
              setExportOpen(false);
              setOptionsOpen((open) => !open);
            }}
            aria-expanded={optionsOpen}
            className={`${textButtonClass} ${
              optionsOpen ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]' : ''
            }`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" />
            <span>{t('Options', 'Opciones', 'Настройки')}</span>
          </button>
        )}

        {hasExportActions && (
          <button
            type="button"
            onClick={() => {
              setLegendOpen(false);
              setOptionsOpen(false);
              setExportOpen((open) => !open);
            }}
            aria-expanded={exportOpen}
            title={t('Copy link or export tree', 'Copiar enlace o exportar árbol', 'Скопировать ссылку или экспортировать дерево')}
            className={`inline-flex h-7 w-7 cursor-pointer items-center justify-center rounded transition-colors ${
              exportOpen
                ? 'bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
            }`}
            aria-label={t('Export tree', 'Exportar árbol', 'Экспорт дерева')}
          >
            <Download className="h-3.5 w-3.5" />
          </button>
        )}

        {!is3D && (
          <span
            className="font-mono-code px-1 text-[10px] font-medium whitespace-nowrap text-[var(--text-muted)] tabular-nums"
            aria-live="polite"
          >
            {counterText}
          </span>
        )}
      </div>
      <p className="pointer-events-none max-w-[92vw] px-2 text-center text-[10px] leading-tight text-[var(--text-muted)]/90 select-none sm:text-[10.5px]">
        {scaleNoteText}
      </p>
    </div>
  );
}
