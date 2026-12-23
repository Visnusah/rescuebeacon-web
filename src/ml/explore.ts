/** Numbers behind the leg explorer. Pure. */

export interface LegFilter {
  /** 0 = same regions as training, 1 = regions held back, 2 = Himalaya, null = the main test (0 and 1). */
  readonly area: number | null;
  readonly km: readonly [number, number];
  readonly top: readonly [number, number];
  readonly earlier: 'any' | 'none' | 'some';
}

/** The rows that pass, as indexes into the columns. */
export function pick(
  legs: { readonly km: readonly number[]; readonly top_m: readonly number[]; readonly leg: readonly number[]; readonly area?: readonly number[] },
  f: LegFilter
): number[] {
  const rows: number[] = [];
  for (let i = 0; i < legs.km.length; i += 1) {
    const area = legs.area?.[i];
    const inArea = area === undefined || (f.area === null ? area !== 2 : area === f.area);
    const inRange = legs.km[i]! >= f.km[0] && legs.km[i]! <= f.km[1] && legs.top_m[i]! >= f.top[0] && legs.top_m[i]! <= f.top[1];
    const first = legs.leg[i] === 0;
    if (inArea && inRange && (f.earlier === 'any' || (f.earlier === 'none') === first)) rows.push(i);
  }
  return rows;
}

export interface Score {
  readonly legs: number;
  /** Mean absolute error in minutes. */
  readonly error: number;
  /** Above zero: forecasts are too long. */
  readonly bias: number;
  /** Share of legs inside the early–late range, in per cent. */
  readonly inside: number | null;
}

/** null when no leg is left to score. */
export function score(
  rows: readonly number[],
  actual: readonly number[],
  likely: readonly number[],
  range?: { readonly early: readonly number[]; readonly late: readonly number[] }
): Score | null {
  if (rows.length === 0) return null;
  let error = 0;
  let bias = 0;
  let inside = 0;
  for (const i of rows) {
    const miss = likely[i]! - actual[i]!;
    error += Math.abs(miss);
    bias += miss;
    if (range && actual[i]! >= range.early[i]! && actual[i]! <= range.late[i]!) inside += 1;
  }
  const n = rows.length;
  return { legs: n, error: error / n, bias: bias / n, inside: range ? (100 * inside) / n : null };
}

/** Round axis steps that cover [0, max] in at most `most` parts. */
export function niceTicks(max: number, most = 6): number[] {
  const rough = Math.max(max, 1e-9) / most;
  const size = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((s) => s * size).find((s) => max / s <= most + 1e-9)!;
  return Array.from({ length: Math.ceil(max / step - 1e-9) + 1 }, (_, i) => Number((i * step).toPrecision(12)));
}
