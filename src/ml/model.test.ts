/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import modelFile from './data/model.json';
import cases from './modelCases.json';
import { forecast, interpolate, naismithMinutes, normalQuantile, normalTail, searchZone, silenceOf, toblerMinutes } from './model';
import type { Fitness, ModelFile } from './types';

const model = modelFile as ModelFile;
const legOf = (l: { length_km: number; start_alt_m: number; end_alt_m: number; start_hour: number }) => ({
  km: l.length_km,
  fromM: l.start_alt_m,
  toM: l.end_alt_m,
  startHour: l.start_hour,
});

describe('the browser model gives the same answers as Python', () => {
  for (const [i, c] of cases.entries()) {
    const f = forecast(model, {
      leg: legOf(c.input),
      earlier: c.input.earlier.map((e) => ({ ...legOf(e), minutes: e.minutes })),
      groupSize: c.input.group_size,
      fitness: c.input.fitness as Fitness,
    });
    test(`case ${i + 1}`, () => {
      c.minutes.forEach((m, k) => expect(Math.abs(f.minutes[k]! / m - 1)).toBeLessThan(2e-3));

      const s = silenceOf(model, f, { phones: c.input.apps, battery: c.input.battery_pct, nextOnline: c.input.next_online });
      const raw = s.raw(c.t);
      expect(raw.trouble).toBeCloseTo(c.raw.trouble, 3);
      expect(raw.walking).toBeCloseTo(c.raw.still_walking, 2);
      expect(raw.messageOnTheWay).toBeCloseTo(c.raw.message_on_the_way, 2);
      expect(raw.phonesOff).toBeCloseTo(c.raw.phones_off, 2);
      const now = s.at(c.t);
      expect(now.trouble + now.walking + now.messageOnTheWay + now.phonesOff).toBeCloseTo(1, 6);

      for (const situation of ['silent', 'sos'] as const) {
        const zone = searchZone(model, f, c.t, situation);
        const [from, to] = c.zones[situation] as [number, number];
        expect(Math.abs(zone.from - from)).toBeLessThanOrEqual(0.0101);
        expect(Math.abs(zone.to - to)).toBeLessThanOrEqual(0.0101);
        expect(zone.density.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 3);
      }
    });
  }
});

test('the alert comes later where the next checkpoint has no internet, and never before the late time', () => {
  const f = forecast(model, { leg: { km: 9, fromM: 2850, toM: 2610, startHour: 7.5 }, groupSize: 4, fitness: 'steady' });
  const after = (nextOnline: boolean) => silenceOf(model, f, { phones: 2, battery: 80, nextOnline }).checkAfter();
  expect(after(false)).toBeGreaterThan(after(true));
  expect(after(true)).toBeGreaterThanOrEqual(f.late);
});

test('a slow start makes the next forecast longer', () => {
  const leg = { km: 8, fromM: 3440, toM: 3867, startHour: 8 };
  const with_ = (minutes: number) =>
    forecast(model, { leg, groupSize: 4, fitness: 'steady', earlier: [{ km: 8, fromM: 2610, toM: 3440, startHour: 8, minutes }] }).likely;
  expect(with_(500)).toBeGreaterThan(with_(250));
});

test('normal distribution helpers', () => {
  expect(normalTail(0)).toBeCloseTo(0.5, 6);
  expect(normalTail(1.959964)).toBeCloseTo(0.025, 6);
  expect(normalQuantile(0.9)).toBeCloseTo(1.2815516, 6);
  expect(normalQuantile(0.01)).toBeCloseTo(-2.3263479, 6);
  expect(interpolate(2.5, [1, 2, 3], [10, 20, 40])).toBe(30);
  expect(interpolate(9, [1, 2, 3], [10, 20, 40])).toBe(40);
});

test('classic rules', () => {
  expect(naismithMinutes({ km: 5, fromM: 1000, toM: 1500, startHour: 8 })).toBe(110);
  expect(toblerMinutes({ km: 5, fromM: 1000, toM: 1000, startHour: 8 })).toBeCloseTo(59.6, 1);
});
