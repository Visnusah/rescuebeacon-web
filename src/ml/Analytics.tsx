import type { ReactNode } from 'react';
import { Navigate, Route, Routes } from 'react-router';
import { Alerts } from './pages/Alerts';
import { DataPage } from './pages/DataPage';
import { ForecastLab } from './pages/ForecastLab';
import { AnalyticsLayout } from './pages/Layout';
import { Overview } from './pages/Overview';
import { SearchDelivery } from './pages/SearchDelivery';
import { TrekPlanner } from './pages/TrekPlanner';
import { WalkingTimes } from './pages/WalkingTimes';

/** The machine-learning pages. `live` adds the tab that needs the server; `now` goes on top of the overview. */
export function Analytics({ live, now }: { live: boolean; now?: ReactNode }) {
  return (
    <Routes>
      <Route element={<AnalyticsLayout />}>
        <Route index element={<Overview live={live} now={now} />} />
        <Route path="forecast" element={<ForecastLab live={live} />} />
        <Route path="trek" element={<TrekPlanner live={live} />} />
        <Route path="walking-times" element={<WalkingTimes live={live} />} />
        <Route path="alerts" element={<Alerts live={live} />} />
        <Route path="search" element={<SearchDelivery live={live} />} />
        <Route path="data" element={<DataPage live={live} />} />
        <Route path="*" element={<Navigate to="/analytics" replace />} />
      </Route>
    </Routes>
  );
}
