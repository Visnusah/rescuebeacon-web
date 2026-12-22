import {
  Footprints,
  House,
  LogOut,
  Moon,
  QrCode,
  Route as RouteIcon,
  ScrollText,
  Sun,
  Users,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink, useNavigate } from 'react-router';
import { DEMO, useAuth, useStaff } from '../lib/auth';
import { ROLE_LABEL } from '../lib/format';
import { useRoutes } from '../lib/hooks';
import { ICON, IconButton } from './ui';

const NAV = [
  { to: '/groups', label: 'Groups', icon: Footprints },
  { to: '/routes', label: 'Routes', icon: RouteIcon },
  { to: '/stations', label: 'Base stations', icon: House },
  { to: '/signs', label: 'QR signs', icon: QrCode },
  { to: '/staff', label: 'People', icon: Users, admin: true },
  { to: '/audit', label: 'Audit log', icon: ScrollText, admin: true },
] as const;

function ThemeButton() {
  const [theme, setTheme] = useState(document.documentElement.dataset.theme ?? 'dark');
  const next = theme === 'dark' ? 'light' : 'dark';
  return (
    <IconButton
      label={`Switch to ${next} theme`}
      onClick={() => {
        document.documentElement.dataset.theme = next;
        localStorage.setItem('rb.theme', next);
        setTheme(next);
      }}
    >
      {theme === 'dark' ? <Sun {...ICON} /> : <Moon {...ICON} />}
    </IconButton>
  );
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
    <div className="min-h-dvh lg:grid lg:grid-cols-[240px_1fr]">
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-fill px-4 py-2 text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Skip to content
      </a>
      <aside className="flex flex-col border-b bg-panel lg:sticky lg:top-0 lg:h-dvh lg:border-r lg:border-b-0">
        <div className="flex items-center gap-2.5 px-4 pt-4 pb-2 lg:pt-5 lg:pb-5">
          <img src="/icon.svg" alt="" className="size-7 rounded-md" />
          <span className="font-semibold">RescueBeacon</span>
          {DEMO && <span className="ml-auto text-[13px] text-muted">Demo</span>}
        </div>
        <nav aria-label="Main" className="flex gap-1 overflow-x-auto px-3 pb-2 lg:flex-col lg:pb-0">
          {NAV.filter((n) => !('admin' in n) || staff.role === 'admin').map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex h-9 shrink-0 items-center gap-2.5 rounded-lg px-2.5 font-medium transition-colors duration-150 ${
                  isActive ? 'bg-raised text-text' : 'text-muted hover:text-text'
                }`
              }
            >
              <Icon {...ICON} size={18} />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-1 border-t px-4 py-3 lg:mt-auto">
          <div className="min-w-0 flex-1">
            <div className="truncate font-medium">{staff.fullName}</div>
            <div className="truncate text-[13px] text-muted">
              {ROLE_LABEL[staff.role]}
              {post && `, ${post}`}
            </div>
          </div>
          <ThemeButton />
          <IconButton label="Sign out" 
            onClick={() => {
              // The next person may have another role, so don't leave them on this page.
              void navigate('/');
              void signOut();
            }}
          >
            <LogOut {...ICON} />
          </IconButton>
        </div>
      </aside>
      <main id="main" tabIndex={-1} className="min-w-0 px-4 py-6 outline-none sm:px-8 lg:py-8">
        <div className="mx-auto max-w-[1200px]">{children}</div>
      </main>
    </div>
  );
}
