import { SkipForward } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, ICON } from '../../components/ui';
import { useTitle } from '../../lib/hooks';
import { Curve, DataTable, Dot, Figure, Intervals, Plot, SectionTitle, Slider, SourceTag, Tile, Tiles } from '../charts';
import { useLegs, useModel, useResults } from '../data';
import { forecast, interpolate, silenceOf } from '../model';
import { Silence } from '../Silence';
import type { AlertPoint, IncidentKind, Results } from '../types';
import { about, count, hours, KIND_NAME, METHOD_NAME, pct } from '../words';
import { PageBody, SectionTabs } from './Layout';

export function Alerts({ live }: { live: boolean }) {
  useTitle('Alerts');
  const { m2 } = useResults();
  return (
    <>
      <SectionTabs live={live} />
      <PageBody>
        <section>
          <SectionTitle title="Fewer false alerts, or faster ones">
            No rule gives both. Move the setting to see what every choice would have cost on 3,000 simulated treks without trouble and 1,500 with it. The app
            stays at 2% whatever you try here.
          </SectionTitle>
          <TradeOff curve={m2.curve} />
        </section>
        <Replay />
        <section className="grid gap-6 lg:grid-cols-2">
          <Comparison m2={m2} />
          <Calibration m2={m2} />
          <Sensitivity m2={m2} />
          <Kinds m2={m2} />
        </section>
      </PageBody>
    </>
  );
}

function TradeOff({ curve }: { curve: readonly AlertPoint[] }) {
  // Above 12 % more than half of the groups are found later than a day, or never.
  const shipped = curve.filter((c) => c.rule === 'shipped' && c.setting <= 0.12);
  const times = curve.filter((c) => c.rule === 'times average');
  const old = curve.find((c) => c.rule === 'plan + 30 min')!;
  const inUse = shipped.findIndex((c) => c.setting === 0.02);
  const [index, setIndex] = useState(inUse);
  const now = shipped[index]!;
  const name = (c: AlertPoint) => (c.rule === 'shipped' ? `M2 at ${pct(c.setting * 100, c.setting < 0.02 ? 2 : 0)}` : `${c.setting}× the usual time`);
  const points = [...shipped, ...times, old];
  const [hover, setHover] = useState<AlertPoint | null>(null);
  const shown = hover ?? now;
  const sameSpeed = interpolate(now.hours!, times.map((c) => c.hours!), times.map((c) => c.falseAlerts));
  return (
    <div className="grid items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
      <div className="space-y-6">
        <section className="rounded-2xl border bg-panel p-5 sm:p-6">
          <Slider
            label="Tell the office when trouble reaches"
            text={pct(now.setting * 100, now.setting < 0.02 ? 2 : 0)}
            min={0}
            max={shipped.length - 1}
            value={index}
            onChange={setIndex}
            ends={['More alerts, sooner', 'Fewer, later']}
          />
          <div className="mt-3 flex min-h-8 items-center justify-between gap-2 text-muted">
            {index === inUse ? 'This is the setting in use' : 'Not the setting in use'}
            {index !== inUse && (
              <Button small onClick={() => setIndex(inUse)}>
                Back to 2%
              </Button>
            )}
          </div>
        </section>
        <Tiles className="grid-cols-2">
          <Tile small label="False alerts" value={now.falseAlerts.toFixed(0)} note={`per 100 treks. Old rule: ${old.falseAlerts.toFixed(0)}`} />
          <Tile small label="Trouble noticed" value={pct(now.caught)} note={`Old rule: ${pct(old.caught)}`} />
          <Tile small label="Half noticed within" value={hours(now.hours)} note={`Old rule: ${hours(old.hours)}`} />
          <Tile small label="Within 12 hours" value={pct(now.within12)} note={`Old rule: ${pct(old.within12)}`} />
          <Tile small label="Next stop online" value={hours(now.hoursOnline)} note="Half noticed within" />
          <Tile small label="Next stop offline" value={hours(now.hoursOffline)} note="Half noticed within" />
        </Tiles>
      </div>
      <Figure
        title="False alerts against time to notice"
        note="Down and to the left is better. Each dot is one setting."
        source="simulated"
        legend={[
          { label: 'M2, as used in the app', tone: 'c1', mark: 'line' },
          { label: 'A multiple of the usual time', tone: 'c2', mark: 'line' },
          { label: 'Old app rule', tone: 'plain', mark: 'dot' },
        ]}
        table={{ head: ['Rule', 'False alerts', 'Hours to notice', 'Noticed'], rows: points.map((p) => [p === old ? 'Old app rule' : name(p), p.falseAlerts.toFixed(0), hours(p.hours), pct(p.caught)]) }}
      >
        <Plot
          label={`Trade-off. At the current setting ${now.falseAlerts.toFixed(0)} false alerts per 100 treks and ${hours(now.hours)} to notice.`}
          height={420}
          x={{ ticks: [0, 4, 8, 12, 16, 20], domain: [0, 22], format: (v) => `${v} h`, label: 'Time until half of the groups in trouble are noticed' }}
          y={{ ticks: [0, 100, 200, 300, 400, 500], label: 'False alerts per 100 treks' }}
        >
          {({ x, y }) => (
            <>
              {([['c2', times], ['c1', shipped]] as const).map(([tone, list]) => (
                <Curve key={tone} tone={tone} points={list.map((p) => [x(p.hours!), y(p.falseAlerts)] as const)} />
              ))}
              {points.map((p) => (
                <g key={`${p.rule}${p.setting}`} onPointerEnter={() => setHover(p)} onPointerLeave={() => setHover(null)}>
                  <circle cx={x(p.hours!)} cy={y(p.falseAlerts)} r="12" fill="transparent" />
                  <Dot at={[x(p.hours!), y(p.falseAlerts)]} tone={p.rule === 'shipped' ? 'c1' : p === old ? 'plain' : 'c2'} r={p === old ? 6 : 4} />
                </g>
              ))}
              <text x={x(old.hours!) + 12} y={y(old.falseAlerts) + 5} className="fill-text text-[13px]">
                Old app rule
              </text>
              <g transform={`translate(${x(now.hours!)} ${y(now.falseAlerts)})`} pointerEvents="none">
                <circle r="12" fill="var(--c1)" opacity="0.2" />
                <circle r="7" fill="var(--c1)" stroke="var(--panel)" strokeWidth="2" />
              </g>
            </>
          )}
        </Plot>
        <p className="mt-2 text-muted" aria-live="polite">
          <span className="font-medium text-text">{shown === old ? 'Old app rule' : name(shown)}:</span> {shown.falseAlerts.toFixed(0)} false alerts per 100 treks, half of the groups in trouble noticed within {hours(shown.hours)}, {pct(shown.caught)} noticed in the end.
          {shown === now && ` A fixed multiple of the usual time that is just as fast would raise about ${sameSpeed.toFixed(0)}. This comparison was made after the study’s own test, so read it as a lead, not as proof.`}
        </p>
      </Figure>
    </div>
  );
}

const KINDS: readonly IncidentKind[] = ['injury', 'immobile', 'wrong_turn', 'phone_failure', 'none'];

/** One simulated trek at a time: what happened, and what the office saw. */
function Replay() {
  const model = useModel();
  const { incidents } = useLegs();
  const [kind, setKind] = useState<IncidentKind>('immobile');
  const [turn, setTurn] = useState(0);
  const list = incidents.filter((i) => i.kind === kind);
  const it = list[turn % list.length]!;
  const f = useMemo(() => forecast(model, { leg: it, earlier: it.earlier, groupSize: it.groupSize, fitness: it.fitness }), [model, it]);
  const input = { phones: it.phones, battery: it.battery, nextOnline: it.online };
  const told = silenceOf(model, f, input).checkAfter();
  const alerted = it.heardAt === null || it.heardAt > told;
  const outcome =
    it.happenedAt === null
      ? alerted
        ? `Nothing was wrong, but the office was told after ${about(told)}. That is a false alert.`
        : `Nothing was wrong, and the check-in was heard after ${about(it.heardAt!)}, before any alert.`
      : !alerted
        ? `The check-in was heard after ${about(it.heardAt!)}, before any alert.`
        : told < it.happenedAt
          ? `The office was told after ${about(told)}, ${about(it.happenedAt - told)} before it happened.`
          : `The office was told ${about(told - it.happenedAt)} after it happened.`;
  return (
    <section>
      <SectionTitle title="Replay a simulated trek">
        Pick what went wrong and press play. The model only sees the silence. The dashed lines show what it could not know.
      </SectionTitle>
      <div className="mb-6 flex flex-wrap items-center gap-2">
        {KINDS.map((k) => (
          <button
            key={k}
            type="button"
            aria-pressed={k === kind}
            onClick={() => {
              setKind(k);
              setTurn(0);
            }}
            className={`h-9 rounded-full border px-4 font-medium transition-colors duration-150 ${k === kind ? 'border-accent bg-accent-soft text-accent' : 'border-line-strong bg-panel text-muted hover:text-text'}`}
          >
            {KIND_NAME[k]}
          </button>
        ))}
        <Button small className="ml-auto" onClick={() => setTurn(turn + 1)}>
          <SkipForward {...ICON} />
          Next trek
        </Button>
      </div>
      <div className="mb-6 rounded-2xl border bg-panel p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <h3 className="display text-lg">{it.route}</h3>
          <SourceTag source="simulated" />
        </div>
        <p className="mt-1 text-muted">
          {it.groupSize === 1 ? 'One hiker' : `${it.groupSize} hikers`}, {it.km.toFixed(1)} km from {count(it.fromM)} to {count(it.toM)} m, {it.phones} phone{it.phones > 1 ? 's' : ''} at {it.battery}%, next
          checkpoint {it.online ? 'online' : 'without internet'}. {KIND_NAME[it.kind]}
          {it.happenedAt !== null && ` after ${about(it.happenedAt)}`}.
        </p>
        <p className="mt-2 font-medium">{outcome}</p>
      </div>
      <Silence key={`${kind}${turn}`} forecast={f} leg={it} input={input} incident={it} />
    </section>
  );
}

type M2 = Results['m2'];

function Comparison({ m2 }: { m2: M2 }) {
  const rows = m2.comparison;
  return (
    <Figure
      title="The target was 30% fewer false alerts. It was missed"
      note="Change in false alerts against “twice the usual time”, at the same speed of noticing, with 95% intervals."
      source="simulated"
      table={{ head: ['Rule', 'False alerts', 'Hours', 'Noticed'], rows: rows.map((r) => [METHOD_NAME[r.method] ?? r.method, r.falseAlerts.toFixed(0), r.hours.toFixed(1), pct(r.caught)]) }}
    >
      <Intervals
        rows={rows.filter((r) => r.change !== null && r.change < 100).map((r) => ({ label: METHOD_NAME[r.method] ?? r.method, value: r.change!, low: r.low!, high: r.high!, tone: r.method.startsWith('full') ? 'c1' : 'plain' }))}
        ticks={[-40, -20, 0, 20, 40]}
        goal={{ at: -30, label: 'Target: 30% fewer' }}
        format={(v) => `${v > 0 ? '+' : v < 0 ? '−' : ''}${Math.abs(Math.round(v))}%`}
      />
      <p className="mt-3 text-[13px] text-muted">The old app rule is off this scale: 186% more false alerts, because it called out much earlier.</p>
    </Figure>
  );
}

function Calibration({ m2 }: { m2: M2 }) {
  const rows = m2.calibration;
  return (
    <Figure
      title="Can the office believe the percentage?"
      note="Stated chance of trouble against how often there really was trouble, on new simulated treks."
      source="simulated"
      table={{ head: ['Stated', 'Really in trouble', 'Moments checked'], rows: rows.map((r) => [pct(r.predicted * 100, 1), pct(r.observed * 100, 1), count(r.moments)]) }}
    >
      <Plot
        label="Stated against observed chance of trouble"
        height={300}
        x={{ ticks: [0, 25, 50, 75, 100], format: pct, label: 'Stated by M2' }}
        y={{ ticks: [0, 25, 50, 75, 100], format: pct, label: 'Really in trouble' }}
        stops={rows.map((r) => r.predicted * 100)}
        tip={(i) => ({
          title: `Stated ${pct(rows[i]!.predicted * 100, 1)}`,
          rows: [
            { label: 'Really in trouble', value: pct(rows[i]!.observed * 100, 1), tone: 'c1' },
            { label: 'Moments checked', value: count(rows[i]!.moments) },
          ],
        })}
      >
        {({ x, y }) => {
          const points = rows.map((r) => [x(r.predicted * 100), y(r.observed * 100)] as const);
          return (
            <>
              <line x1={x(0)} y1={y(0)} x2={x(100)} y2={y(100)} stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="5 5" />
              <Curve points={points} tone="c1" />
              {points.map((at, i) => (
                <Dot key={i} at={at} tone="c1" />
              ))}
            </>
          );
        }}
      </Plot>
    </Figure>
  );
}

function Sensitivity({ m2 }: { m2: M2 }) {
  const row = (assumption: string, method: string) => m2.sensitivity.find((s) => s.assumption === assumption && s.method === method)!;
  const known = 'full model, online checkpoints known';
  return (
    <section className="min-w-0 rounded-2xl border bg-panel p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="display text-lg leading-6">If the assumptions are wrong</h3>
        <SourceTag source="simulated" />
      </div>
      <p className="mt-1.5 text-muted">
        False alerts per 100 treks when the simulated world changes. Both rules are set to notice equally fast, at the speed of “twice the usual time”. At that speed M2 gains little in any world.
        Its advantage shows at slower settings, like the one in use.
      </p>
      <div className="mt-4">
        <DataTable
          head={['World', 'Twice the usual time', 'M2']}
          rows={[...new Set(m2.sensitivity.map((s) => s.assumption))].map((a) => [a.replace(' %', '%'), row(a, 'fixed 2× average').falseAlerts.toFixed(0), row(a, known).falseAlerts.toFixed(0)])}
        />
      </div>
    </section>
  );
}

function Kinds({ m2 }: { m2: M2 }) {
  const row = (method: string, kind: string) => m2.kinds.find((k) => k.method === method && k.kind === kind)!;
  return (
    <section className="min-w-0 rounded-2xl border bg-panel p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="display text-lg leading-6">Injuries are the hardest to see</h3>
        <SourceTag source="simulated" />
      </div>
      <p className="mt-1.5 text-muted">An injured group often walks on slowly and checks in before anyone is alarmed. Share noticed, and the time until half were noticed.</p>
      <div className="mt-4">
        <DataTable
          head={['What happened', 'Old rule', '', 'M2', ' ']}
          rows={(['injury', 'immobile', 'wrong_turn'] as const).map((k) => {
            const [a, b] = [row('app today (plan + 30 min)', k), row('full model', k)];
            return [KIND_NAME[k], pct(a.caught), hours(a.hours), pct(b.caught), hours(b.hours)];
          })}
        />
      </div>
    </section>
  );
}
