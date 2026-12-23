/** A route as days on the trail, and its nights against the altitude guideline. Pure. */
import type { Leg, Stop } from './types';

/**
 * Wilderness Medical Society, 2024: above 3,000 m, sleep at most 500 m higher each night,
 * and take a rest day every three to four days.
 */
export const ALTITUDE_RULE = { aboveM: 3000, gainM: 500, climbingNights: 4 } as const;

export interface Minutes {
  readonly early: number;
  readonly likely: number;
  readonly late: number;
}
export interface PlannedLeg extends Leg, Minutes {
  readonly from: string;
  readonly to: string;
}
/** 'gain' = this night is too much higher, 'rest' = too many climbing nights in a row. */
export type Advice = 'gain' | 'rest' | null;
export interface TrekDay extends Minutes {
  readonly day: number;
  readonly rest: boolean;
  readonly legs: readonly PlannedLeg[];
  readonly from: string;
  readonly to: string;
  readonly km: number;
  /** Altitude where the day ends. */
  readonly endM: number;
  /** false on a last day that ends where nobody sleeps, like a base camp turned back from. */
  readonly sleeps: boolean;
  /** Sleeping altitude against the night before; null without a night to compare. */
  readonly gainM: number | null;
  readonly advice: Advice;
}

export interface TrekPlan {
  readonly stops: readonly Stop[];
  readonly km: readonly number[];
  readonly startHour: number;
  /** Stops where the group stays one more night. */
  readonly restAt?: ReadonlySet<number>;
  readonly time: (leg: Leg, index: number) => Minutes;
}

/** Splits the route at its overnight stops and adds up each day. */
export function planTrek({ stops, km, startHour, restAt, time }: TrekPlan): TrekDay[] {
  const days: TrekDay[] = [];
  let legs: PlannedLeg[] = [];
  let climbing = 0;

  const sleep = (index: number, rest: boolean) => {
    const at = stops[index]!;
    const before = days.at(-1)?.endM ?? null;
    const sleeps = at.sleep || rest;
    const gainM = before === null || !sleeps ? null : at.m - before;
    climbing = at.m > ALTITUDE_RULE.aboveM && (gainM ?? 0) > 0 ? climbing + 1 : 0;
    const sum = (key: keyof Minutes | 'km') => legs.reduce((total, l) => total + l[key], 0);
    days.push({
      day: days.length + 1,
      rest,
      legs,
      from: legs[0]?.from ?? at.name,
      to: at.name,
      km: sum('km'),
      early: sum('early'),
      likely: sum('likely'),
      late: sum('late'),
      endM: at.m,
      sleeps,
      gainM,
      advice:
        gainM !== null && at.m > ALTITUDE_RULE.aboveM && gainM > ALTITUDE_RULE.gainM
          ? 'gain'
          : climbing > ALTITUDE_RULE.climbingNights
            ? 'rest'
            : null,
    });
    legs = [];
  };

  for (let i = 0; i < km.length; i += 1) {
    const [a, b] = [stops[i]!, stops[i + 1]!];
    const walked = legs.reduce((total, l) => total + l.likely, 0);
    const leg = { km: km[i]!, fromM: a.m, toM: b.m, startHour: (startHour + walked / 60) % 24 };
    legs.push({ ...leg, ...time(leg, i), from: a.name, to: b.name });
    if (b.sleep || i === km.length - 1) {
      sleep(i + 1, false);
      if (restAt?.has(i + 1) && i < km.length - 1) sleep(i + 1, true);
    }
  }
  return days;
}
