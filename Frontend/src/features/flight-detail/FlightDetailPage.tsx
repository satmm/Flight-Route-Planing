import { Alert, Box, Button, Skeleton, Stack } from '@mui/material';
import { useRef, useState } from 'react';
import { useParams, useSearchParams, Navigate, Link as RouterLink } from 'react-router-dom';
import { ErrorBoundary } from '../../components/feedback/ErrorBoundary';
import { TOP_BAR_HEIGHT } from '../../components/layout/AppShell';
import { usePreferences } from '../../store/preferences';
import { IntelligencePanel } from './components/IntelligencePanel';
import { OperationsPanel } from './components/OperationsPanel';
import { RouteHeader } from './components/RouteHeader';
import { DEPARTURE_OPTIONS } from './components/DepartureSelect';
import { RouteMap } from './components/RouteMap';
import { RouteTimeline } from './components/RouteTimeline';
import { ScrollCue } from './components/ScrollCue';
import { forecastHighlight } from './forecastHighlight';
import { TrafficPanel } from './components/TrafficPanel';
import { FlightDetailProvider, useFlightDetail } from './FlightDetailContext';

export default function FlightDetailPage() {
  const { id } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const prefs = usePreferences();
  if (!id) return <Navigate to="/" replace />;

  const aircraft = (searchParams.get('aircraft') ?? prefs.aircraft).toUpperCase();
  const requested = Number(searchParams.get('departIn') ?? 0);
  const departIn = (DEPARTURE_OPTIONS as readonly number[]).includes(requested) ? requested : 0;

  // URL is the source of truth so a planned departure can be bookmarked or shared.
  const updateParams = (next: { aircraft?: string; departIn?: number }) => {
    const params = new URLSearchParams(searchParams);
    if (next.aircraft) params.set('aircraft', next.aircraft);
    if (next.departIn !== undefined) {
      if (next.departIn) params.set('departIn', String(next.departIn));
      else params.delete('departIn');
    }
    setSearchParams(params, { replace: true });
  };
  const changeAircraft = (code: string) => {
    prefs.setAircraft(code);
    updateParams({ aircraft: code });
  };

  return (
    <FlightDetailProvider routeId={id} aircraft={aircraft} departIn={departIn}>
      <FlightDetailLayout
        aircraft={aircraft}
        onAircraftChange={changeAircraft}
        departIn={departIn}
        onDepartInChange={(hours) => updateParams({ departIn: hours })}
      />
    </FlightDetailProvider>
  );
}

interface LayoutProps {
  aircraft: string;
  onAircraftChange: (code: string) => void;
  departIn: number;
  onDepartInChange: (hours: number) => void;
}

function FlightDetailLayout({ aircraft, onAircraftChange, departIn, onDepartInChange }: LayoutProps) {
  const detail = useFlightDetail();
  const { intelligence } = detail;
  const intel = intelligence.data;
  const [forecastOpen, setForecastOpen] = useState(false);
  const forecastRef = useRef<HTMLDivElement>(null);

  if (intelligence.error && !intel) {
    return (
      <Box sx={{ maxWidth: 560, mx: 'auto', mt: 10, px: 2 }}>
        <Alert
          severity="error"
          variant="outlined"
          action={
            <Stack direction="row" spacing={1}>
              <Button color="inherit" size="small" onClick={intelligence.refetch}>Retry</Button>
              <Button color="inherit" size="small" component={RouterLink} to="/">Search</Button>
            </Stack>
          }
        >
          {intelligence.error}
        </Alert>
      </Box>
    );
  }

  // Expand first, then scroll once the Collapse transition has grown the section,
  // otherwise the scroll target is measured at its collapsed height.
  const revealForecast = () => {
    setForecastOpen(true);
    window.setTimeout(() => forecastRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 320);
  };

  return (
    <Box sx={{ px: { xs: 1.5, md: 3 }, pb: { xs: 2, md: 3 } }}>
      {/* First screen: header + assessment | map | traffic, sized to the viewport so the map gets full height. */}
      <Box sx={{ display: 'flex', flexDirection: 'column', height: { lg: `calc(100dvh - ${TOP_BAR_HEIGHT}px)` }, pb: { lg: 2 } }}>
        <Box sx={{ py: 1.5 }}>
          <RouteHeader
            intel={intel}
            aircraft={aircraft}
            onAircraftChange={onAircraftChange}
            departIn={departIn}
            onDepartInChange={onDepartInChange}
            refreshing={intelligence.refreshing && Boolean(intel)}
            onRefresh={intelligence.refetch}
          />
        </Box>

        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            display: 'grid',
            gap: 1.5,
            gridTemplateAreas: { xs: '"map" "intel" "ops"', md: '"map map" "intel ops"', lg: '"intel map ops"' },
            gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1fr) minmax(0, 1fr)', lg: '340px minmax(0, 1fr) 380px' },
            gridTemplateRows: { xs: '55vh auto auto', md: '60vh auto', lg: 'minmax(0, 1fr)' },
          }}
        >
          <Box sx={{ gridArea: 'map', minHeight: 0 }} className="fade-in">
            <ErrorBoundary scope="panel" label="Map">
              {intel ? (
                <RouteMap
                  nodes={intel.flight.route.nodes}
                  flights={detail.traffic.data?.flights ?? []}
                  selectedFlightKey={detail.selectedFlightKey}
                  selectedFlight={detail.selectedFlight}
                  onSelectFlight={detail.selectFlight}
                  selectedWaypoint={detail.selectedWaypoint}
                  onSelectWaypoint={detail.selectWaypoint}
                />
              ) : (
                <Skeleton variant="rounded" sx={{ height: '100%' }} />
              )}
            </ErrorBoundary>
          </Box>

          <Box sx={{ gridArea: 'intel', minHeight: 0, overflowY: { lg: 'auto' }, pr: { lg: 0.5 } }} className="fade-in">
            <ErrorBoundary scope="panel" label="Route intelligence">
              {intel ? (
                <IntelligencePanel intel={intel} selectedWaypoint={detail.selectedWaypoint} onSelectWaypoint={detail.selectWaypoint} />
              ) : (
                <ColumnSkeleton heights={[150, 190, 140, 180]} />
              )}
            </ErrorBoundary>
          </Box>

          {/* Children must not shrink: in a height-capped flex column they would collapse under their content and overlap. */}
          <Stack spacing={1.5} sx={{ gridArea: 'ops', minHeight: 0, overflowY: { lg: 'auto' }, pr: { lg: 0.5 }, '& > *': { flexShrink: 0 } }} className="fade-in">
            <ErrorBoundary scope="panel" label="Traffic">
              <TrafficPanel maxHeight={{ xs: 320, lg: 360 }} />
            </ErrorBoundary>
            <ErrorBoundary scope="panel" label="Operations">
              {intel ? <OperationsPanel intel={intel} /> : <ColumnSkeleton heights={[320]} />}
            </ErrorBoundary>
          </Stack>
        </Box>
      </Box>

      {/* Below the fold: weather at each point, collapsed by default. */}
      <Box ref={forecastRef} id="route-forecast" sx={{ scrollMarginTop: TOP_BAR_HEIGHT + 12, mt: { xs: 1.5, lg: 0 } }}>
        <ErrorBoundary scope="panel" label="Route forecast">
          {intel ? (
            <RouteTimeline
              intel={intel}
              selectedIndex={detail.selectedWaypoint}
              onSelect={detail.selectWaypoint}
              expanded={forecastOpen}
              onToggle={() => setForecastOpen((open) => !open)}
            />
          ) : (
            <Skeleton variant="rounded" height={96} />
          )}
        </ErrorBoundary>
      </Box>

      {intel && <ScrollCue target={forecastRef} highlight={forecastHighlight(intel)} onActivate={revealForecast} />}
    </Box>
  );
}

function ColumnSkeleton({ heights }: { heights: number[] }) {
  return (
    <Stack spacing={1.5}>
      {heights.map((height, index) => (
        <Skeleton key={index} variant="rounded" height={height} />
      ))}
    </Stack>
  );
}
