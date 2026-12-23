import { useQuery } from '@tanstack/react-query';
import { ArrowLeft } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { ArrivalWindow } from '../components/ArrivalWindow';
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
import { advice, causeList, explain } from '../lib/explain';
import { ago, ALERT_LABEL, clock, duration, EXPERIENCE_LABEL, hikers, LOG_LABEL, nextLine, nextPlace } from '../lib/format';
import { useNow, useTitle } from '../lib/hooks';
import type { Causes, Contact, GroupAlert, GroupDetail, Live, LogEntry, LogKind, SearchArea } from '../lib/types';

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

  const { group, contact, contactHidden, log, alerts } = query.data;
  const { live } = group;
  const isActive = group.status === 'active';
  const next = isActive && live ? advice(live, now) : null;
  const search = isActive ? live?.search : null;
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
            {next && (
              <div className="mt-6 flex flex-wrap items-start justify-between gap-x-8 gap-y-3 border-t pt-4">
                <div className="max-w-[62ch] min-w-0 flex-1 basis-80">
                  <h2 className="font-semibold">{next.title}</h2>
                  <p className="mt-1 text-muted">{next.body}</p>
                </div>
                <Button small onClick={() => setDialog('contacted')}>
                  Log contact
                </Button>
              </div>
            )}
          </Panel>

          {isActive && live && <Reasons live={live} now={now} />}

          {live && (
            <Panel className="overflow-hidden" title={search ? 'Search area' : 'Trail'}>
              <TrailMap
                points={live.stops.map((s) => ({
                  id: s.id,
                  name: s.name,
                  lat: s.lat,
                  lng: s.lng,
                  solid: s.checkedInAt !== null,
                }))}
                area={search?.polygon}
                first={search?.first?.polygon}
              />
              {search && <SearchNote search={search} />}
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
          {alerts.length > 0 && <Alerts alerts={alerts} now={now} />}
          <LogPanel
            log={log}
            now={now}
            actions={
              <>
                {isActive && !next && (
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

/** The facts behind the status, with the forecast they are judged against. */
function Reasons({ live, now }: { live: Live; now: number }) {
  const from = live.stops.find((s) => s.id === live.lastSeen.stopId)?.name ?? 'base';
  const facts = explain(live, now);
  return (
    <Panel title={live.level === 'green' ? `Arrival at ${nextPlace(live)}` : 'Why this status'}>
      <div className="space-y-6 p-4">
        {live.forecast && <ArrivalWindow forecast={live.forecast} level={live.level} from={from} now={now} />}
        <div className={live.causes ? 'grid gap-x-10 gap-y-6 md:grid-cols-[1.2fr_1fr]' : undefined}>
          <ul className="max-w-[68ch] space-y-2">
            {facts.map((fact) => (
              <li key={fact}>{fact}</li>
            ))}
          </ul>
          {live.causes && <CauseBars causes={live.causes} />}
        </div>
      </div>
    </Panel>
  );
}

function CauseBars({ causes }: { causes: Causes }) {
  return (
    <div>
      <h3 className="font-medium">What the silence could mean</h3>
      <dl className="mt-2 space-y-2">
        {causeList(causes).map((c) => (
          <div key={c.key}>
            <div className="flex justify-between gap-4">
              <dt className="text-muted">{c.label}</dt>
              <dd className="font-medium">{c.pct < 1 ? 'Under 1%' : `${c.pct}%`}</dd>
            </div>
            <div className="mt-1 h-1 rounded-r-sm bg-raised" aria-hidden>
              <div className="h-1 rounded-r-sm bg-muted" style={{ width: `${c.pct}%` }} />
            </div>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-[13px] text-muted">
        Estimated from simulated groups, not from real rescues.
      </p>
    </div>
  );
}

function SearchNote({ search: s }: { search: SearchArea }) {
  return (
    <div className="space-y-1 border-t px-4 py-3 text-muted">
      {!s.toName ? (
        <p>Around {s.fromName}.</p>
      ) : s.first ? (
        <p>
          <span className="font-medium text-text">
            Solid outline, search first: {s.first.nearKm} to {s.first.farKm} km past {s.fromName}.
          </span>{' '}
          Dashed outline: {s.nearKm} to {s.farKm} km, towards {s.toName}. In simulated searches the
          dashed area held the group about 9 times in 10.
        </p>
      ) : (
        <p>
          Most likely {s.nearKm} to {s.farKm} km past {s.fromName}, towards {s.toName}.
        </p>
      )}
      <p>Distances follow the trail. The map draws straight lines between checkpoints.</p>
    </div>
  );
}

function Alerts({ alerts, now }: { alerts: readonly GroupAlert[]; now: number }) {
  return (
    <Panel title="Alerts">
      <ol className="divide-y">
        {alerts.map((a) => (
          <li key={a.id} className="px-4 py-3">
            <div className="font-medium">{ALERT_LABEL[a.step]}</div>
            <div>{a.legName}</div>
            <div className="text-[13px] text-muted">
              {clock(a.at, now)}
              {a.lateMin > 0 && `, ${duration(a.lateMin)} late`}
              {a.arrivedAt && `. Arrived ${clock(a.arrivedAt, now)}`}
            </div>
          </li>
        ))}
      </ol>
    </Panel>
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
              <a className="link" href={tel(contact.emergencyContact.phone)}>
                {contact.emergencyContact.phone}
              </a>
              {contact.emergencyContact.email && <div>{contact.emergencyContact.email}</div>}
            </Fact>
          )}
          <Fact label="Leader’s phone">
            {contact.phone ? (
              <a className="link" href={tel(contact.phone)}>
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
