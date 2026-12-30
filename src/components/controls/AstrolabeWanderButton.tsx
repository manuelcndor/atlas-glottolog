import { useState } from 'react';
import { useLang } from '../../lib/i18n';

interface AstrolabeWanderButtonProps {
  onClick: () => void;
  variant: 'header' | 'hero';
  className?: string;
}

export function AstrolabeWanderButton({
  onClick,
  variant,
  className = '',
}: AstrolabeWanderButtonProps) {
  const { t } = useLang();
  const [angle, setAngle] = useState(0);

  function handleClick() {
    setAngle((prev) => prev + 180 + Math.floor(Math.random() * 180));
    onClick();
  }

  const compassSvg = (strokeColor: string, needleAccent: string) => (
    <svg
      viewBox="0 0 28 28"
      className={variant === 'hero' ? 'h-4.5 w-4.5 shrink-0' : 'h-4 w-4 shrink-0'}
      aria-hidden="true"
    >
      {/* Brass compass rim */}
      <circle
        cx="14"
        cy="14"
        r="11"
        fill="none"
        stroke={strokeColor}
        strokeWidth="1.2"
        strokeOpacity="0.55"
      />
      {/* 4 cardinal ticks */}
      <g stroke={strokeColor} strokeWidth="1" strokeOpacity="0.45" strokeLinecap="round">
        <line x1="14" y1="1.6" x2="14" y2="3.8" />
        <line x1="14" y1="24.2" x2="14" y2="26.4" />
        <line x1="1.6" y1="14" x2="3.8" y2="14" />
        <line x1="24.2" y1="14" x2="26.4" y2="14" />
      </g>

      {/* Rotating 8-point rose needle */}
      <g
        className="compass-rose-spin"
        style={{ transform: `rotate(${angle}deg)`, transformOrigin: '14px 14px' }}
      >
        <g className="compass-rose-nudge">
          {/* Diagonal minor points */}
          <polygon points="14,14 9,9 12.6,14" fill={strokeColor} fillOpacity="0.4" />
          <polygon points="14,14 19,9 15.4,14" fill={strokeColor} fillOpacity="0.4" />
          <polygon points="14,14 19,19 14,15.4" fill={strokeColor} fillOpacity="0.4" />
          <polygon points="14,14 9,19 14,15.4" fill={strokeColor} fillOpacity="0.4" />
          {/* North pointer (vermilion / gold) */}
          <polygon points="14,4.2 16.4,14 14,14 11.6,14" fill={needleAccent} />
          {/* South pointer */}
          <polygon points="14,23.8 16.4,14 11.6,14" fill={strokeColor} fillOpacity="0.72" />
          <circle cx="14" cy="14" r="1.5" fill="var(--bg-panel)" stroke={strokeColor} strokeWidth="0.9" />
        </g>
      </g>
    </svg>
  );

  if (variant === 'hero') {
    return (
      <button
        type="button"
        onClick={handleClick}
        className={`group inline-flex h-11 cursor-pointer items-center gap-2 rounded-full border border-[#b45309]/40 bg-[#f1e9d8] px-4.5 text-sm font-medium text-[#5c3a14] shadow-inner transition-colors hover:border-[#c04a2e] hover:bg-[#c04a2e] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c04a2e] dark:border-[#e8b85c]/45 dark:bg-[#201914]/75 dark:text-[#f4dfb0] dark:hover:border-[#e8b85c] dark:hover:bg-[#c04a2e] dark:hover:text-white dark:focus-visible:outline-[#e8b85c] ${className}`}
      >
        {compassSvg('currentColor', 'var(--accent-lineage)')}
        <span>{t('Wander at random', 'Explorar al azar', 'Случайный язык')}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={t(
        'Wander to a random fascinating language',
        'Explorar una lengua fascinante al azar',
        'Открыть случайный интересный язык',
      )}
      title={t(
        'Spin the compass to discover a language',
        'Gira la brújula para descubrir una lengua',
        'Повернуть компас и открыть язык',
      )}
      className={`group inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-color)] bg-[var(--bg-subtle)]/70 px-2 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--accent-lineage)]/65 hover:bg-[var(--accent-lineage)]/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-lineage)] md:px-2.5 ${className}`}
    >
      {compassSvg('var(--text-secondary)', 'var(--accent-lineage)')}
      <span className="hidden md:inline">{t('Wander', 'Al azar', 'Наугад')}</span>
    </button>
  );
}
