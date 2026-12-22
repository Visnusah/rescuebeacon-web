import { useState } from 'react';
import { api } from '../lib/api';
import { useStaff } from '../lib/auth';
import { useSave } from '../lib/hooks';
import type { Group, LogKind } from '../lib/types';
import { Button, Dialog, Field, fieldError, FormError, useToast } from './ui';

const COPY: Record<LogKind, { title: string; save: string; text: string; hint?: string; done: string }> = {
  sighting: {
    title: 'Log a sighting',
    save: 'Log sighting',
    text: 'Note (optional)',
    hint: 'For example what they looked like, or where they were heading.',
    done: 'Sighting logged',
  },
  contacted: {
    title: 'Log a contact attempt',
    save: 'Log contact',
    text: 'Who did you reach, and what did they say?',
    done: 'Contact attempt logged',
  },
  note: { title: 'Add a note', save: 'Add note', text: 'Note', done: 'Note added' },
  verified_safe: {
    title: 'Mark as verified safe',
    save: 'Mark verified safe',
    text: 'How do you know?',
    hint: 'The status stays as it is until the group checks in. Everyone sees that you verified them.',
    done: 'Marked as verified safe',
  },
  search_dispatched: {
    title: 'Record that a search is out',
    save: 'Record search',
    text: 'Who went, and from where?',
    hint: 'This records the dispatch. It does not alert anyone, so call the search team first.',
    done: 'Search recorded',
  },
  closed: {
    title: 'Close this record',
    save: 'Close record',
    text: 'Why is it closed?',
    hint: 'The group leaves the active list and their phone can no longer update it. You can reopen it.',
    done: 'Record closed',
  },
  reopened: {
    title: 'Reopen this record',
    save: 'Reopen record',
    text: 'Why is it reopened?',
    done: 'Record reopened',
  },
};

export function LogDialog({
  kind,
  group,
  onClose,
}: {
  kind: LogKind;
  group: Group;
  onClose: () => void;
}) {
  const staff = useStaff();
  const toast = useToast();
  const copy = COPY[kind];
  const stops = group.live?.stops ?? [];
  const isWard = staff.role === 'shop_viewer';
  const [text, setText] = useState('');
  const [headcount, setHeadcount] = useState(String(group.hikerCount));
  const [checkpointId, setCheckpointId] = useState(
    (isWard ? staff.checkpointAssigned : group.live?.nextStopId) ?? stops[0]?.id ?? ''
  );
  const save = useSave(
    () =>
      api('POST', `/staff/groups/${group.trekId}/log`, {
        kind,
        text,
        ...(kind === 'sighting' ? { headcount: Number(headcount), checkpointId } : {}),
      }),
    () => {
      toast(`${copy.done} for ${group.leaderName}`);
      onClose();
    }
  );

  return (
    <Dialog title={copy.title} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined);
        }}
      >
        {kind === 'sighting' && (
          <div className="grid grid-cols-[1fr_120px] gap-4">
            <Field label="Seen at" error={fieldError(save.error, 'checkpointId')}>
              {(p) => (
                <select
                  {...p}
                  className="field"
                  value={checkpointId}
                  disabled={isWard}
                  onChange={(e) => setCheckpointId(e.target.value)}
                >
                  {stops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              )}
            </Field>
            <Field label="Hikers seen" hint={`${group.hikerCount} in group`} error={fieldError(save.error, 'headcount')}>
              {(p) => (
                <input
                  {...p}
                  className="field"
                  type="number"
                  min={1}
                  max={99}
                  required
                  value={headcount}
                  onChange={(e) => setHeadcount(e.target.value)}
                />
              )}
            </Field>
          </div>
        )}
        <Field label={copy.text} hint={copy.hint} error={fieldError(save.error, 'text')}>
          {(p) => (
            <textarea
              {...p}
              className="field"
              maxLength={500}
              required={['note', 'closed', 'reopened'].includes(kind)}
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          )}
        </Field>
        <FormError error={save.error} fields={['text', 'headcount', 'checkpointId']} />
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={save.isPending}>
            {copy.save}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
