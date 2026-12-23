/// <reference types="bun" />
import { expect, test } from 'bun:test';
import legsFile from './data/legs.json';
import resultsFile from './data/results.json';
import { niceTicks, pick, score, type LegFilter } from './explore';
import { planTrek } from './trek';
import type { LegsFile, Results } from './types';

const stop = (name: string, m: number, sleep = true) => ({ name, m, sleep });
const hour = () => ({ early: 40, likely: 60, late: 90 });

test('a trek splits at overnight stops and adds up each day', () => {
  const days = planTrek({
    stops: [stop('A', 2000, false), stop('B', 2300, false), stop('C', 2600), stop('D', 2900, false)],
    km: [4, 5, 6],
    startHour: 7.5,
    time: hour,
  });
  expect(days.map((d) => [d.from, d.to, d.km, d.likely, d.late])).toEqual([
    ['A', 'C', 9, 120, 180],
    ['C', 'D', 6, 60, 90],
  ]);
  // The route ends at D, where nobody sleeps, so that day has no night to judge.
  expect(days.map((d) => [d.sleeps, d.endM, d.gainM])).toEqual([[true, 2600, null], [false, 2900, null]]);
  expect(days[0]!.legs[1]!.startHour).toBe(8.5);
  expect(days[1]!.legs[0]!.startHour).toBe(7.5);
});

test('nights above 3,000 m are checked, lower ones are not', () => {
  const plan = (restAt?: ReadonlySet<number>) =>
    planTrek({
      stops: [stop('A', 1400, false), stop('B', 2100), stop('C', 2900), stop('D', 3660), stop('E', 4000)],
      km: [5, 5, 5, 5],
      startHour: 7.5,
      restAt,
      time: hour,
    });
  expect(plan().map((d) => d.advice)).toEqual([null, null, 'gain', null]);
  const rested = plan(new Set([3]));
  expect(rested.map((d) => d.rest)).toEqual([false, false, false, true, false]);
  expect(rested[3]).toMatchObject({ day: 4, km: 0, gainM: 0, endM: 3660 });
});

test('the fifth climbing night in a row asks for a rest day, and a rest day resets it', () => {
  const heights = [2900, 3100, 3300, 3500, 3700, 3900];
  const plan = (restAt?: ReadonlySet<number>) =>
    planTrek({ stops: heights.map((m, i) => stop(`S${i}`, m)), km: heights.slice(1).map(() => 4), startHour: 7, restAt, time: hour });
  // The first night has no night before it, so it does not count as a climb.
  expect(plan().map((d) => d.advice)).toEqual([null, null, null, null, null]);
  const longer = planTrek({
    stops: [2800, 2900, ...heights.slice(1)].map((m, i) => stop(`S${i}`, m)),
    km: Array.from({ length: 6 }, () => 4),
    startHour: 7,
    time: hour,
  });
  expect(longer.at(-1)!.advice).toBe('rest');
  expect(plan(new Set([3])).at(-1)!.advice).toBeNull();
});

const everything: LegFilter = { area: null, km: [0, 99], top: [0, 9000], earlier: 'any' };

test('the explorer starts at the published results', () => {
  const { real } = legsFile as unknown as LegsFile;
  const { m1 } = resultsFile as unknown as Results;
  const rows = pick(real, everything);
  const published = (name: string) => m1.models.find((m) => m.model.startsWith(name))!;
  const known = score(rows, real.minutes, real.known50, { early: real.known10, late: real.known90 })!;
  const live = score(rows, real.minutes, real.live50, { early: real.live10, late: real.live90 })!;
  expect(known.legs).toBe(3416);
  expect(known.error).toBeCloseTo(published('M1 (trail known)').mae, 1);
  expect(known.bias).toBeCloseTo(published('M1 (trail known)').bias, 0);
  expect(Math.abs(known.inside! - published('M1 (trail known)').coverage!)).toBeLessThan(0.3);
  expect(live.error).toBeCloseTo(published('M1 live').mae, 1);
  expect(score(rows, real.minutes, real.app)!.error).toBeCloseTo(published('App today').mae, 1);
});

test('filters narrow the legs', () => {
  const legs = { km: [2, 8, 12], top_m: [900, 3200, 4100], leg: [0, 1, 0], area: [0, 2, 1] };
  expect(pick(legs, everything)).toEqual([0, 2]);
  expect(pick(legs, { ...everything, area: 2 })).toEqual([1]);
  expect(pick(legs, { ...everything, km: [5, 20] })).toEqual([2]);
  expect(pick(legs, { ...everything, earlier: 'some' })).toEqual([]);
  expect(score([], [], [])).toBeNull();
});

test('axis steps are round', () => {
  expect(niceTicks(494)).toEqual([0, 100, 200, 300, 400, 500]);
  expect(niceTicks(24, 4)).toEqual([0, 10, 20, 30]);
  expect(niceTicks(71.7, 4)).toEqual([0, 20, 40, 60, 80]);
});
