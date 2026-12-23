import { Pause, Play } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Button, ICON } from '../components/ui';
import { area, Choice, Curve, Figure, Plot, Slider, Tile, Tiles, type Tone } from './charts';
import { useModel } from './data';
import { searchZone, silenceOf, type Forecast, type Silence as Shares, type SilenceInput, type Situation } from './model';
import type { Incident, Leg } from './types';
import { about, pct } from './words';

const PARTS: readonly { key: keyof Shares; label: string; tone: Tone; opacity?: number }[] = [
  { key: 'trouble', label: 'In trouble', tone: 'c5' },
  { key: 'phonesOff', label: 'Phones off, all fine', tone: 'c4' },
  { key: 'messageOnTheWay', label: 'Message still on its way', tone: 'c3', opacity: 0.5 },
  { key: 'walking', label: 'Still walking', tone: 'c1', opacity: 0.35 },
];
const STEPS = 96;

/** What the office sees while nobody checks in: why, when it is told, and where to look. */
export function Silence({ forecast: f, leg, input, incident }: { forecast: Forecast; leg: Leg; input: SilenceInput; incident?: Incident }) {
  const model = useModel();
  const { phones, battery, nextOnline } = input;
  const s = useMemo(() => silenceOf(model, f, { phones, battery, nextOnline }), [model, f, phones, battery, nextOnline]);
  const told = s.checkAfter();
  const team = s.sendTeamAfter();
  const end = Math.min(48, Math.max(12, Math.ceil((Math.max(told, incident?.heardAt ?? 0) * 1.25) / 360) * 6)) * 60;
  const [picked, setPicked] = useState<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [situation, setSituation] = useState<Situation>('silent');
  const t = Math.min(end, picked ?? told);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      setPicked((p) => {
        const next = (p ?? 0) + end / 160;
        if (next >= end) setPlaying(false);
        return Math.min(end, next);
      });
    }, 50);
    return () => clearInterval(timer);
  }, [playing, end]);

  const times = useMemo(() => Array.from({ length: STEPS + 1 }, (_, i) => Math.max(1, (i * end) / STEPS)), [end]);
  const shares = useMemo(() => times.map((m) => s.at(m)), [times, s]);
  const now = s.at(t);
  const zone = useMemo(() => searchZone(model, f, t, situation), [model, f, t, situation]);
  const below = (row: Shares, upTo: number) => PARTS.slice(0, upTo).reduce((sum, p) => sum + row[p.key], 0) * 100;
  const step = end > 24 * 60 ? 6 : end > 12 * 60 ? 3 : 2;
  const marks = [
    { at: told, label: 'Office is told', known: true },
    ...(incident?.happenedAt != null ? [{ at: incident.happenedAt, label: 'It happened', known: false }] : []),
    ...(incident?.heardAt != null ? [{ at: incident.heardAt, label: 'Check-in heard', known: false }] : []),
  ].filter((m) => m.at <= end);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
      <Figure
        title="If nobody checks in"
        note="What the silence most likely means, hour by hour after the group set off."
        source="simulated"
        legend={PARTS}
        table={{
          head: ['After', ...PARTS.map((p) => p.label)],
          rows: times.flatMap((m, i) => (i % 8 === 0 && i > 0 ? [[`${m / 60} h`, ...PARTS.map((p) => pct(shares[i]![p.key] * 100, 1))]] : [])),
        }}
      >
        <Plot
          label={`Share of each explanation over ${end / 60} hours. After ${about(t)} the chance of trouble is ${pct(now.trouble * 100)}.`}
          height={400}
          x={{ ticks: Array.from({ length: end / 60 / step + 1 }, (_, i) => i * step * 60), format: (v) => `${v / 60} h` }}
          y={{ ticks: [0, 25, 50, 75, 100], format: (v) => `${v}%` }}
          stops={times}
          tip={(i) => ({
            title: `After ${about(times[i]!)}`,
            rows: [...PARTS].reverse().map((p) => ({ label: p.label, value: pct(shares[i]![p.key] * 100, 1), tone: p.tone })),
          })}
        >
          {({ x, y, height }) => (
            <>
              {PARTS.map((p, k) => (
                <path
                  key={p.key}
                  d={area(
                    times.map((m, i) => [x(m), y(below(shares[i]!, k + 1))] as const),
                    times.map((m, i) => [x(m), y(below(shares[i]!, k))] as const)
                  )}
                  fill={`var(--${p.tone})`}
                  fillOpacity={p.opacity}
                  stroke="var(--panel)"
                  strokeWidth="1.5"
                />
              ))}
              {marks.map((m, i) => (
                <g key={m.label} transform={`translate(${x(m.at)} 0)`}>
                  <line y1={0} y2={height} stroke={m.known ? 'var(--accent)' : 'var(--text)'} strokeWidth="1.5" strokeDasharray={m.known ? undefined : '4 4'} />
                  <g transform={`translate(${x(m.at) > x(end) - 100 ? -108 : 6} ${8 + i * 26})`}>
                    <rect width="102" height="22" rx="6" fill="var(--panel)" stroke="var(--line-strong)" />
                    <text x="51" y="15" textAnchor="middle" className="fill-text text-[12px] font-medium">
                      {m.label}
                    </text>
                  </g>
                </g>
              ))}
              <line x1={x(t)} x2={x(t)} y2={height} stroke="var(--text)" strokeWidth="2" />
              <circle cx={x(t)} cy={height} r="5" fill="var(--text)" stroke="var(--panel)" strokeWidth="2" />
            </>
          )}
        </Plot>
        <div className="mt-4 flex items-center gap-4">
          <Button
            small
            onClick={() => {
              if (!playing && t >= end) setPicked(0);
              else if (!playing && picked === null) setPicked(0);
              setPlaying(!playing);
            }}
          >
            {playing ? <Pause {...ICON} /> : <Play {...ICON} />}
            {playing ? 'Pause' : 'Play'}
          </Button>
          <div className="flex-1">
            <Slider
              label="Time since they set off"
              text={about(t)}
              min={0}
              max={end}
              step={15}
              value={t}
              onChange={(v) => {
                setPlaying(false);
                setPicked(v);
              }}
            />
          </div>
        </div>
      </Figure>

      <div className="flex flex-col gap-6">
        <Tiles className="grid-cols-2">
          <Tile small label="Chance of trouble now" value={pct(now.trouble * 100, now.trouble < 0.1 ? 1 : 0)} />
          <Tile small label="Office is told after" value={about(told)} />
          <Tile small label="Search team suggested" value={team === null ? 'Never' : about(team)} note={team === null ? 'Not within two days' : undefined} />
          <Tile small label="Area to search" value={pct((zone.to - zone.from) * 100)} note="of the leg" />
        </Tiles>
        <Figure title="Where to look" source="simulated" className="flex-1">
          <Choice
            label="What the office knows"
            value={situation}
            onChange={setSituation}
            options={[
              { id: 'silent', label: 'Nothing heard' },
              { id: 'sos', label: 'SOS sent now' },
            ]}
          />
          <div className="mt-4">
            <TrailDensity leg={leg} zone={zone} incident={incident} />
          </div>
        </Figure>
      </div>
    </div>
  );
}

/** The chance of finding the group along the leg, with the stretch to search first. */
function TrailDensity({ leg, zone, incident }: { leg: Leg; zone: ReturnType<typeof searchZone>; incident?: Incident }) {
  // Smooth over 5 % of the leg, so single cells don't flicker.
  const smooth = zone.density.map((_, i, all) => {
    const near = all.slice(Math.max(0, i - 2), i + 3);
    return (near.reduce((a, b) => a + b, 0) / near.length) * 100;
  });
  const top = Math.max(4, ...smooth);
  const kmAt = (i: number) => ((i + 0.5) / 100) * leg.km;
  const happened = incident?.happenedShare ?? null;
  const ticks = leg.km <= 4 ? 1 : leg.km <= 10 ? 2 : 5;
  return (
    <>
      <Plot
        label={`Search between kilometre ${(zone.from * leg.km).toFixed(1)} and ${(zone.to * leg.km).toFixed(1)}.`}
        height={190}
        x={{ ticks: Array.from({ length: Math.floor(leg.km / ticks) + 1 }, (_, i) => i * ticks), domain: [0, leg.km], format: (v) => `${v} km` }}
        y={{ ticks: [0, top], format: (v) => (v ? 'High' : 'Low') }}
        stops={smooth.map((_, i) => kmAt(i))}
        tip={(i) => ({ title: `Kilometre ${kmAt(i).toFixed(1)}`, rows: [{ label: 'Chance, this 1% of the leg', value: pct(zone.density[i]! * 100, 1) }] })}
      >
        {({ x, y, height }) => (
          <>
            <rect x={x(zone.from * leg.km)} width={x((zone.to - zone.from) * leg.km)} height={height} fill="var(--accent-soft)" />
            <Curve points={smooth.map((v, i) => [x(kmAt(i)), y(v)] as const)} tone="c1" />
            {happened !== null && (
              <g transform={`translate(${x(happened * leg.km)} 0)`}>
                <line y2={height} stroke="var(--text)" strokeWidth="1.5" strokeDasharray="4 4" />
                <circle cy={height} r="5" fill="var(--text)" stroke="var(--panel)" strokeWidth="2" />
              </g>
            )}
          </>
        )}
      </Plot>
      <p className="mt-2 text-[13px] text-muted">
        Search km {(zone.from * leg.km).toFixed(1)} to {(zone.to * leg.km).toFixed(1)} first (shaded).
        {happened !== null && ` The dashed line is where it happened, at km ${(happened * leg.km).toFixed(1)}.`}
      </p>
    </>
  );
}
