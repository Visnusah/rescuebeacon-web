/** Plain names and formats for the analytics pages. Pure. */
import { duration } from '../lib/format';
import type { IncidentKind } from './types';

export const pct = (v: number, digits = 0) => `${v.toFixed(digits)}%`;
export const count = (v: number) => Math.round(v).toLocaleString('en-US');
/** Forecasts are not exact to the minute, so they are not written that way. */
export const about = (minutes: number) => duration(minutes < 30 ? Math.round(minutes) : Math.round(minutes / 5) * 5);
export const hours = (h: number | null) => (h === null ? 'Never' : `${h.toFixed(1)} h`);
export const clockOf = (hour: number) => {
  const m = Math.round((hour * 60) / 5) * 5;
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

/** Names in the result tables → names on the page. */
export const MODEL_NAME: Record<string, string> = {
  'Tobler (raw)': 'Tobler’s formula',
  'Tobler (rescaled)': 'Tobler, fitted to these hikers',
  'Naismith (raw)': 'Naismith’s rule',
  'Naismith (rescaled)': 'Naismith, fitted to these hikers',
  'Fixed average pace': 'One average pace',
  'Average pace by steepness': 'Average pace by steepness',
  GLM: 'Regression (GLM)',
  'M1 (trail known)': 'M1, trail known',
  'App today (checkpoints only, 1.35 × straight line)': 'Old app rule',
  'M1 live (checkpoints only)': 'M1, as used in the app',
};
export const METHOD_NAME: Record<string, string> = {
  'fixed 2× average': 'Twice the usual time',
  'app today (plan + 30 min)': 'Old app rule (plan + 30 min)',
  'M1 90th percentile': 'Past M1’s late time',
  'M1, no delivery term': 'M2 without message delays',
  'full model': 'M2',
  'full model, online checkpoints known': 'M2, internet known',
};
export const FEATURE_NAME: Record<string, string> = {
  pace_log: 'Pace on earlier legs',
  pace_n: 'Number of earlier legs',
  group_size: 'Group size',
  fitness: 'Fitness',
  top_alt_m: 'Highest point',
  length_km: 'Distance',
  start_hour: 'Time of day',
  start_alt_m: 'Starting altitude',
  net_up_m: 'Climb',
  net_up_per_km: 'Steepness up',
  net_down_m: 'Descent',
  net_down_per_km: 'Steepness down',
};
export const KIND_NAME: Record<IncidentKind, string> = {
  injury: 'Injury',
  immobile: 'Someone can’t walk on',
  wrong_turn: 'Wrong turn',
  phone_failure: 'Phones off, all fine',
  none: 'Slow, all fine',
};
