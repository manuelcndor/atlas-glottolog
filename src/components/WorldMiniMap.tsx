import { useMemo, useState } from 'react';
import { Globe2, Minimize2, X } from 'lucide-react';
import { pluralRu, useLang } from '../lib/i18n';
import { getDisplayName, getShortName } from '../lib/names';
import type { GeoPoint } from '../lib/treeUtils';

interface WorldMiniMapProps {
  variant: 'embedded' | 'floating';
  familyPoints: GeoPoint[];
  selectedPoints: GeoPoint[];
  accentColor: string;
  isDark: boolean;
  title?: string;
  focusLabel?: string | null;
  onSelectNodeId?: (nodeId: string) => void;
  onClose?: () => void;
  className?: string;
}

// Continent and major island outlines projected directly into x = lon + 180, y = 90 - lat.
export const WORLD_LAND_PATHS: string[] = [
  // North America
  'M12,21 L22,19 L34,20 L48,21 L60,24 L74,23 L84,27 L92,31 L98,28 L106,30 L114,35 L118,40 L113,44 L110,48 L104,50 L100,53 L99,59 L98,64 L93,65 L88,63 L85,66 L83,70 L78,72 L75,71 L71,69 L68,66 L66,62 L63,60 L60,57 L57,54 L53,51 L48,47 L44,44 L38,40 L34,37 L28,33 L21,31 L16,30 L12,26 Z',
  // Central America bridge
  'M83,70 L88,71 L92,75 L96,79 L101,81 L103,83 L99,84 L94,81 L89,77 L85,73 Z',
  // Cuba & Hispaniola
  'M96,67 L104,68 L107,70 L102,71 L96,69 Z',
  'M108,71 L112,71 L111,73 L107,73 Z',
  // Greenland
  'M125,10 L138,9 L152,11 L160,15 L156,22 L148,27 L140,30 L133,27 L127,20 L123,14 Z',
  // Iceland
  'M157,24 L165,23 L167,26 L160,27 Z',
  // South America
  'M101,81 L107,79 L115,80 L124,84 L132,87 L140,92 L145,98 L144,104 L140,111 L135,117 L128,123 L122,128 L116,136 L112,143 L108,145 L106,139 L108,129 L109,119 L108,110 L104,102 L100,96 L98,89 Z',
  // Europe (Western, Central, Mediterranean, Scandinavia)
  'M170,53 L172,49 L177,46 L180,42 L183,39 L186,34 L191,27 L199,22 L208,20 L214,22 L214,27 L207,31 L202,34 L197,36 L195,41 L199,45 L204,48 L207,51 L203,54 L198,53 L195,50 L191,53 L187,51 L184,48 L179,50 L175,54 Z',
  // UK & Ireland
  'M173,37 L177,34 L179,38 L178,41 L173,41 Z',
  'M169,38 L172,38 L172,41 L169,41 Z',
  // Africa
  'M164,61 L171,56 L181,55 L192,56 L203,59 L212,60 L216,66 L221,74 L228,79 L232,80 L229,88 L223,95 L220,104 L216,113 L211,121 L203,125 L197,124 L194,117 L192,107 L190,99 L188,92 L182,88 L175,86 L168,85 L163,80 L161,73 L162,67 Z',
  // Madagascar
  'M224,105 L229,103 L230,111 L226,117 L223,115 Z',
  // Eurasia (Asia mainland including Arabia, India, SE Asia)
  'M208,20 L222,18 L244,17 L268,18 L292,19 L316,21 L336,23 L350,26 L354,31 L344,35 L335,38 L328,43 L321,47 L315,52 L310,55 L303,58 L302,65 L299,70 L294,75 L289,78 L286,84 L283,88 L279,86 L278,79 L276,73 L271,72 L267,74 L263,81 L258,83 L254,79 L251,71 L246,66 L239,65 L234,69 L229,74 L223,73 L218,67 L215,61 L209,57 L207,51 L211,47 L216,45 L218,39 L214,32 Z',
  // Sri Lanka
  'M260,84 L262,84 L262,87 L260,87 Z',
  // Taiwan
  'M300,66 L302,66 L302,69 L300,69 Z',
  // Japan
  'M314,50 L318,46 L321,49 L320,54 L315,57 L312,56 Z',
  // Philippines
  'M301,72 L305,71 L306,77 L303,82 L300,79 Z',
  // Sumatra
  'M276,86 L282,91 L287,96 L284,98 L279,93 L274,88 Z',
  // Java
  'M287,98 L296,99 L296,101 L287,100 Z',
  // Borneo
  'M291,86 L297,85 L300,90 L297,94 L291,93 Z',
  // Sulawesi
  'M300,88 L304,88 L305,94 L301,95 Z',
  // New Guinea
  'M312,92 L322,93 L329,97 L327,100 L319,98 L312,95 Z',
  // Australia
  'M296,112 L307,105 L318,103 L326,104 L331,111 L333,120 L330,127 L323,130 L314,126 L305,127 L298,125 L294,119 Z',
  // Tasmania
  'M326,133 L330,133 L329,137 L326,136 Z',
  // New Zealand
  'M351,126 L354,124 L355,129 L352,131 Z',
  'M347,132 L351,131 L350,137 L346,138 Z',
];

export function projectWorldPoint(lat: number, lon: number): { x: number; y: number } {
  const x = Math.max(2, Math.min(358, lon + 180));
  const y = Math.max(10, Math.min(150, 90 - lat));
  return { x, y };
}

export function WorldMiniMap({
  variant,
  familyPoints,
  selectedPoints,
  accentColor,
  isDark,
  title,
  focusLabel,
  onSelectNodeId,
  onClose,
  className = '',
}: WorldMiniMapProps) {
  const { lang, t, formatNumber } = useLang();
  const [collapsed, setCollapsed] = useState(false);
  const [hovered, setHovered] = useState<{ pt: GeoPoint; x: number; y: number } | null>(null);
  const resolvedTitle =
    title ?? t('World distribution', 'Distribución mundial', 'Распределение в мире');

  const selectedIds = useMemo(
    () => new Set(selectedPoints.map((pt) => pt.id)),
    [selectedPoints],
  );

  const backgroundPoints = useMemo(
    () => familyPoints.filter((pt) => !selectedIds.has(pt.id)),
    [familyPoints, selectedIds],
  );

  const beaconPoint = selectedPoints.length === 1 ? selectedPoints[0] : null;
  const beaconName = beaconPoint ? getShortName(beaconPoint.node, lang) : '';
  const beaconXY = beaconPoint ? projectWorldPoint(beaconPoint.lat, beaconPoint.lon) : null;

  const oceanFill = isDark ? 'rgba(18, 25, 34, 0.92)' : 'rgba(235, 230, 217, 0.6)';
  const landFill = isDark ? '#232c3b' : '#ddd4c1';
  const landStroke = isDark ? '#344156' : '#c6baa2';
  const graticuleStroke = isDark ? 'rgba(148, 163, 184, 0.12)' : 'rgba(112, 98, 76, 0.14)';

  const locationCountText =
    lang === 'ru'
      ? `${formatNumber(selectedPoints.length)} ${pluralRu(selectedPoints.length, 'локация', 'локации', 'локаций')}`
      : selectedPoints.length === 1
        ? t('1 location', '1 ubicación', '1 локация')
        : t(
            `${formatNumber(selectedPoints.length)} locations`,
            `${formatNumber(selectedPoints.length)} ubicaciones`,
            `${formatNumber(selectedPoints.length)} локаций`,
          );

  const familyRatioText =
    lang === 'ru'
      ? `${formatNumber(selectedPoints.length)} из ${formatNumber(familyPoints.length)} ${pluralRu(familyPoints.length, 'языка', 'языков', 'языков')}`
      : t(
          `${formatNumber(selectedPoints.length)} of ${formatNumber(familyPoints.length)} languages`,
          `${formatNumber(selectedPoints.length)} de ${formatNumber(familyPoints.length)} lenguas`,
          `${formatNumber(selectedPoints.length)} из ${formatNumber(familyPoints.length)} языков`,
        );

  const renderSvg = (interactive: boolean) => (
    <div className="relative overflow-hidden rounded-lg border border-[var(--border-color)]/80">
      <svg
        viewBox="0 8 360 144"
        className="block h-auto w-full select-none"
        role="img"
        aria-label={
          focusLabel
            ? t(
                `Approximate world location: ${focusLabel}`,
                `Ubicación aproximada en el mundo: ${focusLabel}`,
                `Примерное расположение в мире: ${focusLabel}`,
              )
            : t(
                'World map of language distribution',
                'Mapa mundial de distribución de lenguas',
                'Карта распространения языков мира',
              )
        }
        style={{ backgroundColor: oceanFill }}
        onMouseLeave={() => setHovered(null)}
      >
        {/* Subtle latitude / longitude graticule */}
        <g aria-hidden="true" stroke={graticuleStroke} strokeWidth={0.5} fill="none">
          <line x1={0} y1={90} x2={360} y2={90} strokeDasharray="3 3" />
          <line x1={0} y1={66.5} x2={360} y2={66.5} strokeDasharray="2 4" />
          <line x1={0} y1={113.5} x2={360} y2={113.5} strokeDasharray="2 4" />
          <line x1={180} y1={8} x2={180} y2={152} strokeDasharray="2 4" />
        </g>

        {/* Continents & islands */}
        <g aria-hidden="true">
          {WORLD_LAND_PATHS.map((d, idx) => (
            <path
              key={idx}
              d={d}
              fill={landFill}
              stroke={landStroke}
              strokeWidth={0.55}
              strokeLinejoin="round"
            />
          ))}
        </g>

        {/* Family background dots */}
        <g>
          {backgroundPoints.map((pt) => {
            const { x, y } = projectWorldPoint(pt.lat, pt.lon);
            return (
              <circle
                key={`bg-${pt.id}`}
                cx={x}
                cy={y}
                r={interactive ? 2.1 : 1.75}
                fill={isDark ? '#b6c2d2' : '#5e5648'}
                fillOpacity={0.34}
                className={onSelectNodeId ? 'cursor-pointer' : undefined}
                onMouseEnter={() => interactive && setHovered({ pt, x, y })}
                onClick={(e) => {
                  if (!onSelectNodeId) return;
                  e.stopPropagation();
                  onSelectNodeId(pt.id);
                }}
              />
            );
          })}
        </g>

        {/* Active clade glowing dots */}
        <g>
          {selectedPoints.map((pt) => {
            const { x, y } = projectWorldPoint(pt.lat, pt.lon);
            const isSingle = selectedPoints.length === 1;
            return (
              <g
                key={`sel-${pt.id}`}
                className={onSelectNodeId ? 'cursor-pointer' : undefined}
                onMouseEnter={() => interactive && setHovered({ pt, x, y })}
                onClick={(e) => {
                  if (!onSelectNodeId) return;
                  e.stopPropagation();
                  onSelectNodeId(pt.id);
                }}
              >
                <circle
                  cx={x}
                  cy={y}
                  r={isSingle ? 6.5 : 4.2}
                  fill={accentColor}
                  fillOpacity={isSingle ? 0.28 : 0.24}
                  pointerEvents="none"
                />
                <circle
                  cx={x}
                  cy={y}
                  r={isSingle ? 3.2 : 2.25}
                  fill={accentColor}
                  stroke={isDark ? '#0e1217' : '#ffffff'}
                  strokeWidth={0.8}
                />
              </g>
            );
          })}
        </g>

        {/* Pulsing beacon ring for single language focus */}
        {beaconXY && (
          <g transform={`translate(${beaconXY.x},${beaconXY.y})`} pointerEvents="none">
            <circle
              r={5.5}
              fill="none"
              stroke={accentColor}
              strokeWidth={1.3}
              className="map-beacon-ring"
            />
          </g>
        )}

        {/* Single-point callout label */}
        {beaconPoint && beaconXY && (
          <g pointerEvents="none">
            <text
              x={beaconXY.x > 265 ? beaconXY.x - 8 : beaconXY.x + 8}
              y={beaconXY.y < 24 ? beaconXY.y + 11 : beaconXY.y - 6}
              textAnchor={beaconXY.x > 265 ? 'end' : 'start'}
              fontSize={9.5}
              fontWeight={600}
              fill={isDark ? '#efece6' : '#1c1b18'}
              style={{
                paintOrder: 'stroke fill',
                stroke: isDark ? '#0e1217' : '#faf7f0',
                strokeWidth: '3px',
                strokeLinejoin: 'round',
              }}
            >
              {beaconName.length > 22 ? `${beaconName.slice(0, 21).trimEnd()}…` : beaconName}
            </text>
          </g>
        )}
      </svg>

      {hovered && (
        <div
          className="pointer-events-none absolute z-10 rounded-md border border-[var(--border-color)] bg-[var(--bg-panel)]/95 px-2 py-1 text-[10px] font-medium text-[var(--text-primary)] shadow-md backdrop-blur-sm"
          style={{
            left: hovered.x > 220 ? undefined : `${Math.min(72, (hovered.x / 360) * 100 + 3)}%`,
            right: hovered.x > 220 ? `${Math.min(72, ((360 - hovered.x) / 360) * 100 + 3)}%` : undefined,
            top: hovered.y > 95 ? undefined : `${Math.min(68, ((hovered.y - 8) / 144) * 100 + 4)}%`,
            bottom: hovered.y > 95 ? `${Math.min(68, ((152 - hovered.y) / 144) * 100 + 4)}%` : undefined,
          }}
        >
          {getDisplayName(hovered.pt.node, lang)}
        </div>
      )}
    </div>
  );

  if (variant === 'embedded') {
    return (
      <div className={`space-y-1.5 ${className}`}>
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-muted)]">
            <Globe2 className="h-3.5 w-3.5 shrink-0" />
            <span>{resolvedTitle}</span>
          </span>
          {selectedPoints.length > 0 && (
            <span className="font-mono-code text-[10px] text-[var(--text-muted)]">
              {locationCountText}
            </span>
          )}
        </div>
        {renderSvg(true)}
      </div>
    );
  }

  if (collapsed) {
    return (
      <button
        type="button"
        onClick={() => setCollapsed(false)}
        className={`pointer-events-auto inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-[var(--border-color)] px-3 text-xs font-medium text-[var(--text-primary)] shadow-lg backdrop-blur-md transition-colors hover:bg-[var(--bg-subtle)] ${className}`}
        style={{ backgroundColor: 'color-mix(in srgb, var(--bg-panel) 94%, transparent)' }}
      >
        <Globe2 className="h-3.5 w-3.5" style={{ color: accentColor }} />
        <span>{t('Map', 'Mapa', 'Карта')}</span>
        {selectedPoints.length > 0 && (
          <span className="font-mono-code text-[10px] text-[var(--text-muted)]">
            {selectedPoints.length}
          </span>
        )}
      </button>
    );
  }

  return (
    <div
      className={`pointer-events-auto w-[min(252px,86vw)] rounded-2xl border border-[var(--border-color)] p-2.5 shadow-xl backdrop-blur-md ${className}`}
      style={{ backgroundColor: 'color-mix(in srgb, var(--bg-panel) 95%, transparent)' }}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
    >
      <div className="mb-1.5 flex items-center justify-between gap-2 px-0.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className="h-2 w-2 shrink-0 rounded-full"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
          <span className="truncate text-[11px] font-semibold text-[var(--text-primary)]">
            {focusLabel || resolvedTitle}
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-0.5">
          {!onClose && (
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label={t('Minimize map', 'Minimizar mapa', 'Свернуть карту')}
              title={t('Minimize map', 'Minimizar mapa', 'Свернуть карту')}
              className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <Minimize2 className="h-3 w-3" />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t('Close map', 'Cerrar mapa', 'Закрыть карту')}
              className="inline-flex h-5 w-5 cursor-pointer items-center justify-center rounded text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {renderSvg(true)}

      <div className="mt-1.5 flex items-center justify-between px-0.5 text-[10px] text-[var(--text-muted)]">
        <span className="truncate">
          {selectedPoints.length === 1
            ? t(
                'Tap another dot to jump',
                'Pulsa otro punto para saltar',
                'Нажмите на другую точку',
              )
            : familyRatioText}
        </span>
        {selectedPoints.length > 0 && (
          <span className="font-mono-code shrink-0">Glottolog</span>
        )}
      </div>
    </div>
  );
}
