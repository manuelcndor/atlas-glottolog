import type { CSSProperties } from 'react';

export type AtlasScriptId =
  | 'latin'
  | 'english'
  | 'cyrillic'
  | 'hanzi'
  | 'arabic'
  | 'devanagari'
  | 'kana'
  | 'oceanic';

interface IconProps {
  className?: string;
  size?: number;
}

/** Botanical laurel branch SVG for the Glottolog 5.4 / Max Planck credential emblem. */
export function LaurelWreath({
  side,
  className = '',
}: {
  side: 'left' | 'right';
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 48 100"
      fill="currentColor"
      aria-hidden="true"
      className={className}
      style={side === 'right' ? { transform: 'scaleX(-1)' } : undefined}
    >
      <path d="M36.5 85.9C35.5 91.9 29.0 94.6 22.5 92.7C25.4 87.2 31.6 83.8 36.5 85.9ZM37.2 84.1C31.9 83.6 29.2 78.2 30.5 72.5C35.3 74.7 38.6 79.8 37.2 84.1ZM24.9 78.1C22.1 83.2 15.4 83.5 10.2 79.7C14.6 75.8 21.2 74.7 24.9 78.1ZM26.1 76.8C21.6 74.7 20.9 69.0 23.9 64.3C27.5 67.8 28.8 73.4 26.1 76.8ZM16.8 66.9C12.5 70.5 6.5 68.5 3.2 63.3C8.4 61.3 14.6 62.6 16.8 66.9ZM18.3 66.2C15.0 62.7 16.4 57.4 20.6 54.3C22.6 58.6 21.9 64.1 18.3 66.2ZM13.2 53.5C8.2 55.3 3.5 51.4 2.4 45.7C7.7 45.7 12.7 49.0 13.2 53.5ZM14.8 53.4C13.0 49.2 16.0 45.0 20.9 43.6C21.2 48.2 18.7 52.7 14.8 53.4ZM14.4 39.8C9.4 39.7 6.5 34.8 7.3 29.2C12.0 31.0 15.5 35.6 14.4 39.8ZM15.9 40.1C15.7 35.8 19.8 33.0 24.6 33.4C23.4 37.6 19.6 40.9 15.9 40.1ZM20.4 27.4C16.0 25.7 15.0 20.3 17.5 15.6C21.2 18.7 22.8 24.0 20.4 27.4ZM21.7 28.2C22.9 24.3 27.4 23.1 31.5 25.0C29.1 28.3 24.7 30.0 21.7 28.2ZM30.3 17.8C27.0 14.8 27.9 9.8 31.7 6.6C33.9 10.5 33.5 15.6 30.3 17.8Z" />
    </svg>
  );
}

/** Custom 3D Living Canopy emblem: wireframe cube cradling a rising shoot. */
export function Canopy3DIcon({ className = '', size }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 2.8 20 7.4v9.2L12 21.2 4 16.6V7.4z" />
      <path d="M12 21.2v-7.4" />
      <path d="M12 13.8c-2.6-.2-4.4-1.8-4.8-4.2" />
      <path d="M12 13.8c2.6-.2 4.4-1.8 4.8-4.2" />
      <circle cx="12" cy="8.2" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="7.2" cy="9.2" r="1.1" fill="currentColor" stroke="none" />
      <circle cx="16.8" cy="9.2" r="1.1" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Custom 2D Organic Branch emblem. */
export function OrganicBranchIcon({ className = '', size }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M12 20.5v-8.5" />
      <path d="M12 14.5C9 14.5 7 12.2 6.5 9.5" />
      <path d="M12 12.5c2.9 0 4.9-2.2 5.4-4.9" />
      <path d="M12 12V6.8" />
      <circle cx="6.2" cy="8.6" r="1.7" />
      <circle cx="12" cy="5" r="1.7" />
      <circle cx="17.8" cy="6.6" r="1.7" />
      <path d="M9 20.5h6" />
    </svg>
  );
}

/** Custom Cladogram taxonomic comb emblem. */
export function CladogramCombIcon({ className = '', size }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M3.5 12h4.2" />
      <path d="M7.7 12V6.2h5.5" />
      <path d="M7.7 12v5.8h5.5" />
      <path d="M13.2 6.2V4h6.3" />
      <path d="M13.2 6.2v2.6h6.3" />
      <path d="M13.2 17.8v-2.6h6.3" />
      <path d="M13.2 17.8V20h6.3" />
      <circle cx="3.5" cy="12" r="1.4" fill="currentColor" stroke="none" />
      <circle cx="20.2" cy="4" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="20.2" cy="8.8" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="20.2" cy="15.2" r="1.2" fill="currentColor" stroke="none" />
      <circle cx="20.2" cy="20" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Custom Radial Astrolabe wheel emblem. */
export function RadialAstrolabeIcon({ className = '', size }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="8.2" strokeDasharray="2.5 2.4" />
      <circle cx="12" cy="12" r="2" fill="currentColor" stroke="none" />
      <path d="M12 12V4.2M12 12l6.6-3.8M12 12l5.8 5.6M12 12l-6.4 4.2M12 12 6.2 6.8" />
    </svg>
  );
}

/** Custom Lineage Merge / MRCA comparison emblem. */
export function LineageMergeIcon({ className = '', size }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M5.5 18.5C5.5 12 12 12 12 6.8" />
      <path d="M18.5 18.5C18.5 12 12 12 12 6.8" />
      <circle cx="12" cy="5.5" r="2.2" />
      <circle cx="5.5" cy="19" r="1.7" fill="currentColor" stroke="none" />
      <circle cx="18.5" cy="19" r="1.7" fill="currentColor" stroke="none" />
    </svg>
  );
}

/** Custom Origins Globe with cartographic meridians. */
export function OriginsGlobeIcon({ className = '', size }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <circle cx="12" cy="12" r="8.6" />
      <ellipse cx="12" cy="12" rx="3.9" ry="8.6" />
      <path d="M3.6 12h16.8" />
      <path d="M5.4 7.6c3.8 1.5 9.4 1.5 13.2 0" />
    </svg>
  );
}

/** Custom Treemap Mosaic emblem. */
export function TreemapMosaicIcon({ className = '', size }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="3.5" y="4" width="17" height="16" rx="2.5" />
      <path d="M11.5 4v16" />
      <path d="M11.5 11.2h9" />
      <path d="M16 11.2V20" />
    </svg>
  );
}

/**
 * Pure vector calligraphic glyphs for the 6 floating script seals so every OS/browser
 * renders crisp characters with zero missing-font tofu boxes.
 */
export function ScriptGlyphSvg({
  scriptId,
  className = '',
}: {
  scriptId: AtlasScriptId;
  className?: string;
}) {
  switch (scriptId) {
    case 'latin':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <text
            x="32"
            y="49"
            textAnchor="middle"
            fill="currentColor"
            style={{
              fontFamily: "'Source Serif 4', Georgia, serif",
              fontSize: '46px',
              fontWeight: 600,
              letterSpacing: '-0.02em',
            }}
          >
            Ñ
          </text>
        </svg>
      );
    case 'english':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <text
            x="32"
            y="48"
            textAnchor="middle"
            fill="currentColor"
            style={{
              fontFamily: "'Source Serif 4', Georgia, serif",
              fontSize: '46px',
              fontWeight: 600,
              letterSpacing: '-0.02em',
            }}
          >
            A
          </text>
        </svg>
      );
    case 'cyrillic':
      return (
        <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
          <text
            x="32"
            y="48"
            textAnchor="middle"
            fill="currentColor"
            style={{
              fontFamily: "'Source Serif 4', Georgia, serif",
              fontSize: '46px',
              fontWeight: 600,
            }}
          >
            Я
          </text>
        </svg>
      );
    case 'hanzi':
      // Crisp custom calligraphic vector strokes for 漢 (water radical + right radical)
      return (
        <svg
          viewBox="0 0 64 64"
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {/* Water radical 氵 */}
          <path d="M14.5 16.5c2.2 1.8 3.9 3.6 5.2 5.4" />
          <path d="M11.8 30.5c2.6 1.5 4.6 3.1 6.1 4.9" />
          <path d="M13 51.5c2.2-4.6 4.1-9.2 5.5-13.5" />
          {/* Top grass/roof radical */}
          <path d="M24.5 17.8h27" />
          <path d="M31.5 12v10.2" />
          <path d="M44.5 12v10.2" />
          {/* Middle box 口 */}
          <rect x="27" y="26.5" width="22" height="9.2" rx="1" />
          {/* Lower horizontal bars + sweeping legs */}
          <path d="M25.5 41.2h25" />
          <path d="M38 26.5v14.8c0 5.6-3.6 10.6-12.5 13.8" />
          <path d="M38 41.4c3.4 5.8 8.2 10.5 15 13.3" />
        </svg>
      );
    case 'arabic':
      // Custom calligraphic stroke for ع (Ayn)
      return (
        <svg
          viewBox="0 0 64 64"
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="4.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M42.5 19.2c-4.2-4.8-12.8-5.4-16.8-.6-3.6 4.3-1.4 10.6 5.2 11.4 5.4.6 10.8-.6 15.2-2.6" />
          <path d="M30.5 30.2c-9.8 3.2-15.4 10.2-13.4 17.6 2.1 7.8 11.2 10.4 20.6 7.4 4.2-1.3 8.2-3.6 11-6.4" />
        </svg>
      );
    case 'devanagari':
      // Custom calligraphic strokes for अ (Devanagari A)
      return (
        <svg
          viewBox="0 0 64 64"
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="4.1"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          {/* Shirorekha (head bar over vertical stem) */}
          <path d="M34 17.5h18" />
          {/* Vertical stem (khadi pai) */}
          <path d="M44.5 17.5v33" />
          {/* Left double curve (अ) */}
          <path d="M16 20.5c5.8-4.2 15.5-2.6 15.5 4.6 0 4.5-3.8 7-8.2 7.5 6.8.8 10.5 5.4 9.5 11.4-1.1 6.4-8.8 8.4-15.4 4.6-3.1-1.8-5-4.8-5.8-8" />
          {/* Middle bridge joining curve to vertical stem */}
          <path d="M27.5 32.8h17" />
        </svg>
      );
    case 'kana':
      // Custom calligraphic strokes for あ (Hiragana A)
      return (
        <svg
          viewBox="0 0 64 64"
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="3.9"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 20.5c9-.6 18.5-1.5 27.5-3.2" />
          <path d="M31.8 11.5c-2.2 12-2.8 25.4-.4 37.8" />
          <path d="M41.5 27.2c-5.2 10.8-13.6 20.6-21.2 21.6-4.8.6-6.2-4.4-3.2-10 3.9-7.4 15.6-11.8 25.2-9.2 8.2 2.2 11 9.8 6.4 16.4-2.8 4-7.4 6.2-12.6 6.8" />
        </svg>
      );
    case 'oceanic':
      // Custom Polynesian/Austronesian 8-point navigation star + wave crest
      return (
        <svg
          viewBox="0 0 64 64"
          className={className}
          fill="none"
          stroke="currentColor"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M32 10l4.2 12.6L49 18l-4.8 12.4L54 32l-9.8 1.6L49 46l-12.8-4.6L32 54l-4.2-12.6L15 46l4.8-12.4L10 32l9.8-1.6L15 18l12.8 4.6z" fill="currentColor" fillOpacity="0.16" />
          <circle cx="32" cy="32" r="4.2" fill="currentColor" stroke="none" />
          <path d="M15 54c4.5-2.6 8.5-2.6 13 0s8.5 2.6 13 0 6.5-2.2 8-1" strokeWidth="2.4" opacity="0.72" />
        </svg>
      );
  }
}

interface ScriptSealTileProps {
  scriptId: AtlasScriptId;
  accentColor: string;
  tag?: string;
  className?: string;
  style?: CSSProperties;
}

/** Tactile squircle seal tile echoed from t3.codes floating cards. */
export function ScriptSealTile({
  scriptId,
  accentColor,
  tag,
  className = '',
  style,
}: ScriptSealTileProps) {
  return (
    <span
      className={`atlas-squircle relative flex h-full w-full flex-col items-center justify-center overflow-hidden border border-[#1c1b18]/15 bg-[#fffdf8] text-[#1c1b18] shadow-[0_12px_28px_-12px_rgba(28,27,24,0.22)] dark:border-white/16 dark:bg-[#0d1015] dark:text-[#f5f3ee] dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.85)] ${className}`}
      style={{
        backgroundImage: `radial-gradient(circle at 26% 22%, ${accentColor}30, transparent 62%)`,
        ...style,
      }}
    >
      <span
        className="-mt-2 flex h-[50%] w-[50%] items-center justify-center"
        style={{ color: accentColor }}
      >
        <ScriptGlyphSvg scriptId={scriptId} className="h-full w-full" />
      </span>
      {tag && (
        <span className="font-mono-code absolute bottom-[7%] text-[7.5px] leading-none font-medium tracking-[0.09em] text-[#1c1b18]/55 uppercase dark:text-white/55">
          {tag}
        </span>
      )}
    </span>
  );
}
