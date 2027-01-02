import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useLang, type UiLang } from '../../lib/i18n';
import type { RootSummary } from '../../types/glottolog';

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

/** Two lines for narrow screens, where the label is written bigger */
const splitLabel = (label: string) =>
  label.length > 11 && label.includes('-') ? label.split(/(?<=-)/) : [label];

// 8 generously spaced global language families floating above the braided trunk (viewBox 0 0 540 440)
export const HERO_CANOPIES: HeroCanopySpec[] = [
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
    label: { en: 'Sino-Tibetan', es: 'Sino-tibetana', ru: 'Сино-тибетские' },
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
    label: { en: 'Otomanguean', es: 'Otomangue', ru: 'Ото-мангские' },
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

export const HERO_ISOLATES: HeroIsolateSpec[] = [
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

interface HeroTreeProps {
  rootsById: Map<string, RootSummary>;
  activeId: string;
  hoveredId: string | null;
  isDark: boolean;
  onHover: (id: string | null) => void;
  onOpen: (id: string) => void;
}

const NARROW = '(max-width: 639px)';

/** The world tree of the cover: it grows when the page opens and leans towards the pointer. */
export function HeroTree({ rootsById, activeId, hoveredId, isDark, onHover, onOpen }: HeroTreeProps) {
  const { lang, t, formatNumber } = useLang();
  const svgRef = useRef<SVGSVGElement>(null);
  const [narrow, setNarrow] = useState(() => window.matchMedia?.(NARROW).matches ?? false);

  useEffect(() => {
    const query = window.matchMedia?.(NARROW);
    if (!query) return;
    const onChange = () => setNarrow(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  // Each crown follows the pointer by its own amount, which gives the drawing depth
  useEffect(() => {
    const svg = svgRef.current;
    const area = svg?.closest('section');
    if (!svg || !area) return;
    if (!window.matchMedia?.('(hover: hover) and (prefers-reduced-motion: no-preference)').matches) return;
    let frame = 0;
    let goal = [0, 0];
    let now = [0, 0];
    const step = () => {
      now = now.map((value, i) => value + (goal[i] - value) * 0.08);
      svg.style.setProperty('--mx', now[0].toFixed(4));
      svg.style.setProperty('--my', now[1].toFixed(4));
      const moving = now.some((value, i) => Math.abs(goal[i] - value) > 0.002);
      frame = moving ? requestAnimationFrame(step) : 0;
    };
    const aim = (x: number, y: number) => {
      goal = [x, y];
      if (!frame) frame = requestAnimationFrame(step);
    };
    const onMove = (event: PointerEvent) => {
      const rect = svg.getBoundingClientRect();
      const reach = (value: number) => Math.max(-1, Math.min(1, value));
      aim(
        reach((event.clientX - rect.left - rect.width / 2) / rect.width),
        reach((event.clientY - rect.top - rect.height / 2) / rect.height),
      );
    };
    const onLeave = () => aim(0, 0);
    area.addEventListener('pointermove', onMove);
    area.addEventListener('pointerleave', onLeave);
    return () => {
      cancelAnimationFrame(frame);
      area.removeEventListener('pointermove', onMove);
      area.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  /** Higher branches sprout later and sway more */
  const growth = (height: number, depth: number) =>
    ({ '--grow': `${Math.round(height)}ms`, '--depth': `${depth}px` }) as CSSProperties;
  const crownDelay = (cy: number) => 420 + (400 - cy) * 2.1;

  return (
    <svg
      ref={svgRef}
      viewBox={narrow ? '10 14 520 420' : '0 0 540 440'}
      className="mx-auto block h-auto w-full max-w-[560px] touch-manipulation overflow-visible select-none max-sm:-mx-3 max-sm:w-[calc(100%+1.5rem)]"
      role="group"
      aria-label={t(
        'Interactive tree of eight major language families and three isolates',
        'Árbol interactivo de ocho grandes familias y tres lenguas aisladas',
        'Интерактивное древо восьми крупнейших семей и трёх языков-изолятов',
      )}
      onMouseLeave={() => onHover(null)}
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
          const isActive = activeId === iso.id;
          const isDimmed = hoveredId !== null && !isActive;
          return (
            <g
              key={`iso-stem-${iso.id}`}
              className={isDimmed ? 'hero-branch-dim' : 'hero-branch-active'}
            >
              <path
                className="hero-fade-in"
                style={growth(700, 0)}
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
      <g aria-hidden="true" pointerEvents="none" className="hero-trunk">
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
          const isActive = activeId === c.id;
          const isDimmed = hoveredId !== null && !isActive;
          return (
            <g
              key={`branch-${c.id}`}
              className={isDimmed ? 'hero-branch-dim' : 'hero-branch-active'}
            >
              <path
                d={c.branchPath}
                pathLength={1}
                className="hero-grow-line"
                style={growth(260 + (330 - c.cy), 0)}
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
          const isActive = activeId === c.id;
          const isDimmed = hoveredId !== null && !isActive;
          const label = c.label[lang];
          const lines = narrow ? splitLabel(label) : [label];
          const rx = c.rx * (narrow ? 1.22 : 1);
          const ry = c.ry * (narrow ? 1.22 : 1);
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
                onHover(c.id);
              }}
              onFocus={() => {
                onHover(c.id);
              }}
              onClick={() => onOpen(c.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpen(c.id);
                }
              }}
            >
              <g className="hero-drift" style={growth(0, 5 + (330 - c.cy) * 0.03)}>
                <g className="hero-crown" style={growth(crownDelay(c.cy), 0)}>
                  {/* Subtle active halo */}
                  <ellipse
                    cx={c.cx}
                    cy={c.cy}
                    rx={rx + (isActive ? 10 : 5)}
                    ry={ry + (isActive ? 9 : 4)}
                    fill={c.color}
                    fillOpacity={isActive ? 0.2 : 0.09}
                  />
                  {/* Layered botanical petals */}
                  <ellipse
                    cx={c.cx - rx * 0.36}
                    cy={c.cy + ry * 0.14}
                    rx={rx * 0.62}
                    ry={ry * 0.72}
                    fill={c.color}
                    fillOpacity={0.34}
                  />
                  <ellipse
                    cx={c.cx + rx * 0.36}
                    cy={c.cy + ry * 0.14}
                    rx={rx * 0.62}
                    ry={ry * 0.72}
                    fill={c.color}
                    fillOpacity={0.34}
                  />
                  {/* Main canopy plate */}
                  <ellipse
                    cx={c.cx}
                    cy={c.cy}
                    rx={rx}
                    ry={ry}
                    fill={c.color}
                    fillOpacity={isActive ? 0.96 : 0.88}
                    stroke={isActive ? (isDark ? '#fff9ee' : '#1c1b18') : (isDark ? '#12191d' : '#f6f1e6')}
                    strokeWidth={isActive ? 2.1 : 1.3}
                  />
                  <text
                    textAnchor="middle"
                    fontSize={narrow ? 13.5 : label.length >= 14 ? 9.6 : 10.2}
                    fontWeight={700}
                    fill="#0e1418"
                    pointerEvents="none"
                  >
                    {lines.map((line, i) => (
                      <tspan
                        key={line}
                        x={c.cx}
                        y={narrow ? c.cy + 4.5 + (i - (lines.length - 1) / 2) * 15 : c.cy - 2.5}
                      >
                        {line}
                      </tspan>
                    ))}
                  </text>
                  {root && !narrow && (
                    <text
                      x={c.cx}
                      y={c.cy + 11.5}
                      textAnchor="middle"
                      fontSize={9.6}
                      fontWeight={600}
                      fill="#0e1418"
                      fillOpacity={0.78}
                      pointerEvents="none"
                    >
                      {formatNumber(root.languageCount)}
                    </text>
                  )}
                </g>
              </g>
            </g>
          );
        })}
      </g>

      {/* 3 Interactive Isolate Shoots Near Roots */}
      <g>
        {HERO_ISOLATES.map((iso) => {
          const isActive = activeId === iso.id;
          const isDimmed = hoveredId !== null && !isActive;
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
                onHover(iso.id);
              }}
              onFocus={() => {
                onHover(iso.id);
              }}
              onClick={() => onOpen(iso.id)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpen(iso.id);
                }
              }}
            >
              <g className="hero-crown" style={growth(1050, 0)}>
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
                  fontSize={narrow ? 13.5 : 10.4}
                  fontWeight={600}
                  fill={isDark ? (isActive ? '#f6f1e7' : '#d2ccc0') : (isActive ? '#1c1b18' : '#4a453c')}
                  pointerEvents="none"
                >
                  {label}
                </text>
              </g>
            </g>
          );
        })}
      </g>
    </svg>
  );
}
