import { clock, LEVEL_BG } from '../lib/format';
import type { Forecast, Level } from '../lib/types';

/**
 * One leg on a time axis: when they left, when groups usually arrive, and where we are now.
 * Every value is also written out below, so nothing depends on reading the bar.
 */
export function ArrivalWindow({ forecast: f, level, from, now }: { forecast: Forecast; level: Level; from: string; now: number }) {
  const t = {
    left: Date.parse(f.departureISO),
    earliest: Date.parse(f.earliestISO),
    expected: Date.parse(f.expectedISO),
    latest: Date.parse(f.latestISO),
    check: Date.parse(f.checkAtISO),
  };
  const start = Math.min(t.left, now);
  const end = start + (Math.max(t.latest, t.check, now) - start) * 1.04;
  const at = (ms: number) => ((ms - start) / (end - start)) * 100;
  const nowAt = at(now);
  // The label stays inside the panel at both ends.
  const nowShift = nowAt < 8 ? '0' : nowAt > 92 ? '-100%' : '-50%';
  const separateCheck = t.check > t.latest;

  return (
    <div>
      <div className="relative h-14" aria-hidden>
        <span
          className="absolute top-0 text-[13px] font-medium whitespace-nowrap"
          style={{ left: `${nowAt}%`, transform: `translateX(${nowShift})` }}
        >
          Now {clock(new Date(now).toISOString(), now)}
        </span>
        <span className="absolute inset-x-0 top-9 h-px bg-line-strong" />
        <span
          className="absolute top-[30px] h-3 rounded-sm bg-range"
          style={{ left: `${at(t.earliest)}%`, width: `${at(t.latest) - at(t.earliest)}%` }}
        />
        <span
          className="absolute top-[30px] h-3 w-0.5 -translate-x-1/2 bg-text"
          style={{ left: `${at(t.expected)}%` }}
        />
        <span className="absolute top-8 size-2 rounded-full bg-muted" style={{ left: `${at(t.left)}%` }} />
        {separateCheck && (
          <span
            className="absolute top-7 h-4 border-l-2 border-dashed border-muted"
            style={{ left: `${at(t.check)}%` }}
          />
        )}
        <span
          className={`absolute top-6 h-6 w-0.5 -translate-x-1/2 rounded-full ${LEVEL_BG[level]}`}
          style={{ left: `${nowAt}%` }}
        />
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-4">
        <Time label={now < t.left ? `Leaves ${from}` : `Left ${from}`} mark={<span className="size-2 rounded-full bg-muted" />}>
          {clock(f.departureISO, now)}
        </Time>
        <Time label="Usual arrival" mark={<span className="h-2.5 w-3.5 rounded-sm bg-range" />}>
          {clock(f.earliestISO, now)} to {clock(f.latestISO, now)}
        </Time>
        <Time label="Most likely" mark={<span className="h-3 w-0.5 bg-text" />}>
          {clock(f.expectedISO, now)}
        </Time>
        <Time
          label="Check on them"
          mark={separateCheck ? <span className="h-3 border-l-2 border-dashed border-muted" /> : null}
        >
          {clock(f.checkAtISO, now)}
        </Time>
      </dl>
    </div>
  );
}

function Time({ label, mark, children }: { label: string; mark: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="flex items-center gap-1.5 text-[13px] text-muted">
        {mark}
        <span className="truncate">{label}</span>
      </dt>
      <dd className="font-medium">{children}</dd>
    </div>
  );
}
