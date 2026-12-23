import { CalendarDays, Moon, Route as RouteIcon, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ICON } from '../../components/ui';
import { useTitle } from '../../lib/hooks';
import { area, Choice, Curve, Figure, Plot, SectionTitle, Slider, thinOut, Tile, Tiles } from '../charts';
import { useModel, useNepalRoutes } from '../data';
import { niceTicks } from '../explore';
import { forecast } from '../model';
import { Itinerary, NightsChart } from '../Nights';
import { planTrek, type TrekDay } from '../trek';
import type { Fitness, NepalRoute } from '../types';
import { about, clockOf, count } from '../words';
import { PageBody, SectionTabs } from './Layout';

export function TrekPlanner({ live }: { live: boolean }) {
  useTitle('Trek planner');
  const model = useModel();
  const routes = useNepalRoutes();
  const [params, setParams] = useSearchParams();
  const route = routes.find((r) => r.id === params.get('route')) ?? routes[0]!;
  const [startHour, setStartHour] = useState(7.5);
  const [groupSize, setGroupSize] = useState(4);
  const [fitness, setFitness] = useState<Fitness>('steady');
  const [rests, setRests] = useState<{ route: string; at: ReadonlySet<number> }>({ route: '', at: new Set() });
  const restAt = rests.route === route.id ? rests.at : undefined;

  const days = useMemo(
    () => planTrek({ stops: route.stops, km: route.km, startHour, restAt, time: (leg) => forecast(model, { leg, groupSize, fitness }) }),
    [model, route, startHour, restAt, groupSize, fitness]
  );
  const toggleRest = (day: TrekDay) => {
    const stop = route.stops.findIndex((s, i) => s.name === day.to && (i > 0 || route.stops.length === 1));
    const next = new Set(restAt);
    if (!next.delete(stop)) next.add(stop);
    setRests({ route: route.id, at: next });
  };
  const climb = route.stops.reduce((sum, s, i) => sum + Math.max(0, s.m - (route.stops[i - 1]?.m ?? s.m)), 0);
  const long = route.km.filter((km) => km > 20).length;
  const icon = { ...ICON, size: 18, className: 'text-accent' };

  return (
    <>
      <SectionTabs live={live} />
      <PageBody>
        <section>
          <SectionTitle title={route.name}>
            {route.region}. Pick any of the {routes.length} Nepal routes and the model times every day of the trek for your group.
          </SectionTitle>
          <div className="mb-6 grid gap-6 rounded-2xl border bg-panel p-5 sm:grid-cols-2 sm:p-6 lg:grid-cols-4">
            <label className="block">
              <span className="mb-2 block">Route</span>
              <select className="field" value={route.id} onChange={(e) => setParams({ route: e.target.value }, { replace: true, preventScrollReset: true })}>
                {[...routes].sort((a, b) => a.name.localeCompare(b.name)).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <Choice
              label="Fitness of the slowest"
              value={fitness}
              onChange={setFitness}
              options={[
                { id: 'casual', label: 'Casual' },
                { id: 'steady', label: 'Steady' },
                { id: 'fast', label: 'Fast' },
              ]}
            />
            <Slider label="Group size" text={String(groupSize)} min={1} max={15} value={groupSize} onChange={setGroupSize} />
            <Slider label="Sets off each day" text={clockOf(startHour)} min={5} max={11} step={0.25} value={startHour} onChange={setStartHour} />
          </div>
          <Tiles className="sm:grid-cols-2 lg:grid-cols-4">
            <Tile icon={<CalendarDays {...icon} />} label="Days" value={days.length} />
            <Tile icon={<RouteIcon {...icon} />} label="Distance" value={route.km.reduce((a, b) => a + b, 0).toFixed(0)} unit="km" />
            <Tile icon={<TrendingUp {...icon} />} label="Climb between stops" value={count(climb)} unit="m" />
            <Tile icon={<Moon {...icon} />} label="Highest sleep" value={count(Math.max(...days.filter((d) => d.sleeps).map((d) => d.endM)))} unit="m" />
          </Tiles>
        </section>

        <DayLengths days={days} startHour={startHour} />

        <section className="grid items-start gap-6 lg:grid-cols-2">
          <div>
            <SectionTitle title="Day by day" />
            {long > 0 && (
              <p className="mb-4 text-muted">
                {long === 1 ? 'One leg is' : `${long} legs are`} longer than 20 km, more than the model learned from. Treat {long === 1 ? 'its time' : 'their times'} as rough.
              </p>
            )}
            <Itinerary days={days} onRest={toggleRest} />
          </div>
          <div className="lg:sticky lg:top-20">
            <NightsChart days={days} />
          </div>
        </section>
        <Profile route={route} />
      </PageBody>
    </>
  );
}

function DayLengths({ days, startHour }: { days: readonly TrekDay[]; startHour: number }) {
  const walking = days.filter((d) => !d.rest);
  const end = Math.max(18, ...walking.map((d) => startHour + d.late / 60));
  const ticks = Array.from({ length: Math.ceil((end - 6) / 3) + 1 }, (_, i) => 6 + i * 3);
  const from = Math.min(6, Math.floor(startHour));
  const at = (h: number) => `${((h - from) / (ticks.at(-1)! - from)) * 100}%`;
  const grid = 'grid items-center gap-x-4 grid-cols-[72px_minmax(0,1fr)] sm:grid-cols-[minmax(0,240px)_minmax(0,1fr)]';
  return (
    <Figure
      title="When the group should arrive each day"
      note="The bar runs from an early to a late arrival, the dot is the most likely time. Arrivals after dark deserve an earlier start."
      legend={[
        { label: 'Early to late', tone: 'range' },
        { label: 'Most likely', tone: 'c1', mark: 'dot' },
      ]}
      table={{
        head: ['Day', 'To', 'Early', 'Most likely', 'Late'],
        rows: walking.map((d) => [d.day, d.to, clockOf(startHour + d.early / 60), clockOf(startHour + d.likely / 60), clockOf(startHour + d.late / 60)]),
      }}
    >
      <div className={`${grid} text-[13px] text-muted`} aria-hidden>
        <span />
        <div className="relative mx-5 h-6">
          {ticks.map((t, i) => (
            <span key={t} className={`absolute -translate-x-1/2 ${thinOut(i, ticks.length)}`} style={{ left: at(t) }}>
              {t % 24}:00
            </span>
          ))}
        </div>
      </div>
      <ul>
        {walking.map((d) => (
          <li key={d.day} className={grid} aria-label={`Day ${d.day} to ${d.to}: ${about(d.early)} to ${about(d.late)}`}>
            <span className="truncate" title={`${d.from} to ${d.to}`}>
              <span className="text-muted">Day {d.day}</span>
              <span className="ml-2 hidden sm:inline">{d.to}</span>
            </span>
            <div className="relative mx-5 h-9">
              {ticks.map((t) => (
                <span key={t} className="absolute inset-y-0 w-px bg-line" style={{ left: at(t) }} />
              ))}
              <span className="absolute top-2.5 h-4 rounded bg-range" style={{ left: at(startHour + d.early / 60), width: `calc(${at(startHour + d.late / 60)} - ${at(startHour + d.early / 60)})` }} />
              <span className="absolute top-3 size-3 -translate-x-1/2 rounded-full bg-c1 ring-2 ring-panel" style={{ left: at(startHour + d.likely / 60) }} />
            </div>
          </li>
        ))}
      </ul>
    </Figure>
  );
}

function Profile({ route }: { route: NepalRoute }) {
  const at = route.km.reduce<number[]>((all, km) => [...all, all.at(-1)! + km], [0]);
  const total = at.at(-1)!;
  const ticks = niceTicks(total, 6);
  const heights = niceTicks(Math.max(...route.stops.map((s) => s.m)), 5);
  const points = route.stops.map((s, i) => [at[i]!, s.m] as const);
  return (
    <Figure
      title="The whole route from the side"
      note="Straight lines between checkpoints. The trail itself goes up and down more than this."
      table={{ head: ['Stop', 'Kilometre', 'Altitude', 'Night'], rows: route.stops.map((s, i) => [s.name, at[i]!.toFixed(1), `${count(s.m)} m`, s.sleep ? 'Yes' : '']) }}
    >
      <Plot
        label={`Altitude along ${route.name}`}
        height={260}
        x={{ ticks, domain: [0, total], format: (v) => `${v} km` }}
        y={{ ticks: heights, format: count, label: 'Metres' }}
        stops={at}
        tip={(i) => ({
          title: route.stops[i]!.name,
          rows: [
            { label: 'Altitude', value: `${count(route.stops[i]!.m)} m` },
            { label: 'From the start', value: `${at[i]!.toFixed(1)} km` },
          ],
        })}
      >
        {({ x, y, height, active }) => {
          const drawn = points.map(([km, m]) => [x(km), y(m)] as const);
          return (
            <>
              <path d={area(drawn, [[0, height], [x(total), height]])} fill="var(--c1)" opacity="0.08" />
              <Curve points={drawn} tone="c1" />
              {drawn.map(([cx, cy], i) => (
                <circle key={i} cx={cx} cy={cy} r={i === active ? 7 : 4.5} fill={route.stops[i]!.sleep ? 'var(--c1)' : 'var(--panel)'} stroke={route.stops[i]!.sleep ? 'var(--panel)' : 'var(--c1)'} strokeWidth="2" />
              ))}
            </>
          );
        }}
      </Plot>
    </Figure>
  );
}
