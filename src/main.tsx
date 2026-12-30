import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LanguageProvider } from './lib/i18n';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Could not find #root element in index.html.');
}

createRoot(rootEl).render(
  <StrictMode>
    <LanguageProvider>
      <ErrorBoundary fullPage>
        <App />
      </ErrorBoundary>
    </LanguageProvider>
  </StrictMode>,
);
