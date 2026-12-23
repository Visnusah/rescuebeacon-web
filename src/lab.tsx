/** The analytics pages alone, for the one-file version (`bun run lab`). No sign-in, no server, no live data. */
import { StrictMode, useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Link, MemoryRouter, Navigate, Route, Routes, useLocation } from 'react-router';
import mark from '../public/icon.svg?raw';
import { ThemeButton } from './components/ThemeButton';
import './index.css';
import { Analytics } from './ml/Analytics';

function Lab() {
  const main = useRef<HTMLElement>(null);
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return (
    <div className="min-h-dvh overflow-x-clip">
      <button
        type="button"
        onClick={() => main.current?.focus()}
        className="sr-only z-50 rounded-lg bg-fill px-4 py-2 text-on-fill focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </button>
      <header className="border-b bg-panel">
        <div className="mx-auto flex h-16 max-w-[1264px] items-center justify-between gap-4 px-4 sm:px-8">
          <Link to="/analytics" className="flex items-center gap-2.5">
            <img src={`data:image/svg+xml,${encodeURIComponent(mark)}`} alt="" className="size-7 rounded-md" />
            <span className="display text-lg">RescueBeacon</span>
            <span className="text-[13px] text-muted">Analytics</span>
          </Link>
          <ThemeButton />
        </div>
      </header>
      <main ref={main} tabIndex={-1} className="mx-auto max-w-[1264px] px-4 pt-8 pb-16 outline-none sm:px-8">
        <Routes>
          <Route path="analytics/*" element={<Analytics live={false} />} />
          <Route path="*" element={<Navigate to="/analytics" replace />} />
        </Routes>
      </main>
    </div>
  );
}

/** Preview panes and embedded frames have no address to keep the page in. */
const Router = /^(file|https?):$/.test(window.location.protocol) ? HashRouter : MemoryRouter;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router>
      <Lab />
    </Router>
  </StrictMode>
);
