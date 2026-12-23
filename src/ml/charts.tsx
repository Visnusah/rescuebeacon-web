/** The few chart parts the analytics pages share: frame, bars, intervals, tiles and sliders. */
import { ChartLine, Table2 } from 'lucide-react';
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react';
import { ICON, IconButton } from '../components/ui';

export type Source = 'real' | 'simulated';
export type Tone = 'c1' | 'c2' | 'c3' | 'c4' | 'c5' | 'plain' | 'range' | 'text';
export const ink = (tone: Tone) => `var(--${tone})`;

export function useWidth<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const watcher = new ResizeObserver(() => setWidth(el.clientWidth));
    watcher.observe(el);
    return () => watcher.disconnect();
  }, []);
  return [ref, width] as const;
}

/** Every figure says what it was measured on. */
export function SourceTag({ source }: { source: Source }) {
  return (
    <span
      className={`inline-flex h-6 shrink-0 items-center rounded-full px-2.5 text-[13px] ${
        source === 'real' ? 'bg-accent-soft text-accent' : 'border border-dashed border-line-strong text-muted'
      }`}
    >
      {source === 'real' ? 'Real hikes' : 'Simulated'}
    </span>
  );
}

export interface LegendItem {
  readonly label: string;
  readonly tone: Tone;
  readonly mark?: 'box' | 'line' | 'dash' | 'dot';
  readonly opacity?: number;
}
export function Legend({ items }: { items: readonly LegendItem[] }) {
  return (
    <ul className="flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
      {items.map(({ label, tone, mark = 'box', opacity }) => (
        <li key={label} className="flex items-center gap-2">
          {mark === 'line' || mark === 'dash' ? (
            <svg width="20" height="8" aria-hidden>
              <line x1="0" x2="20" y1="4" y2="4" stroke={ink(tone)} strokeWidth="2" strokeDasharray={mark === 'dash' ? '4 4' : undefined} />
            </svg>
          ) : (
            <span className={mark === 'dot' ? 'size-2.5 rounded-full' : 'size-3 rounded-sm'} style={{ background: ink(tone), opacity }} aria-hidden />
          )}
          {label}
        </li>
      ))}
    </ul>
  );
}

export interface TableData {
  readonly head: readonly string[];
  readonly rows: readonly (readonly ReactNode[])[];
}
export function DataTable({ head, rows }: TableData) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left">
        <thead className="text-[13px] text-muted">
          <tr className="border-b">
            {head.map((h, i) => (
              <th key={i} className={`py-2 font-medium ${i > 0 ? 'pl-4 text-right' : ''}`}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map((row, r) => (
            <tr key={r}>
              {row.map((cell, i) => (
                <td key={i} className={`py-2 ${i > 0 ? 'pl-4 text-right whitespace-nowrap' : ''}`}>
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** A card with one chart: what it shows, what it was measured on, and the same numbers as a table. */
export function Figure({
  title,
  note,
  source,
  legend,
  table,
  controls,
  children,
  className = '',
}: {
  title: string;
  note?: ReactNode;
  source?: Source;
  legend?: readonly LegendItem[];
  table?: TableData;
  controls?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  const [asTable, setAsTable] = useState(false);
  return (
    <section className={`min-w-0 rounded-2xl border bg-panel p-5 sm:p-6 ${className}`}>
      <div className="flex items-start justify-between gap-4">
        <h3 className="display text-lg leading-6">{title}</h3>
        <div className="flex shrink-0 items-center gap-1">
          {source && <SourceTag source={source} />}
          {table && (
            <IconButton label={asTable ? 'Show as chart' : 'Show as table'} className="-my-1" onClick={() => setAsTable(!asTable)}>
              {asTable ? <ChartLine {...ICON} /> : <Table2 {...ICON} />}
            </IconButton>
          )}
        </div>
      </div>
      {note && <p className="mt-1.5 max-w-[68ch] text-muted">{note}</p>}
      {controls && <div className="mt-4">{controls}</div>}
      <div className="mt-5">
        {asTable && table ? (
          <DataTable {...table} />
        ) : (
          <>
            {legend && <div className="mb-3">{<Legend items={legend} />}</div>}
            {children}
          </>
        )}
      </div>
    </section>
  );
}

// ── a chart with two axes ─────────────────────────────────────────────────
export interface Axis {
  readonly ticks: readonly number[];
  readonly format?: (v: number) => string;
  readonly label?: string;
  /** Defaults to the first and last tick. */
  readonly domain?: readonly [number, number];
}
export interface TipRow {
  readonly label: string;
  readonly value: string;
  readonly tone?: Tone;
}
interface Frame {
  readonly x: (v: number) => number;
  readonly y: (v: number) => number;
  readonly width: number;
  readonly height: number;
  readonly active: number | null;
}

export function Plot({
  x,
  y,
  label,
  height = 280,
  stops,
  tip,
  children,
}: {
  x: Axis;
  y: Axis;
  /** What a screen reader says instead of the picture. */
  label: string;
  height?: number;
  /** x values the pointer snaps to. */
  stops?: readonly number[];
  tip?: (index: number) => { readonly title: string; readonly rows: readonly TipRow[] };
  children: (frame: Frame) => ReactNode;
}) {
  const [ref, full] = useWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const fx = x.format ?? String;
  const fy = y.format ?? String;
  const left = Math.max(...y.ticks.map((t) => fy(t).length)) * 7.5 + 12;
  const right = Math.max(12, (fx(x.ticks.at(-1)!).length * 7.5) / 2);
  const top = y.label ? 30 : 10;
  const bottom = x.label ? 50 : 28;
  const w = Math.max(0, full - left - right);
  const h = height - top - bottom;
  const [x0, x1] = x.domain ?? [x.ticks[0]!, x.ticks.at(-1)!];
  const [y0, y1] = y.domain ?? [y.ticks[0]!, y.ticks.at(-1)!];
  const sx = (v: number) => ((v - x0) / (x1 - x0)) * w;
  const sy = (v: number) => h - ((v - y0) / (y1 - y0)) * h;

  // Drop tick labels that would touch on a narrow screen.
  const widest = Math.max(...x.ticks.map((t) => fx(t).length)) * 7.5 + 10;
  const every = Math.max(1, Math.ceil((widest * (x.ticks.length - 1)) / Math.max(1, w)));

  const nearest = (px: number) => {
    let best = 0;
    stops!.forEach((s, i) => {
      if (Math.abs(sx(s) - px) < Math.abs(sx(stops![best]!) - px)) best = i;
    });
    return best;
  };
  const keys = (e: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
    if (!stops || !step) return;
    e.preventDefault();
    setActive((a) => (a === null ? 0 : Math.min(stops.length - 1, Math.max(0, a + step))));
  };
  const shown = stops && tip && active !== null && active < stops.length ? tip(active) : null;
  const at = shown ? sx(stops![active!]!) : 0;

  return (
    <div ref={ref} className="relative" style={{ height }}>
      {w > 0 && (
        <svg
          width={full}
          height={height}
          role="img"
          aria-label={label}
          tabIndex={stops ? 0 : undefined}
          onKeyDown={keys}
          onBlur={() => setActive(null)}
          onPointerMove={stops && ((e) => setActive(nearest(e.clientX - e.currentTarget.getBoundingClientRect().left - left)))}
          onPointerLeave={() => setActive(null)}
          className="block touch-pan-y overflow-visible"
        >
          {y.label && (
            <text x={0} y={12} className="fill-muted text-[13px]">
              {y.label}
            </text>
          )}
          <g transform={`translate(${left} ${top})`}>
            {y.ticks.map((t) => (
              <g key={t} transform={`translate(0 ${sy(t)})`}>
                <line x2={w} className="stroke-line" />
                <text x={-10} dy="0.35em" textAnchor="end" className="fill-muted text-[13px]">
                  {fy(t)}
                </text>
              </g>
            ))}
            {x.ticks.map(
              (t, i) =>
                i % every === 0 && (
                  <text key={t} x={sx(t)} y={h + 20} textAnchor="middle" className="fill-muted text-[13px]">
                    {fx(t)}
                  </text>
                )
            )}
            {x.label && (
              <text x={w / 2} y={h + 42} textAnchor="middle" className="fill-muted text-[13px]">
                {x.label}
              </text>
            )}
            {shown && <line x1={at} x2={at} y2={h} className="stroke-line-strong" />}
            {children({ x: sx, y: sy, width: w, height: h, active: shown ? active : null })}
          </g>
        </svg>
      )}
      {shown && (
        <Tip title={shown.title} rows={shown.rows} style={{ top: top + 4, ...(at > w / 2 ? { right: full - left - at + 12 } : { left: left + at + 12 }) }} />
      )}
    </div>
  );
}

export function Tip({ title, rows, style }: { title: string; rows: readonly TipRow[]; style: CSSProperties }) {
  return (
    <div
      role="status"
      className="pointer-events-none absolute z-10 min-w-40 rounded-xl border border-line-strong bg-panel px-3 py-2 text-[13px] shadow-lg"
      style={style}
    >
      <div className="font-medium">{title}</div>
      {rows.map((r) => (
        <div key={r.label} className="mt-0.5 flex items-center gap-2 whitespace-nowrap">
          {r.tone && <span className="h-0.5 w-3" style={{ background: ink(r.tone) }} aria-hidden />}
          <span className="text-muted">{r.label}</span>
          <span className="ml-auto pl-3 font-medium">{r.value}</span>
        </div>
      ))}
    </div>
  );
}

type Point = readonly [number, number];
export const line = (points: readonly Point[]) => points.map(([px, py], i) => `${i ? 'L' : 'M'}${px.toFixed(1)} ${py.toFixed(1)}`).join('');
export const area = (upper: readonly Point[], lower: readonly Point[]) => `${line(upper)}${line([...lower].reverse()).replace('M', 'L')}Z`;

export function Curve({ points, tone, dash, width = 2 }: { points: readonly Point[]; tone: Tone; dash?: boolean; width?: number }) {
  return (
    <path d={line(points)} fill="none" stroke={ink(tone)} strokeWidth={width} strokeLinejoin="round" strokeLinecap="round" strokeDasharray={dash ? '4 5' : undefined} />
  );
}
export function Dot({ at: [cx, cy], tone, r = 4.5 }: { at: Point; tone: Tone; r?: number }) {
  return <circle cx={cx} cy={cy} r={r} fill={ink(tone)} stroke="var(--panel)" strokeWidth={2} />;
}

// ── bars ──────────────────────────────────────────────────────────────────
export interface Bar {
  readonly label: ReactNode;
  readonly value: number;
  readonly text: string;
  readonly tone?: Tone;
  readonly strong?: boolean;
}
/** Horizontal bars with the number written at the end of each. */
export function Bars({ rows, max, labelWidth = 'minmax(0,240px)' }: { rows: readonly Bar[]; max?: number; labelWidth?: string }) {
  const top = max ?? Math.max(...rows.map((r) => r.value));
  return (
    <ul className="space-y-1">
      {rows.map((r, i) => (
        <li
          key={i}
          className="grid items-center gap-x-4 rounded-lg py-1 sm:grid-cols-[var(--label)_minmax(0,1fr)]"
          style={{ '--label': labelWidth } as CSSProperties}
        >
          <span className={r.strong ? 'font-medium' : 'text-muted'}>{r.label}</span>
          <span className="flex items-center gap-2.5">
            <span className="h-5 rounded-r" style={{ width: `calc((100% - 84px) * ${Math.max(0, r.value) / top})`, minWidth: 2, background: ink(r.tone ?? 'plain') }} />
            <span className={`whitespace-nowrap ${r.strong ? 'font-medium' : ''}`}>{r.text}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Class for the i-th of n axis labels: on a phone every other one goes, or they run into each other. */
export const thinOut = (i: number, n: number) => (n > 5 && i % 2 === 1 ? 'max-sm:hidden' : '');

export interface Interval {
  readonly label: string;
  readonly value: number;
  readonly low: number;
  readonly high: number;
  readonly tone?: Tone;
}
/** A value inside its 95 % confidence interval, against a goal. */
export function Intervals({ rows, ticks, goal, format }: { rows: readonly Interval[]; ticks: readonly number[]; goal?: { at: number; label: string }; format: (v: number) => string }) {
  const [a, b] = [ticks[0]!, ticks.at(-1)!];
  const pos = (v: number) => `${((v - a) / (b - a)) * 100}%`;
  const grid = 'grid gap-x-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)_72px]';
  return (
    <div>
      <div className={`${grid} text-[13px] text-muted`} aria-hidden>
        <span className="hidden sm:block" />
        <div className="relative mx-3 h-6">
          {ticks.map((t) => (
            <span key={t} className="absolute -translate-x-1/2" style={{ left: pos(t) }}>
              {format(t)}
            </span>
          ))}
        </div>
      </div>
      <ul>
        {rows.map((r) => (
          <li key={r.label} className={`${grid} items-center`}>
            <span className="text-muted">{r.label}</span>
            <div className="relative mx-3 h-10">
              {ticks.map((t) => (
                <span key={t} className="absolute inset-y-0 w-px bg-line" style={{ left: pos(t) }} />
              ))}
              {goal && <span className="absolute inset-y-0 border-l-[1.5px] border-dashed border-muted" style={{ left: pos(goal.at) }} />}
              <span
                className="absolute top-3.5 h-3 rounded-sm opacity-35"
                style={{ left: pos(r.low), width: `calc(${pos(r.high)} - ${pos(r.low)})`, background: ink(r.tone ?? 'c1') }}
              />
              <span
                className="absolute top-3.5 h-3 w-1 -translate-x-1/2 rounded-sm"
                style={{ left: pos(r.value), background: ink(r.tone ?? 'c1') }}
              />
            </div>
            <span className="hidden text-right font-medium sm:block">{format(r.value)}</span>
          </li>
        ))}
      </ul>
      {goal && (
        <p className="mt-2 flex items-center gap-2 text-[13px] text-muted">
          <span className="h-4 border-l-[1.5px] border-dashed border-muted" aria-hidden /> {goal.label}
        </p>
      )}
    </div>
  );
}

// ── tiles and controls ────────────────────────────────────────────────────
export function Tiles({ children, className = 'sm:grid-cols-2 lg:grid-cols-3' }: { children: ReactNode; className?: string }) {
  return <dl className={`grid gap-px overflow-hidden rounded-2xl border bg-line ${className}`}>{children}</dl>;
}
export function Tile({
  label,
  value,
  unit,
  note,
  tag,
  icon,
  small,
}: {
  label: ReactNode;
  value: ReactNode;
  unit?: string;
  note?: ReactNode;
  tag?: ReactNode;
  icon?: ReactNode;
  small?: boolean;
}) {
  return (
    <div className={`flex min-w-0 flex-col bg-panel ${small ? 'p-4' : 'p-5 sm:p-6'}`}>
      <dt className="flex min-h-6 items-center gap-2 text-muted">
        {icon}
        {label}
        {tag && <span className="ml-auto">{tag}</span>}
      </dt>
      <dd className="mt-2">
        <span className={`display flex items-baseline ${small ? 'text-2xl leading-8' : 'text-[34px] leading-10'}`} style={{ fontVariantNumeric: 'proportional-nums' }}>
          {value}
          {unit && <span className="ml-1.5 text-[0.55em] leading-none tracking-normal text-muted">{unit}</span>}
        </span>
        {note && <span className="mt-1.5 block text-[13px] text-muted">{note}</span>}
      </dd>
    </div>
  );
}

export function Slider({
  label,
  value,
  text,
  min,
  max,
  step = 1,
  onChange,
  ends,
}: {
  label: string;
  value: number;
  /** The value in words. */
  text: string;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  ends?: readonly [string, string];
}) {
  const id = useId();
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3">
        <label htmlFor={id}>{label}</label>
        <output htmlFor={id} className="font-medium">
          {text}
        </output>
      </div>
      <input
        id={id}
        type="range"
        className="slider"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={text}
        style={{ '--at': `${((value - min) / (max - min)) * 100}%` } as CSSProperties}
        onChange={(e) => onChange(Number(e.target.value))}
      />
      {ends && (
        <div className="flex justify-between text-[13px] text-muted">
          <span>{ends[0]}</span>
          <span>{ends[1]}</span>
        </div>
      )}
    </div>
  );
}

/** One choice out of a few, in a row. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly { id: T; label: string }[]; onChange: (value: T) => void }) {
  return (
    <fieldset>
      <legend className="mb-2">{label}</legend>
      <div className="flex rounded-full border border-line-strong p-0.5">
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={o.id === value}
            onClick={() => onChange(o.id)}
            className={`h-8 flex-1 rounded-full px-2 text-[13px] font-medium whitespace-nowrap transition-colors duration-150 ${
              o.id === value ? 'bg-accent-soft text-accent' : 'text-muted hover:text-text'
            }`}
          >
            {o.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

export function SectionTitle({ title, children, id }: { title: string; children?: ReactNode; id?: string }) {
  return (
    <div className="mb-5" id={id}>
      <h2 className="display text-[26px] leading-8">{title}</h2>
      {children && <p className="mt-2 max-w-[72ch] text-[15px] leading-6 text-muted">{children}</p>}
    </div>
  );
}
