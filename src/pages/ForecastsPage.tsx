import { useQuery } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { LegChart } from '../components/LegChart';
import { Button, Empty, LoadError, LoadingRows, PageHeader, Panel, Tabs } from '../components/ui';
import { api } from '../lib/api';
import { ALERT_LABEL, clock, duration } from '../lib/format';
import { useNow, useTitle } from '../lib/hooks';
import { legStats, outcome } from '../lib/legs';
import type { FinishedLeg, ModelCard, ModelReport } from '../lib/types';

const FIRST_ROWS = 12;

export function ForecastsPage() {
  useTitle('Forecasts');
  const now = useNow();
  const query = useQuery({
    queryKey: ['model'],
    queryFn: () => api<ModelReport>('GET', '/staff/model'),
    refetchInterval: 60_000,
  });

  return (
    <>
      <PageHeader
        title="Forecasts"
        detail="When groups should arrive, how often that was right, and what the alerts led to."
      />
      {!query.data ? (
        <Panel>
          {query.isError ? <LoadError error={query.error} retry={() => void query.refetch()} /> : <LoadingRows />}
        </Panel>
      ) : (
        <div className="space-y-6">
          <Service report={query.data} now={now} />
          <Finished legs={query.data.live.recent} now={now} />
          <AlertOutcomes alerts={query.data.alerts} />
          {query.data.card && <Tested card={query.data.card} />}
          <Limits />
        </div>
      )}
    </>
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
      <Panel title="On your trails">
        <Empty title="No finished legs yet">
          Once groups check in at checkpoints, this compares each arrival with its forecast.
        </Empty>
      </Panel>
    );
  }
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-base font-semibold">On your trails</h2>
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
      <Panel className="overflow-hidden">
        <dl className="grid border-b sm:grid-cols-3 sm:divide-x">
          <Stat label="Arrived inside the usual range" value={`${stats.insidePct}%`} note="About 80% is what it aims for" />
          <Stat label="Average miss" value={duration(stats.averageMissMin)} note="From the most likely time" />
          <Stat
            label="Finished legs"
            value={String(stats.count)}
            note={stats.formulaCount > 0 ? `${stats.formulaCount} used the built-in formula` : 'All used the model'}
          />
        </dl>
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

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="px-4 py-4">
      <dt className="text-muted">{label}</dt>
      <dd>
        <span className="block text-2xl leading-9 font-semibold tracking-[-0.01em]">{value}</span>
        <span className="text-[13px] text-muted">{note}</span>
      </dd>
    </div>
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

/** Test results from apps/ml. Every row says what it was measured on. */
function Tested({ card }: { card: ModelCard }) {
  const { transit, detector, zone } = card;
  const area = (holds: number, share: number) => `${holds}%, covering ${share}% of the leg`;
  const rows: { what: string; now: ReactNode; before: ReactNode; on: 'Real hikes' | 'Simulated' }[] = [
    {
      what: 'Average miss on one leg',
      now: duration(transit.typicalErrorMin),
      before: duration(transit.oldRuleErrorMin),
      on: 'Real hikes',
    },
    { what: 'Arrivals inside the usual range', now: `${transit.insideRangePct}%`, before: 'Gave no range', on: 'Real hikes' },
    {
      what: 'False alerts for every 100 treks',
      now: detector.falsePer100Treks,
      before: detector.oldRuleFalsePer100Treks,
      on: 'Simulated',
    },
    {
      what: 'Silent groups in trouble that it notices',
      now: `${detector.caughtPct}%`,
      before: `${detector.oldRuleCaughtPct}%`,
      on: 'Simulated',
    },
    {
      what: 'Time to notice them, for half of the cases',
      now: `${detector.hoursToNotice} h`,
      before: `${detector.oldRuleHoursToNotice} h`,
      on: 'Simulated',
    },
    {
      what: 'Search area holds the group after an SOS',
      now: area(zone.sosHoldsPct, zone.sosShareOfLegPct),
      before: area(zone.sosOldHoldsPct, zone.sosOldShareOfLegPct),
      on: 'Simulated',
    },
    {
      what: 'Search area holds a silent group',
      now: area(zone.silentHoldsPct, zone.silentShareOfLegPct),
      before: area(zone.silentOldHoldsPct, zone.silentOldShareOfLegPct),
      on: 'Simulated',
    },
  ];
  return (
    <Panel title="Test results">
      <p className="max-w-[80ch] px-4 pt-3 text-muted">
        Measured once on {card.testHikes.toLocaleString('en-US')} hikes by {card.testHikers} people the model had
        never seen, and on simulated groups where no real data exists. The old rule is the fixed 10 and 30 minute
        limit used before.
      </p>
      <div className="overflow-x-auto">
        <table className="mt-2 w-full min-w-[640px] text-left">
          <thead className="text-[13px] text-muted">
            <tr className="border-b">
              <th className={TH}>Question</th>
              <th className={TH}>Now</th>
              <th className={TH}>Old rule</th>
              <th className={TH}>Tested on</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {rows.map((r) => (
              <tr key={r.what}>
                <td className={TD}>{r.what}</td>
                <td className={`${TD} font-medium`}>{r.now}</td>
                <td className={`${TD} text-muted`}>{r.before}</td>
                <td className={`${TD} text-muted`}>{r.on}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="border-t px-4 py-3">
        <p className="max-w-[80ch] text-muted">
          <span className="font-medium text-text">Fewer false alerts, but slower ones.</span>{' '}
          The old rule caught slightly more groups, and sooner, because it raised about five alerts on every
          trek. Now it takes about {detector.hoursToNoticeOnline} h where the next checkpoint has internet and{' '}
          {detector.hoursToNoticeOffline} h where it does not. If a group worries you, act before the alert does.
        </p>
      </div>
    </Panel>
  );
}

function Limits() {
  return (
    <Panel title="What it can’t tell you">
      <ul className="max-w-[80ch] space-y-2 p-4 text-muted">
        <li>It has never been tested on a real rescue.</li>
        <li>It learned mostly from hikes in the Alps. Times above 3,500 m are the least certain.</li>
        <li>Slow walkers run past the usual range two to three times as often as fast ones.</li>
        <li>It does not know about weather, landslides, closed trails or changed plans.</li>
        <li>It never contacts anyone or sends a team. People do that.</li>
      </ul>
    </Panel>
  );
}
