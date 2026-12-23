/// <reference types="bun" />
import { expect, test } from 'bun:test';
import { hourTicks, legStats, outcome } from './legs';
import type { FinishedLeg } from './types';

const leg = (actualMin: number, source: FinishedLeg['source'] = 'model'): FinishedLeg => ({
  id: String(actualMin),
  routeName: 'R',
  legName: 'A to B',
  departedAt: '2026-11-14T02:00:00.000Z',
  earliestMin: 100,
  expectedMin: 150,
  latestMin: 240,
  actualMin,
  source,
});

test('stats: share inside the range, average miss, how many used the formula', () => {
  expect(legStats([leg(100), leg(240), leg(260, 'formula'), leg(90)])).toEqual({
    count: 4,
    insidePct: 50,
    averageMissMin: 78,
    formulaCount: 1,
  });
  expect(legStats([])).toBeNull();
});

test('outcome is measured from the edge of the range', () => {
  expect([80, 150, 305].map((m) => outcome(leg(m)))).toEqual(['20 min early', 'In range', '1 h 5 min late']);
});

test('hour ticks stay readable and cover the longest value', () => {
  expect(hourTicks(240)).toEqual([0, 60, 120, 180, 240]);
  expect(hourTicks(1196)).toEqual([0, 240, 480, 720, 960, 1200]);
  expect(hourTicks(0)).toEqual([0, 60]);
  for (const max of [59, 361, 727, 1441, 6000]) {
    const ticks = hourTicks(max);
    expect(ticks.at(-1)!).toBeGreaterThanOrEqual(max);
    expect(ticks.length).toBeLessThanOrEqual(7);
  }
});
