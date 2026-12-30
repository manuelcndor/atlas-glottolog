import { useId } from 'react';
import { useLang } from '../../lib/i18n';

interface CelestialEclipseDialProps {
  isDark: boolean;
  onToggle: () => void;
}

export function CelestialEclipseDial({ isDark, onToggle }: CelestialEclipseDialProps) {
  const { t } = useLang();
  const maskId = useId();

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={isDark}
      aria-label={
        isDark
          ? t('Switch to sunlit paper mode', 'Cambiar a modo papel claro', 'Включить дневную тему')
          : t('Switch to night observatory mode', 'Cambiar a modo observatorio nocturno', 'Включить ночную тему')
      }
      title={
        isDark
          ? t('Daylight paper atlas', 'Atlas diurno en papel', 'Дневной бумажный атлас')
          : t('Night observatory atlas', 'Atlas nocturno de observatorio', 'Ночной атлас обсерватории')
      }
      className="eclipse-bezel group inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-secondary)]"
    >
      <svg viewBox="0 0 28 28" className="h-5 w-5" aria-hidden="true">
        <defs>
          <mask id={maskId}>
            <rect x="0" y="0" width="28" height="28" fill="#ffffff" />
            <circle
              cx={isDark ? 17.5 : 27}
              cy={isDark ? 10.5 : 2}
              r="6.2"
              fill="#000000"
              className="eclipse-icon-anim"
            />
          </mask>
        </defs>

        {/* Outer engraved bezel degree ticks */}
        <g
          stroke="currentColor"
          strokeWidth="1"
          strokeLinecap="round"
          className="eclipse-icon-anim"
          style={{
            opacity: isDark ? 0.25 : 0.42,
            transform: isDark ? 'rotate(22.5deg)' : 'rotate(0deg)',
            transformOrigin: '14px 14px',
          }}
        >
          <line x1="14" y1="2.2" x2="14" y2="4.1" />
          <line x1="14" y1="23.9" x2="14" y2="25.8" />
          <line x1="2.2" y1="14" x2="4.1" y2="14" />
          <line x1="23.9" y1="14" x2="25.8" y2="14" />
          <line x1="5.7" y1="5.7" x2="7" y2="7" />
          <line x1="21" y1="21" x2="22.3" y2="22.3" />
          <line x1="22.3" y1="5.7" x2="21" y2="7" />
          <line x1="7" y1="21" x2="5.7" y2="22.3" />
        </g>

        {/* Celestial disc with animated eclipse shadow mask */}
        <circle
          cx="14"
          cy="14"
          r={isDark ? 7 : 5.4}
          fill={isDark ? '#e8b85c' : '#c04a2e'}
          mask={`url(#${maskId})`}
          className="eclipse-icon-anim"
        />

        {/* Pinprick stars revealed in night mode */}
        <g
          fill="#e8b85c"
          className="eclipse-icon-anim"
          style={{ opacity: isDark ? 0.9 : 0 }}
        >
          <circle cx="20.2" cy="7.4" r="0.9" />
          <circle cx="22.2" cy="11.2" r="0.65" />
        </g>
      </svg>
    </button>
  );
}
