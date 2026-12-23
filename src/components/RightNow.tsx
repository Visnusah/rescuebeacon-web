import { useQuery } from '@tanstack/react-query';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router';
import { api } from '../lib/api';
import { LEVEL_BG, LEVEL_LABEL } from '../lib/format';
import type { GroupsResponse, Level } from '../lib/types';
import { ICON } from './ui';

const ORDER: readonly Level[] = ['red', 'orange', 'yellow', 'green'];

/** The groups on the trail this minute, so the analytics page never hides an emergency. */
export function RightNow() {
  const { data } = useQuery({
    queryKey: ['groups', 'active'],
    queryFn: () => api<GroupsResponse>('GET', '/staff/groups'),
    refetchInterval: 30_000,
  });
  if (!data) return null;
  const count = (level: Level) => data.groups.filter((g) => g.live?.level === level).length;
  return (
    <section className="flex flex-wrap items-center gap-x-8 gap-y-3 rounded-2xl border bg-panel px-5 py-4 sm:px-6">
      <h2 className="font-medium">On the trail now: {data.groups.length === 1 ? '1 group' : `${data.groups.length} groups`}</h2>
      <ul className="flex flex-wrap gap-x-6 gap-y-1">
        {ORDER.filter((l) => count(l) > 0).map((l) => (
          <li key={l} className="flex items-center gap-2">
            <span className={`size-2 rounded-full ${LEVEL_BG[l]}`} aria-hidden />
            {count(l)} {LEVEL_LABEL[l]}
          </li>
        ))}
      </ul>
      <Link to="/groups" className="ml-auto inline-flex items-center gap-1.5 font-medium text-accent">
        Open groups
        <ArrowRight {...ICON} />
      </Link>
    </section>
  );
}
