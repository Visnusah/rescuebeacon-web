import { useState } from 'react';
import { clock, duration } from '../lib/format';
import { hourTicks, outcome } from '../lib/legs';
import type { FinishedLeg } from '../lib/types';

const GRID = 'grid items-center gap-x-4 sm:grid-cols-[minmax(0,260px)_minmax(0,1fr)_124px]';

/** One row per finished leg: the usual range that was forecast, and when the group really arrived. */
export function LegChart({ legs, now }: { legs: readonly FinishedLeg[]; now: number }) {
  const [active, setActive] = useState<string | null>(null);
  const ticks = hourTicks(Math.max(...legs.map((l) => Math.max(l.latestMin, l.actualMin))));
  const max = ticks.at(-1)!;
  const at = (min: number) => `${(min / max) * 100}%`;

  return (
    <div className="px-4 pt-3 pb-4">
      <ul className="mb-3 flex flex-wrap gap-x-5 gap-y-1 text-[13px] text-muted">
        <li className="flex items-center gap-2">
          <span className="h-2.5 w-5 rounded-sm bg-range" aria-hidden /> Usual arrival
        </li>
        <li className="flex items-center gap-2">
          <span className="h-3.5 w-0.5 bg-text" aria-hidden /> Most likely
        </li>
        <li className="flex items-center gap-2">
          <span className="size-2.5 rounded-full bg-text" aria-hidden /> Arrived
        </li>
      </ul>
      <div className={`${GRID} text-[13px] text-muted`} aria-hidden>
        <span className="hidden sm:block" />
        <div className="relative mx-2 h-5">
          {ticks.map((t, i) => (
            <span
              key={t}
              className="absolute whitespace-nowrap"
              style={{ left: at(t), transform: `translateX(${i === 0 ? '0' : i === ticks.length - 1 ? '-100%' : '-50%'})` }}
            >
              {t === 0 ? 'Left' : `${t / 60} h`}
            </span>
          ))}
        </div>
      </div>
      <ul onPointerLeave={() => setActive(null)}>
        {legs.map((l) => (
          <li
            key={l.id}
            tabIndex={0}
            aria-label={`${l.legName}, ${l.routeName}. Usual arrival ${duration(l.earliestMin)} to ${duration(l.latestMin)}, arrived after ${duration(l.actualMin)}. ${outcome(l)}.`}
            onPointerEnter={() => setActive(l.id)}
            onFocus={() => setActive(l.id)}
            onBlur={() => setActive(null)}
            className={`${GRID} relative -mx-2 rounded-lg px-2 py-1.5 sm:py-0 ${active === l.id ? 'bg-raised' : ''}`}
          >
            <span className="truncate" title={l.legName}>
              {l.legName}
            </span>
            <div className="relative mx-2 h-9">
              {ticks.map((t) => (
                <span key={t} className="absolute inset-y-0 w-px bg-line" style={{ left: at(t) }} />
              ))}
              <span
                className="absolute top-3 h-3 rounded-sm bg-range"
                style={{ left: at(l.earliestMin), width: at(l.latestMin - l.earliestMin) }}
              />
              <span className="absolute top-2.5 h-4 w-0.5 -translate-x-1/2 bg-text" style={{ left: at(l.expectedMin) }} />
              <span
                className={`absolute top-3 size-3 -translate-x-1/2 rounded-full bg-text ring-2 ${active === l.id ? 'ring-raised' : 'ring-panel'}`}
                style={{ left: at(l.actualMin) }}
              />
              {active === l.id && <Tip leg={l} now={now} side={l.actualMin > max / 2 ? 'left' : 'right'} at={at(l.actualMin)} />}
            </div>
            <span className={`text-[13px] sm:text-right ${outcome(l) === 'In range' ? 'text-muted' : 'font-medium'}`}>
              {outcome(l)}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Tip({ leg: l, now, side, at }: { leg: FinishedLeg; now: number; side: 'left' | 'right'; at: string }) {
  return (
    <div
      className="pointer-events-none absolute top-9 z-10 w-60 rounded-lg border border-line-strong bg-panel px-3 py-2 text-[13px] shadow-lg"
      style={{ left: at, transform: `translateX(${side === 'left' ? 'calc(-100% + 12px)' : '-12px'})` }}
      aria-hidden
    >
      <div className="font-medium">Arrived after {duration(l.actualMin)}</div>
      <div className="text-muted">
        Usual {duration(l.earliestMin)} to {duration(l.latestMin)}, most likely {duration(l.expectedMin)}
      </div>
      <div className="mt-1 text-muted">
        {l.routeName}, left {clock(l.departedAt, now)}
      </div>
    </div>
  );
}
