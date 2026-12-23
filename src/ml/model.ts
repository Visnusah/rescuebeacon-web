/**
 * The trained live models, running in the browser. A port of apps/ml/rbml (features, models, detector, zone);
 * model.test.ts checks it against Python's own answers. Pure.
 */
import type { Fitness, Leg, ModelFile, Trees, WalkedLeg } from './types';

export interface ForecastInput {
  readonly leg: Leg;
  readonly earlier?: readonly WalkedLeg[];
  /** null = not known, as for hikes recorded by others. */
  readonly groupSize: number | null;
  readonly fitness: Fitness | null;
}
export interface Forecast {
  /** Minutes at each of the model's quantiles. */
  readonly minutes: readonly number[];
  /** One in ten groups is faster. */
  readonly early: number;
  readonly likely: number;
  /** One in ten groups is slower. */
  readonly late: number;
}
export interface SilenceInput {
  readonly phones: number;
  /** Battery at the last check-in, in per cent. */
  readonly battery: number | null;
  readonly nextOnline: boolean | null;
}
/** Why nothing has been heard, as shares that add up to 1. */
export interface Silence {
  readonly trouble: number;
  readonly walking: number;
  readonly messageOnTheWay: number;
  readonly phonesOff: number;
}
export type Situation = 'silent' | 'sos';
export interface Zone {
  /** Probability of each 1 % of the leg. */
  readonly density: readonly number[];
  readonly from: number;
  readonly to: number;
}

const FITNESS: Record<Fitness, number> = { casual: 0, steady: 1, fast: 2 };
const CELLS = 100;
/** The service looks every 15 minutes, for two days. */
const LOOKS = Array.from({ length: 192 }, (_, i) => (i + 1) * 15);

// ── numbers ───────────────────────────────────────────────────────────────
/** 1 − Φ(z), to about seven digits. */
export function normalTail(z: number): number {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + x / 2);
  const poly = [-1.26551223, 1.00002368, 0.37409196, 0.09678418, -0.18628806, 0.27886807, -1.13520398, 1.48851587, -0.82215223, 0.17087277];
  const erfc = t * Math.exp(-x * x + poly.reduceRight((sum, c) => sum * t + c, 0));
  return z >= 0 ? erfc / 2 : 1 - erfc / 2;
}

/** The z below which a share p of a normal distribution lies (Acklam's approximation). */
export function normalQuantile(p: number): number {
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572, 1];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416, 1];
  const at = (k: readonly number[], x: number) => k.reduce((sum, v) => sum * x + v, 0);
  if (p < 0.02425) return at(c, Math.sqrt(-2 * Math.log(p))) / at(d, Math.sqrt(-2 * Math.log(p)));
  if (p > 1 - 0.02425) return -normalQuantile(1 - p);
  const q = p - 0.5;
  return (at(a, q * q) * q) / at(b, q * q);
}

/** Straight lines between points, flat outside them. */
export function interpolate(x: number, xs: readonly number[], ys: readonly number[]): number {
  if (x <= xs[0]!) return ys[0]!;
  const i = xs.findIndex((v) => v >= x);
  if (i === -1) return ys.at(-1)!;
  const span = xs[i]! - xs[i - 1]!;
  return span <= 0 ? ys[i]! : ys[i - 1]! + ((ys[i]! - ys[i - 1]!) * (x - xs[i - 1]!)) / span;
}

// ── M1: walking time ──────────────────────────────────────────────────────
function runTrees(t: Trees, x: readonly number[]): number {
  let sum = t.base + t.shift;
  for (const start of t.starts) {
    let i = start;
    while (t.feature[i]! >= 0) {
      const v = x[t.feature[i]!]!;
      const left = Number.isNaN(v) ? t.missingLeft[i] === 1 : v <= t.value[i]!;
      i = left ? i + 1 : start + t.right[i]!;
    }
    sum += t.value[i]!;
  }
  return sum;
}

/** The regression the trees correct. A group's own pace is measured against it. */
export function regressionMinutes(model: ModelFile, leg: Leg): number {
  const km = Math.max(0.1, leg.km);
  const up = Math.max(0, leg.toM - leg.fromM) / km / 100;
  const down = Math.max(0, leg.fromM - leg.toM) / km / 100;
  const terms = [
    Math.log(leg.km),
    up,
    Math.min(up, 1),
    down,
    Math.max(down - 1, 0),
    Math.max(Math.max(leg.fromM, leg.toM) - 1500, 0) / 1000,
  ];
  return Math.exp(terms.reduce((sum, v, i) => sum + v * model.glm.coef[i]!, model.glm.intercept));
}

export function forecast(model: ModelFile, { leg, earlier = [], groupSize, fitness }: ForecastInput): Forecast {
  const km = Math.max(0.1, leg.km);
  const up = Math.max(0, leg.toM - leg.fromM);
  const down = Math.max(0, leg.fromM - leg.toM);
  const pace = earlier.reduce((sum, l) => sum + Math.log(l.minutes / regressionMinutes(model, l)), 0) / earlier.length;
  const x = [
    leg.km, up, down, up / km, down / km, Math.max(leg.fromM, leg.toM), leg.fromM, leg.startHour,
    pace, earlier.length, groupSize ?? NaN, fitness ? FITNESS[fitness] : NaN,
  ];
  const base = regressionMinutes(model, leg);
  const minutes = model.trees
    .map((t) => runTrees(t, x))
    .sort((a, b) => a - b)
    .map((v) => Math.exp(v) * base);
  const at = (q: number) => minutes[model.quantiles.indexOf(q)]!;
  return { minutes, early: at(0.1), likely: at(0.5), late: at(0.9) };
}

// ── the walking time as a whole distribution ──────────────────────────────
class Walk {
  private readonly z: number[];
  private readonly m: number[];

  constructor(quantiles: readonly number[], minutes: readonly number[]) {
    this.z = quantiles.map(normalQuantile);
    let top = -Infinity;
    this.m = minutes.map((v, i) => (top = Math.max(top, Math.log(v) + i * 1e-6)));
  }

  /** P(still walking after t minutes). The end slopes carry on into the tails. */
  survival(t: number): number {
    const { z, m } = this;
    const x = Math.log(Math.max(t, 1e-3));
    const n = m.length - 1;
    const slope = (i: number) => Math.min(12, (z[i + 1]! - z[i]!) / (m[i + 1]! - m[i]!));
    if (x < m[0]!) return normalTail(z[0]! + (x - m[0]!) * slope(0));
    if (x > m[n]!) return normalTail(z[n]! + (x - m[n]!) * slope(n - 1));
    return normalTail(interpolate(x, m, z));
  }

  /** n equally likely walking times. */
  points(n: number): number[] {
    return Array.from({ length: n }, (_, i) => Math.exp(interpolate(normalQuantile((i + 0.5) / n), this.z, this.m)));
  }
}

// ── M2: why a group is silent ─────────────────────────────────────────────
function delays({ detector: d }: ModelFile, phones: number, nextOnline: boolean | null): { delay: number; weight: number }[] {
  const share = nextOnline === null ? d.gatewayShare : nextOnline ? 1 : 0;
  const offline = d.offline[phones <= 1 ? '1' : phones <= 3 ? '2' : '4']!;
  const spread = (list: readonly (number | null)[], total: number) =>
    list.map((v) => ({ delay: v ?? Infinity, weight: total / list.length }));
  return [...spread(d.online, share), ...spread(offline, 1 - share)].filter((p) => p.weight > 0);
}

/** `explain` in Python, before and after recalibration, for one group at any number of moments. */
export function silenceOf(model: ModelFile, f: Forecast, input: SilenceInput) {
  const { incident, quiet: usual, lowBattery, lowBatteryRisk, calibration, thresholds } = model.detector;
  const quiet = usual * (input.battery !== null && input.battery <= lowBattery ? lowBatteryRisk : 1);
  const walk = new Walk(model.quantiles, f.minutes);
  const reach = walk.points(25);
  const late = delays(model, input.phones, input.nextOnline);
  const fine = 1 - incident - quiet;

  const raw = (t: number) => {
    const walking = walk.survival(t);
    const silent = late.reduce((sum, p) => sum + p.weight * walk.survival(t - p.delay), 0);
    const total = incident + quiet + fine * silent;
    const happened = reach.reduce((sum, m) => sum + Math.min(1, t / m), 0) / reach.length;
    return {
      trouble: (incident * happened) / total,
      walking: (fine * walking) / total,
      messageOnTheWay: (fine * Math.max(0, silent - walking)) / total,
      phonesOff: quiet / total,
    };
  };
  const at = (t: number): Silence => {
    const r = raw(t);
    const trouble = interpolate(r.trouble, calibration.x, calibration.y);
    const scale = (1 - trouble) / Math.max(r.walking + r.messageOnTheWay + r.phonesOff, 1e-9);
    return {
      trouble,
      walking: r.walking * scale,
      messageOnTheWay: r.messageOnTheWay * scale,
      phonesOff: r.phonesOff * scale,
    };
  };
  const first = (level: number) => LOOKS.find((t) => at(t).trouble >= level) ?? null;
  return {
    raw,
    at,
    /** Minutes after setting off when the office is told, for any alert setting. Never before `late`. */
    checkAfter: (threshold: number = thresholds.check_on_group) => Math.max(first(threshold) ?? LOOKS.at(-1)!, f.late),
    sendTeamAfter: () => first(thresholds.send_team),
  };
}

// ── M3: where along the leg ───────────────────────────────────────────────
function shortestStretch(p: readonly number[], mass: number): [number, number] {
  const c = [0];
  for (const v of p) c.push(c.at(-1)! + v);
  const total = c.at(-1)!;
  let best: [number, number] = [0, CELLS];
  for (let i = 0; i < CELLS; i += 1) {
    const goal = c[i]! / total + mass - 1e-12;
    const j = c.findIndex((v) => v / total >= goal);
    if (j === -1) break;
    if (j - i < best[1] - best[0]) best = [i, j];
  }
  return [best[0] / CELLS, best[1] / CELLS];
}

/** Where the group probably is, t minutes after setting off (for an SOS: when it was sent). */
export function searchZone(model: ModelFile, f: Forecast, t: number, situation: Situation): Zone {
  const points = new Walk(model.quantiles, f.minutes).points(400);
  const reach = points.map((m) => Math.min(1, Math.max(t, 1) / m));
  const count = (positions: readonly number[]) => {
    const cells = new Array<number>(CELLS).fill(0);
    for (const v of positions) cells[Math.min(CELLS - 1, Math.floor(v * CELLS))]! += 1 / positions.length;
    return cells;
  };
  let density = count(reach);
  if (situation === 'silent') {
    // Stopped: equally likely anywhere up to where they could have got.
    const stopped = density.map((_, i) =>
      reach.reduce((sum, r) => sum + Math.min(1, Math.max(0, r * CELLS - i)) / Math.max(r * CELLS, 1e-9), 0) / reach.length
    );
    // Slowed: on their way at a much lower pace since a random moment.
    const slowed = [0.5, 0.7].map((drop) =>
      count(
        reach.flatMap((r, k) =>
          Array.from({ length: 10 }, (_, o) => {
            const begin = ((o + 0.5) / 10) * r;
            return Math.min(1, begin + Math.max(0, t / points[k]! - begin) * (1 - drop));
          })
        )
      )
    );
    const share = model.zone.stopShare;
    density = stopped.map((v, i) => share * v + (1 - share) * ((slowed[0]![i]! + slowed[1]![i]!) / 2));
  }
  const [from, to] = shortestStretch(density, model.zone.mass[situation]);
  return { density, from, to };
}

// ── the classic rules ─────────────────────────────────────────────────────
/** Tobler's hiking formula over a leg that only climbs or only drops. */
export function toblerMinutes(leg: Leg): number {
  const slope = (leg.toM - leg.fromM) / Math.max(1, leg.km * 1000);
  return (leg.km / (6 * Math.exp(-3.5 * Math.abs(slope + 0.05)))) * 60;
}

/** Naismith with descent, as mountain guides use it: 12 min a km, 10 min per 100 m up, 3 min per 100 m down. */
export function naismithMinutes(leg: Leg): number {
  const net = leg.toM - leg.fromM;
  return leg.km * 12 + Math.max(0, net) / 10 + Math.max(0, -net) * 0.03;
}
