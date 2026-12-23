import { ArrowRight, TriangleAlert } from 'lucide-react';
import { Suspense, useMemo } from 'react';
import { Link } from 'react-router';
import { useStaff } from '../lib/auth';
import type { TrailRoute } from '../lib/types';
import { SectionTitle } from '../ml/charts';
import { useNepalRoutes } from '../ml/data';
import { Itinerary, NightsChart } from '../ml/Nights';
import { planTrek } from '../ml/trek';
import { buttonClass, ICON } from './ui';

/** Longer than this and a day has probably lost an overnight stop. */
const LONG_DAY_MIN = 12 * 60;

/** A route split at its overnight stops, with each night against the altitude guideline. */
export function RouteDays({ route }: { route: TrailRoute }) {
  const seesAnalytics = useStaff().role !== 'shop_viewer';
  const { checkpoints, legs } = route;
  const days = useMemo(
    () =>
      legs?.length === checkpoints.length - 1
        ? planTrek({
            stops: checkpoints.map((c) => ({ name: c.name, m: c.elevationM, sleep: c.isOvernightStop })),
            km: legs.map((l) => l.km),
            startHour: 7.5,
            time: (_, i) => ({ early: legs[i]!.fromMin, likely: (legs[i]!.fromMin + legs[i]!.toMin) / 2, late: legs[i]!.toMin }),
          })
        : [],
    [checkpoints, legs]
  );
  if (days.length < 2) return null;
  const long = days.find((d) => d.likely > LONG_DAY_MIN && d.legs.length > 1);
  const compares = days.filter((d) => d.sleeps).length > 1;

  return (
    <section className="mt-12">
      <div className="flex flex-wrap items-start justify-between gap-x-6">
        <SectionTitle title="Day by day">
          One day for each stop marked as overnight. Times are the usual range for a small group that sets off in the morning.
        </SectionTitle>
        {seesAnalytics && (
          <Suspense fallback={null}>
            <PlannerLink routeId={route.id} />
          </Suspense>
        )}
      </div>
      {long && (
        <p className="mb-4 flex items-start gap-2 rounded-lg bg-caution-soft px-3 py-2 text-caution">
          <TriangleAlert {...ICON} className="mt-0.5 shrink-0" />
          Day {long.day} is too long for one walk. If groups sleep in {long.legs.slice(0, -1).map((l) => l.to).join(' or ')}, mark it as an overnight stop.
        </p>
      )}
      <div className={`grid items-start gap-6 ${compares ? 'lg:grid-cols-2' : ''}`}>
        <Itinerary days={days} />
        {compares && (
          <div className="lg:sticky lg:top-8">
            <NightsChart days={days} />
          </div>
        )}
      </div>
    </section>
  );
}

function PlannerLink({ routeId }: { routeId: string }) {
  if (!useNepalRoutes().some((r) => r.id === routeId)) return null;
  return (
    <Link to={`/analytics/trek?route=${routeId}`} className={`${buttonClass()} mb-5`}>
      Try rest days and group sizes
      <ArrowRight {...ICON} />
    </Link>
  );
}
