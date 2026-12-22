import { Pencil, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  Button,
  Checkbox,
  ConfirmDialog,
  Dialog,
  Empty,
  Field,
  fieldError,
  FormError,
  ICON,
  IconButton,
  LoadError,
  LoadingRows,
  PageHeader,
  Panel,
  useToast,
} from '../components/ui';
import { api } from '../lib/api';
import { useStaff } from '../lib/auth';
import { useRoutes, useSave, useStations, useTitle } from '../lib/hooks';
import type { Station } from '../lib/types';

export function StationsPage() {
  useTitle('Base stations');
  const isAdmin = useStaff().role === 'admin';
  const toast = useToast();
  const query = useStations();
  const routes = useRoutes().data?.routes ?? [];
  const [form, setForm] = useState<Station | 'new' | null>(null);
  const [removing, setRemoving] = useState<Station | null>(null);
  const remove = useSave((id: string) => api('DELETE', `/staff/stations/${id}`));
  const stations = query.data?.stations ?? [];

  return (
    <>
      <PageHeader title="Base stations" detail="Groups scan the station’s QR to start, and again when they are back.">
        {isAdmin && (
          <Button variant="primary" onClick={() => setForm('new')}>
            New station
          </Button>
        )}
      </PageHeader>
      <Panel>
        {query.isPending ? (
          <LoadingRows rows={2} />
        ) : query.isError ? (
          <LoadError error={query.error} retry={() => void query.refetch()} />
        ) : stations.length === 0 ? (
          <Empty title="No base stations yet">
            Hikers need one to start a trek. Import routes on the Routes page, or add your own.
          </Empty>
        ) : (
          <ul className="divide-y">
            {stations.map((s) => (
              <li key={s.id} className="flex items-start gap-4 px-4 py-4">
                <div className="grid min-w-0 flex-1 gap-x-6 gap-y-1 sm:grid-cols-2">
                  <div>
                    <div className="font-medium">{s.name}</div>
                    <div className="text-muted">
                      {s.manualCode} · {s.elevationM.toLocaleString('en-US')} m
                    </div>
                  </div>
                  <div className="text-muted">
                    {s.region}
                    <br />
                    {s.routeIds.length === 0
                      ? 'No routes start here yet'
                      : routes
                          .filter((r) => s.routeIds.includes(r.id))
                          .map((r) => r.name)
                          .join(', ')}
                  </div>
                </div>
                {isAdmin && (
                  <div className="-mr-2 flex">
                    <IconButton label={`Edit ${s.name}`} onClick={() => setForm(s)}>
                      <Pencil {...ICON} />
                    </IconButton>
                    <IconButton label={`Delete ${s.name}`} onClick={() => setRemoving(s)}>
                      <Trash2 {...ICON} />
                    </IconButton>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
      {form && <StationForm station={form === 'new' ? undefined : form} onClose={() => setForm(null)} />}
      {removing && (
        <ConfirmDialog
          title={`Delete ${removing.name}?`}
          confirmLabel="Delete station"
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await remove.mutateAsync(removing.id);
            toast(`${removing.name} deleted`);
          }}
        >
          Its printed QR stops working, so groups can no longer start or check in here.
        </ConfirmDialog>
      )}
    </>
  );
}

function StationForm({ station, onClose }: { station?: Station; onClose: () => void }) {
  const toast = useToast();
  const routes = useRoutes().data?.routes ?? [];
  const [name, setName] = useState(station?.name ?? '');
  const [region, setRegion] = useState(station?.region ?? '');
  const [manualCode, setManualCode] = useState(station?.manualCode ?? '');
  const [elevationM, setElevationM] = useState(station ? String(station.elevationM) : '');
  const [routeIds, setRouteIds] = useState<readonly string[]>(station?.routeIds ?? []);
  const save = useSave(
    () =>
      api(station ? 'PATCH' : 'POST', `/staff/stations${station ? `/${station.id}` : ''}`, {
        name,
        region,
        manualCode,
        elevationM: Number(elevationM),
        routeIds,
      }),
    () => {
      const reprint =
        station && (station.manualCode !== manualCode.trim().toUpperCase() || station.name !== name.trim());
      toast(reprint ? 'Station saved. Reprint its sign: the text on it changed.' : 'Station saved');
      onClose();
    }
  );
  return (
    <Dialog title={station ? 'Edit station' : 'New station'} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined);
        }}
      >
        <Field label="Name" error={fieldError(save.error, 'name')}>
          {(p) => (
            <input {...p} className="field" required maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          )}
        </Field>
        <Field label="Region" error={fieldError(save.error, 'region')}>
          {(p) => (
            <input {...p} className="field" required maxLength={80} value={region} onChange={(e) => setRegion(e.target.value)} />
          )}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Typed code" hint="Like SYB-01" error={fieldError(save.error, 'manualCode')}>
            {(p) => (
              <input {...p} className="field uppercase" required maxLength={6} value={manualCode} onChange={(e) => setManualCode(e.target.value)} />
            )}
          </Field>
          <Field label="Elevation (m)" error={fieldError(save.error, 'elevationM')}>
            {(p) => (
              <input {...p} className="field" type="number" min="-400" max="8849" required value={elevationM} onChange={(e) => setElevationM(e.target.value)} />
            )}
          </Field>
        </div>
        <fieldset>
          <legend className="mb-1 font-medium">Routes that start here</legend>
          {routes.length === 0 && <p className="text-muted">Create a route first.</p>}
          {routes.map((r) => (
            <Checkbox
              key={r.id}
              label={r.name}
              checked={routeIds.includes(r.id)}
              onChange={(e) =>
                setRouteIds(e.target.checked ? [...routeIds, r.id] : routeIds.filter((id) => id !== r.id))
              }
            />
          ))}
        </fieldset>
        <FormError error={save.error} fields={['name', 'region', 'manualCode', 'elevationM']} />
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={save.isPending}>
            Save station
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
