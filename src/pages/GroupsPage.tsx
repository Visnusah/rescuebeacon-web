import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { TrailLine } from '../components/TrailLine';
import {
  Button,
  Empty,
  LoadError,
  LoadingRows,
  PageHeader,
  Panel,
  StatusBadge,
  Tabs,
} from '../components/ui';
import { LogDialog } from '../components/LogDialog';
import { api } from '../lib/api';
import { useStaff } from '../lib/auth';
import { ago, arrivingAt, clock, hikers, LOG_LABEL, nextLine } from '../lib/format';
import { useNow } from '../lib/hooks';
import type { Group, GroupsResponse, Level } from '../lib/types';

type Tab = 'arriving' | 'trail' | 'closed';
type LevelFilter = 'all' | Level;

export function GroupsPage() {
  const staff = useStaff();
  const isWard = staff.role === 'shop_viewer';
  const [tab, setTab] = useState<Tab>(isWard ? 'arriving' : 'trail');
  const [filter, setFilter] = useState<LevelFilter>('all');
  const [search, setSearch] = useState('');
  const [logFor, setLogFor] = useState<Group | null>(null);
  const now = useNow();

  const active = useQuery({
    queryKey: ['groups', 'active'],
    queryFn: () => api<GroupsResponse>('GET', '/staff/groups'),
    refetchInterval: 30_000,
    // Keeps the SOS count in the tab title current while staff work elsewhere.
    refetchIntervalInBackground: true,
  });
  const closed = useQuery({
    queryKey: ['groups', 'completed'],
    queryFn: () => api<GroupsResponse>('GET', '/staff/groups?status=completed'),
    enabled: tab === 'closed',
  });

  const groups = active.data?.groups ?? [];
  const count = (level: Level) => groups.filter((g) => g.live?.level === level).length;
  const sosCount = count('red');
  useEffect(() => {
    document.title = sosCount > 0 ? `(${sosCount} SOS) RescueBeacon` : 'Groups · RescueBeacon';
  }, [sosCount]);

  const query = tab === 'closed' ? closed : active;
  const term = search.trim().toLowerCase();
  const visible = (tab === 'closed' ? (closed.data?.groups ?? []) : groups).filter(
    (g) =>
      (tab === 'closed' || filter === 'all' || g.live?.level === filter) &&
      (!term ||
        `${g.leaderName} ${g.groupCode} ${g.routeName}`.toLowerCase().includes(term))
  );
  const arriving = arrivingAt(groups, staff.checkpointAssigned);
  const model = active.data?.model;

  return (
    <>
      <PageHeader
        title="Groups"
        detail={
          active.dataUpdatedAt > 0 && (
            <span className={active.isError ? 'text-sos' : undefined}>
              {active.isError ? 'Not updating. Last data from ' : 'Updated '}
              {clock(new Date(active.dataUpdatedAt).toISOString(), now)}
            </span>
          )
        }
      >
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Leader, group code or route"
          aria-label="Search groups"
          className="field w-64"
        />
      </PageHeader>

      {model && !model.up && (
        <p role="status" className="mb-4 rounded-lg border border-line-strong bg-panel px-4 py-3">
          <span className="font-medium">
            The forecast service is not answering{model.since ? `, since ${clock(model.since, now)}` : ''}.
          </span>{' '}
          <span className="text-muted">
            Groups are still tracked. Until it is back, new arrival times come from a simpler built-in formula.
          </span>
        </p>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Tabs<Tab>
          label="View"
          value={tab}
          onChange={setTab}
          options={[
            ...(isWard
              ? [{ id: 'arriving' as const, label: 'Arriving here', count: arriving.length }]
              : []),
            { id: 'trail', label: 'On the trail', count: groups.length },
            { id: 'closed', label: 'Closed' },
          ]}
        />
        {tab === 'trail' && (
          <Tabs<LevelFilter>
            label="Status"
            value={filter}
            onChange={setFilter}
            options={[
              { id: 'all', label: 'All' },
              { id: 'red', label: 'SOS', count: count('red') },
              { id: 'orange', label: 'Verifying', count: count('orange') },
              { id: 'yellow', label: 'Late', count: count('yellow') },
              { id: 'green', label: 'On schedule', count: count('green') },
            ]}
          />
        )}
      </div>

      <Panel className="overflow-hidden">
        {query.isPending ? (
          <LoadingRows />
        ) : query.isError && !query.data ? (
          <LoadError error={query.error} retry={() => void query.refetch()} />
        ) : tab === 'arriving' ? (
          arriving.length === 0 ? (
            <Empty title="Nobody is due at your checkpoint">
              Groups appear here once their plan includes it.
            </Empty>
          ) : (
            <ul className="divide-y">
              {arriving
                .filter(({ group }) => visible.includes(group) || !term)
                .map(({ group, dueISO, latestISO }) => {
                  const late = Date.parse(latestISO ?? dueISO) < now;
                  return (
                    <li key={group.trekId} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
                      <div className="w-28">
                        <div className="text-base font-semibold">{clock(dueISO, now)}</div>
                        <div className="text-[13px] text-muted">
                          {latestISO ? `by ${clock(latestISO, now)}` : 'their plan'}
                        </div>
                      </div>
                      <div className="min-w-48 flex-1">
                        <Link to={`/groups/${group.trekId}`} className="font-medium hover:underline">
                          {group.leaderName}
                        </Link>
                        <div className="text-muted">
                          {group.groupCode} · {hikers(group.hikerCount)}
                          {late && ' · not seen yet'}
                        </div>
                      </div>
                      <StatusBadge live={group.live} />
                      {group.sighting?.checkpointName ? (
                        <span className="text-muted">
                          Seen {ago(group.sighting.at, now)}, {hikers(group.sighting.headcount)}
                        </span>
                      ) : (
                        <Button small onClick={() => setLogFor(group)}>
                          Log sighting
                        </Button>
                      )}
                    </li>
                  );
                })}
            </ul>
          )
        ) : visible.length === 0 ? (
          <Empty title={term || filter !== 'all' ? 'No group matches' : 'No groups here'}>
            {!term &&
              filter === 'all' &&
              (tab === 'closed'
                ? 'Finished treks are listed here.'
                : 'A group appears when its leader starts a trek and the phone has signal.')}
          </Empty>
        ) : (
          <ul className="divide-y">
            {visible.map((g) => (
              <li key={g.trekId}>
                {tab === 'closed' ? <ClosedRow group={g} now={now} /> : <GroupRow group={g} now={now} />}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {logFor && <LogDialog kind="sighting" group={logFor} onClose={() => setLogFor(null)} />}
    </>
  );
}

const ROW =
  'grid gap-x-6 gap-y-3 px-4 py-4 transition-colors duration-150 hover:bg-raised focus-visible:-outline-offset-2';

function GroupRow({ group, now }: { group: Group; now: number }) {
  const { live, handling } = group;
  return (
    <Link
      to={`/groups/${group.trekId}`}
      className={`${ROW} lg:grid-cols-[minmax(180px,1fr)_minmax(200px,1.1fr)_minmax(260px,1.6fr)]`}
    >
      <div className="min-w-0">
        <div className="truncate font-medium">{group.leaderName}</div>
        <div className="truncate text-muted">
          {group.groupCode} · {hikers(group.hikerCount)}
        </div>
      </div>
      <div className="min-w-0">
        <StatusBadge live={live} />
        <div className="truncate text-muted">{live ? nextLine(live, now) : 'Waiting for the phone'}</div>
        {handling ? (
          <div className="truncate text-[13px] text-muted">
            {LOG_LABEL[handling.kind]} by {handling.byName}
          </div>
        ) : (
          live?.advice && <div className="text-[13px] font-medium">Nobody has followed up yet</div>
        )}
      </div>
      <div className="min-w-0">
        <div className="mb-2 truncate text-[13px] text-muted">{group.routeName}</div>
        {live && <TrailLine live={live} compact />}
      </div>
    </Link>
  );
}

function ClosedRow({ group, now }: { group: Group; now: number }) {
  return (
    <Link to={`/groups/${group.trekId}`} className={`${ROW} sm:grid-cols-[1fr_1.4fr_1fr]`}>
      <div>
        <div className="font-medium">{group.leaderName}</div>
        <div className="text-muted">{hikers(group.hikerCount)}</div>
      </div>
      <div className="self-center text-muted">{group.routeName}</div>
      <div className="self-center text-muted sm:text-right">
        {group.closedByStaff ? `Closed by ${group.closedByStaff.byName}` : 'Checked in at base'}
        <br />
        {clock(group.completedAt, now)}
      </div>
    </Link>
  );
}
