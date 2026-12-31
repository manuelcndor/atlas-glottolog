import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { fitLines } from '../../lib/fitLines';
import { useLang, type UiLang } from '../../lib/i18n';
import {
  Canopy3DIcon,
  LineageMergeIcon,
  ScriptGlyphSvg,
  type AtlasScriptId,
} from '../icons/AtlasIcons';
import type { PanoramaJourney } from '../PanoramaView';

interface RelayPreset {
  id: string;
  familyId: string;
  familyName: Record<UiLang, string>;
  familyStats: Record<UiLang, string>;
  nodeA: {
    id: string;
    label: Record<UiLang, string>;
    branch: Record<UiLang, string>;
    pathNote: Record<UiLang, string>;
    scriptId: AtlasScriptId;
    color: string;
  };
  nodeB: {
    id: string;
    label: Record<UiLang, string>;
    branch: Record<UiLang, string>;
    pathNote: Record<UiLang, string>;
    scriptId: AtlasScriptId;
    color: string;
  };
  mrca: {
    code: string;
    name: Record<UiLang, string>;
    note: Record<UiLang, string>;
  };
  resultSummary: Record<UiLang, string>;
}

const RELAY_PRESETS: RelayPreset[] = [
  {
    id: 'es-ru',
    familyId: 'indo1319',
    familyName: { en: 'Indo-European', es: 'Indoeuropea', ru: 'Индоевропейская' },
    familyStats: { en: '587 languages', es: '587 lenguas', ru: '587 языков' },
    nodeA: {
      id: 'stan1288',
      label: { en: 'Spanish', es: 'Español', ru: 'Испанский' },
      branch: { en: 'Italic · Romance', es: 'Itálica · Romance', ru: 'Италийская · Романская' },
      pathNote: {
        en: 'Latinic → Western Romance → Castilic',
        es: 'Latínico → Romance occidental → Castílico',
        ru: 'Латинская → Западнороманская → Кастильская',
      },
      scriptId: 'latin',
      color: '#ec7c60',
    },
    nodeB: {
      id: 'russ1263',
      label: { en: 'Russian', es: 'Ruso', ru: 'Русский' },
      branch: { en: 'Balto-Slavic · East Slavic', es: 'Baltoslava · Eslava oriental', ru: 'Балто-славянская · Восточнославянская' },
      pathNote: {
        en: 'Balto-Slavic → Slavic → East Slavic',
        es: 'Baltoslava → Eslava → Eslava oriental',
        ru: 'Балто-славянская → Славянская → Восточнославянская',
      },
      scriptId: 'cyrillic',
      color: '#6eb4f7',
    },
    mrca: {
      code: 'clas1257',
      name: {
        en: 'Classical Indo-European',
        es: 'Indoeuropeo clásico',
        ru: 'Классический индоевропейский',
      },
      note: {
        en: 'Shared ancestral node joining both branches',
        es: 'Nodo ancestral que une ambas ramas',
        ru: 'Общий предок обеих ветвей',
      },
    },
    resultSummary: {
      en: 'Both glowing paths and double gyroscope rings open directly inside the 3D Canopy.',
      es: 'Ambas ramas luminosas y el doble anillo giroscópico se abren directo en el Árbol 3D.',
      ru: 'Обе светящиеся ветви и двойные гироскопические кольца сразу откроются в 3D-древе.',
    },
  },
  {
    id: 'en-hi',
    familyId: 'indo1319',
    familyName: { en: 'Indo-European', es: 'Indoeuropea', ru: 'Индоевропейская' },
    familyStats: { en: '587 languages', es: '587 lenguas', ru: '587 языков' },
    nodeA: {
      id: 'stan1293',
      label: { en: 'English', es: 'Inglés', ru: 'Английский' },
      branch: { en: 'Germanic · West Germanic', es: 'Germánica · Occidental', ru: 'Германская · Западногерманская' },
      pathNote: {
        en: 'North Sea Germanic → Anglo-Frisian → Anglic',
        es: 'Germánica del Mar del Norte → Anglo-frisia',
        ru: 'Североморская → Англо-фризская → Английская',
      },
      scriptId: 'english',
      color: '#c98a12',
    },
    nodeB: {
      id: 'hind1269',
      label: { en: 'Hindi', es: 'Hindi', ru: 'Хинди' },
      branch: { en: 'Indo-Iranian · Indo-Aryan', es: 'Indoirania · Indoaria', ru: 'Индоиранская · Индоарийская' },
      pathNote: {
        en: 'Midlands Indo-Aryan → Hindustani',
        es: 'Indoaria central → Indostaní',
        ru: 'Центральноиндоарийская → Хиндустани',
      },
      scriptId: 'devanagari',
      color: '#53c995',
    },
    mrca: {
      code: 'clas1257',
      name: {
        en: 'Classical Indo-European',
        es: 'Indoeuropeo clásico',
        ru: 'Классический индоевропейский',
      },
      note: {
        en: 'One shared root uniting Europe and South Asia',
        es: 'Una sola raíz entre Europa y el sur de Asia',
        ru: 'Единый корень, связавший Европу и Южную Азию',
      },
    },
    resultSummary: {
      en: 'Inspect every intermediate subfamily from Germanic and Indo-Aryan up to their common root.',
      es: 'Explora cada subfamilia intermedia desde el germánico y el indoario hasta su raíz común.',
      ru: 'Изучите все промежуточные подсемьи от германских и индоарийских до общего корня.',
    },
  },
  {
    id: 'mg-haw',
    familyId: 'aust1307',
    familyName: { en: 'Austronesian', es: 'Austronesia', ru: 'Австронезийская' },
    familyStats: { en: '1,274 languages', es: '1 274 lenguas', ru: '1 274 языка' },
    nodeA: {
      id: 'plat1254',
      label: { en: 'Malagasy', es: 'Malgache', ru: 'Малагасийский' },
      branch: { en: 'Greater Barito · Madagascar', es: 'Barito mayor · Madagascar', ru: 'Большой Барито · Мадагаскар' },
      pathNote: {
        en: 'Southeast Barito → Malagasic',
        es: 'Barito sudoriental → Malgásico',
        ru: 'Юго-восточный Барито → Малагасийская',
      },
      scriptId: 'oceanic',
      color: '#52c7cf',
    },
    nodeB: {
      id: 'hawa1245',
      label: { en: 'Hawaiian', es: 'Hawaiano', ru: 'Гавайский' },
      branch: { en: 'Oceanic · Polynesian', es: 'Oceánica · Polinesia', ru: 'Океанийская · Полинезийская' },
      pathNote: {
        en: 'Central Pacific → East Polynesian',
        es: 'Pacífico central → Polinesio oriental',
        ru: 'Центральнотихоокеанская → Восточнополинезийская',
      },
      scriptId: 'oceanic',
      color: '#b88ee8',
    },
    mrca: {
      code: 'mala1545',
      name: {
        en: 'Malayo-Polynesian',
        es: 'Malayo-polinesio',
        ru: 'Малайско-полинезийский',
      },
      note: {
        en: 'Two oceans apart, linked by ancient seafaring',
        es: 'Separadas por dos océanos, unidas por la navegación',
        ru: 'Два океана между ними, но единая ветвь мореплавателей',
      },
    },
    resultSummary: {
      en: 'Follow the oceanic kinship spanning Madagascar to Hawaii across 1,274 Austronesian tongues.',
      es: 'Sigue el parentesco oceánico desde Madagascar hasta Hawái entre 1 274 lenguas austronesias.',
      ru: 'Проследите родство от Мадагаскара до Гавайев внутри 1 274 австронезийских языков.',
    },
  },
];

const HEADING_LINES: Record<UiLang, [string, string]> = {
  en: ['Trace two languages', 'back to one root'],
  es: ['Dos lenguas vivas,', 'una misma raíz'],
  ru: ['Два живых языка —', 'один общий корень'],
};

interface LineageRelaySectionProps {
  onStartJourney: (journey: PanoramaJourney) => void;
}

export function LineageRelaySection({ onStartJourney }: LineageRelaySectionProps) {
  const { lang, t } = useLang();
  const [presetId, setPresetId] = useState<string>(RELAY_PRESETS[0].id);
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);

  const preset = RELAY_PRESETS.find((p) => p.id === presetId) ?? RELAY_PRESETS[0];
  const headingLines = HEADING_LINES[lang];
  const fitRatio = fitLines(headingLines, HEADING_LINES.en, 0.7);

  useEffect(() => {
    const section = sectionRef.current;
    const stage = stageRef.current;
    if (!section || !stage) return;

    const timed = Array.from(section.querySelectorAll<HTMLElement>('[data-relay-from]'));
    const stacked = Array.from(section.querySelectorAll<HTMLElement>('[data-relay-stack]'));
    const pinsMq = window.matchMedia('(min-width: 1081px) and (min-height: 680px)');
    const stacksMq = window.matchMedia('(max-width: 1080px)');
    const reducedMq = window.matchMedia('(prefers-reduced-motion: reduce)');

    const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
    const setP = (el: HTMLElement, p: number) => el.style.setProperty('--p', p.toFixed(4));

    if (reducedMq.matches) {
      section.style.setProperty('--scrolled', '1');
      for (const el of timed) setP(el, 1);
      for (const el of stacked) setP(el, 1);
      return;
    }

    const draw = () => {
      if (stacksMq.matches) {
        const line = window.innerHeight * 0.78;
        for (const el of stacked) {
          const top = el.getBoundingClientRect().top;
          const span = el.classList.contains('atlas-relay-link') ? 54 : 84;
          setP(el, clamp01((line - top) / span));
        }
        return;
      }

      let scrolled = 1;
      if (pinsMq.matches) {
        const padTop = parseFloat(getComputedStyle(section).paddingTop) || 0;
        const rect = section.getBoundingClientRect();
        const heldAt = parseFloat(getComputedStyle(stage).top) || 0;
        const denom = Math.max(1, rect.height - padTop - stage.offsetHeight);
        scrolled = clamp01((heldAt - rect.top - padTop) / denom);
      }

      for (const el of timed) {
        const from = Number(el.dataset.relayFrom ?? 0);
        const to = Number(el.dataset.relayTo ?? 1);
        const progress = clamp01((scrolled - from) / Math.max(0.01, to - from));
        setP(el, 1 - (1 - progress) ** 3);
      }
      section.style.setProperty('--scrolled', scrolled.toFixed(4));
    };

    let rafId = 0;
    const queue = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        draw();
      });
    };

    window.addEventListener('scroll', queue, { passive: true });
    window.addEventListener('resize', queue);
    draw();

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', queue);
      window.removeEventListener('resize', queue);
    };
  }, [presetId]);

  const launchComparison = () => {
    onStartJourney({
      familyId: preset.familyId,
      nodeId: preset.nodeA.id,
      compareNodeId: preset.nodeB.id,
      view: 'tree3d',
    });
  };

  return (
    <section
      ref={sectionRef}
      className="atlas-relay border-b border-[var(--border-color)] bg-[var(--bg-canvas)]"
      style={{ '--p': 1, '--scrolled': 1 } as CSSProperties}
    >
      <div ref={stageRef} className="atlas-relay-stage mx-auto max-w-[1320px] px-4 sm:px-6 lg:px-8">
        {/* Staggered monumental title */}
        <div className="mb-8">
          <p className="font-mono-code mb-2 text-[11px] font-medium tracking-[0.14em] text-[var(--accent-lineage)] uppercase">
            {t('Scroll choreography · Live MRCA', 'Secuencia interactiva · Ancestro común', 'Сценарий по прокрутке · Общий предок')}
          </p>
          <h2
            className="font-serif-editorial font-medium tracking-[-0.035em] text-[var(--text-primary)]"
            style={
              {
                fontSize: `calc(clamp(2.25rem, min(5.4vw, 9.2vh), 4.75rem) * ${fitRatio})`,
                lineHeight: 0.96,
              } as CSSProperties
            }
          >
            <span className="block">{headingLines[0]}</span>
            <span className="block text-[var(--accent-lineage)] sm:ml-[0.7em]">{headingLines[1]}</span>
          </h2>
        </div>

        {/* Desktop 3-lane sticky phylogenetic choreography / Mobile vertical stack */}
        <div className="atlas-relay-lanes">
          {/* Connecting wires (desktop) */}
          <div className="atlas-relay-wires" aria-hidden="true">
            <i className="wire-a" data-relay-from="0.16" data-relay-to="0.34" />
            <i className="wire-b" data-relay-from="0.36" data-relay-to="0.48" />
            <i className="wire-c" data-relay-from="0.52" data-relay-to="0.64" />
            <i className="wire-d" data-relay-from="0.68" data-relay-to="0.82" />
            <i className="wire-e" data-relay-from="0.82" data-relay-to="0.96" />
          </div>

          {/* Lane 1: Query / PromptBox */}
          <div className="atlas-relay-lane-label" style={{ gridRow: 1 }}>
            <span className="font-mono-code text-[11px] font-semibold tracking-[0.08em] text-[var(--text-muted)] uppercase">
              {t('Query', 'Consulta', 'Запрос')}
            </span>
          </div>

          <div
            className="atlas-relay-box atlas-relay-stack"
            data-relay-from="0"
            data-relay-to="0.22"
            data-relay-stack=""
          >
            <div className="rounded-3xl border border-[var(--border-color)] bg-[var(--bg-panel)] p-5 shadow-xl dark:border-white/15 dark:bg-[#0d1015] sm:p-6">
              <p className="font-serif-editorial text-[1.25rem] leading-[1.32] font-medium tracking-[-0.02em] text-[var(--text-primary)] sm:text-[1.5rem]">
                {t('Compare ', 'Compara ', 'Сравнить ')}
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2 py-0.5 align-middle font-sans text-[0.82em] font-semibold whitespace-nowrap dark:border-white/14 dark:bg-white/[0.08]">
                  <span className="h-4 w-4 shrink-0" style={{ color: preset.nodeA.color }}>
                    <ScriptGlyphSvg scriptId={preset.nodeA.scriptId} className="h-full w-full" />
                  </span>
                  {preset.nodeA.label[lang]}
                </span>
                {t(' and ', ' y ', ' и ')}
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-color)] bg-[var(--bg-subtle)] px-2 py-0.5 align-middle font-sans text-[0.82em] font-semibold whitespace-nowrap dark:border-white/14 dark:bg-white/[0.08]">
                  <span className="h-4 w-4 shrink-0" style={{ color: preset.nodeB.color }}>
                    <ScriptGlyphSvg scriptId={preset.nodeB.scriptId} className="h-full w-full" />
                  </span>
                  {preset.nodeB.label[lang]}
                </span>
                {t(' inside the 3D tree', ' dentro del árbol 3D', ' в 3D-древе')}
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2.5 border-t border-[var(--border-color)]/70 pt-3.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  {RELAY_PRESETS.map((item) => {
                    const active = item.id === preset.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setPresetId(item.id)}
                        className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                          active
                            ? 'border-[var(--accent-lineage)] bg-[var(--accent-lineage)]/15 text-[var(--text-primary)]'
                            : 'border-[var(--border-color)] bg-transparent text-[var(--text-secondary)] hover:border-[var(--text-muted)] hover:text-[var(--text-primary)]'
                        }`}
                      >
                        {item.nodeA.label[lang]} ↔ {item.nodeB.label[lang]}
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={launchComparison}
                  aria-label={t('Launch 3D comparison', 'Abrir comparación 3D', 'Открыть 3D-сравнение')}
                  className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[var(--accent-lineage)] text-white shadow-md transition-transform hover:scale-105 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lineage)]"
                >
                  <ArrowUpRight className="h-4.5 w-4.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Mobile link connector */}
          <span className="atlas-relay-link" data-relay-stack="" aria-hidden="true" />

          {/* Lane 2: Divergence (Branch A -> Branch B -> MRCA) */}
          <div className="atlas-relay-lane-label" style={{ gridRow: 2 }}>
            <span className="font-mono-code text-[11px] font-semibold tracking-[0.08em] text-[var(--text-muted)] uppercase">
              {t('Branches', 'Ramas', 'Ветви')}
            </span>
          </div>

          <div
            className="atlas-relay-node atlas-relay-stack"
            style={{ gridArea: '2 / 2 / 3 / 5' }}
            data-relay-from="0.28"
            data-relay-to="0.44"
            data-relay-stack=""
          >
            <span
              className="atlas-squircle flex h-10 w-10 shrink-0 items-center justify-center border border-white/15 bg-[#12161c] dark:bg-white/[0.06]"
              style={{ color: preset.nodeA.color }}
            >
              <ScriptGlyphSvg scriptId={preset.nodeA.scriptId} className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {preset.nodeA.label[lang]} · <span style={{ color: preset.nodeA.color }}>{preset.nodeA.branch[lang]}</span>
              </div>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                {preset.nodeA.pathNote[lang]}
              </p>
            </div>
          </div>

          <div
            className="atlas-relay-node atlas-relay-stack"
            style={{ gridArea: '2 / 5 / 3 / 8' }}
            data-relay-from="0.44"
            data-relay-to="0.60"
            data-relay-stack=""
          >
            <span
              className="atlas-squircle flex h-10 w-10 shrink-0 items-center justify-center border border-white/15 bg-[#12161c] dark:bg-white/[0.06]"
              style={{ color: preset.nodeB.color }}
            >
              <ScriptGlyphSvg scriptId={preset.nodeB.scriptId} className="h-6 w-6" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[var(--text-primary)]">
                {preset.nodeB.label[lang]} · <span style={{ color: preset.nodeB.color }}>{preset.nodeB.branch[lang]}</span>
              </div>
              <p className="truncate text-xs text-[var(--text-secondary)]">
                {preset.nodeB.pathNote[lang]}
              </p>
            </div>
          </div>

          <div
            className="atlas-relay-node atlas-relay-stack border-[#d97706]/55!"
            style={{ gridArea: '2 / 8 / 3 / 11' }}
            data-relay-from="0.58"
            data-relay-to="0.74"
            data-relay-stack=""
          >
            <span className="atlas-squircle flex h-10 w-10 shrink-0 items-center justify-center border border-[#d97706]/45 bg-[#d97706]/14 text-[#e8b85c]">
              <LineageMergeIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-[#d97706] dark:text-[#f5c76e]">
                {preset.mrca.name[lang]}
              </div>
              <p className="font-mono-code truncate text-[10.5px] text-[var(--text-secondary)]">
                {preset.mrca.code} · {preset.mrca.note[lang]}
              </p>
            </div>
          </div>

          {/* Mobile link connector */}
          <span className="atlas-relay-link" data-relay-stack="" aria-hidden="true" />

          {/* Lane 3: Ready in 3D Canopy */}
          <div className="atlas-relay-lane-label" style={{ gridRow: 3 }}>
            <span className="font-mono-code text-[11px] font-semibold tracking-[0.08em] text-[var(--text-muted)] uppercase">
              {t('3D Canopy', 'Copa 3D', '3D-древо')}
            </span>
          </div>

          <div
            className="atlas-relay-node atlas-relay-done atlas-relay-stack"
            style={{ gridArea: '3 / 7 / 4 / 11' }}
            data-relay-from="0.72"
            data-relay-to="0.92"
            data-relay-stack=""
          >
            <span className="atlas-squircle flex h-10 w-10 shrink-0 items-center justify-center bg-[#1f7a5a]/20 text-[#22c55e] dark:text-[#4ade80]">
              <Canopy3DIcon className="h-5 w-5" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold text-[#15803d] dark:text-[#4ade80]">
                {preset.familyName[lang]} · {preset.familyStats[lang]}
              </div>
              <p className="mt-0.5 text-xs leading-snug text-[var(--text-secondary)]">
                {preset.resultSummary[lang]}
              </p>
            </div>
            <button
              type="button"
              onClick={launchComparison}
              className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-[var(--text-primary)] px-3.5 text-xs font-medium text-[var(--bg-canvas)] transition-opacity hover:opacity-90"
            >
              <span>{t('Open 3D', 'Abrir 3D', 'В 3D')}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
