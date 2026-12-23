import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ImportRoutes } from '../components/ImportRoutes';
import { RouteForm } from '../components/RouteForm';
import { Button, Empty, errorText, LoadError, LoadingRows, PageHeader, Panel, Tabs, Tag, useToast } from '../components/ui';
import { api } from '../lib/api';
import { useStaff } from '../lib/auth';
import { saveFile } from '../lib/download';
import { DIFFICULTY_LABEL } from '../lib/format';
import { useRoutes, useTitle } from '../lib/hooks';

type Filter = 'all' | 'published' | 'draft';
/** Below this many, everything is on one screen and a search box is only clutter. */
const SEARCH_FROM = 8;

export function RoutesPage() {
  useTitle('Routes');
  const isAdmin = useStaff().role === 'admin';
  const navigate = useNavigate();
  const toast = useToast();
  const query = useRoutes();
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const exportCsv = useMutation({
    mutationFn: () => api<{ csv: string }>('GET', '/staff/routes/export'),
    onSuccess: ({ csv }) => saveFile('rescuebeacon-routes.csv', csv),
    onError: (error) => toast(errorText(error)),
  });
  const routes = query.data?.routes ?? [];
  const term = search.trim().toLowerCase();
  const visible = routes.filter(
    (r) =>
      (filter === 'all' || r.published === (filter === 'published')) &&
      (!term || `${r.name} ${r.region}`.toLowerCase().includes(term))
  );
  const drafts = routes.filter((r) => !r.published).length;

  return (
    <>
      <PageHeader title="Routes" detail="Published routes can be chosen in the app.">
        {isAdmin && (
          <>
            {routes.length > 0 && (
              <Button busy={exportCsv.isPending} onClick={() => exportCsv.mutate()}>
                Export CSV
              </Button>
            )}
            <Button onClick={() => setImporting(true)}>Import CSV</Button>
            <Button variant="primary" onClick={() => setCreating(true)}>
              New route
            </Button>
          </>
        )}
      </PageHeader>
      {routes.length > SEARCH_FROM && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <Tabs<Filter>
            label="Show"
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'All', count: routes.length },
              { id: 'published', label: 'Published', count: routes.length - drafts },
              { id: 'draft', label: 'Drafts', count: drafts },
            ]}
          />
          <input
            type="search"
            className="field w-64"
            placeholder="Route or region"
            aria-label="Search routes"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      )}
      <Panel className="overflow-hidden">
        {query.isPending ? (
          <LoadingRows rows={3} />
        ) : query.isError ? (
          <LoadError error={query.error} retry={() => void query.refetch()} />
        ) : routes.length === 0 ? (
          <Empty title="No routes yet">
            {isAdmin ? (
              <>
                <p>Create one, or import the list of well-known Nepal treks and check it.</p>
                <Button className="mt-4" onClick={() => setImporting(true)}>
                  Import routes
                </Button>
              </>
            ) : (
              'An admin adds them here.'
            )}
          </Empty>
        ) : visible.length === 0 ? (
          <Empty title="No route matches" />
        ) : (
          <ul className="divide-y">
            {visible.map((r) => (
              <li key={r.id}>
                <Link
                  to={`/routes/${r.id}`}
                  className="grid gap-x-6 gap-y-1 px-4 py-4 transition-colors duration-150 hover:bg-raised focus-visible:-outline-offset-2 sm:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)_auto] sm:items-center"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium">{r.name}</div>
                    <div className="truncate text-muted">{r.region}</div>
                    {r.legs?.some((l) => l.long) && (
                      <div className="text-[13px]">Has a stretch too far for one walk</div>
                    )}
                  </div>
                  <div className="text-muted">
                    {r.checkpoints.length} checkpoint{r.checkpoints.length === 1 ? '' : 's'} ·{' '}
                    {r.totalDistanceKm} km
                    <br />
                    {DIFFICULTY_LABEL[r.difficulty]} · {r.maxElevationM.toLocaleString('en-US')} m
                  </div>
                  <div className="flex items-center gap-2 sm:w-52 sm:justify-end">
                    {(r.activeGroups ?? 0) > 0 && (
                      <span className="text-muted">
                        {r.activeGroups} group{r.activeGroups === 1 ? '' : 's'} on it
                      </span>
                    )}
                    <Tag>{r.published ? 'Published' : 'Draft'}</Tag>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {importing && <ImportRoutes onClose={() => setImporting(false)} />}
      {creating && (
        <RouteForm onClose={() => setCreating(false)} onSaved={(route) => void navigate(`/routes/${route.id}`)} />
      )}
    </>
  );
}
