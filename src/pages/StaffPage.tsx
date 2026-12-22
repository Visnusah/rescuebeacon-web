import { useQuery } from '@tanstack/react-query';
import { Pencil, Trash2 } from 'lucide-react';
import { useDeferredValue, useState } from 'react';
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
  Tabs,
  Tag,
  useToast,
} from '../components/ui';
import { api } from '../lib/api';
import { useStaff } from '../lib/auth';
import { clock, ROLE_LABEL } from '../lib/format';
import { useNow, useRoutes, useSave, useTitle } from '../lib/hooks';
import type { Invite, Person, Role } from '../lib/types';

const ROLE_HINT: Record<Role, string> = {
  shop_viewer: 'Sees groups that pass one checkpoint. Logs sightings, contacts and notes.',
  coordinator: 'Sees every group. Can verify, record a search, and close records.',
  admin: 'Everything a coordinator can do, plus routes, signs, stations and people.',
  traveler: 'Uses the mobile app only.',
};

interface Post {
  readonly id: string;
  readonly name: string;
  /** Tells apart the many places called Jagat or High Camp. */
  readonly routes: string;
}

/** Every checkpoint once, even when it is on two routes. */
function useCheckpoints(): Post[] {
  const routes = useRoutes().data?.routes ?? [];
  const posts = new Map<string, { name: string; routes: string[] }>();
  for (const r of routes) {
    for (const c of r.checkpoints) {
      const post = posts.get(c.id) ?? { name: c.name, routes: [] };
      post.routes.push(r.name);
      posts.set(c.id, post);
    }
  }
  return [...posts]
    .map(([id, { name, routes: on }]) => ({
      id,
      name,
      routes: on.length > 2 ? `${on[0]} and ${on.length - 1} more` : on.join(', '),
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

type Tab = 'staff' | 'invites' | 'hikers';

export function StaffPage() {
  useTitle('People');
  const me = useStaff();
  const now = useNow();
  const toast = useToast();
  const checkpoints = useCheckpoints();
  const [tab, setTab] = useState<Tab>('staff');
  const [search, setSearch] = useState('');
  const q = useDeferredValue(search.trim());
  const [inviting, setInviting] = useState(false);
  const [editing, setEditing] = useState<Person | null>(null);
  const [removing, setRemoving] = useState<Person | Invite | null>(null);

  const users = useQuery({
    queryKey: ['users', tab, q],
    queryFn: () =>
      api<{ users: Person[]; total: number }>('GET', `/staff/users?kind=${tab}&q=${encodeURIComponent(q)}`),
    enabled: tab !== 'invites',
    placeholderData: (previous, query) => (query?.queryKey[1] === tab ? previous : undefined),
  });
  const invites = useQuery({
    queryKey: ['invites'],
    queryFn: () => api<{ invites: Invite[] }>('GET', '/staff/invites'),
  });
  const remove = useSave((target: Person | Invite) =>
    api('DELETE', `/staff/${'invitedBy' in target ? 'invites' : 'users'}/${target.id}`)
  );
  const roleLine = (role: Role, checkpointId: string | null) => {
    const post = checkpoints.find((c) => c.id === checkpointId)?.name;
    if (role !== 'shop_viewer') return ROLE_LABEL[role];
    return `${ROLE_LABEL[role]}, ${post ?? 'checkpoint was deleted'}`;
  };
  const query = tab === 'invites' ? invites : users;

  return (
    <>
      <PageHeader title="People" detail="Who can use this console, and what they can do.">
        <Button variant="primary" onClick={() => setInviting(true)}>
          Invite staff
        </Button>
      </PageHeader>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <Tabs<Tab>
          label="People"
          value={tab}
          onChange={setTab}
          options={[
            { id: 'staff', label: 'Staff' },
            { id: 'invites', label: 'Invited', count: invites.data?.invites.length },
            { id: 'hikers', label: 'Hikers' },
          ]}
        />
        {tab !== 'invites' && (
          <input
            type="search"
            className="field w-64"
            placeholder="Name or email"
            aria-label="Search people"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        )}
      </div>
      <Panel>
        {query.isPending ? (
          <LoadingRows rows={3} />
        ) : query.isError ? (
          <LoadError error={query.error} retry={() => void query.refetch()} />
        ) : tab === 'invites' ? (
          invites.data?.invites.length ? (
            <ul className="divide-y">
              {invites.data.invites.map((i) => (
                <PersonRow
                  key={i.id}
                  name={i.fullName}
                  detail={i.email}
                  role={roleLine(i.role, i.checkpointAssigned)}
                  note={`Invited by ${i.invitedBy}, ${clock(i.createdAt, now)}`}
                >
                  <IconButton label={`Withdraw invitation for ${i.fullName}`} onClick={() => setRemoving(i)}>
                    <Trash2 {...ICON} />
                  </IconButton>
                </PersonRow>
              ))}
            </ul>
          ) : (
            <Empty title="No open invitations">People move to Staff after their first sign-in.</Empty>
          )
        ) : users.data?.users.length ? (
          <>
            <ul className="divide-y">
              {users.data.users.map((u) => (
                <PersonRow
                  key={u.id}
                  name={u.fullName}
                  detail={u.email}
                  role={roleLine(u.role, u.checkpointAssigned)}
                  note={u.emailVerified ? undefined : 'Email not confirmed'}
                  suspended={u.suspended}
                >
                  <IconButton label={`Edit ${u.fullName}`} onClick={() => setEditing(u)}>
                    <Pencil {...ICON} />
                  </IconButton>
                  <IconButton
                    label={u.id === me.id ? 'You can’t delete yourself' : `Delete ${u.fullName}`}
                    disabled={u.id === me.id}
                    onClick={() => setRemoving(u)}
                  >
                    <Trash2 {...ICON} />
                  </IconButton>
                </PersonRow>
              ))}
            </ul>
            {users.data.total > users.data.users.length && (
              <p className="border-t px-4 py-3 text-muted">
                Showing {users.data.users.length} of {users.data.total}. Search to find someone.
              </p>
            )}
          </>
        ) : (
          <Empty title="Nobody matches" />
        )}
      </Panel>

      {inviting && <InviteForm checkpoints={checkpoints} onClose={() => setInviting(false)} />}
      {editing && (
        <EditPerson person={editing} isMe={editing.id === me.id} checkpoints={checkpoints} onClose={() => setEditing(null)} />
      )}
      {removing && (
        <ConfirmDialog
          title={
            'invitedBy' in removing
              ? `Withdraw the invitation for ${removing.fullName}?`
              : `Delete ${removing.fullName}?`
          }
          confirmLabel={'invitedBy' in removing ? 'Withdraw invitation' : 'Delete person'}
          onClose={() => setRemoving(null)}
          onConfirm={async () => {
            await remove.mutateAsync(removing);
            toast('invitedBy' in removing ? 'Invitation withdrawn' : `${removing.fullName} deleted`);
          }}
        >
          {'invitedBy' in removing
            ? 'They won’t get access when they sign in.'
            : 'Their RescueBeacon profile, with safety details, is removed for good. Their sign-in itself stays in Firebase. To only block the console, suspend them instead.'}
        </ConfirmDialog>
      )}
    </>
  );
}

function PersonRow({
  name,
  detail,
  role,
  note,
  suspended,
  children,
}: {
  name: string;
  detail: string;
  role: string;
  note?: string;
  suspended?: boolean;
  children: React.ReactNode;
}) {
  return (
    <li className="flex items-center gap-4 px-4 py-3">
      <div className="grid min-w-0 flex-1 gap-x-6 gap-y-1 sm:grid-cols-2">
        <div className="min-w-0">
          <div className="flex items-center gap-2 font-medium">
            {name} {suspended && <Tag>Suspended</Tag>}
          </div>
          <div className="truncate text-muted">{detail}</div>
        </div>
        <div>
          {role}
          {note && <div className="text-muted">{note}</div>}
        </div>
      </div>
      <div className="-mr-2 flex">{children}</div>
    </li>
  );
}

function RoleFields({
  role,
  setRole,
  checkpointId,
  setCheckpointId,
  checkpoints,
  roles,
  disabled,
  error,
}: {
  role: Role;
  setRole: (role: Role) => void;
  checkpointId: string;
  setCheckpointId: (id: string) => void;
  checkpoints: readonly Post[];
  roles: readonly Role[];
  disabled?: boolean;
  error: unknown;
}) {
  return (
    <>
      <Field
        label="Role"
        hint={disabled ? 'You can’t change your own role. Ask another admin.' : ROLE_HINT[role]}
        error={fieldError(error, 'role')}
      >
        {(p) => (
          <select {...p} className="field" value={role} disabled={disabled} onChange={(e) => setRole(e.target.value as Role)}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        )}
      </Field>
      {role === 'shop_viewer' && (
        <Field
          label="Checkpoint"
          hint={checkpoints.length === 0 ? 'Add a route with checkpoints first.' : undefined}
          error={fieldError(error, 'checkpointAssigned')}
        >
          {(p) => (
            <select {...p} className="field" required value={checkpointId} onChange={(e) => setCheckpointId(e.target.value)}>
              <option value="">Choose a checkpoint</option>
              {checkpoints.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.routes})
                </option>
              ))}
            </select>
          )}
        </Field>
      )}
    </>
  );
}

function InviteForm({ checkpoints, onClose }: { checkpoints: readonly Post[]; onClose: () => void }) {
  const toast = useToast();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('shop_viewer');
  const [checkpointId, setCheckpointId] = useState('');
  const save = useSave(
    () => api('POST', '/staff/invites', { fullName, email, role, checkpointAssigned: checkpointId || null }),
    () => {
      toast(`Saved. Tell ${fullName.trim()} to open this console and choose “I was invited”.`);
      onClose();
    }
  );
  return (
    <Dialog title="Invite staff" onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined);
        }}
      >
        <Field label="Full name" error={fieldError(save.error, 'fullName')}>
          {(p) => (
            <input {...p} className="field" required maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} />
          )}
        </Field>
        <Field
          label="Email"
          hint="No email is sent. Tell them yourself; access starts once they confirm this address."
          error={fieldError(save.error, 'email')}
        >
          {(p) => (
            <input {...p} className="field" type="email" required maxLength={120} value={email} onChange={(e) => setEmail(e.target.value)} />
          )}
        </Field>
        <RoleFields
          role={role}
          setRole={setRole}
          checkpointId={checkpointId}
          setCheckpointId={setCheckpointId}
          checkpoints={checkpoints}
          roles={['shop_viewer', 'coordinator', 'admin']}
          error={save.error}
        />
        <FormError error={save.error} fields={['fullName', 'email', 'role', 'checkpointAssigned']} />
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={save.isPending}>
            Save invitation
          </Button>
        </div>
      </form>
    </Dialog>
  );
}

function EditPerson({
  person,
  isMe,
  checkpoints,
  onClose,
}: {
  person: Person;
  isMe: boolean;
  checkpoints: readonly Post[];
  onClose: () => void;
}) {
  const toast = useToast();
  const [fullName, setFullName] = useState(person.fullName);
  const [role, setRole] = useState<Role>(person.role);
  const [checkpointId, setCheckpointId] = useState(person.checkpointAssigned ?? '');
  const [suspended, setSuspended] = useState(person.suspended);
  const save = useSave(
    () =>
      api('PATCH', `/staff/users/${person.id}`, {
        fullName,
        role,
        suspended,
        checkpointAssigned: checkpointId || null,
      }),
    () => {
      toast(`${fullName.trim()} saved`);
      onClose();
    }
  );
  return (
    <Dialog title={`Edit ${person.fullName}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate(undefined);
        }}
      >
        <Field label="Full name" error={fieldError(save.error, 'fullName')}>
          {(p) => (
            <input {...p} className="field" required maxLength={80} value={fullName} onChange={(e) => setFullName(e.target.value)} />
          )}
        </Field>
        <RoleFields
          role={role}
          setRole={setRole}
          checkpointId={checkpointId}
          setCheckpointId={setCheckpointId}
          checkpoints={checkpoints}
          roles={['shop_viewer', 'coordinator', 'admin', 'traveler']}
          disabled={isMe}
          error={save.error}
        />
        {!isMe && role !== 'traveler' && (
          <Checkbox
            label="Suspend console access"
            checked={suspended}
            onChange={(e) => setSuspended(e.target.checked)}
          />
        )}
        <FormError error={save.error} fields={['fullName', 'role', 'checkpointAssigned']} />
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" busy={save.isPending}>
            Save person
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
