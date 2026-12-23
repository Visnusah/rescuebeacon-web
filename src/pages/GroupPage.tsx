import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { LogDialog } from '../components/LogDialog';
import { TrailLine } from '../components/TrailLine';
import { TrailMap } from '../components/TrailMap';
import {
  Button,
  Empty,
  ICON,
  LoadError,
  LoadingRows,
  PageHeader,
  Panel,
  StatusBadge,
} from '../components/ui';
import { api } from '../lib/api';
import { useStaff } from '../lib/auth';
import { ago, clock, EXPERIENCE_LABEL, hikers, LOG_LABEL, nextLine } from '../lib/format';
import { useNow, useTitle } from '../lib/hooks';
import type { Contact, GroupDetail, Live, LogEntry, LogKind } from '../lib/types';

export function GroupPage() {
  const { trekId = '' } = useParams();
  const staff = useStaff();
  const now = useNow();
  const [dialog, setDialog] = useState<LogKind | null>(null);
  const query = useQuery({
    queryKey: ['group', trekId],
    queryFn: () => api<GroupDetail>('GET', `/staff/groups/${encodeURIComponent(trekId)}`),
    refetchInterval: 30_000,
  });
  useTitle(query.data?.group.leaderName ?? 'Group');

  const back = (
    <Link to="/groups" className="mb-4 inline-flex items-center gap-2 text-muted hover:text-text">
      <ArrowLeft {...ICON} />
      Groups
    </Link>
  );
  if (!query.data) {
    return (
      <>
        {back}
        <Panel>
          {query.isError ? (
            <LoadError error={query.error} retry={() => void query.refetch()} />
          ) : (
            <LoadingRows />
          )}
        </Panel>
      </>
    );
  }

  const { group, contact, contactHidden, log } = query.data;
  const { live } = group;
  const isActive = group.status === 'active';
  const mayDecide = staff.role !== 'shop_viewer';

  return (
    <>
      {back}
      <PageHeader
        title={group.leaderName}
        detail={
          <>
            {group.groupCode} · {hikers(group.hikerCount)} ·{' '}
            <Link to={`/routes/${group.routeId}`} className="hover:text-text hover:underline">
              {group.routeName}
            </Link>
          </>
        }
      >
        {isActive && (
          <>
            {mayDecide && (
              <>
                <Button onClick={() => setDialog('verified_safe')}>Verified safe</Button>
                <Button onClick={() => setDialog('search_dispatched')}>Search is out</Button>
              </>
            )}
            <Button variant="primary" onClick={() => setDialog('sighting')}>
              Log sighting
            </Button>
          </>
        )}
        {!isActive && group.closedByStaff && mayDecide && (
          <Button onClick={() => setDialog('reopened')}>Reopen record</Button>
        )}
      </PageHeader>

      {query.isError && (
        <p role="alert" className="mb-4 text-sos">
          Not updating. This is the data from{' '}
          {clock(new Date(query.dataUpdatedAt).toISOString(), now)}.
        </p>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="min-w-0 space-y-6">
          <Panel className="p-4">
            {isActive ? (
              <div className="mb-6 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
                <div className="text-base">
                  <StatusBadge live={live} />
                  {live && <span className="ml-3 text-muted">{nextLine(live, now)}</span>}
                </div>
                {live && (
                  <span className="text-muted">
                    Last seen {ago(live.lastSeen.at, now)}
                    {live.batteryPct !== null && `, battery ${live.batteryPct}%`}
                  </span>
                )}
              </div>
            ) : (
              <p className="mb-6">
                {group.closedByStaff
                  ? `Closed by ${group.closedByStaff.byName}: ${group.closedByStaff.reason}`
                  : `Checked in at base ${clock(group.completedAt, now)}`}
              </p>
            )}
            {live && <TrailLine live={live} />}
            {(group.handling || group.sighting) && (
              <dl className="mt-6 grid gap-x-6 gap-y-3 border-t pt-4 sm:grid-cols-2">
                {group.handling && (
                  <Fact label={LOG_LABEL[group.handling.kind]}>
                    {group.handling.byName}, {ago(group.handling.at, now)}
                  </Fact>
                )}
                {group.sighting && (
                  <Fact label={`Seen at ${group.sighting.checkpointName}`}>
                    {group.sighting.headcount} of {group.hikerCount}, {ago(group.sighting.at, now)}, by{' '}
                    {group.sighting.byName}
                  </Fact>
                )}
              </dl>
            )}
          </Panel>

          {live && (
            <Panel
              className="overflow-hidden"
              title={isActive && live.search ? 'Search area' : 'Trail'}
            >
              <TrailMap
                points={live.stops.map((s) => ({
                  id: s.id,
                  name: s.name,
                  lat: s.lat,
                  lng: s.lng,
                  solid: s.checkedInAt !== null,
                }))}
                area={isActive ? live.search?.polygon : null}
              />
              {isActive && live.search && (
                <p className="border-t px-4 py-3 text-muted">
                  {live.search.toName
                    ? `Most likely ${live.search.nearKm}–${live.search.farKm} km past ${live.search.fromName}, towards ${live.search.toName}. `
                    : `Around ${live.search.fromName}. `}
                  Estimated from the last check-in and planned pace, in a straight line between
                  checkpoints. The real path is longer.
                </p>
              )}
            </Panel>
          )}

          {live && <CheckIns live={live} now={now} />}
        </div>

        <div className="space-y-6">
          <ContactPanel contact={contact} hidden={contactHidden} />
          <Panel title={`Hikers (${group.hikerCount})`}>
            <ul className="divide-y">
              {group.members.map((m, i) => (
                <li key={i} className="flex justify-between gap-3 px-4 py-2.5">
                  <span>{m.name}</span>
                  <span className="text-muted">
                    {m.role === 'leader' ? 'Leader' : m.hasApp ? 'Has the app' : 'No app'}
                  </span>
                </li>
              ))}
            </ul>
          </Panel>
          <LogPanel
            log={log}
            now={now}
            actions={
              <>
                {isActive && (
                  <Button small onClick={() => setDialog('contacted')}>
                    Log contact
                  </Button>
                )}
                <Button small onClick={() => setDialog('note')}>
                  Add note
                </Button>
              </>
            }
          />
          {isActive && mayDecide && (
            <Button className="w-full" onClick={() => setDialog('closed')}>
              Close record
            </Button>
          )}
        </div>
      </div>
      {dialog && <LogDialog kind={dialog} group={group} onClose={() => setDialog(null)} />}
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[13px] text-muted">{label}</dt>
      <dd className="break-words">{children}</dd>
    </div>
  );
}

const tel = (phone: string) => `tel:${phone.replace(/[^\d+]/g, '')}`;

function ContactPanel({ contact, hidden }: { contact: Contact | null; hidden: boolean }) {
  return (
    <Panel title="Emergency contact">
      {contact ? (
        <dl className="space-y-3 p-4">
          {contact.emergencyContact && (
            <Fact label={contact.emergencyContact.nameAndRelation}>
              <a className="text-accent hover:underline" href={tel(contact.emergencyContact.phone)}>
                {contact.emergencyContact.phone}
              </a>
              {contact.emergencyContact.email && <div>{contact.emergencyContact.email}</div>}
            </Fact>
          )}
          <Fact label="Leader’s phone">
            {contact.phone ? (
              <a className="text-accent hover:underline" href={tel(contact.phone)}>
                {contact.phone}
              </a>
            ) : (
              'Not given'
            )}
          </Fact>
          <Fact label="Medical notes">{contact.medicalNotes ?? 'None given'}</Fact>
          <Fact label="Blood type">{contact.bloodType ?? 'Not given'}</Fact>
          <Fact label="Altitude experience">
            {EXPERIENCE_LABEL[contact.altitudeExperience] ?? contact.altitudeExperience}
          </Fact>
        </dl>
      ) : (
        <p className="p-4 text-muted">
          {hidden
            ? 'Shown to ward officers only while the group is being verified or has sent an SOS.'
            : 'The leader has not added a safety profile.'}
        </p>
      )}
    </Panel>
  );
}

function CheckIns({ live, now }: { live: Live; now: number }) {
  const name = (id: string) => live.stops.find((s) => s.id === id)?.name ?? 'Unknown checkpoint';
  return (
    <Panel title="Check-ins">
      {live.checkIns.length === 0 ? (
        <Empty title="No check-ins yet">Left base {ago(live.lastSeen.at, now)}.</Empty>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead className="text-[13px] text-muted">
              <tr className="border-b">
                <th className="px-4 py-2 font-medium">Checkpoint</th>
                <th className="px-4 py-2 font-medium">Time</th>
                <th className="px-4 py-2 font-medium">Headcount</th>
                <th className="px-4 py-2 font-medium">Battery</th>
                <th className="px-4 py-2 font-medium">Then</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {[...live.checkIns].reverse().map((c) => (
                <tr key={`${c.checkpointId}${c.at}`}>
                  <td className="px-4 py-2.5">{name(c.checkpointId)}</td>
                  <td className="px-4 py-2.5 whitespace-nowrap">{clock(c.at, now)}</td>
                  <td className="px-4 py-2.5">
                    {c.membersPresent} of {c.membersDeclared}
                    {c.membersPresent < c.membersDeclared && ', not everyone'}
                  </td>
                  <td className="px-4 py-2.5">{c.batteryPct === null ? 'Not shared' : `${c.batteryPct}%`}</td>
                  <td className="px-4 py-2.5">
                    {c.direction === 'turn_back'
                      ? 'Turned back'
                      : c.direction === 'split'
                        ? 'Group split'
                        : 'Went on'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {live.splits.map((s) => (
        <p key={s.at} className="border-t px-4 py-3">
          {s.names.join(', ')} turned back at {name(s.atCheckpointId)}, {clock(s.at, now)}. They may
          have no phone with the app.
        </p>
      ))}
    </Panel>
  );
}

function LogPanel({ log, now, actions }: { log: readonly LogEntry[]; now: number; actions: ReactNode }) {
  return (
    <Panel title="Log" action={<div className="flex gap-2">{actions}</div>}>
      {log.length === 0 ? (
        <p className="p-4 text-muted">Nothing logged yet.</p>
      ) : (
        <ol className="divide-y">
          {log.map((l) => (
            <li key={l.id} className="px-4 py-3">
              <div className="font-medium">
                {LOG_LABEL[l.kind]}
                {l.kind === 'sighting' && ` at ${l.checkpointName}, ${hikers(l.headcount ?? 0)}`}
              </div>
              {l.text && <p className="break-words whitespace-pre-line">{l.text}</p>}
              <div className="text-[13px] text-muted">
                {l.byName}, {clock(l.at, now)}
              </div>
            </li>
          ))}
        </ol>
      )}
    </Panel>
  );
}
