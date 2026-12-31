import type { CSSProperties } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw, X } from 'lucide-react';
import { useLang } from '../lib/i18n';
import type { LineageStop } from '../lib/lineageStory';

interface LineageTourCardProps {
  stops: LineageStop[];
  index: number;
  isPlaying: boolean;
  /** How long the current stop stays on screen while playing */
  durationMs: number;
  accentColor: string;
  onGoTo: (index: number) => void;
  onTogglePlay: () => void;
  onClose: () => void;
}

const ICON_BUTTON =
  'inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-full text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)] focus-visible:outline-2 focus-visible:outline-[var(--accent-lineage)] disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent';

export function LineageTourCard({
  stops,
  index,
  isPlaying,
  durationMs,
  accentColor,
  onGoTo,
  onTogglePlay,
  onClose,
}: LineageTourCardProps) {
  const { t } = useLang();
  const stop = stops[index];
  const isLast = index === stops.length - 1;
  if (!stop) return null;

  return (
    <section
      aria-label={t('Guided lineage tour', 'Recorrido guiado del linaje', 'Экскурсия по родословной')}
      className="pointer-events-auto w-full max-w-xl rounded-2xl border border-[var(--border-color)] shadow-xl backdrop-blur-md"
      style={{ backgroundColor: 'color-mix(in srgb, var(--bg-panel) 94%, transparent)' }}
    >
      <ol className="flex gap-1.5 px-4 pt-2 sm:px-5">
        {stops.map((item, i) => (
          <li key={item.id} className="flex-1">
            <button
              type="button"
              onClick={() => onGoTo(i)}
              aria-label={`${i + 1}. ${item.title}`}
              aria-current={i === index ? 'step' : undefined}
              className="flex h-6 w-full cursor-pointer items-center rounded focus-visible:outline-2 focus-visible:outline-[var(--accent-lineage)]"
            >
              <span className="block h-1 w-full overflow-hidden rounded-full bg-[var(--border-color)]">
                {i <= index && (
                  <span
                    key={i === index ? `${index}-${isPlaying}` : 'done'}
                    className={`block h-full rounded-full ${i === index && isPlaying && !isLast ? 'atlas-tour-fill' : ''}`}
                    style={{ backgroundColor: accentColor, '--tour-ms': `${durationMs}ms` } as CSSProperties}
                  />
                )}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <div className="flex items-start gap-2 px-4 sm:px-5">
        <div className="min-h-[7.25rem] min-w-0 flex-1 pt-1 sm:min-h-[5.75rem]" aria-live="polite">
          <h2 className="font-serif-editorial text-xl leading-tight font-medium text-[var(--text-primary)]">
            {stop.title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-[var(--text-secondary)]">{stop.text}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('End the tour', 'Terminar el recorrido', 'Завершить экскурсию')}
          className={`${ICON_BUTTON} -mr-2.5`}
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex items-center justify-between px-2 pb-1.5 sm:px-3">
        <span className="pl-2 text-xs text-[var(--text-muted)] tabular-nums">
          {t(`${index + 1} of ${stops.length}`, `${index + 1} de ${stops.length}`, `${index + 1} из ${stops.length}`)}
        </span>
        <div className="flex items-center">
          <button
            type="button"
            onClick={() => onGoTo(index - 1)}
            disabled={index === 0}
            aria-label={t('Previous stop', 'Parada anterior', 'Предыдущая остановка')}
            className={ICON_BUTTON}
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onTogglePlay}
            aria-label={
              isLast
                ? t('Watch it again', 'Verlo otra vez', 'Посмотреть ещё раз')
                : isPlaying
                  ? t('Pause', 'Pausar', 'Пауза')
                  : t('Play', 'Continuar', 'Продолжить')
            }
            className={ICON_BUTTON}
          >
            {isLast ? (
              <RotateCcw className="h-4.5 w-4.5" />
            ) : isPlaying ? (
              <Pause className="h-4.5 w-4.5" />
            ) : (
              <Play className="h-4.5 w-4.5" />
            )}
          </button>
          <button
            type="button"
            onClick={() => onGoTo(index + 1)}
            disabled={isLast}
            aria-label={t('Next stop', 'Parada siguiente', 'Следующая остановка')}
            className={ICON_BUTTON}
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>
    </section>
  );
}
