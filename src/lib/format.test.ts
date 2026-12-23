/// <reference types="bun" />
import { describe, expect, test } from 'bun:test';
import { advice, causeList, explain } from './explain';
import { arrivingAt, duration, nextLine, roughRange, signsToReprint } from './format';
import { qrPath, signSvg } from './sign';
import type { Forecast, Group, Live, TrailRoute } from './types';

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
  hasInternet: null,
});
/** Left 100 min ago, usually takes `expected` − (−100) minutes. */
const forecast = (expected: number, latest: number, over: Partial<Forecast> = {}): Forecast => ({
  source: 'model',
  departureISO: iso(-100),
  earliestISO: iso(expected - 30),
  expectedISO: iso(expected),
  latestISO: iso(latest),
  checkAtISO: iso(latest),
  sendTeamAtISO: iso(latest + 300),
  km: 6.1,
  nextHasInternet: true,
  reliable: true,
  ...over,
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
  forecast: forecast(20, 60),
  causes: null,
  advice: null,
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

test('walking times for planning are rounded', () => {
  expect(roughRange(234, 602)).toBe('4 to 10 h');
  expect(roughRange(177, 455)).toBe('3 to 7.5 h');
  expect(roughRange(38, 96)).toBe('40 to 95 min');
  expect(roughRange(12, 130)).toBe('0.5 to 2 h');
});

test('next line: due, nearly late, late, returning, SOS, done', () => {
  expect(nextLine(live(), NOW)).toBe('Due at Name a in about 20 min');
  expect(nextLine(live({ forecast: forecast(-10, 47) }), NOW)).toMatch(/^Due at Name a, by \d\d:\d\d$/);
  expect(nextLine(live({ forecast: forecast(-90, -47) }), NOW)).toBe('47 min late to Name a');
  expect(nextLine(live({ returning: true, nextStopId: 'base' }), NOW)).toBe('Due at base in about 20 min');
  expect(nextLine(live({ sos: { at: iso(-3), headcount: 2 } }), NOW)).toBe('SOS sent 3 min ago');
  expect(nextLine(live({ nextStopId: null, nextEtaISO: null, forecast: null }), NOW)).toBe('Expected back at base');
});

describe('why a group has its status', () => {
  test('a late group: time since leaving, the usual range, internet, battery', () => {
    const late = live({ level: 'orange', forecast: forecast(-38, -22), batteryPct: 9 });
    expect(explain(late, NOW)).toEqual([
      'Left Name base 1 h 40 min ago.',
      'The walk to Name a is about 6.1 km. Expected after 1 h 2 min; nearly every group arrives within 1 h 18 min.',
      'Name a has internet, so a check-in there would normally have reached us.',
      'Phone battery was 9% at the last check-in, so it may be off by now.',
    ]);
  });
  test('a night at the last stop, no internet ahead, a stretch that is too long, and the fallback', () => {
    const facts = explain(
      live({
        lastSeen: { stopId: 'base', at: iso(-900) },
        forecast: forecast(20, 60, { nextHasInternet: false, reliable: false, source: 'formula' }),
      }),
      NOW
    ).join(' ');
    expect(facts).toContain('for the night. Should have left at');
    expect(facts).toContain('Name a has no internet.');
    expect(facts).toContain('too far to walk in one go');
    expect(facts).toContain('built-in formula');
  });
  test('a group on its way back, by the clock because it may sleep on the way', () => {
    const facts = explain(live({ returning: true, nextStopId: 'base' }), NOW);
    expect(facts[0]).toBe('Turned back at Name base 1 h 40 min ago.');
    expect(facts[1]).toMatch(/^The way back is about 6.1 km. Expected at base \d\d:\d\d, and nearly every group would be there by \d\d:\d\d\.$/);
  });
  test('says when nobody recorded the internet, and copes with a finished plan', () => {
    expect(explain(live({ forecast: forecast(20, 60, { nextHasInternet: null }) }), NOW).join(' ')).toContain(
      'Nobody has recorded whether Name a has internet.'
    );
    expect(explain(live({ forecast: null }), NOW)).toEqual([
      'Last seen at Name base 1 h 40 min ago. No checkpoints are left on their plan.',
    ]);
  });
  test('advice only when there is something to do; an SOS comes first', () => {
    expect(advice(live(), NOW)).toBeNull();
    expect(advice(live({ advice: 'check_on_group' }), NOW)?.body).toContain('consider sending a team');
    const noPoint = live({ advice: 'check_on_group', forecast: forecast(-9, -5, { sendTeamAtISO: null }) });
    expect(advice(noPoint, NOW)?.body).toContain('no set time for sending a team');
    expect(advice(live({ advice: 'send_team' }), NOW)?.title).toBe('Consider sending a search team');
    expect(advice(live({ advice: 'send_team', sos: { at: iso(-3), headcount: 2 } }), NOW)?.title).toBe(
      'Send a search team'
    );
  });
  test('causes, most likely first', () => {
    const list = causeList({ trouble: 0.21, stillWalking: 0.62, messageOnTheWay: 0.02, phonesOff: 0.15 });
    expect(list.map((c) => [c.key, c.pct])).toEqual([
      ['stillWalking', 62],
      ['trouble', 21],
      ['phonesOff', 15],
      ['messageOnTheWay', 2],
    ]);
  });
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
    const sooner = live({ stops: [stop('base', null, -9), stop('a', 90, null)], forecast: forecast(5, 40) });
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
  test('the next stop uses the forecast; later stops only have the plan', () => {
    expect(arrivingAt([group('g', live())], 'a')[0]).toMatchObject({ dueISO: iso(20), latestISO: iso(60) });
    expect(arrivingAt([group('g', live())], 'b')[0]).toMatchObject({ dueISO: iso(200), latestISO: null });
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
