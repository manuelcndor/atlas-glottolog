import { useState, type KeyboardEvent } from 'react';
import { SUPPORTED_LANGS, useLang, type UiLang } from '../../lib/i18n';

interface VernierOption {
  code: UiLang;
  glyph: string;
  short: string;
  native: string;
  script: string;
}

const VERNIER_OPTIONS: VernierOption[] = [
  { code: 'en', glyph: 'A', short: 'EN', native: 'English', script: 'Latin' },
  { code: 'es', glyph: 'Ñ', short: 'ES', native: 'Español', script: 'Castellano' },
  { code: 'ru', glyph: 'Я', short: 'RU', native: 'Русский', script: 'Кириллица' },
];

export function PolyglotVernier({ className = '' }: { className?: string }) {
  const { lang, setLang, t } = useLang();
  const [hoveredCode, setHoveredCode] = useState<UiLang | null>(null);

  const activeIndex = Math.max(
    0,
    SUPPORTED_LANGS.indexOf(lang),
  );
  const hoveredOption = hoveredCode
    ? VERNIER_OPTIONS.find((opt) => opt.code === hoveredCode) ?? null
    : null;

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    event.preventDefault();
    const delta = event.key === 'ArrowRight' ? 1 : -1;
    const nextIdx = (activeIndex + delta + SUPPORTED_LANGS.length) % SUPPORTED_LANGS.length;
    setLang(SUPPORTED_LANGS[nextIdx]);
  }

  return (
    <div
      className={`relative inline-flex shrink-0 ${className}`}
      onMouseLeave={() => setHoveredCode(null)}
    >
      <div
        role="radiogroup"
        aria-label={t('Interface script and language', 'Idioma y escritura de la interfaz', 'Язык и письменность интерфейса')}
        onKeyDown={handleKeyDown}
        className="vernier-rail h-8 w-[84px] sm:w-[132px]"
      >
        {/* Spring-gliding raised letterpress keycap */}
        <span
          aria-hidden="true"
          className="vernier-thumb"
          style={{ transform: `translateX(${activeIndex * 100}%)` }}
        />

        {VERNIER_OPTIONS.map((opt) => {
          const isActive = opt.code === lang;
          return (
            <button
              key={opt.code}
              type="button"
              role="radio"
              aria-checked={isActive}
              aria-label={`${opt.native} (${opt.short})`}
              onClick={() => setLang(opt.code)}
              onMouseEnter={() => setHoveredCode(opt.code)}
              onFocus={() => setHoveredCode(opt.code)}
              onBlur={() => setHoveredCode(null)}
              className={`relative z-10 flex h-full flex-1 cursor-pointer items-center justify-center gap-0.5 rounded-[5px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--accent-secondary)] ${
                isActive
                  ? 'text-[var(--text-primary)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="font-serif-editorial text-[13px] leading-none font-semibold">
                {opt.glyph}
              </span>
              <span className="font-mono-code hidden text-[8.5px] leading-none font-medium tracking-[0.04em] uppercase opacity-70 sm:inline">
                {opt.short}
              </span>
            </button>
          );
        })}
      </div>

      {/* Archival hover stamp tooltip (desktop) */}
      {hoveredOption && (
        <div
          role="tooltip"
          className="pointer-events-none absolute top-full right-0 z-50 mt-2 hidden items-center gap-2 rounded-md border border-[var(--border-color)] bg-[var(--bg-panel)]/95 px-2.5 py-1.5 shadow-lg backdrop-blur-md sm:flex"
        >
          <span className="font-serif-editorial text-sm leading-none font-semibold text-[var(--accent-lineage)]">
            {hoveredOption.glyph}
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-[11px] font-medium whitespace-nowrap text-[var(--text-primary)]">
              {hoveredOption.native}
            </span>
            <span className="font-mono-code text-[9px] tracking-[0.04em] whitespace-nowrap text-[var(--text-muted)] uppercase">
              {hoveredOption.script}
            </span>
          </span>
        </div>
      )}
    </div>
  );
}
