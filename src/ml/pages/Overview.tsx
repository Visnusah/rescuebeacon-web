import { ArrowRight, BellRing, Check, Clock, Crosshair, Eye, Minus, Target as TargetIcon, X } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { buttonClass, ICON } from '../../components/ui';
import { useTitle } from '../../lib/hooks';
import { Bars, Figure, SectionTitle, SourceTag, Tile, Tiles, useWidth } from '../charts';
import { useModel, useNepalRoutes, useResults } from '../data';
import { forecast } from '../model';
import type { Results, Target, Verdict } from '../types';
import { count, hours, MODEL_NAME, pct } from '../words';
import { PageBody, SectionTabs } from './Layout';

export function Overview({ live, now }: { live: boolean; now?: ReactNode }) {
  useTitle('Analytics');
  const results = useResults();
  return (
    <>
      <Hero results={results} />
      <SectionTabs live={live} />
      <PageBody>
        {now}
        <Kpis results={results} />
        <Targets targets={results.targets} />
        <Errors results={results} />
        <Pieces />
        <Limits results={results} />
      </PageBody>
    </>
  );
}

function Hero({ results: { card } }: { results: Results }) {
  return (
    <section className="bleed relative overflow-hidden bg-hero text-hero-text">
      <div className="relative z-10 mx-auto max-w-[1264px] px-4 pt-12 pb-4 sm:px-8 sm:pt-16 lg:pb-52">
        <h1 className="display max-w-[15ch] text-[40px] leading-[1.05] sm:text-[60px]">Walking times and early warnings for high treks</h1>
        <p className="mt-5 max-w-[56ch] text-base leading-7 text-hero-muted">
          Four models forecast when a trekking group should reach its next checkpoint, notice when silence means trouble, and show
          where to look. They learned from {count(card.learnedHikes)} recorded hikes and were tested on {count(card.testHikes)} they had never seen.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/analytics/forecast" className={buttonClass('primary')}>
            Try a forecast
            <ArrowRight {...ICON} />
          </Link>
          <Link
            to="/analytics/walking-times"
            className="inline-flex h-10 items-center rounded-full border border-hero-line bg-hero-raised px-5 font-medium transition-colors duration-150 hover:border-hero-muted"
          >
            See the test results
          </Link>
        </div>
      </div>
      <HeroProfile />
    </section>
  );
}

/** The Everest Base Camp trek as the model sees it: heights to scale, and the forecast for every leg. */
function HeroProfile() {
  const [ref, width] = useWidth<HTMLDivElement>();
  const model = useModel();
  const route = useNepalRoutes().find((r) => r.id === 'rt_everest_base_camp');
  if (!route) return null;
  const wide = width >= 1024;
  const [height, rise] = wide ? [430, 290] : [250, 130];
  const inset = Math.max(16, (width - 1200) / 2);
  const total = route.km.reduce((a, b) => a + b, 0);
  let walked = 0;
  const points = route.stops.map((s, i) => {
    if (i > 0) walked += route.km[i - 1]!;
    return { ...s, x: inset + (walked / total) * (width - 2 * inset - 24), y: height - 74 - ((s.m - 2400) / (5364 - 2400)) * rise };
  });
  const times = route.km.map((km, i) => {
    const leg = { km, fromM: route.stops[i]!.m, toM: route.stops[i + 1]!.m, startHour: 7.5 };
    return forecast(model, { leg, groupSize: 4, fitness: 'steady' }).likely;
  });
  const path = points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join('');
  return (
    <div ref={ref} className="inset-x-0 bottom-0 lg:absolute" aria-hidden>
      {width > 0 && (
        <svg width={width} height={height} className="block">
          <path d={`M0 ${points[0]!.y}L${path.slice(1)}L${width} ${points.at(-1)!.y + 30}V${height}H0Z`} className="fill-hero-raised" />
          <path d={path} fill="none" className="stroke-hero-accent" strokeWidth="2" strokeLinejoin="round" />
          {points.map((p, i) => (
            <g key={p.name}>
              <circle cx={p.x} cy={p.y} r="5" className="fill-hero-text stroke-hero-raised" strokeWidth="2" />
              {(wide ? i !== 5 && i !== 6 : i === 0 || i === 7) && (
                <text
                  x={p.x + (i === 2 ? 4 : 0)}
                  y={i < 3 ? p.y + 26 : p.y - 30}
                  textAnchor={i === 0 || i === 2 ? 'start' : i === 7 ? 'end' : 'middle'}
                  className="fill-hero-text text-[13px] font-medium"
                >
                  {p.name}
                  <tspan x={p.x + (i === 2 ? 4 : 0)} dy="16" className="fill-hero-muted font-normal">
                    {count(p.m)} m
                  </tspan>
                </text>
              )}
            </g>
          ))}
          {wide &&
            times.map((t, i) => (
              <text key={i} x={(points[i]!.x + points[i + 1]!.x) / 2} y={height - 40} textAnchor="middle" className="fill-hero-muted text-[13px]">
                {points[i + 1]!.x - points[i]!.x > 70 && `${(t / 60).toFixed(1)} h`}
              </text>
            ))}
          <text x={inset} y={height - 14} className="fill-hero-muted text-[13px]">
            {wide ? 'Everest Base Camp trek. Most likely walking time per leg for a group of four' : 'The Everest Base Camp trek'}
          </text>
        </svg>
      )}
    </div>
  );
}

function Kpis({ results: { m1, m2, m3 } }: { results: Results }) {
  const live = m1.models.find((m) => m.model.startsWith('M1 live'))!;
  const old = m1.models.find((m) => m.model.startsWith('App today'))!;
  const shipped = m2.curve.find((c) => c.rule === 'shipped' && c.setting === 0.02)!;
  const before = m2.curve.find((c) => c.rule === 'plan + 30 min')!;
  const zone = m3.zones.find((z) => z.situation === 'sos' && z.zone.startsWith('M3'))!;
  const icon = { ...ICON, size: 18, className: 'text-accent' };
  return (
    <section>
      <SectionTitle title="Key figures">
        The models as the app uses them today, next to the fixed rules they replaced. Two of the six got worse, and that is the price of far fewer false alerts.
      </SectionTitle>
      <Tiles>
        <Tile icon={<Clock {...icon} />} label="Average miss on one leg" tag={<SourceTag source="real" />} value={live.mae.toFixed(0)} unit="min" note={`Old rule: ${old.mae.toFixed(0)} min`} />
        <Tile icon={<TargetIcon {...icon} />} label="Arrivals inside the range" tag={<SourceTag source="real" />} value={pct(live.coverage!)} note="Goal: 80%. The old rule gave no range" />
        <Tile icon={<BellRing {...icon} />} label="False alerts per 100 treks" tag={<SourceTag source="simulated" />} value={shipped.falseAlerts.toFixed(0)} note={`Old rule: ${before.falseAlerts.toFixed(0)}`} />
        <Tile icon={<Eye {...icon} />} label="Trouble noticed" tag={<SourceTag source="simulated" />} value={pct(shipped.caught)} note={`Worse than the old rule: ${pct(before.caught)}`} />
        <Tile icon={<Clock {...icon} />} label="Time until noticed" tag={<SourceTag source="simulated" />} value={shipped.hours!.toFixed(1)} unit="h" note={`Slower than the old rule: ${hours(before.hours)}. An SOS is never delayed`} />
        <Tile icon={<Crosshair {...icon} />} label="Area to search after an SOS" tag={<SourceTag source="simulated" />} value={pct(zone.share)} unit="of the leg" note={`It holds the group ${pct(zone.holds)} of the time`} />
      </Tiles>
    </section>
  );
}

const VERDICT: Record<Verdict, { label: string; icon: typeof Check; className: string }> = {
  met: { label: 'Met', icon: Check, className: 'bg-accent-soft text-accent' },
  partly: { label: 'Partly met', icon: Minus, className: 'bg-raised text-text' },
  missed: { label: 'Not met', icon: X, className: 'bg-raised text-text' },
};

function Targets({ targets }: { targets: readonly Target[] }) {
  return (
    <section>
      <SectionTitle title="What the study set out to show">
        Five targets were written down before any model was trained. {targets.filter((t) => t.verdict === 'met').length} were met in full.
      </SectionTitle>
      <ul className="divide-y rounded-2xl border bg-panel">
        {targets.map((t) => {
          const { label, icon: Icon, className } = VERDICT[t.verdict];
          return (
            <li key={t.id} className="grid gap-x-6 gap-y-2 p-5 md:grid-cols-[48px_minmax(0,1.2fr)_minmax(0,1fr)_128px] md:items-center">
              <span className="text-muted">{t.id}</span>
              <div>
                <div className="font-medium">{t.claim}</div>
                <div className="text-muted">{t.target}</div>
              </div>
              <div>
                <div className="font-medium">{t.result}</div>
                <div className="text-[13px] text-muted">
                  {t.simulated ? 'Simulated treks' : 'Real hikes'}
                  {t.low !== null && t.high !== null && `, 95% interval ${t.low.toFixed(1)} to ${t.high.toFixed(1)}`}
                </div>
              </div>
              <span className={`inline-flex h-7 w-fit items-center gap-1.5 rounded-full px-3 text-[13px] font-medium md:justify-self-end ${className}`}>
                <Icon {...ICON} />
                {label}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Errors({ results: { m1, card } }: { results: Results }) {
  const row = (name: string) => m1.models.find((m) => m.model.startsWith(name))!;
  const bar = (m: Results['m1']['models'][number]) => {
    const ours = m.model.startsWith('M1');
    return { label: MODEL_NAME[m.model] ?? m.model, value: m.mae, text: `${m.mae.toFixed(1)} min`, tone: ours ? ('c1' as const) : ('plain' as const), strong: ours };
  };
  const known = ['Tobler (raw)', 'Fixed', 'Naismith (raw)', 'Average pace', 'Naismith (res', 'Tobler (res', 'GLM', 'M1 (trail'].map(row).sort((a, b) => b.mae - a.mae);
  const live = ['App today', 'M1 live'].map(row);
  const max = Math.max(...m1.models.map((m) => m.mae));
  return (
    <Figure
      title="M1 misses by less than every standard formula"
      note={`Average miss per leg on ${count(card.testHikes)} hikes by ${card.testHikers} people the model had never seen. Shorter is better.`}
      source="real"
      table={{
        head: ['Method', 'Average miss', 'In per cent', 'Known areas', 'New areas', 'Himalaya (30 legs)'],
        rows: [...m1.models].sort((a, b) => a.mae - b.mae).map((m) => [MODEL_NAME[m.model] ?? m.model, `${m.mae.toFixed(1)} min`, pct(m.mape), m.known.toFixed(1), m.fresh.toFixed(1), m.himalaya.toFixed(1)]),
      }}
    >
      <h4 className="mb-2 font-medium">When the whole trail is known</h4>
      <Bars rows={known.map(bar)} max={max} />
      <h4 className="mt-6 mb-2 font-medium">When only the two checkpoints are known, as in the app</h4>
      <Bars rows={live.map(bar)} max={max} />
    </Figure>
  );
}

function Pieces() {
  const pieces = [
    { id: 'M1', to: '/analytics/walking-times', name: 'Walking time', text: 'Turns distance, climb, altitude, group and pace so far into an early, a likely and a late arrival.' },
    { id: 'M2', to: '/analytics/alerts', name: 'Overdue alerts', text: 'Weighs a slow group against a delayed message, dead phones and real trouble, and tells the office when to check.' },
    { id: 'M3', to: '/analytics/search', name: 'Search area', text: 'Marks the stretch of trail most likely to hold the group, after an SOS or when nothing has been heard.' },
    { id: 'M4', to: '/analytics/search', name: 'Message delivery', text: 'Estimates how long a check-in needs to reach the office when phones pass it on without signal.' },
  ];
  return (
    <section>
      <SectionTitle title="How the models work together">
        Every check-in starts the chain. M1 forecasts the next arrival, M4 adds the wait for the message, M2 decides when silence is worth a call, and M3 says where to look.
      </SectionTitle>
      <ol className="grid gap-px overflow-hidden rounded-2xl border bg-line sm:grid-cols-2 lg:grid-cols-4">
        {pieces.map((p) => (
          <li key={p.id} className="flex flex-col bg-panel p-5 sm:p-6">
            <span className="text-muted">{p.id}</span>
            <h3 className="display mt-1 text-lg">{p.name}</h3>
            <p className="mt-2 mb-4 text-muted">{p.text}</p>
            <Link to={p.to} className="mt-auto inline-flex items-center gap-1.5 font-medium text-accent">
              See results
              <ArrowRight {...ICON} />
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function Limits({ results: { data } }: { results: Results }) {
  return (
    <section>
      <SectionTitle title="What it can’t tell you" />
      <ul className="grid gap-x-10 gap-y-3 text-muted md:grid-cols-2">
        <li>It has never been tested on a real rescue. Every alert and search figure comes from simulated treks.</li>
        <li>
          It learned mostly from the Alps. Only {data.real.over3500} of {count(data.real.legs)} recorded legs go above 3,500 m, so high legs are the least certain.
        </li>
        <li>Slow walkers run past the late time two to three times as often as fast ones.</li>
        <li>It does not know about weather, landslides, closed trails or changed plans.</li>
      </ul>
    </section>
  );
}

