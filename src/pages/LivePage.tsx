import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { LegChart } from '../components/LegChart';
import { Button, Empty, LoadError, LoadingRows, Panel, Tabs } from '../components/ui';
import { api } from '../lib/api';
import { ALERT_LABEL, clock, duration } from '../lib/format';
import { useNow, useTitle } from '../lib/hooks';
import { legStats, outcome } from '../lib/legs';
import { SectionTitle, Tile, Tiles } from '../ml/charts';
import { PageBody, SectionTabs } from '../ml/pages/Layout';
import type { FinishedLeg, ModelReport } from '../lib/types';

const FIRST_ROWS = 12;

export function LivePage() {
  useTitle('Live results');
  const now = useNow();
  const query = useQuery({
    queryKey: ['model'],
    queryFn: () => api<ModelReport>('GET', '/staff/model'),
    refetchInterval: 60_000,
  });

  return (
    <div className="-mt-8">
      <SectionTabs live />
      <PageBody>
        <section>
          <SectionTitle title="How it does on your trails">
            Real groups using the app: when they should have arrived, how often that was right, and what the alerts led to.
          </SectionTitle>
          {!query.data ? (
            <Panel>
              {query.isError ? <LoadError error={query.error} retry={() => void query.refetch()} /> : <LoadingRows />}
            </Panel>
          ) : (
            <div className="space-y-6">
              <Service report={query.data} now={now} />
              <Finished legs={query.data.live.recent} now={now} />
              <AlertOutcomes alerts={query.data.alerts} />
            </div>
          )}
        </section>
      </PageBody>
    </div>
  );
}

function Service({ report: { service, card }, now }: { report: ModelReport; now: number }) {
  return (
    <Panel className="px-4 py-3">
      <p className="font-medium">
        {service.up
          ? `The forecast service is running${service.since ? `, since ${clock(service.since, now)}` : ''}`
          : `The forecast service is not answering${service.since ? `, since ${clock(service.since, now)}` : ''}`}
      </p>
      <p className="mt-1 max-w-[80ch] text-muted">
        {service.up
          ? `It learned from ${card ? `${card.learnedHikes.toLocaleString('en-US')} recorded hikes by ${card.learnedHikers} people` : 'recorded hikes'}. It uses distance, climb, altitude, group size and the pace a group has shown so far.`
          : 'Groups are still tracked and still raise alerts. Until the service is back, new arrival times come from a simpler built-in formula.'}
      </p>
    </Panel>
  );
}

function Finished({ legs, now }: { legs: readonly FinishedLeg[]; now: number }) {
  const [route, setRoute] = useState('');
  const [view, setView] = useState<'chart' | 'table'>('chart');
  const [all, setAll] = useState(false);
  const routes = [...new Set(legs.map((l) => l.routeName))].sort();
  const shown = route ? legs.filter((l) => l.routeName === route) : legs;
  const stats = legStats(shown);
  const rows = all ? shown : shown.slice(0, FIRST_ROWS);

  if (!stats) {
    return (
      <Panel title="Finished legs">
        <Empty title="No finished legs yet">
          Once groups check in at checkpoints, this compares each arrival with its forecast.
        </Empty>
      </Panel>
    );
  }
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h3 className="display text-lg">Finished legs</h3>
        <div className="flex flex-wrap items-center gap-2">
          <select
            className="field w-56"
            aria-label="Route"
            value={route}
            onChange={(e) => {
              setRoute(e.target.value);
              setAll(false);
            }}
          >
            <option value="">All routes</option>
            {routes.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
          <Tabs
            label="View"
            value={view}
            onChange={setView}
            options={[
              { id: 'chart', label: 'Chart' },
              { id: 'table', label: 'Table' },
            ]}
          />
        </div>
      </div>
      <div className="mb-6">
        <Tiles className="sm:grid-cols-3">
          <Tile label="Arrived inside the usual range" value={`${stats.insidePct}%`} note="Goal: 80%" />
          <Tile label="Average miss" value={duration(stats.averageMissMin)} note="From the most likely time" />
          <Tile
            label="Finished legs"
            value={stats.count}
            note={stats.formulaCount > 0 ? `${stats.formulaCount} used the built-in formula` : 'All used the model'}
          />
        </Tiles>
      </div>
      <Panel className="overflow-hidden">
        {view === 'chart' ? <LegChart legs={rows} now={now} /> : <LegTable legs={rows} now={now} />}
        {shown.length > FIRST_ROWS && (
          <div className="border-t p-2">
            <Button small variant="ghost" onClick={() => setAll(!all)}>
              {all ? 'Show fewer' : `Show all ${shown.length}`}
            </Button>
          </div>
        )}
      </Panel>
    </section>
  );
}

const TH = 'px-4 py-2 font-medium';
const TD = 'px-4 py-2.5';

function LegTable({ legs, now }: { legs: readonly FinishedLeg[]; now: number }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] text-left">
        <thead className="text-[13px] text-muted">
          <tr className="border-b">
            <th className={TH}>Leg</th>
            <th className={TH}>Left</th>
            <th className={TH}>Usual arrival</th>
            <th className={TH}>Most likely</th>
            <th className={TH}>Arrived</th>
            <th className={TH}>Result</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {legs.map((l) => (
            <tr key={l.id}>
              <td className={TD}>{l.legName}</td>
              <td className={`${TD} whitespace-nowrap`}>{clock(l.departedAt, now)}</td>
              <td className={TD}>
                {duration(l.earliestMin)} to {duration(l.latestMin)}
              </td>
              <td className={TD}>{duration(l.expectedMin)}</td>
              <td className={TD}>{duration(l.actualMin)}</td>
              <td className={TD}>{outcome(l)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function AlertOutcomes({ alerts }: { alerts: ModelReport['alerts'] }) {
  if (alerts.length === 0) return null;
  return (
    <Panel title="What the alerts led to">
      <ul className="divide-y">
        {alerts.map((a) => (
          <li key={a.step} className="flex flex-wrap justify-between gap-x-6 px-4 py-3">
            <span className="font-medium">{ALERT_LABEL[a.step]}</span>
            <span className="text-muted">
              {a.count} so far{a.arrived > 0 && `, ${a.arrived} later checked in`}
            </span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
