import { ArrowRight } from 'lucide-react';
import { Component, Suspense, useEffect, useRef, type ReactNode } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { Button, buttonClass, Empty, ICON, LoadingRows, Panel } from '../../components/ui';

const TABS = [
  { to: '/analytics', label: 'Overview' },
  { to: '/analytics/forecast', label: 'Forecast lab' },
  { to: '/analytics/trek', label: 'Trek planner' },
  { to: '/analytics/walking-times', label: 'Walking times' },
  { to: '/analytics/alerts', label: 'Alerts' },
  { to: '/analytics/search', label: 'Search and delivery' },
  { to: '/analytics/data', label: 'Data' },
];

export function SectionTabs({ live }: { live: boolean }) {
  const tabs = useRef<HTMLElement>(null);
  // On a phone the open tab can lie outside the row.
  useEffect(() => {
    const row = tabs.current;
    const open = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (row && open) row.scrollLeft = open.offsetLeft - row.offsetLeft - (row.clientWidth - open.offsetWidth) / 2;
  }, []);
  return (
    <div className="bleed sticky top-0 z-20 border-b bg-panel">
      <div className="mx-auto flex max-w-[1264px] items-center gap-6 px-4 sm:px-8">
        <nav ref={tabs} aria-label="Analytics" className="flex min-w-0 flex-1 gap-6 overflow-x-auto">
          {[...TABS, ...(live ? [{ to: '/analytics/live', label: 'Live results' }] : [])].map((t) => (
            <NavLink
              key={t.to}
              to={t.to}
              end
              className={({ isActive }) =>
                `flex h-14 shrink-0 items-center border-b-2 font-medium transition-colors duration-150 ${
                  isActive ? 'border-accent text-accent' : 'border-transparent text-muted hover:text-text'
                }`
              }
            >
              {t.label}
            </NavLink>
          ))}
        </nav>
        <div className="hidden xl:block">
          <Link to="/analytics/forecast" className={buttonClass('primary', true)}>
            Try a forecast
            <ArrowRight {...ICON} />
          </Link>
        </div>
      </div>
    </div>
  );
}

/** Everything under a page's tabs; pages are spaced evenly and never touch the tab bar. */
export function PageBody({ children }: { children: ReactNode }) {
  return <div className="space-y-12 pt-10">{children}</div>;
}

class LoadGuard extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  override render() {
    return this.state.failed ? (
      <Panel className="mt-10">
        <Empty title="This didn’t load">
          <Button small className="mt-4" onClick={() => window.location.reload()}>
            Reload the page
          </Button>
        </Empty>
      </Panel>
    ) : (
      this.props.children
    );
  }
}

export function AnalyticsLayout() {
  return (
    <div className="-mt-8">
      <LoadGuard>
        <Suspense
          fallback={
            <Panel className="mt-10">
              <LoadingRows />
            </Panel>
          }
        >
          <Outlet />
        </Suspense>
      </LoadGuard>
    </div>
  );
}
