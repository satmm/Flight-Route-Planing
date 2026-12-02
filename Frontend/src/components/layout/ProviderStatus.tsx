import { Box, Stack, Tooltip, Typography } from '@mui/material';
import { useProvidersStatus } from '../../hooks/useReferenceData';
import { StatusDot } from '../ui/StatusDot';

/** Which data sources are live vs. on fallback — makes missing API keys visible. */
export function ProviderStatus() {
  const { data, error } = useProvidersStatus();

  const keyProblem = data && [data.flightPlans, data.traffic, data.schedules].some((provider) => provider.state === 'disabled');
  const status = error ? 'offline' : !data ? 'idle' : keyProblem ? 'offline' : data.flightPlans.state === 'ok' ? 'live' : 'degraded';
  const label = error
    ? 'API offline'
    : !data
      ? 'Connecting'
      : keyProblem
        ? 'API key issue · using fallback'
        : data.flightPlans.state === 'ok'
          ? 'All feeds live'
          : 'Routes: generated';

  // Reports runtime state, so an expired key shows up here instead of failing silently.
  const keyed = (state: string, live: string, fallback: string) =>
    state === 'ok' ? live : state === 'disabled' ? `${fallback} (key rejected)` : state === 'degraded' ? `${fallback} (temporarily)` : fallback;
  const schedules = data?.schedules;
  const scheduleLabel =
    schedules?.state === 'ok' && schedules.usage
      ? `aviationstack · ${schedules.usage.used}/${schedules.usage.budget} this month`
      : keyed(schedules?.state ?? 'unconfigured', 'aviationstack', 'Off');
  const rows = data
    ? [
        ['Routes', keyed(data.flightPlans.state, 'FlightPlanDB', 'Generated')],
        ['Traffic', keyed(data.traffic.state, 'OpenSky (auth)', 'OpenSky · adsb.fi · ADSB.lol')],
        ['Schedules', scheduleLabel],
        ['Weather', 'aviationweather.gov, Open-Meteo'],
        ['Daylight', 'Computed locally'],
      ]
    : [];

  return (
    <Tooltip
      arrow
      title={
        error ? (
          'Backend not reachable.'
        ) : (
          <Box sx={{ minWidth: 230 }}>
            {rows.map(([name, value]) => (
              <Stack key={name} direction="row" justifyContent="space-between" spacing={2} sx={{ py: 0.2 }}>
                <span style={{ opacity: 0.65 }}>{name}</span>
                <span>{value}</span>
              </Stack>
            ))}
          </Box>
        )
      }
    >
      <Stack direction="row" spacing={0.9} alignItems="center" tabIndex={0} sx={{ cursor: 'default', display: { xs: 'none', sm: 'flex' }, px: 1 }}>
        <StatusDot status={status} />
        <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 500 }}>
          {label}
        </Typography>
      </Stack>
    </Tooltip>
  );
}
