import { useEffect, useRef, useState } from 'react';
import { Layers, Search } from 'lucide-react';
import { useLang, type UiLang } from '../lib/i18n';
import type { AppView } from '../types/glottolog';
import { AstrolabeWanderButton } from './controls/AstrolabeWanderButton';
import { CelestialEclipseDial } from './controls/CelestialEclipseDial';
import { PolyglotVernier } from './controls/PolyglotVernier';

interface HeaderBarProps {
  activeView: AppView;
  showDialects: boolean;
  showSpecial: boolean;
  isDark: boolean;
  onSelectView: (view: AppView) => void;
  onOpenSearch: () => void;
  onSurpriseMe: () => void;
  onToggleDialects: () => void;
  onToggleSpecial: () => void;
  onToggleTheme: () => void;
}

const VIEW_OPTIONS: {
  id: AppView;
  label: Record<UiLang, string>;
  wideLabel?: Record<UiLang, string>;
  shortLabel: Record<UiLang, string>;
}[] = [
  {
    id: 'panorama',
    label: { en: 'Overview', es: 'Panorámica', ru: 'Обзор' },
    shortLabel: { en: 'Home', es: 'Inicio', ru: 'Обзор' },
  },
  {
    id: 'tree3d',
    label: { en: '3D Tree', es: 'Árbol 3D', ru: '3D Древо' },
    shortLabel: { en: '3D', es: '3D', ru: '3D' },
  },
  {
    id: 'organic',
    label: { en: '2D Tree', es: 'Árbol 2D', ru: '2D Древо' },
    shortLabel: { en: '2D', es: '2D', ru: '2D' },
  },
  {
    id: 'cladogram',
    label: { en: 'Cladogram', es: 'Cladograma', ru: 'Кладограмма' },
    shortLabel: { en: 'Clado.', es: 'Clado.', ru: 'Кладо.' },
  },
  {
    id: 'radial',
    label: { en: 'Radial', es: 'Radial', ru: 'Радиал.' },
    wideLabel: { en: 'Radial', es: 'Radial', ru: 'Радиальная' },
    shortLabel: { en: 'Radial', es: 'Radial', ru: 'Радиал.' },
  },
];

export function HeaderBar({
  activeView,
  showDialects,
  showSpecial,
  isDark,
  onSelectView,
  onOpenSearch,
  onSurpriseMe,
  onToggleDialects,
  onToggleSpecial,
  onToggleTheme,
}: HeaderBarProps) {
  const { lang, t } = useLang();
  const [isMac, setIsMac] = useState(true);
  const [layersOpen, setLayersOpen] = useState(false);
  const layersRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const platform =
      typeof navigator !== 'undefined'
        ? `${navigator.platform ?? ''} ${navigator.userAgent ?? ''}`
        : '';
    setIsMac(/mac|iphone|ipad|ipod/i.test(platform));
  }, []);

  useEffect(() => {
    if (!layersOpen) return;
    function handleOutsideClick(event: MouseEvent) {
      if (layersRef.current && !layersRef.current.contains(event.target as Node)) {
        setLayersOpen(false);
      }
    }
    function handleKey(event: KeyboardEvent) {
      if (event.key === 'Escape') setLayersOpen(false);
    }
    document.addEventListener('mousedown', handleOutsideClick);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      document.removeEventListener('keydown', handleKey);
    };
  }, [layersOpen]);

  const activeLayerCount = (showDialects ? 1 : 0) + (showSpecial ? 1 : 0);

  const isObsidianOverviewHeader = activeView === 'panorama' && isDark;

  return (
    <header
      className={`sticky top-0 z-40 border-b transition-colors ${
        isObsidianOverviewHeader
          ? 'border-white/10 bg-black'
          : 'border-[var(--border-color)] bg-[color-mix(in_srgb,var(--bg-panel)_93%,transparent)] backdrop-blur-md'
      }`}
    >
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-x-2 gap-y-1.5 px-3 pt-2 pb-0 sm:px-5 lg:h-14 lg:flex-nowrap lg:py-0">
        {/* Brand identity */}
        <button
          type="button"
          onClick={() => onSelectView('panorama')}
          className="group flex min-w-0 shrink-0 cursor-pointer items-center gap-2 rounded-md py-1 text-left transition-opacity hover:opacity-85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] sm:gap-2.5"
          title={t('Go to Overview', 'Ir a la Panorámica', 'Перейти к обзору')}
        >
          <span
            className="atlas-squircle flex h-8 w-8 shrink-0 items-center justify-center border border-[var(--border-color)] bg-[var(--bg-subtle)]"
            aria-hidden="true"
          >
            <svg
              viewBox="0 0 28 28"
              className="h-5 w-5"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M14 23V14M14 14C14 10 9.5 9.5 7 7.5M14 14C14 9.5 18.5 9.5 21 7.5M14 14V5.5"
                stroke="#1F7A5A"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="7" cy="7.5" r="2.7" fill="var(--accent-lineage)" />
              <circle cx="14" cy="5.5" r="2.6" fill="#C47D1A" />
              <circle cx="21" cy="7.5" r="2.7" fill="var(--accent-secondary)" />
              <circle cx="14" cy="23" r="2" fill="#7A583E" />
            </svg>
          </span>
          <span className="flex min-w-0 flex-col leading-none">
            <span className="font-serif-editorial truncate text-[0.95rem] font-semibold tracking-tight text-[var(--text-primary)] sm:text-[1.1rem]">
              {t('Phylogenetic Atlas', 'Atlas Filogenético', 'Атлас языков')}
            </span>
            <span className="font-mono-code mt-0.5 hidden text-[9.5px] tracking-[0.06em] text-[var(--text-muted)] uppercase sm:inline">
              Glottolog 5.4
            </span>
          </span>
        </button>

        {/* Right instrument cluster */}
        <div className="flex shrink-0 items-center gap-1 sm:gap-1.5 2xl:gap-2 lg:order-3">
          {/* Spinning brass compass Wander control */}
          <AstrolabeWanderButton onClick={onSurpriseMe} variant="header" />

          {/* Archival search trigger */}
          <button
            type="button"
            onClick={onOpenSearch}
            className="flex h-8 cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-color)] bg-[var(--bg-subtle)]/70 px-2 text-xs text-[var(--text-secondary)] transition-colors hover:border-[var(--text-muted)]/60 hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] sm:px-2.5 2xl:gap-2 2xl:px-3"
            aria-label={t(
              'Search language, family, ISO or Glottocode',
              'Buscar lengua, familia, ISO o Glottocode',
              'Поиск языка, семьи, ISO или Glottocode',
            )}
          >
            <Search className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
            <span className="hidden 2xl:inline">
              {t('Search language or family…', 'Buscar lengua o familia…', 'Найти язык или семью…')}
            </span>
            <span className="hidden sm:inline 2xl:hidden">
              {t('Search…', 'Buscar…', 'Поиск…')}
            </span>
            <kbd className="font-mono-code hidden rounded border border-[var(--border-color)] bg-[var(--bg-panel)] px-1.5 py-0.5 text-[10px] leading-none font-medium text-[var(--text-muted)] sm:inline-flex lg:max-[1180px]:hidden">
              {isMac ? '⌘K' : 'Ctrl K'}
            </kbd>
          </button>

          {/* Hairline brass divider */}
          <span
            className="mx-0.5 hidden h-5 w-px bg-[var(--border-color)] md:inline-block"
            aria-hidden="true"
          />

          {/* Unified Tactile Specimen Layers Instrument */}
          <div ref={layersRef} className="relative hidden md:flex">
            <button
              type="button"
              onClick={() => setLayersOpen((open) => !open)}
              aria-expanded={layersOpen}
              aria-haspopup="dialog"
              className={`inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-md border px-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)] ${
                layersOpen || activeLayerCount > 0
                  ? 'border-[var(--text-muted)]/55 bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                  : 'border-[var(--border-color)] bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text-primary)]'
              }`}
              title={t(
                'Specimen layers (Dialects & Special groups)',
                'Capas taxonómicas (Dialectos y Especiales)',
                'Слои атласа (Диалекты и особые группы)',
              )}
            >
              <Layers className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
              {/* From lg to 1180px everything shares one row, so the least needed labels give way */}
              <span className="lg:max-[1180px]:sr-only">{t('Layers', 'Capas', 'Слои')}</span>
              {/* Physical dual indicator pips */}
              <span className="ml-0.5 flex items-center gap-1" aria-hidden="true">
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-all ${
                    showDialects
                      ? 'bg-[var(--accent-secondary)] shadow-[0_0_6px_var(--accent-secondary)]'
                      : 'border border-[var(--text-muted)]/60 bg-transparent'
                  }`}
                />
                <span
                  className={`h-1.5 w-1.5 rounded-full transition-all ${
                    showSpecial
                      ? 'bg-[var(--accent-lineage)] shadow-[0_0_6px_var(--accent-lineage)]'
                      : 'border border-[var(--text-muted)]/60 bg-transparent'
                  }`}
                />
              </span>
            </button>

            {layersOpen && (
              <div
                role="dialog"
                aria-label={t('Specimen layers', 'Capas taxonómicas', 'Слои классификации')}
                className="instrument-console absolute top-full right-0 z-50 mt-2 w-80 overflow-hidden rounded-lg p-1.5 backdrop-blur-md"
              >
                <div className="border-b border-[var(--border-color)]/70 px-2.5 pt-1 pb-2">
                  <div className="font-mono-code text-[10px] font-medium tracking-[0.1em] text-[var(--text-muted)] uppercase">
                    {t('Taxonomic strata', 'Estratos taxonómicos', 'Таксономические слои')}
                  </div>
                </div>

                <div className="mt-1 space-y-1">
                  <button
                    type="button"
                    role="switch"
                    aria-checked={showDialects}
                    onClick={onToggleDialects}
                    className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-md px-2.5 py-2 text-left transition-colors ${
                      showDialects
                        ? 'bg-[var(--accent-secondary)]/10'
                        : 'hover:bg-[var(--bg-subtle)]/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            showDialects
                              ? 'bg-[var(--accent-secondary)]'
                              : 'border border-[var(--text-muted)]'
                          }`}
                        />
                        <span>{t('Dialects', 'Dialectos', 'Диалекты')}</span>
                        <span className="font-mono-code text-[10px] font-normal text-[var(--text-muted)]">
                          13,773
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-[var(--text-secondary)]">
                        {t(
                          'Reveal sub-language dialect buds inside trees and search results.',
                          'Muestra los brotes dialectales dentro de los árboles y la búsqueda.',
                          'Показать диалекты внутри деревьев и результатов поиска.',
                        )}
                      </p>
                    </div>
                    <span
                      className={`font-mono-code mt-0.5 shrink-0 rounded border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase ${
                        showDialects
                          ? 'border-[var(--accent-secondary)]/60 bg-[var(--accent-secondary)] text-white'
                          : 'border-[var(--border-color)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                      }`}
                    >
                      {showDialects ? t('On', 'Sí', 'Вкл') : t('Off', 'No', 'Выкл')}
                    </span>
                  </button>

                  <button
                    type="button"
                    role="switch"
                    aria-checked={showSpecial}
                    onClick={onToggleSpecial}
                    className={`flex w-full cursor-pointer items-start justify-between gap-3 rounded-md px-2.5 py-2 text-left transition-colors ${
                      showSpecial
                        ? 'bg-[var(--accent-lineage)]/10'
                        : 'hover:bg-[var(--bg-subtle)]/70'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[var(--text-primary)]">
                        <span
                          className={`h-2 w-2 rounded-full ${
                            showSpecial
                              ? 'bg-[var(--accent-lineage)]'
                              : 'border border-[var(--text-muted)]'
                          }`}
                        />
                        <span>{t('Special groups', 'Grupos especiales', 'Особые группы')}</span>
                        <span className="font-mono-code text-[10px] font-normal text-[var(--text-muted)]">
                          8
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] leading-snug text-[var(--text-secondary)]">
                        {t(
                          'Sign languages, pidgins, mixed, artificial, unclassifiable, unattested, speech registers, and bookkeeping.',
                          'Lenguas de señas, pidgins, mixtas, artificiales, no clasificables, no atestiguadas, registros del habla y bookkeeping.',
                          'Жестовые языки, пиджины, смешанные, искусственные, неклассифицируемые, незасвидетельствованные и служебные группы.',
                        )}
                      </p>
                    </div>
                    <span
                      className={`font-mono-code mt-0.5 shrink-0 rounded border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase ${
                        showSpecial
                          ? 'border-[var(--accent-lineage)]/60 bg-[var(--accent-lineage)] text-white'
                          : 'border-[var(--border-color)] bg-[var(--bg-canvas)] text-[var(--text-muted)]'
                      }`}
                    >
                      {showSpecial ? t('On', 'Sí', 'Вкл') : t('Off', 'No', 'Выкл')}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Tactile 3-script Vernier language rail (A · Ñ · Я) */}
          <PolyglotVernier />

          {/* Mechanical Celestial Eclipse Dial */}
          <CelestialEclipseDial isDark={isDark} onToggle={onToggleTheme} />
        </div>

        {/* Architectural Underline Index Tabs */}
        <div className="flex w-full items-center justify-center lg:order-2 lg:h-full lg:w-auto">
          <nav
            aria-label={t('Atlas views', 'Vistas del atlas', 'Представления атласа')}
            className="flex w-full items-center justify-between border-t border-[var(--border-color)]/60 lg:h-full lg:w-auto lg:gap-0.5 lg:max-[1180px]:gap-0 lg:border-t-0"
          >
            {VIEW_OPTIONS.map((option) => {
              const isActive = activeView === option.id;
              const is3D = option.id === 'tree3d';
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => onSelectView(option.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative flex flex-1 cursor-pointer items-center justify-center gap-1 px-1.5 py-2 text-center text-[11.5px] whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent-secondary)] sm:px-2.5 sm:text-xs lg:h-full lg:flex-none lg:py-0 lg:max-[1180px]:px-1.5 ${
                    isActive
                      ? 'font-semibold text-[var(--text-primary)]'
                      : 'font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  {is3D && (
                    <span
                      className={`hidden h-1.5 w-1.5 rotate-45 sm:inline-block ${
                        isActive
                          ? 'bg-[var(--accent-lineage)]'
                          : 'border border-[var(--accent-lineage)]/70'
                      }`}
                      aria-hidden="true"
                    />
                  )}
                  <span className="sm:hidden">{option.shortLabel[lang]}</span>
                  <span className="hidden sm:inline 2xl:hidden">{option.label[lang]}</span>
                  <span className="hidden 2xl:inline">
                    {option.wideLabel ? option.wideLabel[lang] : option.label[lang]}
                  </span>
                  <span
                    aria-hidden="true"
                    className={`absolute inset-x-1.5 bottom-0 h-[2px] rounded-t-full transition-all duration-200 ${
                      isActive
                        ? 'scale-x-100 bg-[var(--accent-lineage)] opacity-100'
                        : 'scale-x-50 bg-transparent opacity-0'
                    }`}
                  />
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </header>
  );
}
