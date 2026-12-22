import { useEffect, type ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router';
import { Shell } from './components/Shell';
import { Empty } from './components/ui';
import { useAuth, useStaff } from './lib/auth';
import type { StaffRole } from './lib/types';
import { AuditPage } from './pages/AuditPage';
import { GroupPage } from './pages/GroupPage';
import { GroupsPage } from './pages/GroupsPage';
import { RoutePage } from './pages/RoutePage';
import { RoutesPage } from './pages/RoutesPage';
import { SignInPage } from './pages/SignInPage';
import { SignsPage } from './pages/SignsPage';
import { StaffPage } from './pages/StaffPage';
import { StationsPage } from './pages/StationsPage';

/** Hides a page from other roles. The API refuses them as well; this only avoids dead ends. */
function Only({ role, children }: { role: StaffRole; children: ReactNode }) {
  return useStaff().role === role ? children : <NotFound />;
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
        <Route index element={<Navigate to="/groups" replace />} />
        <Route path="groups" element={<GroupsPage />} />
        <Route path="groups/:trekId" element={<GroupPage />} />
        <Route path="routes" element={<RoutesPage />} />
        <Route path="routes/:routeId" element={<RoutePage />} />
        <Route path="signs" element={<SignsPage />} />
        <Route path="stations" element={<StationsPage />} />
        <Route
          path="staff"
          element={
            <Only role="admin">
              <StaffPage />
            </Only>
          }
        />
        <Route
          path="audit"
          element={
            <Only role="admin">
              <AuditPage />
            </Only>
          }
        />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </Shell>
  );
}
