/** Numbers behind the Forecasts page. Pure. */
import { duration } from './format';
import type { FinishedLeg } from './types';

export interface LegStats {
  readonly count: number;
  readonly insidePct: number;
  readonly averageMissMin: number;
  readonly formulaCount: number;
}

export const isInside = (l: FinishedLeg) => l.actualMin >= l.earliestMin && l.actualMin <= l.latestMin;

/** null when there is nothing to measure yet. */
export function legStats(legs: readonly FinishedLeg[]): LegStats | null {
  if (legs.length === 0) return null;
  const missed = legs.reduce((sum, l) => sum + Math.abs(l.actualMin - l.expectedMin), 0);
  return {
    count: legs.length,
    insidePct: Math.round((100 * legs.filter(isInside).length) / legs.length),
    averageMissMin: Math.round(missed / legs.length),
    formulaCount: legs.filter((l) => l.source === 'formula').length,
  };
}

/** How an arrival compares with the usual range. */
export function outcome(l: FinishedLeg): string {
  if (l.actualMin < l.earliestMin) return `${duration(l.earliestMin - l.actualMin)} early`;
  if (l.actualMin > l.latestMin) return `${duration(l.actualMin - l.latestMin)} late`;
  return 'In range';
}

/** An axis in whole hours: at most seven ticks, the last one at or past the longest value. */
export function hourTicks(maxMin: number): number[] {
  const step = [60, 120, 180, 240, 360, 720, 1440].find((s) => maxMin / s <= 6) ?? 2880;
  const ticks = Math.max(1, Math.ceil(maxMin / step));
  return Array.from({ length: ticks + 1 }, (_, i) => i * step);
}
