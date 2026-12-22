/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { arrivingAt, duration, nextLine, signsToReprint } from './format';
import { qrPath, signSvg } from './sign';
import type { Group, Live, TrailRoute } from './types';

const NOW = Date.UTC(2026, 10, 14, 8, 0);
const iso = (minutes: number) => new Date(NOW + minutes * 60_000).toISOString();

const stop = (id: string, eta: number | null, seen: number | null) => ({
  id,
  label: id,
  name: `Name ${id}`,
  lat: 28,
  lng: 85,
  etaISO: eta === null ? null : iso(eta),
  checkedInAt: seen === null ? null : iso(seen),
  membersPresent: null,
});
const live = (over: Partial<Live> = {}): Live => ({
  level: 'green',
  reason: 'on_schedule',
  overdueMinutes: 0,
  stops: [stop('base', null, -100), stop('a', 20, null), stop('b', 200, null)],
  nextStopId: 'a',
  nextEtaISO: iso(20),
  returning: false,
  lastSeen: { stopId: 'base', at: iso(-100) },
  batteryPct: null,
  checkIns: [],
  splits: [],
  sos: null,
  search: null,
  ...over,
});
const group = (trekId: string, l: Live | null) => ({ trekId, live: l }) as Group;

test('durations read naturally', () => {
  expect([0, 59, 60, 125, 1440, 1510].map(duration)).toEqual([
    '0 min',
    '59 min',
    '1 h',
    '2 h 5 min',
    '1 d',
    '1 d 1 h',
  ]);
});

test('next line: due, late, returning, SOS, done', () => {
  expect(nextLine(live(), NOW)).toBe('Due at Name a in 20 min');
  expect(nextLine(live({ nextEtaISO: iso(-47) }), NOW)).toBe('47 min late to Name a');
  expect(nextLine(live({ returning: true, nextStopId: 'base' }), NOW)).toBe('Due at base in 20 min');
  expect(nextLine(live({ sos: { at: iso(-3), headcount: 2 } }), NOW)).toBe('SOS sent 3 min ago');
  expect(nextLine(live({ nextStopId: null, nextEtaISO: null }), NOW)).toBe('Expected back at base');
});

describe('arriving at a checkpoint', () => {
  test('soonest first; not groups that passed, skipped it, or turned back', () => {
    const passed = live({
      stops: [stop('base', null, -100), stop('a', -20, -15), stop('b', 200, null)],
      lastSeen: { stopId: 'a', at: iso(-15) },
    });
    const skipped = live({
      stops: [stop('base', null, -100), stop('a', -20, null), stop('b', -5, -1)],
      lastSeen: { stopId: 'b', at: iso(-1) },
    });
    const sooner = live({ stops: [stop('base', null, -9), stop('a', 5, null)] });
    const groups = [
      group('later', live()),
      group('passed', passed),
      group('skipped', skipped),
      group('back', live({ returning: true })),
      group('sooner', sooner),
      group('nodata', null),
    ];
    expect(arrivingAt(groups, 'a').map((x) => x.group.trekId)).toEqual(['sooner', 'later']);
    expect(arrivingAt(groups, null)).toEqual([]);
  });
});

test('signs need reprinting when the text on them changes', () => {
  const cp = (id: string, name: string, manualCode: string) => ({ id, name, manualCode });
  const before = { checkpoints: [cp('1', 'A', 'AAA-00'), cp('2', 'B', 'BBB-01')] } as unknown as TrailRoute;
  const after = {
    checkpoints: [cp('1', 'A', 'AAA-00'), cp('3', 'C', 'CCC-01'), cp('2', 'B', 'BBB-02')],
  } as unknown as TrailRoute;
  expect(signsToReprint(before, after).map((c) => c.id)).toEqual(['2']);
});

describe('sign', () => {
  test('QR keeps a four-module quiet zone', () => {
    const { size, d } = qrPath('rb:cp:rt_langtang_valley:cp_lama_hotel');
    expect(d.startsWith('M4 4h1v1h-1z')).toBe(true);
    expect(size).toBeGreaterThan(29);
  });
  test('names cannot inject markup', () => {
    const svg = signSvg({
      kind: 'checkpoint',
      name: '<script>alert("x")</script>',
      context: 'A & B',
      elevationM: 1,
      payload: 'rb:cp:a_b:c_d',
      code: 'SCR-01',
    });
    expect(svg).not.toContain('<script');
    expect(svg).toContain('A &#38; B');
  });
});
