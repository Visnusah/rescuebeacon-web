import { RotateCcw, Shuffle } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button, ICON } from '../../components/ui';
import { useTitle } from '../../lib/hooks';
import { hourTicks } from '../../lib/legs';
import { area, Choice, Curve, Dot, Figure, Plot, SectionTitle, Slider, SourceTag, thinOut } from '../charts';
import { useLegs, useModel, useResults } from '../data';
import { niceTicks } from '../explore';
import { forecast, naismithMinutes, regressionMinutes, toblerMinutes, type Forecast } from '../model';
import { Silence } from '../Silence';
import type { Fitness, Leg, LegsFile, WalkedLeg } from '../types';
import { about, clockOf, count, pct } from '../words';
import { PageBody, SectionTabs } from './Layout';

type From = 'own' | 'real' | 'simulated';
type Earlier = 'none' | 'record' | 'set';
interface Inputs extends Leg {
  readonly groupSize: number | null;
  readonly fitness: Fitness | null;
  readonly earlier: Earlier;
  /** 100 = exactly as the regression expects, 150 = half as long again. */
  readonly pacePct: number;
  readonly phones: number;
  readonly battery: number;
  readonly internet: 'unknown' | 'yes' | 'no';
}
/** A leg out of one of the data sets, with what really happened. */
interface Loaded {
  readonly name: string;
  readonly inputs: Inputs;
  readonly earlier: readonly WalkedLeg[];
  readonly minutes: number;
}

const START: Inputs = {
  km: 11,
  fromM: 2610,
  toM: 3440,
  startHour: 7.5,
  groupSize: 4,
  fitness: 'steady',
  earlier: 'none',
  pacePct: 100,
  phones: 2,
  battery: 80,
  internet: 'unknown',
};
const FITNESS: readonly Fitness[] = ['casual', 'steady', 'fast'];

/** Legs that make a good example: at least one leg already walked, and not a stroll. */
function examples(file: LegsFile, from: 'real' | 'simulated'): number[] {
  const legs = file[from];
  return legs.km.flatMap((km, i) => (legs.leg[i]! > 0 && km >= 3 && legs.minutes[i]! >= 60 ? [i] : []));
}

function load(file: LegsFile, from: 'real' | 'simulated', row: number): Loaded {
  const legs = file[from];
  const at = (i: number) => ({ km: legs.km[i]!, fromM: legs.from_m[i]!, toM: legs.to_m[i]!, startHour: legs.hour[i]!, minutes: legs.minutes[i]! });
  const earlier = Array.from({ length: legs.leg[row]! }, (_, k) => at(row - legs.leg[row]! + k));
  const { minutes, ...leg } = at(row);
  const simulated = from === 'simulated';
  const himalaya = !simulated && file.real.area[row] === 2;
  return {
    name: `${simulated ? 'Simulated trek' : himalaya ? 'Himalaya hike' : 'Recorded hike'} ${legs.hike[row]}, leg ${legs.leg[row]! + 1}`,
    inputs: {
      ...START,
      ...leg,
      groupSize: simulated ? file.simulated.size[row]! : null,
      fitness: simulated ? FITNESS[file.simulated.fitness[row]!]! : null,
      earlier: 'record',
    },
    earlier,
    minutes,
  };
}

export function ForecastLab({ live }: { live: boolean }) {
  useTitle('Forecast lab');
  const model = useModel();
  const file = useLegs();
  const [from, setFrom] = useState<From>('own');
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [inputs, setInputs] = useState<Inputs>(START);
  const pools = useMemo(() => ({ real: examples(file, 'real'), simulated: examples(file, 'simulated') }), [file]);
  const set = (change: Partial<Inputs>) => setInputs((i) => ({ ...i, ...change }));
  const pick = (source: From) => {
    setFrom(source);
    const next = source === 'own' ? null : load(file, source, pools[source][Math.floor(Math.random() * pools[source].length)]!);
    setLoaded(next);
    setInputs(next?.inputs ?? START);
  };
  const changed = loaded !== null && JSON.stringify(loaded.inputs) !== JSON.stringify(inputs);

  const run = (i: Inputs): Forecast => {
    const leg = { km: i.km, fromM: i.fromM, toM: i.toM, startHour: i.startHour };
    const earlier =
      i.earlier === 'record'
        ? (loaded?.earlier ?? [])
        : i.earlier === 'set'
          ? Array.from({ length: 2 }, () => ({ ...leg, minutes: (regressionMinutes(model, leg) * i.pacePct) / 100 }))
          : [];
    return forecast(model, { leg, earlier, groupSize: i.groupSize, fitness: i.fitness });
  };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `run` only depends on these
  const result = useMemo(() => run(inputs), [model, loaded, inputs]);

  return (
    <>
      <SectionTabs live={live} />
      <PageBody>
        <section>
          <SectionTitle title="Forecast lab">
            Change anything and the forecast follows. This is the trained model itself, running in your browser. Start from your own values, or load a
            leg from the test hikes or the simulated treks and compare the forecast with what happened.
          </SectionTitle>
          <div className="grid items-start gap-6 lg:grid-cols-[360px_minmax(0,1fr)]">
            <section className="rounded-2xl border bg-panel p-5 sm:p-6 lg:sticky lg:top-20">
              <Choice
                label="Start from"
                value={from}
                onChange={pick}
                options={[
                  { id: 'own', label: 'Own values' },
                  { id: 'real', label: 'Real hike' },
                  { id: 'simulated', label: 'Simulated' },
                ]}
              />
              {loaded && (
                <div className="mt-4 rounded-xl bg-raised p-4">
                  <div className="font-medium">{loaded.name}</div>
                  <div className="text-muted">
                    {loaded.inputs.km} km, {count(loaded.inputs.fromM)} to {count(loaded.inputs.toM)} m, walked in {about(loaded.minutes)}
                  </div>
                  <div className="mt-3 flex gap-2">
                    <Button small onClick={() => pick(from)}>
                      <Shuffle {...ICON} />
                      Another
                    </Button>
                    {changed && (
                      <Button small variant="ghost" onClick={() => setInputs(loaded.inputs)}>
                        <RotateCcw {...ICON} />
                        Undo changes
                      </Button>
                    )}
                  </div>
                </div>
              )}
              <div className="mt-5 space-y-5">
                <Slider label="Distance" text={`${inputs.km.toFixed(1)} km`} min={0.5} max={25} step={0.1} value={inputs.km} onChange={(km) => set({ km })} />
                <Slider label="Starts at" text={`${count(inputs.fromM)} m`} min={0} max={5500} step={10} value={inputs.fromM} onChange={(fromM) => set({ fromM })} />
                <Slider label="Ends at" text={`${count(inputs.toM)} m`} min={0} max={5500} step={10} value={inputs.toM} onChange={(toM) => set({ toM })} />
                <Slider label="Sets off" text={clockOf(inputs.startHour)} min={4} max={17} step={0.25} value={inputs.startHour} onChange={(startHour) => set({ startHour })} />
                <Slider
                  label="Group size"
                  text={inputs.groupSize === null ? 'Not known' : String(inputs.groupSize)}
                  min={1}
                  max={15}
                  value={inputs.groupSize ?? 1}
                  onChange={(groupSize) => set({ groupSize })}
                />
                <Choice
                  label="Fitness of the slowest"
                  value={inputs.fitness ?? 'unknown'}
                  onChange={(f) => set({ fitness: f === 'unknown' ? null : f })}
                  options={[
                    { id: 'casual' as const, label: 'Casual' },
                    { id: 'steady' as const, label: 'Steady' },
                    { id: 'fast' as const, label: 'Fast' },
                    { id: 'unknown' as const, label: 'Unknown' },
                  ]}
                />
                <Choice
                  label="Pace on earlier legs"
                  value={inputs.earlier}
                  onChange={(earlier) => set({ earlier })}
                  options={[
                    { id: 'none', label: 'Unknown' },
                    ...(loaded ? [{ id: 'record' as const, label: `From ${loaded.earlier.length} leg${loaded.earlier.length > 1 ? 's' : ''}` }] : []),
                    { id: 'set', label: 'Set' },
                  ]}
                />
                {inputs.earlier === 'set' && (
                  <Slider
                    label="They took"
                    text={inputs.pacePct === 100 ? 'the usual time' : `${Math.abs(inputs.pacePct - 100)}% ${inputs.pacePct > 100 ? 'longer' : 'less'}`}
                    min={50}
                    max={180}
                    step={5}
                    value={inputs.pacePct}
                    onChange={(pacePct) => set({ pacePct })}
                    ends={['Faster', 'Slower']}
                  />
                )}
              </div>
            </section>

            <div className="space-y-6">
              <Answer inputs={inputs} result={result} loaded={loaded} from={from} changed={changed} />
              <Response inputs={inputs} result={result} run={run} />
            </div>
          </div>
        </section>

        <section>
          <SectionTitle title="Then nobody checks in">
            The same group, but the next scan never arrives. Move the time forward and see what the office would believe, when it is told, and where it
            should look.
          </SectionTitle>
          <div className="mb-6 grid gap-6 rounded-2xl border bg-panel p-5 sm:grid-cols-3 sm:p-6">
            <Slider label="Phones with the app" text={String(inputs.phones)} min={1} max={6} value={inputs.phones} onChange={(phones) => set({ phones })} />
            <Slider label="Battery at the last scan" text={pct(inputs.battery)} min={5} max={100} step={5} value={inputs.battery} onChange={(battery) => set({ battery })} />
            <Choice
              label="Internet at the next checkpoint"
              value={inputs.internet}
              onChange={(internet) => set({ internet })}
              options={[
                { id: 'yes', label: 'Yes' },
                { id: 'no', label: 'No' },
                { id: 'unknown', label: 'Not known' },
              ]}
            />
          </div>
          <Silence
            forecast={result}
            leg={inputs}
            input={{ phones: inputs.phones, battery: inputs.battery, nextOnline: inputs.internet === 'unknown' ? null : inputs.internet === 'yes' }}
          />
        </section>
      </PageBody>
    </>
  );
}

/** The forecast in words, then against the classic rules and the time really taken. */
function Answer({ inputs, result, loaded, from, changed }: { inputs: Inputs; result: Forecast; loaded: Loaded | null; from: From; changed: boolean }) {
  const { toblerScale } = useResults();
  const rules = [
    { label: 'Tobler, fitted', minutes: toblerMinutes(inputs) * toblerScale },
    { label: 'Naismith’s rule', minutes: naismithMinutes(inputs) },
    // The old rule only knew the straight line, which is two thirds of the trail on these routes, times 1.35.
    { label: 'Old app rule', minutes: naismithMinutes({ ...inputs, km: inputs.km * 0.9 }) },
  ];
  const actual = loaded?.minutes ?? null;
  const ticks = hourTicks(Math.max(result.late, actual ?? 0, ...rules.map((r) => r.minutes)) * 1.04);
  const at = (m: number) => `${(m / ticks.at(-1)!) * 100}%`;
  const inside = actual !== null && actual >= result.early && actual <= result.late;
  const grid = 'grid items-center gap-x-4 grid-cols-[112px_minmax(0,1fr)]';
  return (
    <section className="rounded-2xl border bg-panel p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="text-muted">Most likely walking time</h3>
        {from !== 'own' && <SourceTag source={from} />}
      </div>
      <p className="display mt-1 text-[48px] leading-[56px]" aria-live="polite">
        {about(result.likely)}
      </p>
      <p className="mt-1 text-[15px] text-muted">
        Eight in ten groups take between {about(result.early)} and {about(result.late)}. Leaving at {clockOf(inputs.startHour)}, that is an arrival between{' '}
        {clockOf(inputs.startHour + result.early / 60)} and {clockOf(inputs.startHour + result.late / 60)}.
      </p>
      <div className="relative mt-6">
        <div className={`${grid} text-[13px] text-muted`} aria-hidden>
          <span />
          <div className="relative mr-4 h-6">
            {ticks.map((t, i) => (
              <span key={t} className={`absolute -translate-x-1/2 whitespace-nowrap first:translate-x-0 ${thinOut(i, ticks.length)}`} style={{ left: at(t) }}>
                {t / 60} h
              </span>
            ))}
          </div>
        </div>
        <ul>
          {[{ label: 'M1', minutes: result.likely, range: true }, ...rules.map((r) => ({ ...r, range: false }))].map((r) => (
            <li key={r.label} className={grid} aria-label={`${r.label}: ${about(r.minutes)}`}>
              <span className={r.range ? 'font-medium' : 'text-muted'}>{r.label}</span>
              <div className="relative mr-4 h-10">
                {ticks.map((t) => (
                  <span key={t} className="absolute inset-y-0 w-px bg-line" style={{ left: at(t) }} />
                ))}
                {r.range && (
                  <span className="absolute top-3 h-4 rounded bg-range transition-[left,width] duration-150" style={{ left: at(result.early), width: at(result.late - result.early) }} />
                )}
                <span
                  className={`absolute top-3.5 size-3 -translate-x-1/2 rounded-full ring-2 ring-panel ${r.range ? 'bg-c1' : 'bg-plain'}`}
                  style={{ left: at(r.minutes) }}
                  title={about(r.minutes)}
                />
                <span className={`absolute top-2.5 z-10 bg-panel px-1 text-[13px] whitespace-nowrap ${r.range ? 'hidden' : 'text-muted'}`} style={{ left: `calc(${at(r.minutes)} + 10px)` }}>
                  {about(r.minutes)}
                </span>
              </div>
            </li>
          ))}
        </ul>
        {actual !== null && (
          <div className={`${grid} pointer-events-none absolute inset-0 top-6`} aria-hidden>
            <span />
            <div className="relative mr-4 h-full">
              <span className="absolute inset-y-0 border-l-2 border-text" style={{ left: at(actual) }} />
            </div>
          </div>
        )}
      </div>
      {actual !== null && (
        <p className="mt-4 flex items-start gap-2.5">
          <span className="mt-0.5 h-4 shrink-0 border-l-2 border-text" aria-hidden />
          <span>
            <span className="font-medium">{from === 'simulated' ? 'In the simulation it took' : 'Really walked in'} {about(actual)}</span>
            <span className="text-muted">
              {changed
                ? ', before you changed the values.'
                : inside
                  ? `, inside the range and ${about(Math.abs(actual - result.likely))} from the most likely time.`
                  : `, ${actual > result.late ? 'later' : 'earlier'} than nine in ten groups. About one leg in five falls outside.`}
            </span>
          </span>
        </p>
      )}
    </section>
  );
}

const VARIABLES = [
  { id: 'km', label: 'Distance', from: 1, to: 20, step: 0.5, format: (v: number) => `${v} km` },
  { id: 'toM', label: 'Altitude reached', from: 500, to: 5500, step: 100, format: (v: number) => `${count(v)} m` },
  { id: 'groupSize', label: 'Group size', from: 1, to: 15, step: 1, format: String },
  { id: 'startHour', label: 'Time of day', from: 4, to: 17, step: 0.5, format: clockOf },
  { id: 'pacePct', label: 'Earlier pace', from: 50, to: 180, step: 5, format: (v: number) => `${v}%` },
] as const;
type Variable = (typeof VARIABLES)[number]['id'];

/** How the forecast answers when one value moves and the rest stay. */
function Response({ inputs, result, run }: { inputs: Inputs; result: Forecast; run: (i: Inputs) => Forecast }) {
  const [id, setId] = useState<Variable>('km');
  const v = VARIABLES.find((x) => x.id === id)!;
  const xs = Array.from({ length: Math.round((v.to - v.from) / v.step) + 1 }, (_, i) => v.from + i * v.step);
  const rows = xs.map((x) => run({ ...inputs, [id]: x, ...(id === 'pacePct' ? { earlier: 'set' as const } : {}) }));
  const ticks = niceTicks(Math.max(...rows.map((r) => r.late)) / 60, 5);
  const current = id === 'pacePct' && inputs.earlier !== 'set' ? null : inputs[id];
  const xTicks = xs.filter((_, i) => i % Math.max(1, Math.round((xs.length - 1) / 6)) === 0);
  return (
    <Figure
      title="What moves the forecast"
      note="One value changes along the axis, everything else stays as you set it."
      legend={[
        { label: 'Most likely', tone: 'c1', mark: 'line' },
        { label: 'Early to late, 8 in 10 groups', tone: 'range' },
      ]}
      table={{ head: [v.label, 'Early', 'Most likely', 'Late'], rows: xs.map((x, i) => [v.format(x), about(rows[i]!.early), about(rows[i]!.likely), about(rows[i]!.late)]) }}
      controls={
        <div role="group" aria-label="Value to change" className="flex flex-wrap gap-1">
          {VARIABLES.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={x.id === id}
              onClick={() => setId(x.id)}
              className={`h-8 rounded-full px-3.5 text-[13px] font-medium transition-colors duration-150 ${x.id === id ? 'bg-accent-soft text-accent' : 'text-muted hover:text-text'}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      }
    >
      <Plot
        label={`Walking time against ${v.label.toLowerCase()}`}
        height={280}
        x={{ ticks: xTicks, domain: [v.from, v.to], format: v.format }}
        y={{ ticks, format: (h) => `${h} h`, label: 'Walking time' }}
        stops={xs}
        tip={(i) => ({
          title: `${v.label}: ${v.format(xs[i]!)}`,
          rows: [
            { label: 'Late', value: about(rows[i]!.late), tone: 'range' },
            { label: 'Most likely', value: about(rows[i]!.likely), tone: 'c1' },
            { label: 'Early', value: about(rows[i]!.early), tone: 'range' },
          ],
        })}
      >
        {({ x, y, active }) => (
          <>
            <path
              d={area(
                rows.map((r, i) => [x(xs[i]!), y(r.late / 60)] as const),
                rows.map((r, i) => [x(xs[i]!), y(r.early / 60)] as const)
              )}
              fill="var(--range)"
              opacity="0.35"
            />
            <Curve points={rows.map((r, i) => [x(xs[i]!), y(r.likely / 60)] as const)} tone="c1" />
            {active !== null && <Dot at={[x(xs[active]!), y(rows[active]!.likely / 60)]} tone="c1" />}
            {current !== null && current >= v.from && current <= v.to && (
              <g transform={`translate(${x(current)} ${y(result.likely / 60)})`}>
                <circle r="11" fill="var(--c1)" opacity="0.2" />
                <circle r="6" fill="var(--c1)" stroke="var(--panel)" strokeWidth="2" />
              </g>
            )}
          </>
        )}
      </Plot>
    </Figure>
  );
}
