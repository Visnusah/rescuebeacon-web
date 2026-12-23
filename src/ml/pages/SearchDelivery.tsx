import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router';
import { ICON } from '../../components/ui';
import { useTitle } from '../../lib/hooks';
import { Bars, Choice, Curve, DataTable, Dot, Figure, Plot, SectionTitle, SourceTag, type Tone } from '../charts';
import { useResults } from '../data';
import type { Results } from '../types';
import { pct } from '../words';
import { PageBody, SectionTabs } from './Layout';

const ZONE_NAME: Record<string, string> = {
  'M3 (90 % zone)': 'M3',
  'App today (40–120 % of planned pace)': 'Old app rule',
  'Server fallback (no model service)': 'Fallback without the model',
  'Whole leg': 'The whole leg',
  'Fixed ±25 % around the planned pace': 'Planned pace ± 25%',
};

export function SearchDelivery({ live }: { live: boolean }) {
  useTitle('Search and delivery');
  const { m3, m4 } = useResults();
  return (
    <>
      <SectionTabs live={live} />
      <PageBody>
        <section>
          <SectionTitle title="Where to look first">
            M3 marks the shortest stretch of trail that should hold the group nine times in ten. It has to be both right and short. After an SOS it is both.
            When a group is only silent, it is right but hardly shorter than the leg.
          </SectionTitle>
          <div className="grid gap-6 lg:grid-cols-2">
            <Zones m3={m3} situation="sos" title="After an SOS" />
            <Zones m3={m3} situation="silent" title="When nothing has been heard" />
          </div>
          <Link to="/analytics/alerts" className="mt-5 inline-flex items-center gap-1.5 font-medium text-accent">
            See the search area move in the replay
            <ArrowRight {...ICON} />
          </Link>
        </section>
        <section>
          <SectionTitle title="How long a check-in travels">
            Where a checkpoint has no internet, phones pass the message on until one of them gets online. M4 simulated thousands of those journeys, and M2 uses
            the result to wait as long as a healthy group’s message needs, and no longer.
          </SectionTitle>
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Delivery m4={m4} />
            <Sensitivity m4={m4} />
          </div>
        </section>
      </PageBody>
    </>
  );
}

function Zones({ m3, situation, title }: { m3: Results['m3']; situation: 'sos' | 'silent'; title: string }) {
  const rows = m3.zones.filter((z) => z.situation === situation && !z.zone.startsWith('Server'));
  const bar = (key: 'holds' | 'share') => rows.map((z) => {
    const ours = z.zone.startsWith('M3');
    return { label: ZONE_NAME[z.zone] ?? z.zone, value: z[key], text: pct(z[key]), tone: ours ? ('c1' as const) : ('plain' as const), strong: ours };
  });
  return (
    <Figure
      title={title}
      source="simulated"
      table={{ head: ['Area', 'Holds the group', 'Share of the leg', 'Length'], rows: m3.zones.filter((z) => z.situation === situation).map((z) => [ZONE_NAME[z.zone] ?? z.zone, pct(z.holds, 1), pct(z.share), `${z.km.toFixed(1)} km`]) }}
    >
      <h4 className="mb-2 font-medium">Holds the group. Goal: 90%</h4>
      <Bars labelWidth="160px" max={100} rows={bar('holds')} />
      <h4 className="mt-5 mb-2 font-medium">Share of the leg to search. Shorter is better</h4>
      <Bars labelWidth="160px" max={100} rows={bar('share')} />
    </Figure>
  );
}

const TRAFFIC: readonly { id: 'low' | 'medium' | 'high'; label: string; tone: Tone }[] = [
  { id: 'high', label: 'Busy trail', tone: 'c1' },
  { id: 'medium', label: 'Normal', tone: 'c2' },
  { id: 'low', label: 'Quiet', tone: 'c3' },
];

function Delivery({ m4 }: { m4: Results['m4'] }) {
  const [phones, setPhones] = useState<'1' | '2' | '4'>('2');
  const lines = TRAFFIC.map((t) => ({ ...t, share: m4.offline[`${t.id}|${phones}`]! }));
  return (
    <Figure
      title="Check-ins delivered, hour by hour"
      note="From a checkpoint without internet. The flat stretch is the first night, when nobody walks."
      source="simulated"
      legend={lines.map(({ label, tone }) => ({ label, tone, mark: 'line' }))}
      table={{ head: ['After', ...lines.map((l) => l.label)], rows: [1, 3, 6, 9, 12, 18, 24].map((h) => [`${h} h`, ...lines.map((l) => pct(l.share[h * 2]!))]) }}
      controls={
        <div className="max-w-xs">
          <Choice
            label="Phones with the app in the group"
            value={phones}
            onChange={setPhones}
            options={[
              { id: '1', label: '1' },
              { id: '2', label: '2 to 3' },
              { id: '4', label: '4 or more' },
            ]}
          />
        </div>
      }
    >
      <Plot
        label={`Share delivered over a day. After 6 hours: ${lines.map((l) => `${l.label} ${pct(l.share[12]!)}`).join(', ')}.`}
        height={320}
        x={{ ticks: [0, 4, 8, 12, 16, 20, 24], format: (v) => `${v} h`, label: 'After the scan' }}
        y={{ ticks: [0, 25, 50, 75, 100], format: pct }}
        stops={m4.hours}
        tip={(i) => ({ title: `After ${m4.hours[i]} h`, rows: lines.map((l) => ({ label: l.label, value: pct(l.share[i]!), tone: l.tone })) })}
      >
        {({ x, y, active }) => (
          <>
            {[...lines].reverse().map((l) => (
              <g key={l.id}>
                <Curve points={l.share.map((v, i) => [x(m4.hours[i]!), y(v)] as const)} tone={l.tone} />
                {active !== null && <Dot at={[x(m4.hours[active]!), y(l.share[active]!)]} tone={l.tone} />}
              </g>
            ))}
          </>
        )}
      </Plot>
    </Figure>
  );
}

const CHANGE: Record<string, string> = {
  Baseline: 'As assumed',
  'Range 10 m': 'Bluetooth reaches 10 m',
  'Range 100 m': 'Bluetooth reaches 100 m',
  'Internet at 25 % of checkpoints': 'Internet at 25% of checkpoints',
  'Internet at 75 % of checkpoints': 'Internet at 75% of checkpoints',
  'App used by 10 % of parties': '10% of groups have the app',
  'App used by 60 % of parties': '60% of groups have the app',
};

function Sensitivity({ m4 }: { m4: Results['m4'] }) {
  const rows = m4.sensitivity.filter((r) => CHANGE[r.change]).sort((a, b) => b.within6 - a.within6);
  return (
    <section className="min-w-0 rounded-2xl border bg-panel p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="display text-lg leading-6">Internet matters most</h3>
        <SourceTag source="simulated" />
      </div>
      <p className="mt-1.5 text-muted">
        Delivered within 6 and 24 hours when one assumption changes. Getting more checkpoints online helps more than longer radio range or more users.
      </p>
      <div className="mt-4">
        <DataTable
          head={['Setting', '6 h', '24 h']}
          rows={rows.map((r) => [
            <span key="c" className={r.change === 'Baseline' ? 'font-medium' : ''}>
              {CHANGE[r.change]}
            </span>,
            pct(r.within6),
            pct(r.within24),
          ])}
        />
      </div>
      <p className="mt-3 text-[13px] text-muted">Nothing arrives within the first hour in any of them, so no rule should expect it.</p>
    </section>
  );
}
