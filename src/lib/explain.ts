/** Plain words for why a group has its status and what to do about it. Pure. */
import { ago, clock, duration, hikers, nextPlace } from './format';
import type { Causes, Live } from './types';

const LOW_BATTERY = 20;
const minutes = (fromISO: string, toISO: string) => (Date.parse(toISO) - Date.parse(fromISO)) / 60_000;

/** The facts behind the status, most important first. */
export function explain(live: Live, now: number): string[] {
  const out: string[] = [];
  const f = live.forecast;
  const from = live.stops.find((s) => s.id === live.lastSeen.stopId)?.name ?? 'base';
  const next = nextPlace(live);

  if (live.sos) {
    out.push(
      `The group sent an SOS ${ago(live.sos.at, now)}${live.sos.headcount ? ` for ${hikers(live.sos.headcount)}` : ''}.`
    );
  }
  if (live.reason === 'ok_ping_received') {
    out.push('Their phone sent an OK message in the last 30 minutes, so the check is on hold.');
  }
  if (f) {
    // More than a tea stop between checking in and setting off means they slept there.
    const slept = minutes(live.lastSeen.at, f.departureISO) > 60;
    const left = Date.parse(f.departureISO) <= now;
    out.push(
      live.returning
        ? `Turned back at ${from} ${ago(f.departureISO, now)}.`
        : slept
          ? `Checked in at ${from} ${clock(live.lastSeen.at, now)} for the night. ${left ? 'Should have left' : 'Should leave'} at ${clock(f.departureISO, now)}.`
          : `Left ${from} ${ago(f.departureISO, now)}.`
    );
    // A walk back can include a night, so clock times say more than a length of time.
    out.push(
      live.returning
        ? `The way back is about ${f.km} km. Expected at base ${clock(f.expectedISO, now)}, and nearly every group would be there by ${clock(f.latestISO, now)}.`
        : `The walk to ${next} is about ${f.km} km. Expected after ${duration(minutes(f.departureISO, f.expectedISO))}; nearly every group arrives within ${duration(minutes(f.departureISO, f.latestISO))}.`
    );
    if (!f.reliable) {
      out.push('That is too far to walk in one go, so treat these times as rough.');
    }
    if (f.nextHasInternet === false) {
      out.push(`${sentence(next)} has no internet. A check-in there reaches us only once a phone finds signal.`);
    } else if (f.nextHasInternet && live.level !== 'green') {
      out.push(`${sentence(next)} has internet, so a check-in there would normally have reached us.`);
    } else if (f.nextHasInternet === null) {
      out.push(`Nobody has recorded whether ${next} has internet.`);
    }
  } else {
    out.push(`Last seen at ${from} ${ago(live.lastSeen.at, now)}. No checkpoints are left on their plan.`);
  }
  if (live.batteryPct !== null) {
    out.push(
      `Phone battery was ${live.batteryPct}% at the last check-in${live.batteryPct <= LOW_BATTERY ? ', so it may be off by now' : ''}.`
    );
  }
  if (f?.source === 'formula') {
    out.push('The forecast service is not answering, so these times come from the simpler built-in formula.');
  }
  return out;
}

const sentence = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export interface Advice {
  readonly title: string;
  readonly body: string;
}

/** The next step for the office. The console only suggests; a person decides. */
export function advice(live: Live, now: number): Advice | null {
  if (!live.advice) return null;
  if (live.sos) {
    return {
      title: 'Send a search team',
      body: 'The group asked for help. Try the leader’s phone, then send people to the search area.',
    };
  }
  if (live.advice === 'send_team') {
    return {
      title: 'Consider sending a search team',
      body: 'It has been long enough that trouble is likely. Call once more, then decide.',
    };
  }
  const sendAt = live.forecast?.sendTeamAtISO;
  return {
    title: 'Check on the group',
    body:
      `Call the leader and the emergency contact, and ask at ${nextPlace(live)}. ` +
      (sendAt
        ? `If nobody has heard from them by ${clock(sendAt, now)}, consider sending a team.`
        : 'There is no set time for sending a team on this stretch. Use what you know about the trail.'),
  };
}

const CAUSE_LABEL: Record<keyof Causes, string> = {
  stillWalking: 'Still walking, just slow',
  messageOnTheWay: 'Checked in, message not here yet',
  phonesOff: 'Phones off or out of battery',
  trouble: 'In trouble',
};

/** The possible reasons for the silence, most likely first. */
export function causeList(causes: Causes): { key: keyof Causes; label: string; pct: number }[] {
  return (Object.keys(CAUSE_LABEL) as (keyof Causes)[])
    .map((key) => ({ key, label: CAUSE_LABEL[key], pct: Math.round(causes[key] * 100) }))
    .sort((a, b) => b.pct - a.pct);
}
