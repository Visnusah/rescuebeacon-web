import { useQuery } from '@tanstack/react-query';
import { LogOut } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { api } from '../lib/api';
import { DEMO, useAuth, useStaff } from '../lib/auth';
import { ROLE_LABEL } from '../lib/format';
import { useRoutes } from '../lib/hooks';
import type { GroupsResponse, StaffRole } from '../lib/types';
import { ThemeButton } from './ThemeButton';
import { ICON, IconButton } from './ui';

interface NavItem {
  readonly to: string;
  readonly label: string;
  /** Everyone when left out. */
  readonly roles?: readonly StaffRole[];
}
const NAV: readonly NavItem[] = [
  { to: '/analytics', label: 'Analytics', roles: ['admin', 'coordinator'] },
  { to: '/groups', label: 'Groups' },
  { to: '/routes', label: 'Routes' },
  { to: '/stations', label: 'Base stations' },
  { to: '/signs', label: 'QR signs' },
  { to: '/staff', label: 'People', roles: ['admin'] },
  { to: '/audit', label: 'Audit log', roles: ['admin'] },
];

/** An SOS has to be visible from every page, not only from the list of groups. */
function SosCount() {
  const { data } = useQuery({
    queryKey: ['groups', 'active'],
    queryFn: () => api<GroupsResponse>('GET', '/staff/groups'),
    refetchInterval: 30_000,
    refetchIntervalInBackground: true,
  });
  const count = data?.groups.filter((g) => g.live?.level === 'red').length ?? 0;
  return count > 0 ? (
    <span className="rounded-full bg-sos-fill px-2 text-[13px] leading-5 font-medium text-white">{count} SOS</span>
  ) : null;
}

export function Shell({ children }: { children: ReactNode }) {
  const staff = useStaff();
  const { signOut } = useAuth();
  const navigate = useNavigate();
  const routes = useRoutes();
  const post = routes.data?.routes
    .flatMap((r) => r.checkpoints)
    .find((c) => c.id === staff.checkpointAssigned)?.name;

  return (
    <div className="min-h-dvh overflow-x-clip">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-fill px-4 py-2 text-on-fill focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <header className="border-b bg-panel">
        <div className="mx-auto flex max-w-[1264px] flex-wrap items-center gap-x-8 px-4 sm:px-8">
          <Link to="/" className="flex h-16 items-center gap-2.5">
            <img src="/icon.svg" alt="" className="size-7 rounded-md" />
            <span className="display text-lg">RescueBeacon</span>
            {DEMO && <span className="text-[13px] text-muted">Demo</span>}
          </Link>
          <nav
            aria-label="Main"
            className="order-last -mx-4 flex w-[calc(100%+32px)] gap-6 overflow-x-auto px-4 lg:order-none lg:mx-0 lg:w-auto lg:flex-1 lg:px-0"
          >
            {NAV.filter((n) => !n.roles || n.roles.includes(staff.role)).map(({ to, label }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) =>
                  `flex h-10 shrink-0 items-center gap-2 font-medium transition-colors duration-150 lg:h-16 ${
                    isActive ? 'text-accent' : 'text-muted hover:text-text'
                  }`
                }
              >
                {label}
                {to === '/groups' && <SosCount />}
              </NavLink>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-1">
            <div className="mr-2 hidden max-w-44 text-right leading-[18px] xl:block">
              <div className="truncate text-[13px] font-medium">{staff.fullName}</div>
              <div className="truncate text-[13px] text-muted">
                {ROLE_LABEL[staff.role]}
                {post && `, ${post}`}
              </div>
            </div>
            <ThemeButton />
            <IconButton
              label="Sign out"
              onClick={() => {
                // The next person may have another role, so don't leave them on this page.
                void navigate('/');
                void signOut();
              }}
            >
              <LogOut {...ICON} />
            </IconButton>
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-[1264px] px-4 pt-8 pb-16 outline-none sm:px-8">
        {children}
      </main>
    </div>
  );
}
