import { useState } from 'react';
import { api } from '../lib/api';
import { DIFFICULTY_LABEL } from '../lib/format';
import { useSave } from '../lib/hooks';
import type { Difficulty, TrailRoute } from '../lib/types';
import { Button, Dialog, Field, fieldError, FormError, useToast } from './ui';

/** Creates a route, or edits the given one. */
export function RouteForm({
  route,
  onClose,
  onSaved,
}: {
  route?: TrailRoute;
  onClose: () => void;
  onSaved?: (route: TrailRoute) => void;
}) {
  const toast = useToast();
  const [name, setName] = useState(route?.name ?? '');
  const [region, setRegion] = useState(route?.region ?? '');
  const [difficulty, setDifficulty] = useState<Difficulty>(route?.difficulty ?? 'moderate');
  const [km, setKm] = useState(route ? String(route.totalDistanceKm) : '');
  const save = useSave(
    () =>
      api<{ route: TrailRoute }>(route ? 'PATCH' : 'POST', `/staff/routes${route ? `/${route.id}` : ''}`, {
        name,
        region,
        difficulty,
        totalDistanceKm: Number(km),
      }),
    (saved) => {
      toast(route ? 'Route saved' : `${saved.route.name} created as a draft`);
      onClose();
      onSaved?.(saved.route);
    }
  );
  return (
    <Dialog title={route ? 'Edit route' : 'New route'} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined);
        }}
      >
        <Field label="Name" error={fieldError(save.error, 'name')}>
          {(p) => (
            <input {...p} className="field" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
          )}
        </Field>
        <Field label="Region" hint="District and park, as hikers know it." error={fieldError(save.error, 'region')}>
          {(p) => (
            <input {...p} className="field" required maxLength={80} value={region} onChange={(e) => setRegion(e.target.value)} />
          )}
        </Field>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Difficulty">
            {(p) => (
              <select {...p} className="field" value={difficulty} onChange={(e) => setDifficulty(e.target.value as Difficulty)}>
                {Object.entries(DIFFICULTY_LABEL).map(([id, label]) => (
                  <option key={id} value={id}>
                    {label}
                  </option>
                ))}
              </select>
            )}
          </Field>
          <Field label="Distance (km)" error={fieldError(save.error, 'totalDistanceKm')}>
            {(p) => (
              <input {...p} className="field" type="number" step="0.1" min="0.1" max="1000" required value={km} onChange={(e) => setKm(e.target.value)} />
            )}
          </Field>
        </div>
        <FormError error={save.error} fields={['name', 'region', 'totalDistanceKm']} />
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={save.isPending}>
            {route ? 'Save route' : 'Create route'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
