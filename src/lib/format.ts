/** Pure wording and formatting. Status labels match the mobile app. */
import type { AlertStep, Checkpoint, Difficulty, Group, Level, Live, LogKind, Role, TrailRoute } from './types';

export const ROLE_LABEL: Record<Role, string> = {
  admin: 'Admin',
  coordinator: 'Coordinator',
  shop_viewer: 'Ward officer',
  traveler: 'Hiker',
};

export const LEVEL_LABEL: Record<Level, string> = {
  red: 'SOS Active',
  orange: 'Verifying',
  yellow: 'Late · In transit',
  green: 'On schedule',
};

/** Tailwind classes; status colours are used for trek status only. */
export const LEVEL_TEXT: Record<Level, string> = {
  red: 'text-sos',
  orange: 'text-verify',
  yellow: 'text-late',
  green: 'text-ok',
};
export const LEVEL_BG: Record<Level, string> = {
  red: 'bg-sos',
  orange: 'bg-verify',
  yellow: 'bg-late',
  green: 'bg-ok',
};

export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  easy: 'Easy',
  moderate: 'Moderate',
  challenging: 'Challenging',
  alpine: 'Alpine',
};

export const EXPERIENCE_LABEL: Record<string, string> = {
  first_time: 'First time at altitude',
  moderate_3000_4500: 'Been to 3,000–4,500 m',
  experienced_4500_plus: 'Been above 4,500 m',
};

export const LOG_LABEL: Record<LogKind, string> = {
  sighting: 'Sighting',
  contacted: 'Contact attempt',
  note: 'Note',
  verified_safe: 'Verified safe',
  search_dispatched: 'Search dispatched',
  closed: 'Record closed',
  reopened: 'Record reopened',
};

export const ALERT_LABEL: Record<AlertStep, string> = {
  check_on_group: 'Check on the group',
  send_team: 'Consider a search team',
  sos: 'SOS received',
};

export function statusLabel(live: Live): string {
  if (live.reason === 'ok_ping_received') return 'Late · Said they’re OK';
  if (live.reason === 'all_checkpoints_done') return 'All checkpoints done';
  return LEVEL_LABEL[live.level];
}

export function duration(minutes: number): string {
  const m = Math.max(0, Math.round(minutes));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} d ${h % 24} h` : `${d} d`;
}

/** "4 to 10 h": a range for planning, to the half hour. */
export function roughRange(fromMin: number, toMin: number): string {
  if (toMin < 120) return `${Math.round(fromMin / 5) * 5} to ${Math.round(toMin / 5) * 5} min`;
  const half = (m: number) => Math.max(0.5, Math.round(m / 30) / 2);
  return `${half(fromMin)} to ${half(toMin)} h`;
}

export function ago(iso: string, now: number): string {
  const minutes = Math.floor((now - Date.parse(iso)) / 60_000);
  return minutes < 1 ? 'just now' : `${duration(minutes)} ago`;
}

const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
const time24 = (d: Date) =>
  d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hour12: false });

/** "14:05" today, "Tue 14:05" this week, "12 Nov, 14:05" otherwise. */
export function clock(iso: string | null, now: number): string {
  if (!iso) return 'Unknown';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Unknown';
  if (sameDay(d, new Date(now))) return time24(d);
  if (Math.abs(now - d.getTime()) < 6 * 86_400_000) {
    return `${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${time24(d)}`;
  }
  return `${d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${time24(d)}`;
}

/** Where the group is heading: "Langtang Village", or "base" on the way back. */
export function nextPlace(live: Live): string {
  const next = live.stops.find((s) => s.id === live.nextStopId);
  return live.returning || !next ? 'base' : next.name;
}

const minutesUntil = (iso: string, now: number) => Math.round((Date.parse(iso) - now) / 60_000);

/** One line for the list. A group is late once nearly every group would have arrived. */
export function nextLine(live: Live, now: number): string {
  if (live.sos) return `SOS sent ${ago(live.sos.at, now)}`;
  if (!live.forecast) return 'Expected back at base';
  const place = nextPlace(live);
  const expected = minutesUntil(live.forecast.expectedISO, now);
  if (expected >= 0) return `Due at ${place} in about ${duration(expected)}`;
  const latest = minutesUntil(live.forecast.latestISO, now);
  return latest >= 0
    ? `Due at ${place}, by ${clock(live.forecast.latestISO, now)}`
    : `${duration(-latest)} late to ${place}`;
}

export function hikers(n: number): string {
  return `${n} hiker${n === 1 ? '' : 's'}`;
}

/**
 * Groups still expected at a checkpoint, soonest first. The forecast covers the next stop only;
 * for stops after it there is just the group's own plan.
 */
export function arrivingAt(groups: readonly Group[], checkpointId: string | null) {
  return groups
    .flatMap((group) => {
      const live = group.live;
      if (!live || live.returning) return [];
      const stop = live.stops.find((s) => s.id === checkpointId);
      if (!stop?.etaISO || stop.checkedInAt) return [];
      // A stop before the last check-in was skipped, not missed.
      const lastIndex = live.stops.findIndex((s) => s.id === live.lastSeen.stopId);
      if (live.stops.indexOf(stop) <= lastIndex) return [];
      const forecast = stop.id === live.nextStopId ? live.forecast : null;
      return [
        {
          group,
          dueISO: forecast?.expectedISO ?? stop.etaISO,
          latestISO: forecast?.latestISO ?? null,
        },
      ];
    })
    .sort((a, b) => a.dueISO.localeCompare(b.dueISO));
}

/** Checkpoints whose printed sign is out of date after an edit: the typed code changed. */
export function signsToReprint(before: TrailRoute, after: TrailRoute): Checkpoint[] {
  return after.checkpoints.filter((c) => {
    const old = before.checkpoints.find((b) => b.id === c.id);
    return old !== undefined && (old.manualCode !== c.manualCode || old.name !== c.name);
  });
}
