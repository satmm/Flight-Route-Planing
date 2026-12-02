import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from '../components/feedback/ErrorBoundary';
import { PageLoader } from '../components/feedback/PageLoader';
import { AppShell } from '../components/layout/AppShell';
import { AppProviders } from './providers';

// Route-level code splitting: the map bundle only loads on the flight page.
const RouteSearchPage = lazy(() => import('../features/route-search/RouteSearchPage'));
const FlightDetailPage = lazy(() => import('../features/flight-detail/FlightDetailPage'));

export function App() {
  return (
    <AppProviders>
      <AppShell>
        <ErrorBoundary scope="app">
          <Suspense fallback={<PageLoader label="Preparing flight deck" />}>
            <Routes>
              <Route path="/" element={<RouteSearchPage />} />
              <Route path="/flight/:id" element={<FlightDetailPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </ErrorBoundary>
      </AppShell>
    </AppProviders>
  );
}
