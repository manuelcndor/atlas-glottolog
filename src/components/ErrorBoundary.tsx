import { Component, type ErrorInfo, type ReactNode } from 'react';
import { useLang } from '../lib/i18n';

interface ErrorFallbackProps {
  fullPage?: boolean;
  onSwitchTo2D?: () => void;
}

function ErrorFallback({ fullPage, onSwitchTo2D }: ErrorFallbackProps) {
  const { t } = useLang();

  return (
    <div
      role="alert"
      className={`flex w-full flex-col items-center justify-center gap-3 bg-[var(--bg-canvas)] px-6 text-center ${
        fullPage ? 'min-h-screen' : 'h-full'
      }`}
    >
      <p className="font-serif-editorial text-xl text-[var(--text-primary)]">
        {t('This view could not be displayed', 'No se pudo mostrar esta vista', 'Не удалось показать этот раздел')}
      </p>
      <p className="max-w-md text-xs leading-relaxed text-[var(--text-secondary)]">
        {t(
          'The atlas may have been updated, or the connection may have failed. Reloading usually fixes it.',
          'Puede que el atlas se haya actualizado o que fallara la conexión. Recargar suele solucionarlo.',
          'Возможно, атлас обновился или пропало соединение. Обычно помогает перезагрузка.',
        )}
      </p>
      <div className="mt-1 flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex h-8 cursor-pointer items-center rounded-md bg-[var(--text-primary)] px-3.5 text-xs font-medium text-[var(--bg-canvas)] transition-opacity hover:opacity-90"
        >
          {t('Reload', 'Recargar', 'Перезагрузить')}
        </button>
        {onSwitchTo2D && (
          <button
            type="button"
            onClick={onSwitchTo2D}
            className="inline-flex h-8 cursor-pointer items-center rounded-md border border-[var(--border-color)] bg-[var(--bg-panel)] px-3.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-subtle)]"
          >
            {t('Open the 2D tree', 'Abrir el árbol 2D', 'Открыть 2D-древо')}
          </button>
        )}
      </div>
    </div>
  );
}

interface ErrorBoundaryProps extends ErrorFallbackProps {
  children: ReactNode;
}

/** Contains render errors and failed lazy chunks, which would otherwise unmount the whole app. */
export class ErrorBoundary extends Component<ErrorBoundaryProps, { hasError: boolean }> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('Atlas view crashed:', error, info.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <ErrorFallback fullPage={this.props.fullPage} onSwitchTo2D={this.props.onSwitchTo2D} />
    );
  }
}
