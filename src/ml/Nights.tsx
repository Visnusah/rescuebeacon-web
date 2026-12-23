/** A trek day by day, and its nights against the altitude guideline. Shared by the trek planner and the route pages. */
import { ArrowRight, Check, Clock, Minus, Moon, Mountain, Plus, Route as RouteIcon, TriangleAlert, TrendingUp } from 'lucide-react';
import { useState } from 'react';
import { ICON } from '../components/ui';
import { area, Curve, Figure, Legend, Plot } from './charts';
import { niceTicks } from './explore';
import { ALTITUDE_RULE, type TrekDay } from './trek';
import { about, count } from './words';

const signed = (m: number) => `${m > 0 ? '+' : m < 0 ? '−' : ''}${count(Math.abs(m))} m`;

function adviceText(d: TrekDay): string | null {
  if (d.advice === 'gain') return `Sleeps ${count(d.gainM!)} m higher than the night before. The guideline is at most ${ALTITUDE_RULE.gainM} m.`;
  if (d.advice === 'rest') return `More than ${ALTITUDE_RULE.climbingNights} climbing nights in a row. The guideline asks for a rest day.`;
  return null;
}

export function Itinerary({ days, onRest }: { days: readonly TrekDay[]; /** Adds or removes a rest day after this day. */ onRest?: (day: TrekDay) => void }) {
  return (
    <ol className="divide-y rounded-2xl border bg-panel">
      {days.map((d, i) => {
        const advice = adviceText(d);
        const last = i === days.length - 1;
        return (
          <li key={d.day} className="p-5">
            <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-[13px] text-muted">
                  <span className={`size-2 rounded-full ${advice ? 'bg-caution-mark' : 'bg-c1'}`} aria-hidden />
                  Day {d.day}
                </div>
                <h4 className="mt-0.5 flex flex-wrap items-center gap-x-2 text-base font-semibold">
                  {d.rest ? (
                    `Rest day in ${d.to}`
                  ) : (
                    <>
                      {d.from}
                      <ArrowRight {...ICON} />
                      {d.to}
                    </>
                  )}
                </h4>
              </div>
              {onRest && !last && (d.rest || !days[i + 1]?.rest) && (
                <button
                  type="button"
                  onClick={() => onRest(d)}
                  className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[13px] font-medium text-accent transition-colors duration-150 hover:bg-accent-soft"
                >
                  {d.rest ? <Minus {...ICON} /> : <Plus {...ICON} />}
                  {d.rest ? 'Remove' : 'Rest day'}
                </button>
              )}
            </div>
            <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-muted">
              <li className="flex items-center gap-1.5">
                {d.sleeps ? <Moon {...ICON} /> : <Mountain {...ICON} />}
                {count(d.endM)} m{!d.sleeps && ', no night here'}
              </li>
              {d.gainM !== null && !d.rest && (
                <li className="flex items-center gap-1.5">
                  <TrendingUp {...ICON} />
                  {signed(d.gainM)}
                </li>
              )}
              {!d.rest && (
                <>
                  <li className="flex items-center gap-1.5">
                    <RouteIcon {...ICON} />
                    {d.km.toFixed(1)} km
                  </li>
                  <li className="flex items-center gap-1.5">
                    <Clock {...ICON} />
                    {about(d.early)} to {about(d.late)}
                  </li>
                </>
              )}
            </ul>
            {d.legs.length > 1 && <p className="mt-1.5 text-muted">Via {d.legs.slice(0, -1).map((l) => l.to).join(', ')}</p>}
            {advice && (
              <p className="mt-3 flex items-start gap-2 rounded-lg bg-caution-soft px-3 py-2 text-caution">
                <TriangleAlert {...ICON} className="mt-0.5 shrink-0" />
                {advice}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}

/** Sleeping altitude, night by night. */
export function NightsChart({ days: all }: { days: readonly TrekDay[] }) {
  const days = all.filter((d) => d.sleeps);
  const flagged = days.filter((d) => d.advice);
  const [picked, setPicked] = useState<number | null>(null);
  const day = days.find((d) => d.day === picked) ?? flagged[0] ?? days.at(-1);
  const top = Math.max(...days.map((d) => d.endM), ALTITUDE_RULE.aboveM + 200);
  const low = Math.min(...days.map((d) => d.endM));
  const ticks = niceTicks(top, 5).filter((_, i, all) => (all[i + 1] ?? Infinity) > low - 200);
  const high = days.filter((d) => d.endM > ALTITUDE_RULE.aboveM).length;
  if (!day || days.length < 2) return null;
  return (
    <Figure
      title="Sleeping altitude, night by night"
      note={`Above ${count(ALTITUDE_RULE.aboveM)} m, each night should be at most ${ALTITUDE_RULE.gainM} m higher than the one before, with a rest day every three to four days (Wilderness Medical Society, 2024).`}
      table={{ head: ['Night', 'Place', 'Altitude', 'Change', 'Guideline'], rows: days.map((d) => [d.day, d.to, `${count(d.endM)} m`, d.gainM === null ? '–' : signed(d.gainM), d.advice ? 'Above' : 'Within']) }}
    >
      <Plot
        label={`Sleeping altitude over ${days.length} nights, highest ${count(Math.max(...days.map((d) => d.endM)))} m. ${flagged.length} above the guideline.`}
        height={290}
        x={{ ticks: days.map((d) => d.day), format: (v) => `D${v}` }}
        y={{ ticks, format: count, label: 'Metres' }}
      >
        {({ x, y, width, height }) => {
          const points = days.map((d) => [x(d.day), y(d.endM)] as const);
          return (
            <>
              <path d={area(points, [[x(1), height], [x(days.at(-1)!.day), height]])} fill="var(--c1)" opacity="0.08" />
              {ALTITUDE_RULE.aboveM > ticks[0]! && (
                <>
                  <line x2={width} y1={y(ALTITUDE_RULE.aboveM)} y2={y(ALTITUDE_RULE.aboveM)} stroke="var(--muted)" strokeWidth="1.5" strokeDasharray="5 5" />
                  <text x={width} y={y(ALTITUDE_RULE.aboveM) + 17} textAnchor="end" className="fill-muted text-[13px]">
                    Guideline applies above {count(ALTITUDE_RULE.aboveM)} m
                  </text>
                </>
              )}
              <Curve points={points} tone="c1" />
              {days.map((d, i) => {
                const [cx, cy] = points[i]!;
                return (
                  <g
                    key={d.day}
                    role="button"
                    tabIndex={0}
                    aria-label={`Day ${d.day}, ${d.to}, ${count(d.endM)} metres`}
                    className="cursor-pointer"
                    onClick={() => setPicked(d.day)}
                    onPointerEnter={() => setPicked(d.day)}
                    onFocus={() => setPicked(d.day)}
                  >
                    <circle cx={cx} cy={cy} r="16" fill="transparent" />
                    {d.day === day.day && <circle cx={cx} cy={cy} r="11" fill={d.advice ? 'var(--caution-mark)' : 'var(--c1)'} opacity="0.25" />}
                    {d.advice ? (
                      <path d={`M${cx} ${cy - 7}l7 12h-14z`} fill="var(--caution-mark)" stroke="var(--panel)" strokeWidth="1.5" />
                    ) : (
                      <circle cx={cx} cy={cy} r="5.5" fill={d.rest ? 'var(--panel)' : 'var(--c1)'} stroke={d.rest ? 'var(--c1)' : 'var(--panel)'} strokeWidth="2" />
                    )}
                  </g>
                );
              })}
            </>
          );
        }}
      </Plot>
      <div className="mt-4 rounded-xl bg-raised p-4">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-medium">
          Day {day.day}, {day.rest ? `rest in ${day.to}` : day.to}
          {day.advice ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-caution-soft px-2.5 text-[13px] leading-6 text-caution">
              <TriangleAlert {...ICON} size={14} /> Above guideline
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent-soft px-2.5 text-[13px] leading-6 text-accent">
              <Check {...ICON} size={14} /> Within guideline
            </span>
          )}
        </div>
        <p className="mt-1 text-muted">
          Sleeps at {count(day.endM)} m{day.gainM !== null && `, ${signed(day.gainM)} against the night before`}
        </p>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <Legend
          items={[
            { label: 'Within guideline', tone: 'c1', mark: 'dot' },
            { label: 'Above guideline', tone: 'c4', mark: 'dot' },
          ]}
        />
        <span className="text-[13px] text-muted">
          {high} night{high === 1 ? '' : 's'} above {count(ALTITUDE_RULE.aboveM)} m
        </span>
      </div>
    </Figure>
  );
}
