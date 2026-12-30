import { useEffect, useState, type CSSProperties, type RefObject } from 'react';
import { useLang, type UiLang } from '../../lib/i18n';
import { ScriptSealTile, type AtlasScriptId } from '../icons/AtlasIcons';
import type { PanoramaJourney } from '../PanoramaView';

export interface ScriptTileSpec {
  id: AtlasScriptId;
  tag: string;
  familyId: string;
  nodeId?: string;
  accentColor: string;
  label: Record<UiLang, string>;
  rot: string;
  delay: string;
  desktopClass: string;
  sizePx: number;
}

export const HERO_SCRIPT_TILES: ScriptTileSpec[] = [
  {
    id: 'latin',
    tag: 'es',
    familyId: 'indo1319',
    nodeId: 'stan1288',
    accentColor: '#ec7c60',
    label: {
      en: 'Spanish · Indo-European (3D)',
      es: 'Español · Indoeuropea (3D)',
      ru: 'Испанский · Индоевропейские (3D)',
    },
    rot: '-12deg',
    delay: '60ms',
    desktopClass: 'left-[calc(50%-6px)] top-4 xl:left-[calc(50%+16px)]',
    sizePx: 64,
  },
  {
    id: 'cyrillic',
    tag: 'ru',
    familyId: 'indo1319',
    nodeId: 'russ1263',
    accentColor: '#6eb4f7',
    label: {
      en: 'Russian · Slavic branch (3D)',
      es: 'Ruso · Rama eslava (3D)',
      ru: 'Русский · Славянская ветвь (3D)',
    },
    rot: '11deg',
    delay: '120ms',
    desktopClass: 'right-[1.8%] top-4 xl:right-[3%]',
    sizePx: 70,
  },
  {
    id: 'hanzi',
    tag: 'sino',
    familyId: 'sino1245',
    accentColor: '#53c995',
    label: {
      en: 'Sino-Tibetan family (3D)',
      es: 'Familia Sino-Tibetana (3D)',
      ru: 'Сино-тибетская семья (3D)',
    },
    rot: '14deg',
    delay: '170ms',
    desktopClass: 'left-[44%] top-[238px] xl:left-[46%]',
    sizePx: 54,
  },
  {
    id: 'arabic',
    tag: 'afro',
    familyId: 'afro1255',
    accentColor: '#e8b85c',
    label: {
      en: 'Afro-Asiatic family (3D)',
      es: 'Familia Afroasiática (3D)',
      ru: 'Афразийская семья (3D)',
    },
    rot: '-9deg',
    delay: '220ms',
    desktopClass: 'right-[1%] top-[148px] xl:right-[2%]',
    sizePx: 58,
  },
  {
    id: 'kana',
    tag: 'japo',
    familyId: 'japo1237',
    accentColor: '#b88ee8',
    label: {
      en: 'Japonic family (3D)',
      es: 'Familia Japónica (3D)',
      ru: 'Японская семья (3D)',
    },
    rot: '12deg',
    delay: '260ms',
    desktopClass: 'right-[1.8%] bottom-[214px] xl:right-[2.5%]',
    sizePx: 58,
  },
  {
    id: 'oceanic',
    tag: 'aust',
    familyId: 'aust1307',
    accentColor: '#52c7cf',
    label: {
      en: 'Austronesian family (3D)',
      es: 'Familia Austronesia (3D)',
      ru: 'Австронезийская семья (3D)',
    },
    rot: '-10deg',
    delay: '300ms',
    desktopClass: 'left-[44.5%] bottom-[228px] xl:left-[46.5%]',
    sizePx: 54,
  },
];

interface FloatingScriptTilesProps {
  heroRef: RefObject<HTMLElement | null>;
  landingRef: RefObject<HTMLElement | null>;
  scopeRef: RefObject<HTMLDivElement | null>;
  onSelectTile: (journey: PanoramaJourney) => void;
}

export function FloatingScriptTiles({
  heroRef,
  landingRef,
  scopeRef,
  onSelectTile,
}: FloatingScriptTilesProps) {
  const { lang, t } = useLang();
  const [physicsActive, setPhysicsActive] = useState(false);

  useEffect(() => {
    const heroEl = heroRef.current;
    const landingEl = landingRef.current;
    const scopeEl = scopeRef.current;
    if (!heroEl || !landingEl || !scopeEl) return;
    if (typeof window === 'undefined') return;
    if (window.innerWidth < 1024) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let cancelled = false;
    let dispose: (() => void) | undefined;

    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          await Promise.all([
            document.fonts?.ready ?? Promise.resolve(),
            new Promise((r) => window.requestAnimationFrame(() => r(undefined))),
          ]);
          const { startScriptTilePhysics } = await import('../../lib/scriptTilePhysics');
          if (cancelled || !heroRef.current || !landingRef.current || !scopeRef.current) return;
          dispose = startScriptTilePhysics({
            heroEl: heroRef.current,
            landingEl: landingRef.current,
            scopeEl: scopeRef.current,
            onTileClick: (id) => {
              const spec = HERO_SCRIPT_TILES.find((item) => item.id === id);
              if (!spec) return;
              onSelectTile({
                familyId: spec.familyId,
                nodeId: spec.nodeId,
                view: 'tree3d',
              });
            },
          });
          setPhysicsActive(true);
        } catch {
          // Graceful fallback: keep static clickable hero script seals
        }
      })();
    }, 520);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      dispose?.();
      setPhysicsActive(false);
    };
  }, [heroRef, landingRef, scopeRef, onSelectTile]);

  return (
    <>
      {/* Desktop floating script seal anchors around the interactive hero world tree */}
      <div className="pointer-events-none absolute inset-0 z-20 hidden lg:block">
        {HERO_SCRIPT_TILES.map((spec) => (
          <button
            key={spec.id}
            type="button"
            data-script-id={spec.id}
            onClick={() =>
              onSelectTile({
                familyId: spec.familyId,
                nodeId: spec.nodeId,
                view: 'tree3d',
              })
            }
            aria-label={spec.label[lang]}
            title={spec.label[lang]}
            className={`atlas-float-mark pointer-events-auto absolute cursor-pointer transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#e8b85c] ${spec.desktopClass}`}
            style={
              {
                width: `${spec.sizePx}px`,
                height: `${spec.sizePx}px`,
                '--rot': spec.rot,
                '--d': spec.delay,
                rotate: spec.rot,
              } as CSSProperties
            }
          >
            <span className="atlas-float-card atlas-mark-in block h-full w-full">
              <ScriptSealTile scriptId={spec.id} accentColor={spec.accentColor} tag={spec.tag} />
            </span>
          </button>
        ))}

        {physicsActive && (
          <p className="font-mono-code pointer-events-none absolute right-6 bottom-3 hidden text-[10px] tracking-[0.06em] text-[var(--text-muted)]/75 uppercase xl:block dark:text-white/40">
            {t(
              'Drag seals or scroll to drop',
              'Arrastra los sellos o baja para soltar',
              'Тяните печати или прокрутите вниз',
            )}
          </p>
        )}
      </div>
    </>
  );
}

/** Compact mobile/tablet clickable row of the 6 world script seals. */
export function MobileScriptSealsRow({
  onSelectTile,
}: {
  onSelectTile: (journey: PanoramaJourney) => void;
}) {
  const { lang } = useLang();
  return (
    <div className="mt-6 flex items-center gap-2.5 overflow-x-auto pb-1 lg:hidden">
      {HERO_SCRIPT_TILES.map((spec) => (
        <button
          key={spec.id}
          type="button"
          onClick={() =>
            onSelectTile({
              familyId: spec.familyId,
              nodeId: spec.nodeId,
              view: 'tree3d',
            })
          }
          aria-label={spec.label[lang]}
          title={spec.label[lang]}
          className="h-12 w-12 shrink-0 cursor-pointer transition-transform active:scale-95"
          style={{ rotate: spec.rot }}
        >
          <ScriptSealTile scriptId={spec.id} accentColor={spec.accentColor} tag={spec.tag} />
        </button>
      ))}
    </div>
  );
}
