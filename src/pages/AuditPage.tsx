import { useQuery } from '@tanstack/react-query';
import { Empty, LoadError, LoadingRows, PageHeader, Panel } from '../components/ui';
import { api } from '../lib/api';
import { clock } from '../lib/format';
import { useNow, useTitle } from '../lib/hooks';
import type { AuditEntry } from '../lib/types';

export function AuditPage() {
  useTitle('Audit log');
  const now = useNow();
  const query = useQuery({
    queryKey: ['audit'],
    queryFn: () => api<{ entries: AuditEntry[] }>('GET', '/staff/audit'),
  });
  return (
    <>
      <PageHeader title="Audit log" detail="The last 200 changes to routes, signs, stations and people." />
      <Panel>
        {query.isPending ? (
          <LoadingRows />
        ) : query.isError ? (
          <LoadError error={query.error} retry={() => void query.refetch()} />
        ) : query.data.entries.length === 0 ? (
          <Empty title="No changes yet" />
        ) : (
          <ol className="divide-y">
            {query.data.entries.map((e) => (
              <li key={e.id} className="grid gap-x-6 px-4 py-3 sm:grid-cols-[1fr_auto]">
                <div>
                  <span className="font-medium">{e.action}</span>{' '}
                  <span className="text-muted">{e.target}</span>
                </div>
                <div className="text-muted">
                  {e.byName}, {clock(e.at, now)}
                </div>
              </li>
            ))}
          </ol>
        )}
      </Panel>
    </>
  );
}
