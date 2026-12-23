import { useState } from 'react';
import { useTitle } from '../../lib/hooks';
import { Bars, DataTable, Figure, Plot, SectionTitle, SourceTag, Tile, Tiles } from '../charts';
import { useResults } from '../data';
import { niceTicks } from '../explore';
import type { Results } from '../types';
import { count, pct } from '../words';
import { PageBody, SectionTabs } from './Layout';
import { Limits } from './Overview';

export function DataPage({ live }: { live: boolean }) {
  useTitle('Data');
  const results = useResults();
  const { data } = results;
  return (
    <>
      <SectionTabs live={live} />
      <PageBody>
        <section>
          <SectionTitle title="Two sources, each with a gap">
            Real hikes show how people truly walk, but nearly all of them were in the Alps, and nothing says how many people walked. Simulated treks cover Nepal’s altitudes and groups,
            but only as well as our assumptions. The model in use learned from both, half and half.
          </SectionTitle>
          <div className="grid gap-6 lg:grid-cols-2">
            <div>
              <div className="mb-3">
                <SourceTag source="real" />
              </div>
              <Tiles className="grid-cols-2">
                <Tile small label="Hikes" value={count(data.real.hikes)} note={`${count(data.real.legs)} legs between checkpoints`} />
                <Tile small label="Hikers" value={count(data.real.hikers)} />
                <Tile small label="Legs above 3,500 m" value={count(data.real.over3500)} note={pct((100 * data.real.over3500) / data.real.legs, 1)} />
                <Tile small label="Group size, fitness" value="Unknown" />
              </Tiles>
            </div>
            <div>
              <div className="mb-3">
                <SourceTag source="simulated" />
              </div>
              <Tiles className="grid-cols-2">
                <Tile small label="Treks" value={count(data.simulated.treks)} note={`${count(data.simulated.legs)} legs, the sample on these pages`} />
                <Tile small label="Nepal routes" value={count(data.simulated.routes)} />
                <Tile small label="Legs above 3,500 m" value={count(data.simulated.over3500)} note={pct((100 * data.simulated.over3500) / data.simulated.legs)} />
                <Tile small label="Group size, fitness" value="Known" />
              </Tiles>
            </div>
          </div>
        </section>
        <Compare data={data} />
        <section className="grid items-start gap-6 lg:grid-cols-2">
          <Funnel data={data} />
          <Splits data={data} />
        </section>
        <Limits results={results} />
        <p className="max-w-[80ch] text-[13px] text-muted">
          Recorded hikes: “GPX hike tracks” on Kaggle, marked CC0 by its uploader, whose rights to the single tracks could not be checked. The legs on these pages carry no
          names, places, coordinates or dates.
        </p>
      </PageBody>
    </>
  );
}

const VIEWS = [
  { id: 'topAltitude', label: 'Highest point', unit: 'm', format: count, last: '5,000 m and up' },
  { id: 'minutes', label: 'Walking time', unit: 'h', format: (v: number) => String(v / 60), last: '10 h and up' },
  { id: 'length', label: 'Distance', unit: 'km', format: String, last: '18 km and up' },
] as const;

function Compare({ data }: { data: Results['data'] }) {
  const [id, setId] = useState<(typeof VIEWS)[number]['id']>('topAltitude');
  const v = VIEWS.find((x) => x.id === id)!;
  const bins = data[id];
  const name = (i: number) => (i === bins.length - 1 ? v.last : `${v.format(bins[i]!.low)} to ${v.format(bins[i]!.high)} ${v.unit}`);
  return (
    <Figure
      title="Real legs are lower and shorter than simulated ones"
      note="Share of all legs in each band. Where only the orange bars stand, the model relies on the simulator alone."
      legend={[
        { label: 'Real hikes', tone: 'c1' },
        { label: 'Simulated treks', tone: 'c2' },
      ]}
      table={{ head: [v.label, 'Real', 'Simulated'], rows: bins.map((b, i) => [name(i), pct(b.real, 1), pct(b.simulated, 1)]) }}
      controls={
        <div role="group" aria-label="Compare by" className="flex flex-wrap gap-1">
          {VIEWS.map((x) => (
            <button
              key={x.id}
              type="button"
              aria-pressed={x.id === id}
              onClick={() => setId(x.id)}
              className={`h-8 rounded-full px-3.5 text-[13px] font-medium transition-colors duration-150 ${x.id === id ? 'bg-accent-soft text-accent' : 'text-muted hover:text-text'}`}
            >
              {x.label}
            </button>
          ))}
        </div>
      }
    >
      <Plot
        label={`${v.label} of real and simulated legs`}
        height={320}
        x={{ ticks: [...bins.map((b) => b.low), bins.at(-1)!.high], format: v.format, label: `${v.label} (${v.unit})` }}
        y={{ ticks: niceTicks(Math.max(...bins.flatMap((b) => [b.real, b.simulated])), 4), format: pct }}
        stops={bins.map((b) => (b.low + b.high) / 2)}
        tip={(i) => ({
          title: name(i),
          rows: [
            { label: 'Real', value: pct(bins[i]!.real, 1), tone: 'c1' },
            { label: 'Simulated', value: pct(bins[i]!.simulated, 1), tone: 'c2' },
          ],
        })}
      >
        {({ x, y, height }) =>
          bins.map((b) => {
            const slot = x(b.high) - x(b.low);
            const w = Math.min(24, slot / 2 - 4);
            const mid = (x(b.low) + x(b.high)) / 2;
            return (['real', 'simulated'] as const).map((k, j) => {
              const h = height - y(b[k]);
              const left = j ? mid + 1 : mid - 1 - w;
              const r = Math.min(4, h);
              return (
                <path
                  key={`${b.low}${k}`}
                  d={`M${left} ${height}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z`}
                  fill={k === 'real' ? 'var(--c1)' : 'var(--c2)'}
                />
              );
            });
          })
        }
      </Plot>
    </Figure>
  );
}

const OUTCOME: Record<string, string> = {
  kept: 'Used',
  'too few timed points': 'Too few timed points',
  'duplicate of another upload': 'Uploaded twice',
  'not on foot': 'Not on foot',
  'lift, ski or bad elevation': 'Lift, ski or bad heights',
};

function Funnel({ data }: { data: Results['data'] }) {
  const all = data.funnel.reduce((sum, f) => sum + f.tracks, 0);
  const named = data.funnel.filter((f) => OUTCOME[f.outcome]);
  const rest = all - named.reduce((sum, f) => sum + f.tracks, 0);
  return (
    <Figure title={`From ${count(all)} uploads to ${count(data.real.hikes)} hikes`} source="real" note="Why the others were left out.">
      <Bars
        labelWidth="180px"
        rows={[...named.map((f) => ({ label: OUTCOME[f.outcome]!, value: f.tracks, text: count(f.tracks), tone: f.outcome === 'kept' ? ('c1' as const) : ('plain' as const), strong: f.outcome === 'kept' })), { label: 'Other', value: rest, text: count(rest) }]}
      />
    </Figure>
  );
}

const SPLIT: readonly { id: string; label: string }[] = [
  { id: 'train', label: 'Learned from' },
  { id: 'val', label: 'Used to tune' },
  { id: 'test_known_area', label: 'Test, known regions' },
  { id: 'test_new_area', label: 'Test, new regions' },
  { id: 'test_himalaya', label: 'Test, Himalaya' },
  { id: 'unused', label: 'Left out, see note' },
];

function Splits({ data }: { data: Results['data'] }) {
  return (
    <section className="min-w-0 rounded-2xl border bg-panel p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4">
        <h3 className="display text-lg leading-6">Tested on people it never met</h3>
        <SourceTag source="real" />
      </div>
      <p className="mt-1.5 text-muted">
        No hiker of the main test was in training. Two of the four Himalaya hikers also have Alpine hikes in training, so that small test is less strict. Left out: hikes by training hikers in the regions held back for the test.
      </p>
      <div className="mt-4">
        <DataTable
          head={['Part', 'Hikers', 'Hikes', 'Legs', 'Highest']}
          rows={SPLIT.map(({ id, label }) => {
            const s = data.splits.find((x) => x.split === id)!;
            return [label, count(s.hikers), count(s.hikes), count(s.legs), `${count(s.top)} m`];
          })}
        />
      </div>
    </section>
  );
}
