import { clock, LEVEL_BG, LEVEL_TEXT } from '../lib/format';
import { useNow } from '../lib/hooks';
import type { Live } from '../lib/types';

/**
 * The app's trail line: solid where the group has checked in, the status colour on the stretch
 * they are walking now, empty ahead.
 */
export function TrailLine({ live, compact }: { live: Live; compact?: boolean }) {
  const now = useNow();
  const { stops, forecast } = live;
  const lastIndex = stops.findIndex((s) => s.id === live.lastSeen.stopId);
  const nextIndex = live.returning ? -1 : stops.findIndex((s) => s.id === live.nextStopId);
  const lastName = stops[lastIndex]?.name ?? 'base';
  const summary = live.returning
    ? `Turned back at ${lastName}`
    : nextIndex > 0
      ? `Last seen at ${lastName}, walking to ${stops[nextIndex]!.name}`
      : `Last seen at ${lastName}`;

  return (
    <div>
      <p className="sr-only">{summary}</p>
      <ol className="flex" aria-hidden={compact || undefined}>
        {stops.map((stop, i) => {
          const seen = i === 0 || stop.checkedInAt !== null;
          const isCurrent = live.returning ? i <= lastIndex && i > 0 : i === nextIndex;
          const segment = isCurrent ? LEVEL_BG[live.level] : i <= lastIndex ? 'bg-muted' : 'bg-line-strong';
          return (
            <li key={stop.id} className={i === 0 ? 'w-3 shrink-0' : 'min-w-0 flex-1'}>
              <div className="flex h-3 items-center">
                {i > 0 && <span className={`h-0.5 flex-1 ${segment}`} />}
                <span
                  className={`size-3 shrink-0 rounded-full border-2 ${
                    seen
                      ? 'border-muted bg-muted'
                      : isCurrent
                        ? `border-current bg-panel ${LEVEL_TEXT[live.level]}`
                        : 'border-line-strong bg-panel'
                  }`}
                />
              </div>
              <div className={i === 0 ? 'mt-1.5 whitespace-nowrap' : 'mt-1.5 text-right'}>
                <div className={`text-[13px] ${seen || isCurrent ? 'text-text' : 'text-faint'}`}>
                  {stop.label}
                </div>
                {!compact && (
                  <>
                    <div className="truncate pl-3 text-[13px] text-muted" title={stop.name}>
                      {i === 0 ? '\u00a0' : stop.name}
                    </div>
                    {/* On a phone the first two times would run into each other. */}
                    <div className={`text-[13px] text-muted ${i === 0 ? 'hidden sm:block' : 'pl-3'}`}>
                      {stop.checkedInAt
                        ? clock(stop.checkedInAt, now)
                        : live.returning
                          ? ''
                          : isCurrent && forecast
                            ? `By ${clock(forecast.latestISO, now)}`
                            : stop.etaISO && `Plan ${clock(stop.etaISO, now)}`}
                    </div>
                  </>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
