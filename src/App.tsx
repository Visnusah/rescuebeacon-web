import { useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { Analytics } from './ml/Analytics';
import { RightNow } from './components/RightNow';
import { Shell } from './components/Shell';
import { Empty } from './components/ui';
import { useAuth, useStaff } from './lib/auth';
import type { StaffRole } from './lib/types';
import { AuditPage } from './pages/AuditPage';
import { GroupPage } from './pages/GroupPage';
import { GroupsPage } from './pages/GroupsPage';
import { LivePage } from './pages/LivePage';
import { RoutePage } from './pages/RoutePage';
import { RoutesPage } from './pages/RoutesPage';
import { SignInPage } from './pages/SignInPage';
import { SignsPage } from './pages/SignsPage';
import { StaffPage } from './pages/StaffPage';
import { StationsPage } from './pages/StationsPage';

/** Hides a page from other roles. The API refuses them as well; this only avoids dead ends. */
function Only({ roles, children }: { roles: readonly StaffRole[]; children: ReactNode }) {
  return roles.includes(useStaff().role) ? children : <NotFound />;
}

function NotFound() {
  return <Empty title="Page not found">Check the address, or pick a page from the menu.</Empty>;
}

export function App() {
  const { session } = useAuth();
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  if (session.kind !== 'ready') return <SignInPage />;
  return (
    <Shell>
      <Routes>
        <Route index element={<Navigate to={session.staff.role === 'admin' ? '/analytics' : '/groups'} replace />} />
        <Route path="groups" element={<GroupsPage />} />
        <Route path="groups/:trekId" element={<GroupPage />} />
        <Route path="routes" element={<RoutesPage />} />
        <Route path="routes/:routeId" element={<RoutePage />} />
        <Route path="signs" element={<SignsPage />} />
        <Route path="stations" element={<StationsPage />} />
        <Route
          path="analytics/live"
          element={
            <Only roles={['admin', 'coordinator']}>
              <LivePage />
            </Only>
          }
        />
        <Route
          path="analytics/*"
          element={
            <Only roles={['admin', 'coordinator']}>
              <Analytics live now={<RightNow />} />
            </Only>
          }
        />
        <Route path="forecasts" element={<Navigate to="/analytics/live" replace />} />
        <Route
          path="staff"
          element={
            <Only roles={['admin']}>
              <StaffPage />
            </Only>
          }
        />
        <Route
          path="audit"
          element={
            <Only roles={['admin']}>
              <AuditPage />
            </Only>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Shell>
  );
}
