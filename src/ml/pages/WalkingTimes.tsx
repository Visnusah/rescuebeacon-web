import { useEffect, useMemo, useRef, useState } from 'react';
import { useTitle } from '../../lib/hooks';
import { Bars, Choice, Curve, DataTable, Dot, Figure, Intervals, Plot, SectionTitle, Slider, SourceTag, Tile, Tiles, Tip, useWidth } from '../charts';
import { useLegs, useResults } from '../data';
import { niceTicks, pick, score, type LegFilter } from '../explore';
import type { LegsFile, Results } from '../types';
import { about, count, FEATURE_NAME, MODEL_NAME, pct } from '../words';
import { PageBody, SectionTabs } from './Layout';

export function WalkingTimes({ live }: { live: boolean }) {
  useTitle('Walking times');
  const results = useResults();
  const { m1 } = results;
  return (
    <>
      <SectionTabs live={live} />
      <PageBody>
        <section>
          <SectionTitle title="How well M1 forecasts walking times">
            Every dot is one leg the model had never seen. Filter the legs and the figures are worked out again from the ones that are left.
          </SectionTitle>
          <Explorer legs={useLegs()} />
        </section>
        <section className="grid gap-6 lg:grid-cols-2">
          <Versus m1={m1} />
          <Calibration m1={m1} />
          <Slope m1={m1} />
          <Drivers m1={m1} />
          <Fairness m1={m1} />
          <Ablations m1={m1} />
        </section>
      </PageBody>
    </>
  );
}

// ── the explorer ──────────────────────────────────────────────────────────
type Dataset = 'real' | 'simulated';
type Method = 'known' | 'live' | 'tobler' | 'app';
const METHODS: Record<Method, string> = { live: 'M1, as used in the app', known: 'M1, trail known', tobler: 'Tobler, fitted', app: 'Old app rule' };

function Explorer({ legs }: { legs: LegsFile }) {
  const [dataset, setDataset] = useState<Dataset>('real');
  const [method, setMethod] = useState<Method>('live');
  const [area, setArea] = useState<'main' | '0' | '1' | '2'>('main');
  const [earlier, setEarlier] = useState<LegFilter['earlier']>('any');
  const [km, setKm] = useState(27);
  const [top, setTop] = useState(0);
  const real = dataset === 'real';
  const used: Method = !real && method === 'known' ? 'live' : method;
  const data = legs[dataset];
  const rows = useMemo(
    () => pick(data, { area: area === 'main' ? null : Number(area), km: [0, km], top: [top, 9000], earlier }),
    [data, area, km, top, earlier]
  );
  const columns = (m: Method) =>
    m === 'known'
      ? { likely: legs.real.known50, early: legs.real.known10, late: legs.real.known90 }
      : m === 'live'
        ? { likely: data.live50, early: data.live10, late: data.live90 }
        : { likely: m === 'tobler' ? data.tobler : data.app };
  const mine = columns(used);
  const range = 'early' in mine ? (mine as { early: readonly number[]; late: readonly number[] }) : undefined;
  const now = score(rows, data.minutes, mine.likely, range);
  const compare = (real ? (['live', 'known', 'tobler', 'app'] as const) : (['live', 'tobler', 'app'] as const)).map((m) => ({
    m,
    s: score(rows, data.minutes, columns(m).likely),
  }));

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <section className="space-y-5 rounded-2xl border bg-panel p-5 sm:p-6">
        <Choice
          label="Data"
          value={dataset}
          onChange={setDataset}
          options={[
            { id: 'real', label: 'Real hikes' },
            { id: 'simulated', label: 'Simulated' },
          ]}
        />
        <label className="block">
          <span className="mb-2 block">Method</span>
          <select className="field" value={used} onChange={(e) => setMethod(e.target.value as Method)}>
            {(Object.keys(METHODS) as Method[])
              .filter((m) => real || m !== 'known')
              .map((m) => (
                <option key={m} value={m}>
                  {METHODS[m]}
                </option>
              ))}
          </select>
        </label>
        {real && (
          <label className="block">
            <span className="mb-2 block">Where</span>
            <select className="field" value={area} onChange={(e) => setArea(e.target.value as typeof area)}>
              <option value="main">All test hikes</option>
              <option value="0">Regions it learned from</option>
              <option value="1">Regions it never saw</option>
              <option value="2">Himalaya (30 legs)</option>
            </select>
          </label>
        )}
        <Choice
          label="Earlier legs on the same hike"
          value={earlier}
          onChange={setEarlier}
          options={[
            { id: 'any', label: 'Any' },
            { id: 'none', label: 'None' },
            { id: 'some', label: 'One or more' },
          ]}
        />
        <Slider label="Longest leg" text={km === 27 ? 'Any length' : `${km} km`} min={2} max={27} value={km} onChange={setKm} />
        <Slider label="Reaches at least" text={top === 0 ? 'Any altitude' : `${count(top)} m`} min={0} max={5000} step={250} value={top} onChange={setTop} />
      </section>

      <div className="min-w-0 space-y-6">
        <Tiles className="grid-cols-2 lg:grid-cols-4">
          <Tile small label="Legs" value={count(rows.length)} note={real ? 'Real, never trained on' : 'Simulated, new treks'} />
          <Tile small label="Average miss" value={now ? now.error.toFixed(1) : '–'} unit="min" />
          <Tile small label="Leans" value={now ? about(Math.abs(now.bias)) : '–'} note={now ? (now.bias < 0 ? 'Forecasts too short' : 'Forecasts too long') : undefined} />
          <Tile small label="Inside the range" value={now?.inside == null ? '–' : pct(now.inside, 1)} note={range ? 'Goal: 80%' : 'This rule gives no range'} />
        </Tiles>
        {now ? (
          <>
            <Figure
              title="Forecast against the time really taken"
              note="On the diagonal the forecast was exact. Below it, the group took longer than forecast."
              source={dataset}
              legend={
                range
                  ? [
                      { label: 'Inside its early–late range', tone: 'c1', mark: 'dot' },
                      { label: 'Outside', tone: 'c2', mark: 'dot' },
                    ]
                  : undefined
              }
            >
              <Scatter rows={rows} actual={data.minutes} likely={mine.likely} range={range} />
            </Figure>
            <Figure title="The same legs, every method" source={dataset} note={`Average miss. ${real ? 'Tobler and “trail known” get the whole recorded path, the other two only its two ends.' : 'Tobler gets the whole simulated path, the other two only its two ends.'}`}>
              <Bars rows={compare.map(({ m, s }) => ({ label: METHODS[m], value: s!.error, text: `${s!.error.toFixed(1)} min`, tone: m === used ? 'c1' : 'plain', strong: m === used }))} />
            </Figure>
          </>
        ) : (
          <p className="rounded-2xl border bg-panel p-12 text-center text-muted">No leg fits these filters. Lower the altitude or allow longer legs.</p>
        )}
      </div>
    </div>
  );
}

/** Up to five thousand dots, so it is drawn on a canvas. */
function Scatter({ rows, actual, likely, range }: { rows: readonly number[]; actual: readonly number[]; likely: readonly number[]; range?: { early: readonly number[]; late: readonly number[] } }) {
  const [box, width] = useWidth<HTMLDivElement>();
  const canvas = useRef<HTMLCanvasElement>(null);
  const [near, setNear] = useState<number | null>(null);
  const height = 420;
  const [left, bottom, top, right] = [44, 48, 30, 14];
  const ticks = niceTicks(Math.max(...rows.map((i) => Math.max(actual[i]!, likely[i]!))) / 60, width < 500 ? 5 : 8);
  const max = ticks.at(-1)! * 60;
  const x = (m: number) => left + (m / max) * (width - left - right);
  const y = (m: number) => height - bottom - (m / max) * (height - top - bottom);
  const [theme, setTheme] = useState(0);
  useEffect(() => {
    const watcher = new MutationObserver(() => setTheme((t) => t + 1));
    watcher.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => watcher.disconnect();
  }, []);

  useEffect(() => {
    const ctx = canvas.current?.getContext('2d');
    if (!ctx || width === 0) return;
    const ratio = window.devicePixelRatio || 1;
    canvas.current!.width = width * ratio;
    canvas.current!.height = height * ratio;
    ctx.scale(ratio, ratio);
    const style = getComputedStyle(document.documentElement);
    const dots = (inside: boolean, name: string) => {
      ctx.fillStyle = style.getPropertyValue(name);
      ctx.globalAlpha = rows.length > 1000 ? 0.4 : 0.65;
      for (const i of rows) {
        const hit = !range || (actual[i]! >= range.early[i]! && actual[i]! <= range.late[i]!);
        if (hit !== inside) continue;
        ctx.beginPath();
        ctx.arc(x(actual[i]!), y(likely[i]!), rows.length < 200 ? 4.5 : 3, 0, 7);
        ctx.fill();
      }
    };
    dots(true, '--c1');
    dots(false, '--c2');
  });

  const find = (px: number, py: number) => {
    let best: number | null = null;
    let least = 24 ** 2;
    for (const i of rows) {
      const d = (x(actual[i]!) - px) ** 2 + (y(likely[i]!) - py) ** 2;
      if (d < least) [least, best] = [d, i];
    }
    setNear(best);
  };
  const shown = near !== null && rows.includes(near) ? near : null;
  return (
    <div ref={box} className="relative" style={{ height }} data-theme-changes={theme}>
      <svg width={width} height={height} className="absolute inset-0" aria-hidden>
        <text x={0} y={12} className="fill-muted text-[13px]">
          Forecast
        </text>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={left} x2={width - right} y1={y(t * 60)} y2={y(t * 60)} className="stroke-line" />
            <text x={left - 8} y={y(t * 60)} dy="0.35em" textAnchor="end" className="fill-muted text-[13px]">
              {t} h
            </text>
            <text x={x(t * 60)} y={height - bottom + 20} textAnchor="middle" className="fill-muted text-[13px]">
              {t} h
            </text>
          </g>
        ))}
        <text x={(left + width) / 2} y={height - 6} textAnchor="middle" className="fill-muted text-[13px]">
          Time really taken
        </text>
        <line x1={x(0)} y1={y(0)} x2={x(max)} y2={y(max)} stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="5 5" />
      </svg>
      <canvas
        ref={canvas}
        role="img"
        aria-label={`${rows.length} legs, forecast against actual walking time`}
        className="absolute inset-0"
        style={{ width, height }}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          find(e.clientX - r.left, e.clientY - r.top);
        }}
        onPointerLeave={() => setNear(null)}
      />
      {shown !== null && (
        <>
          <svg width={width} height={height} className="pointer-events-none absolute inset-0" aria-hidden>
            <circle cx={x(actual[shown]!)} cy={y(likely[shown]!)} r="7" fill="none" stroke="var(--text)" strokeWidth="2" />
          </svg>
          <Tip
            title={`Took ${about(actual[shown]!)}`}
            rows={[
              { label: 'Forecast', value: about(likely[shown]!) },
              ...(range ? [{ label: 'Range', value: `${about(range.early[shown]!)} to ${about(range.late[shown]!)}` }] : []),
            ]}
            style={{
              top: Math.max(0, y(likely[shown]!) - 40),
              ...(x(actual[shown]!) > width / 2 ? { right: width - x(actual[shown]!) + 14 } : { left: x(actual[shown]!) + 14 }),
            }}
          />
        </>
      )}
    </div>
  );
}

// ── the published figures ─────────────────────────────────────────────────
type M1 = Results['m1'];

function Versus({ m1 }: { m1: M1 }) {
  return (
    <Figure
      title="How much smaller the miss is"
      note="M1 against each method on the same hikes, with 95% intervals. The target was at least 15% below fitted Tobler."
      source="real"
      table={{ head: ['Compared with', 'Smaller by', '95% interval'], rows: m1.versus.map((v) => [MODEL_NAME[v.versus] ?? v.versus, pct(-v.change, 1), `${(-v.high).toFixed(1)} to ${(-v.low).toFixed(1)}%`]) }}
    >
      <Intervals
        rows={m1.versus.map((v) => ({ label: MODEL_NAME[v.versus] ?? v.versus, value: -v.change, low: -v.high, high: -v.low }))}
        ticks={[0, 15, 30, 45, 60]}
        goal={{ at: 15, label: 'Target against fitted Tobler: 15%' }}
        format={(v) => `${Math.round(v)}%`}
      />
      <p className="mt-3 text-[13px] text-muted">The old app rule is compared with M1 as used in the app, the others with M1 when the trail is known.</p>
    </Figure>
  );
}

function Calibration({ m1 }: { m1: M1 }) {
  const { known, live } = m1.calibration;
  return (
    <Figure
      title="When it says 90%, is it 90%?"
      note="Share of real times that were below each forecast level. On the dashed line the stated chance is exactly right."
      source="real"
      legend={[
        { label: 'M1, as used in the app', tone: 'c1', mark: 'line' },
        { label: 'M1, trail known', tone: 'c2', mark: 'line' },
      ]}
      table={{ head: ['Stated', 'In the app', 'Trail known'], rows: live.map((p, i) => [pct(p.stated * 100), pct(p.observed, 1), pct(known[i]!.observed, 1)]) }}
    >
      <Plot
        label="Stated against observed chance; both editions stay within three points of the diagonal"
        height={300}
        x={{ ticks: [0, 25, 50, 75, 100], format: pct, label: 'Stated by the model' }}
        y={{ ticks: [0, 25, 50, 75, 100], format: pct, label: 'Really below' }}
        stops={live.map((p) => p.stated * 100)}
        tip={(i) => ({
          title: `Stated ${pct(live[i]!.stated * 100)}`,
          rows: [
            { label: 'In the app', value: pct(live[i]!.observed, 1), tone: 'c1' },
            { label: 'Trail known', value: pct(known[i]!.observed, 1), tone: 'c2' },
          ],
        })}
      >
        {({ x, y }) => (
          <>
            <line x1={x(0)} y1={y(0)} x2={x(100)} y2={y(100)} stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="5 5" />
            {([['c2', known], ['c1', live]] as const).map(([tone, points]) => {
              const drawn = points.map((p) => [x(p.stated * 100), y(p.observed)] as const);
              return (
                <g key={tone}>
                  <Curve points={drawn} tone={tone} />
                  {drawn.map((at, i) => (
                    <Dot key={i} at={at} tone={tone} />
                  ))}
                </g>
              );
            })}
          </>
        )}
      </Plot>
    </Figure>
  );
}

function Slope({ m1 }: { m1: M1 }) {
  const rows = m1.slope;
  const xs = rows.map((r) => r.slope * 100);
  return (
    <Figure
      title="Hikers are slower than the textbook"
      note="Walking speed by steepness. These hikers stay below Tobler’s formula, most of all on gentle ground."
      source="real"
      legend={[
        { label: 'Recorded hikes', tone: 'c1', mark: 'line' },
        { label: 'Tobler’s formula', tone: 'plain', mark: 'dash' },
      ]}
      table={{ head: ['Steepness', 'Recorded', 'Tobler'], rows: rows.filter((_, i) => i % 3 === 1).map((r) => [pct(r.slope * 100), `${r.recorded.toFixed(1)} km/h`, `${r.tobler.toFixed(1)} km/h`]) }}
    >
      <Plot
        label="Speed by steepness, recorded and by formula"
        height={300}
        x={{ ticks: [-60, -40, -20, 0, 20, 40, 60], format: (v) => `${v}%`, label: 'Downhill to uphill' }}
        y={{ ticks: [0, 2, 4, 6], format: (v) => `${v}`, label: 'km/h' }}
        stops={xs}
        tip={(i) => ({
          title: `${xs[i]!.toFixed(0)}% ${xs[i]! < 0 ? 'down' : 'up'}`,
          rows: [
            { label: 'Recorded', value: `${rows[i]!.recorded.toFixed(1)} km/h`, tone: 'c1' },
            { label: 'Tobler', value: `${rows[i]!.tobler.toFixed(1)} km/h`, tone: 'plain' },
          ],
        })}
      >
        {({ x, y }) => (
          <>
            <Curve points={rows.map((r) => [x(r.slope * 100), y(r.tobler)] as const)} tone="plain" dash />
            <Curve points={rows.map((r) => [x(r.slope * 100), y(r.recorded)] as const)} tone="c1" />
          </>
        )}
      </Plot>
    </Figure>
  );
}

function Drivers({ m1 }: { m1: M1 }) {
  return (
    <Figure title="What the trees add to the regression" source="simulated" note="How far each input moves the forecast on average, after the regression has already used distance, climb and altitude.">
      <Bars labelWidth="180px" rows={m1.shap.slice(0, 9).map((s) => ({ label: FEATURE_NAME[s.feature] ?? s.feature, value: s.effect, text: pct(s.effect, 1), tone: 'c1' }))} />
      <p className="mt-3 text-[13px] text-muted">Group size and fitness come from simulated groups only. Recorded hikes say nothing about them.</p>
    </Figure>
  );
}

function Fairness({ m1 }: { m1: M1 }) {
  const rows = m1.fairness.filter((f) => f.data === 'real');
  return (
    <Figure
      title="Slow walkers run past the late time more often"
      note="Share of legs that took longer than the late time. It should be 10% for everyone."
      source="real"
      table={{ head: ['Hikers', 'Legs', 'Past the late time', 'Average miss'], rows: m1.fairness.map((f) => [`${f.who}${f.data === 'simulated' ? ' (simulated)' : ''}`, count(f.legs), pct(f.late, 1), pct(f.mape, 1)]) }}
    >
      <Bars rows={rows.map((f) => ({ label: f.who.replace(' of hikers', '').replace('segments', 'legs').replace('segment', 'leg'), value: f.late, text: pct(f.late, 1), tone: f.who.startsWith('Slowest') ? 'c1' : 'plain', strong: f.who.startsWith('Slowest') }))} max={20} />
      <p className="mt-3 text-[13px] text-muted">A slow group past its late time is often just slow. Late does not mean lost.</p>
    </Figure>
  );
}

function Ablations({ m1 }: { m1: M1 }) {
  return (
    <section className="min-w-0 rounded-2xl border bg-panel p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="display text-lg leading-6">What each part adds</h3>
        <span className="flex gap-1">
          <SourceTag source="real" />
          <SourceTag source="simulated" />
        </span>
      </div>
      <p className="mt-1.5 max-w-[68ch] text-muted">
        Average miss in minutes when a part is left out, and how often the range holds. Without simulated groups the model is lost on Nepal-style treks. Without real hikes it is lost on real ones.
      </p>
      <div className="mt-4">
        <DataTable
          head={['Trained on', 'Real', 'Range holds', 'Simulated', 'Range holds']}
          rows={m1.ablations.map((a, i) => [
            <span key="v" className={i === 0 ? 'font-medium' : ''}>
              {a.variant.replace(' (live model)', ', as used').replace('tracks', 'hikes').replace('scans', 'legs')}
            </span>,
            a.real.toFixed(1),
            pct(a.realCoverage),
            a.simulated.toFixed(1),
            pct(a.simulatedCoverage),
          ])}
        />
      </div>
    </section>
  );
}

