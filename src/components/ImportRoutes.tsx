import { useState } from 'react';
import { api } from '../lib/api';
import { useSave } from '../lib/hooks';
import type { ImportReport } from '../lib/types';
import { Button, buttonClass, Checkbox, Dialog, errorText, Field, useToast } from './ui';

/** A research file that ships with the console, so it can be downloaded and edited. */
const NEPAL_CSV = '/nepal-treks.csv';

const count = (n: number) => `${n} route${n === 1 ? '' : 's'}`;

/** Checks a CSV against the server first, then imports it. */
export function ImportRoutes({ onClose }: { onClose: () => void }) {
  const toast = useToast();
  const [csv, setCsv] = useState<string | null>(null);
  const [replace, setReplace] = useState(false);
  const [publish, setPublish] = useState(false);
  const [report, setReport] = useState<ImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const check = async (read: () => Promise<string>, withReplace: boolean) => {
    setBusy(true);
    setError(null);
    setReport(null);
    try {
      const text = await read();
      setCsv(text);
      setReport(
        await api<ImportReport>('POST', '/staff/routes/import', { csv: text, replace: withReplace, check: true })
      );
    } catch (e) {
      setCsv(null);
      setError(errorText(e));
    } finally {
      setBusy(false);
    }
  };
  const save = useSave(
    () => api<ImportReport>('POST', '/staff/routes/import', { csv, replace, publish }),
    (done) => {
      toast(`${count(done.added.length + done.replaced.length)} imported${publish ? ' and published' : ' as drafts'}`);
      onClose();
    }
  );
  const total = report ? report.added.length + report.replaced.length : 0;

  return (
    <Dialog title="Import routes" onClose={onClose}>
      <div className="space-y-4">
        <Field label="CSV file" hint="One row per checkpoint, in walking order. The first row of a route is its trailhead. An optional internet column takes yes or no.">
          {(p) => (
            <input
              {...p}
              className="field py-2 file:mr-3 file:border-0 file:bg-transparent file:font-medium"
              type="file"
              accept=".csv,text/csv"
              // So choosing the same file again, once fixed, checks it again.
              onClick={(e) => {
                e.currentTarget.value = '';
              }}
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void check(() => file.text(), replace);
              }}
            />
          )}
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button
            small
            disabled={busy}
            onClick={() =>
              void check(async () => {
                const res = await fetch(NEPAL_CSV);
                if (!res.ok) throw new Error('missing');
                return res.text();
              }, replace)
            }
          >
            Use the Nepal trek list
          </Button>
          <a className={buttonClass('ghost', true)} href={NEPAL_CSV} download>
            Download it to edit
          </a>
        </div>

        {csv !== null && (
          <>
            <Checkbox
              label="Replace routes that are already here"
              checked={replace}
              disabled={busy}
              onChange={(e) => {
                setReplace(e.target.checked);
                void check(async () => csv, e.target.checked);
              }}
            />
            <Checkbox
              label="Publish now, so hikers can choose them"
              checked={publish}
              onChange={(e) => setPublish(e.target.checked)}
            />
          </>
        )}

        <div role="status">
          {busy && <p className="text-muted">Checking the file…</p>}
          {report && report.problems.length > 0 && (
            <>
              <p className="font-medium text-sos">
                Fix {report.problems.length === 1 ? 'this line' : `these ${report.problems.length} lines`} and choose the file again.
              </p>
              <ul className="mt-2 max-h-48 space-y-1 overflow-y-auto">
                {report.problems.map((p, i) => (
                  <li key={i}>
                    Line {p.line}: {p.message}
                  </li>
                ))}
              </ul>
            </>
          )}
          {report && report.problems.length === 0 && (
            <ul className="max-h-48 space-y-1 overflow-y-auto">
              {report.added.map((name) => (
                <li key={`a-${name}`}>
                  {name} <span className="text-muted">will be added</span>
                </li>
              ))}
              {report.replaced.map((name) => (
                <li key={`r-${name}`}>
                  {name} <span className="text-muted">will be replaced. Reprint its signs.</span>
                </li>
              ))}
              {report.skipped.map((s) => (
                <li key={`s-${s.name}`} className="text-muted">
                  {s.name}: skipped, {s.reason}
                </li>
              ))}
            </ul>
          )}
        </div>
        {(error ?? save.error) && (
          <p role="alert" className="text-sos">
            {error ?? errorText(save.error)}
          </p>
        )}
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="primary" disabled={busy || total === 0} busy={save.isPending} onClick={() => save.mutate(undefined)}>
            {total > 0 ? `Import ${count(total)}` : 'Import'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
