import { Alert, Box, Button, Container, Link, Skeleton, Stack, Typography } from '@mui/material';
import { Fragment, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { flightApi } from '../../api/flightApi';
import { Airport } from '../../api/types';
import { Panel } from '../../components/ui/Panel';
import { useAircraftCatalog } from '../../hooks/useReferenceData';
import { useResource } from '../../hooks/useResource';
import { usePreferences } from '../../store/preferences';
import { FlightStripForm } from './components/FlightStripForm';
import { HowItWorks } from './components/HowItWorks';
import { ResultsTable } from './components/ResultsTable';

const EXAMPLES = [
  { from: 'VIDP', to: 'VOBL', label: 'Delhi → Bengaluru' },
  { from: 'EGLL', to: 'KJFK', label: 'London → New York' },
  { from: 'OMDB', to: 'WSSS', label: 'Dubai → Singapore' },
];

async function resolveAirport(icao: string): Promise<Airport> {
  const [match] = (await flightApi.searchAirports(icao, 5)).filter((airport) => airport.icao === icao);
  if (!match) throw new Error(`Airport ${icao} is not in the database`);
  return match;
}

export default function RouteSearchPage() {
  const navigate = useNavigate();
  const prefs = usePreferences();
  const catalog = useAircraftCatalog();
  const [query, setQuery] = useState<{ from: Airport; to: Airport }>();
  const [pickError, setPickError] = useState<string>();
  const [picking, setPicking] = useState(false);

  const results = useResource((signal) => flightApi.searchFlightPlans(query!.from.icao, query!.to.icao, { signal }), [query], {
    enabled: Boolean(query),
  });

  const cruiseSpeedKt = catalog.data?.aircraft.find((item) => item.code === prefs.aircraft)?.cruiseSpeedKt ?? 450;
  const searching = results.loading || picking;
  const recent = prefs.recentSearches[0];

  const runSearch = (from: Airport, to: Airport) => {
    prefs.recordSearch(from, to);
    setQuery({ from, to });
  };

  const pickRoute = async (fromIcao: string, toIcao: string) => {
    setPickError(undefined);
    setPicking(true);
    try {
      const [from, to] = await Promise.all([resolveAirport(fromIcao), resolveAirport(toIcao)]);
      prefs.setFrom(from);
      prefs.setTo(to);
      runSearch(from, to);
    } catch (error) {
      setPickError(error instanceof Error ? error.message : 'Could not load that route');
    } finally {
      setPicking(false);
    }
  };

  const examples = EXAMPLES.filter((example) => !recent || example.from !== recent.from.icao || example.to !== recent.to.icao);
  const quickLink = (from: string, to: string, label: string) => (
    <Link
      component="button"
      type="button"
      underline="hover"
      disabled={searching}
      onClick={() => void pickRoute(from, to)}
      sx={{ fontSize: 'inherit', verticalAlign: 'baseline', color: 'text.primary', fontWeight: 500, textDecorationColor: 'inherit' }}
    >
      {label}
    </Link>
  );

  return (
    <Container maxWidth="lg" sx={{ py: { xs: 4, md: 7 } }}>
      <Box sx={{ maxWidth: 1080, mx: 'auto' }}>
        <Box className="fade-in" sx={{ mb: 3.5 }}>
          <Typography variant="h1" sx={{ fontSize: { xs: '1.75rem', md: '2.125rem' } }}>
            Where are you flying?
          </Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 0.75, maxWidth: 600 }}>
            Pick two airports. We'll compare routes and show the weather you'll meet at each point along the way.
          </Typography>
        </Box>

        <FlightStripForm busy={searching} onSubmit={() => prefs.from && prefs.to && runSearch(prefs.from, prefs.to)} />

        {/* Secondary paths are plain text links, so they never compete with the primary button. */}
        <Typography variant="body2" color="text.secondary" sx={{ mt: 1, px: 0.5 }}>
          {recent && (
            <>
              Continue with {quickLink(recent.from.icao, recent.to.icao, `${recent.from.icao} → ${recent.to.icao}`)}, or try{' '}
            </>
          )}
          {!recent && 'Not sure? Try '}
          {examples.map((example, index) => (
            <Fragment key={example.label}>
              {index > 0 && <Box component="span" sx={{ color: 'text.disabled', mx: 0.75 }}>·</Box>}
              {quickLink(example.from, example.to, example.label)}
            </Fragment>
          ))}
        </Typography>

        <Box sx={{ mt: 5 }} aria-live="polite">
          {(results.error || pickError) && (
            <Alert
              severity="error"
              variant="outlined"
              sx={{ mb: 2 }}
              action={results.error ? <Button color="inherit" size="small" onClick={results.refetch}>Retry</Button> : undefined}
            >
              {results.error ?? pickError}
            </Alert>
          )}

          {searching && (
            <Panel title="Route options" meta="Searching…" flush>
              {[0, 1, 2].map((key) => (
                <Box key={key} sx={{ px: 1.75, py: 1.5, borderTop: key ? 1 : 0, borderColor: 'divider' }}>
                  <Skeleton width="40%" height={18} />
                  <Skeleton width="25%" height={14} />
                </Box>
              ))}
            </Panel>
          )}

          {!searching && results.data && query && (
            <Stack spacing={1.5}>
              <Typography variant="body2" color="text.secondary" sx={{ px: 0.5 }}>
                Choose a route to see weather, traffic and the go / no-go assessment.
              </Typography>
              <ResultsTable
                plans={results.data}
                cruiseSpeedKt={cruiseSpeedKt}
                aircraft={prefs.aircraft}
                onOpen={(id) => navigate(`/flight/${encodeURIComponent(id)}?aircraft=${prefs.aircraft}`)}
              />
            </Stack>
          )}

          {!query && !searching && <HowItWorks />}
        </Box>
      </Box>
    </Container>
  );
}
