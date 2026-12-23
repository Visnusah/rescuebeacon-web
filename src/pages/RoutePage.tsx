import { ArrowDown, ArrowLeft, ArrowUp, Pencil, QrCode, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { RouteDays } from '../components/RouteDays';
import { RouteForm } from '../components/RouteForm';
import { TrailMap, type MapPoint } from '../components/TrailMap';
import {
  Button,
  buttonClass,
  Checkbox,
  ConfirmDialog,
  Empty,
  errorText,
  Field,
  fieldError,
  FormError,
  ICON,
  IconButton,
  LoadError,
  LoadingRows,
  PageHeader,
  Panel,
  Tag,
  useToast,
} from '../components/ui';
import { api } from '../lib/api';
import { useStaff } from '../lib/auth';
import { DIFFICULTY_LABEL, roughRange, signsToReprint } from '../lib/format';
import { useRoutes, useSave, useStations, useTitle } from '../lib/hooks';
import type { Checkpoint, TrailRoute } from '../lib/types';

/** The checkpoint form. Numbers stay text while typing. */
interface Draft {
  readonly id: string | null;
  readonly name: string;
  readonly lat: string;
  readonly lng: string;
  readonly elevationM: string;
  readonly isOvernightStop: boolean;
  readonly hasInternet: boolean | null;
}

const EMPTY: Draft = {
  id: null,
  name: '',
  lat: '',
  lng: '',
  elevationM: '',
  isOvernightStop: false,
  hasInternet: null,
};

const draftFrom = (c: Checkpoint): Omit<Draft, 'id'> => ({
  name: c.name,
  lat: String(c.lat),
  lng: String(c.lng),
  elevationM: String(c.elevationM),
  isOvernightStop: c.isOvernightStop,
  hasInternet: c.hasInternet,
});

export function RoutePage() {
  const { routeId = '' } = useParams();
  const isAdmin = useStaff().role === 'admin';
  const navigate = useNavigate();
  const toast = useToast();
  const query = useRoutes();
  const route = query.data?.routes.find((r) => r.id === routeId);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState(false);
  const [removing, setRemoving] = useState<Checkpoint | 'route' | null>(null);
  const stations = useStations().data?.stations;
  const hasStation = stations?.some((s) => s.routeIds.includes(routeId)) ?? true;
  useTitle(route?.name ?? 'Route');

  const path = `/staff/routes/${routeId}`;
  /** Says which printed signs a change made out of date. */
  const report = (after: TrailRoute, message: string) => {
    const stale = route ? signsToReprint(route, after) : [];
    toast(
      stale.length > 0
        ? `${message}. Reprint the sign${stale.length > 1 ? 's' : ''} for ${stale.map((c) => c.name).join(', ')}: the text on ${stale.length > 1 ? 'them' : 'it'} changed.`
        : message
    );
  };
  const publish = useSave(
    (published: boolean) => api<{ route: TrailRoute }>('PATCH', path, { published }),
    ({ route: r }) => toast(r.published ? 'Route published' : 'Unpublished. New treks can’t choose it.')
  );
  const reorder = useSave(
    (checkpointIds: string[]) => api<{ route: TrailRoute }>('PUT', `${path}/order`, { checkpointIds }),
    ({ route: r }) => report(r, 'Order saved')
  );

  const back = (
    <Link to="/routes" className="mb-4 inline-flex items-center gap-2 text-muted hover:text-text">
      <ArrowLeft {...ICON} />
      Routes
    </Link>
  );
  if (!route) {
    return (
      <>
        {back}
        <Panel>
          {query.isPending ? (
            <LoadingRows />
          ) : query.isError ? (
            <LoadError error={query.error} retry={() => void query.refetch()} />
          ) : (
            <Empty title="This route doesn’t exist">It may have been deleted.</Empty>
          )}
        </Panel>
      </>
    );
  }

  const cps = route.checkpoints;
  const move = (index: number, by: number) => {
    const ids = cps.map((c) => c.id);
    const [id] = ids.splice(index, 1);
    ids.splice(index + by, 0, id!);
    reorder.mutate(ids);
  };
  const lat = Number(draft?.lat);
  const lng = Number(draft?.lng);
  const draftPoint: MapPoint | null =
    draft?.lat && draft.lng && Math.abs(lat) <= 90 && Math.abs(lng) <= 180
      ? { id: 'draft', name: draft.name || 'New checkpoint', lat, lng, selected: true }
      : null;
  const points: MapPoint[] = cps.map((c) => (draftPoint && c.id === draft?.id ? { ...draftPoint, id: c.id } : c));
  if (draftPoint && !draft?.id) points.push(draftPoint);

  return (
    <>
      {back}
      <PageHeader
        title={
          <span className="flex flex-wrap items-center gap-3">
            {route.name} <Tag>{route.published ? 'Published' : 'Draft'}</Tag>
          </span>
        }
        detail={`${route.region} · ${route.totalDistanceKm} km · ${DIFFICULTY_LABEL[route.difficulty]}`}
      >
        <Link to={`/signs?route=${route.id}`} className={buttonClass()}>
          <QrCode {...ICON} />
          QR signs
        </Link>
        {isAdmin && (
          <>
            <Button onClick={() => setEditing(true)}>Edit</Button>
            <Button onClick={() => setRemoving('route')}>Delete</Button>
            <Button
              variant={route.published ? 'secondary' : 'primary'}
              busy={publish.isPending}
              onClick={() => publish.mutate(!route.published)}
            >
              {route.published ? 'Unpublish' : 'Publish'}
            </Button>
          </>
        )}
      </PageHeader>
      {!hasStation && (
        <p className="mb-4 text-muted">
          No base station starts this route, so hikers can’t choose it in the app yet.{' '}
          {isAdmin && (
            <Link to="/stations" className="link text-text">
              Link one
            </Link>
          )}
        </p>
      )}
      {(publish.error ?? reorder.error) && (
        <p role="alert" className="mb-4 text-sos">
          {errorText(publish.error ?? reorder.error)}
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)]">
        {draft ? (
          <CheckpointForm
            key={draft.id ?? 'new'}
            path={path}
            draft={draft}
            setDraft={setDraft}
            onSaved={(after) => {
              const added = after.checkpoints.length > 1 ? 'Checkpoint added. Its QR sign is ready' : 'Trailhead added';
              report(after, draft.id ? 'Checkpoint saved' : added);
              setDraft(null);
            }}
          />
        ) : (
          <Panel
            title="Checkpoints"
            action={
              isAdmin && (
                <Button small onClick={() => {
                    publish.reset();
                    setDraft(EMPTY);
                  }}>
                  Add checkpoint
                </Button>
              )
            }
          >
            {cps.length === 0 ? (
              <Empty title="No checkpoints yet">
                Start with the trailhead, then add each stop in walking order.
              </Empty>
            ) : (
              <ol className="divide-y">
                {cps.map((c, i) => {
                  const officers = query.data?.officers.filter((o) => o.checkpointId === c.id) ?? [];
                  const leg = i > 0 ? route.legs?.[i - 1] : undefined;
                  return (
                    <li key={c.id} className="flex items-start gap-3 px-4 py-3">
                      <div className="min-w-0 flex-1">
                        <div className="font-medium">{c.name}</div>
                        <div className="text-muted">
                          {i === 0 ? 'Trailhead' : c.manualCode} · {c.elevationM.toLocaleString('en-US')} m
                          {c.isOvernightStop && ' · overnight'}
                          {c.hasInternet !== null && (c.hasInternet ? ' · internet' : ' · no internet')}
                        </div>
                        {leg && (
                          <div className="text-[13px] text-muted">
                            {leg.long ? (
                              <span className="text-text">
                                {leg.km} km from the last stop, too far for one walk. Add a stop between.
                              </span>
                            ) : (
                              `${leg.km} km walk, usually ${roughRange(leg.fromMin, leg.toMin)}`
                            )}
                          </div>
                        )}
                        {officers.length > 0 && (
                          <div className="text-[13px] text-muted">
                            Ward officer: {officers.map((o) => o.name).join(', ')}
                          </div>
                        )}
                      </div>
                      {isAdmin && (
                        <div className="-mr-2 flex">
                          <IconButton label={`Move ${c.name} up`} disabled={i === 0 || reorder.isPending} onClick={() => move(i, -1)}>
                            <ArrowUp {...ICON} />
                          </IconButton>
                          <IconButton
                            label={`Move ${c.name} down`}
                            disabled={i === cps.length - 1 || reorder.isPending}
                            onClick={() => move(i, 1)}
                          >
                            <ArrowDown {...ICON} />
                          </IconButton>
                          <IconButton label={`Edit ${c.name}`} onClick={() => setDraft({ id: c.id, ...draftFrom(c) })}>
                            <Pencil {...ICON} />
                          </IconButton>
                          <IconButton label={`Delete ${c.name}`} onClick={() => setRemoving(c)}>
                            <Trash2 {...ICON} />
                          </IconButton>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ol>
            )}
          </Panel>
        )}
        <Panel className="overflow-hidden lg:sticky lg:top-8">
          <TrailMap
            className="h-[min(620px,70dvh)]"
            points={points}
            onPick={
              draft
                ? (a, b) => setDraft((d) => d && { ...d, lat: a.toFixed(5), lng: b.toFixed(5) })
                : undefined
            }
          />
        </Panel>
      </div>
      {!draft && <RouteDays route={route} />}

      {editing && <RouteForm route={route} onClose={() => setEditing(false)} />}
      {removing === 'route' && (
        <RemoveRoute
          route={route}
          onClose={() => setRemoving(null)}
          onRemoved={() => {
            toast(`${route.name} deleted`);
            void navigate('/routes');
          }}
        />
      )}
      {removing && removing !== 'route' && (
        <RemoveCheckpoint path={path} checkpoint={removing} onClose={() => setRemoving(null)} onRemoved={(r) => report(r, `${removing.name} deleted`)} />
      )}
    </>
  );
}

function RemoveRoute({ route, onClose, onRemoved }: { route: TrailRoute; onClose: () => void; onRemoved: () => void }) {
  const remove = useSave(() => api('DELETE', `/staff/routes/${route.id}`), onRemoved);
  return (
    <ConfirmDialog title={`Delete ${route.name}?`} confirmLabel="Delete route" onClose={onClose} onConfirm={() => remove.mutateAsync(undefined)}>
      The route and its {route.checkpoints.length} checkpoints are removed for good, and their printed
      QR signs stop working. Past treks keep their record.
    </ConfirmDialog>
  );
}

function RemoveCheckpoint({
  path,
  checkpoint,
  onClose,
  onRemoved,
}: {
  path: string;
  checkpoint: Checkpoint;
  onClose: () => void;
  onRemoved: (route: TrailRoute) => void;
}) {
  const remove = useSave(
    () => api<{ route: TrailRoute }>('DELETE', `${path}/checkpoints/${checkpoint.id}`),
    ({ route }) => onRemoved(route)
  );
  return (
    <ConfirmDialog
      title={`Delete ${checkpoint.name}?`}
      confirmLabel="Delete checkpoint"
      onClose={onClose}
      onConfirm={() => remove.mutateAsync(undefined)}
    >
      Its printed QR sign stops working on this route. Take the sign down.
    </ConfirmDialog>
  );
}

function CheckpointForm({
  path,
  draft,
  setDraft,
  onSaved,
}: {
  path: string;
  draft: Draft;
  setDraft: (draft: Draft | null) => void;
  onSaved: (route: TrailRoute) => void;
}) {
  const set = (change: Partial<Draft>) => setDraft({ ...draft, ...change });
  const save = useSave(
    () =>
      api<{ route: TrailRoute }>(
        draft.id ? 'PATCH' : 'POST',
        `${path}/checkpoints${draft.id ? `/${draft.id}` : ''}`,
        {
          name: draft.name,
          lat: Number(draft.lat),
          lng: Number(draft.lng),
          elevationM: Number(draft.elevationM),
          isOvernightStop: draft.isOvernightStop,
          hasInternet: draft.hasInternet,
        }
      ),
    ({ route: after }) => onSaved(after)
  );
  return (
    <Panel title={draft.id ? 'Edit checkpoint' : 'Add checkpoint'}>
      <form
        className="space-y-4 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined);
        }}
      >
        <Field label="Name" error={fieldError(save.error, 'name')}>
          {(p) => (
            <input {...p} className="field" required maxLength={60} value={draft.name} onChange={(e) => set({ name: e.target.value })} />
          )}
        </Field>
        <div>
          <div className="grid grid-cols-2 gap-4">
            <Field label="Latitude" error={fieldError(save.error, 'lat')}>
              {(p) => (
                <input {...p} className="field" type="number" step="any" min="-90" max="90" required value={draft.lat} onChange={(e) => set({ lat: e.target.value })} />
              )}
            </Field>
            <Field label="Longitude" error={fieldError(save.error, 'lng')}>
              {(p) => (
                <input {...p} className="field" type="number" step="any" min="-180" max="180" required value={draft.lng} onChange={(e) => set({ lng: e.target.value })} />
              )}
            </Field>
          </div>
          <p className="text-[13px] text-muted">Or click the spot on the map.</p>
        </div>
        <Field label="Elevation (m)" error={fieldError(save.error, 'elevationM')}>
          {(p) => (
            <input {...p} className="field" type="number" min="-400" max="8849" required value={draft.elevationM} onChange={(e) => set({ elevationM: e.target.value })} />
          )}
        </Field>
        <Field
          label="Internet"
          hint="Where there is none, check-ins arrive late, so the forecast waits longer before raising an alert."
          error={fieldError(save.error, 'hasInternet')}
        >
          {(p) => (
            <select
              {...p}
              className="field"
              value={draft.hasInternet === null ? '' : draft.hasInternet ? 'yes' : 'no'}
              onChange={(e) => set({ hasInternet: e.target.value === '' ? null : e.target.value === 'yes' })}
            >
              <option value="">Not known</option>
              <option value="yes">Phones can get online here</option>
              <option value="no">No internet here</option>
            </select>
          )}
        </Field>
        <Checkbox label="Groups usually stay overnight here" checked={draft.isOvernightStop} onChange={(e) => set({ isOvernightStop: e.target.checked })} />
        <FormError error={save.error} fields={['name', 'lat', 'lng', 'elevationM', 'hasInternet']} />
        <div className="flex justify-end gap-2">
          <Button onClick={() => setDraft(null)}>Cancel</Button>
          <Button type="submit" variant="primary" busy={save.isPending}>
            {draft.id ? 'Save checkpoint' : 'Add checkpoint'}
          </Button>
        </div>
      </form>
    </Panel>
  );
}
