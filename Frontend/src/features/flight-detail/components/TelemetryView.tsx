import { Box, LinearProgress, Stack, Typography } from '@mui/material';
import { StatusDot } from '../../../components/ui/StatusDot';
import { formatAltitude, formatInt, formatZulu, kmToNm, metersToFeet } from '../../../lib/units';
import { useFlightDetail } from '../FlightDetailContext';
import { Compass } from './Compass';
import { ScheduleCard } from './ScheduleCard';

const LINK_LABEL = {
  idle: ['idle', 'Snapshot'],
  connecting: ['degraded', 'Connecting…'],
  live: ['live', 'Live stream'],
  polling: ['degraded', 'Polling'],
  offline: ['offline', 'Offline'],
} as const;

export function TelemetryView() {
  const { selectedFlight: flight, liveDetail, liveStatus } = useFlightDetail();

  if (!flight) {
    return (
      <Box sx={{ py: 3, textAlign: 'center' }}>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>No aircraft selected</Typography>
        <Typography variant="caption" color="text.secondary" component="p" sx={{ maxWidth: 260, mx: 'auto', mt: 0.5, mb: 0 }}>
          Choose an aircraft in the traffic list or on the map to stream its position and progress.
        </Typography>
      </Box>
    );
  }

  const feet = flight.altitudeMeters !== undefined ? metersToFeet(flight.altitudeMeters) : undefined;
  const vsFpm = flight.verticalRate !== undefined ? metersToFeet(flight.verticalRate) * 60 : undefined;
  const context = liveDetail?.routeContext;
  const [dot, linkLabel] = LINK_LABEL[liveStatus];

  return (
    <Stack spacing={2}>
      <Stack direction="row" justifyContent="space-between" alignItems="flex-start">
        <Box>
          <Typography variant="mono" sx={{ fontSize: 20, fontWeight: 600 }} component="div">
            {flight.callsign ?? flight.id.toUpperCase()}
          </Typography>
          <Typography variant="caption" color="text.secondary" component="div">
            {[flight.aircraftType, flight.registration, flight.originCountry].filter(Boolean).join(' · ') || `ICAO24 ${flight.id}`}
          </Typography>
        </Box>
        <Stack direction="row" spacing={0.75} alignItems="center" sx={{ pt: 0.75 }}>
          <StatusDot status={dot} />
          <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
            {linkLabel}
          </Typography>
        </Stack>
      </Stack>

      <Stack direction="row" spacing={2} alignItems="center">
        <Compass heading={flight.headingDegrees} size={96} label={flight.headingDegrees !== undefined ? `${String(Math.round(flight.headingDegrees)).padStart(3, '0')}°` : '—'} />
        <Box sx={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 1.5, flex: 1 }}>
          <Readout label="Altitude" value={flight.onGround ? 'GND' : feet !== undefined ? formatAltitude(feet) : '—'} />
          <Readout label="Ground speed" value={`${formatInt(flight.speedKnots ?? 0)} kt`} />
          <Readout label="Vertical" value={vsFpm !== undefined ? `${vsFpm > 0 ? '+' : ''}${formatInt(vsFpm)} fpm` : '—'} />
          <Readout label="Squawk" value={flight.squawk ?? '—'} />
        </Box>
      </Stack>

      {context && (
        <Box>
          <Stack direction="row" justifyContent="space-between" sx={{ mb: 0.75 }}>
            <Typography variant="caption" color="text.secondary" sx={{ fontWeight: 600 }}>
              Progress along planned route
            </Typography>
            <Typography variant="mono" sx={{ fontSize: 12 }}>{context.progressPercent.toFixed(0)}%</Typography>
          </Stack>
          <LinearProgress variant="determinate" value={context.progressPercent} />
          <Stack direction="row" justifyContent="space-between" sx={{ mt: 0.75 }}>
            <Typography variant="caption" color="text.secondary">
              {formatInt(kmToNm(context.remainingDistanceKm))} nm to go
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {formatInt(kmToNm(context.distanceFromRouteKm))} nm off track
            </Typography>
          </Stack>
        </Box>
      )}

      <ScheduleCard callsign={flight.callsign?.trim().toUpperCase()} />

      <Typography variant="caption" color="text.disabled">
        Last contact {formatZulu(flight.lastSeen)} · via {flight.provider}
      </Typography>
    </Stack>
  );
}

function Readout({ label, value }: { label: string; value: string }) {
  return (
    <Box>
      <Typography variant="label" color="text.secondary" component="div">
        {label}
      </Typography>
      <Typography variant="mono" sx={{ fontSize: 15, fontWeight: 600 }}>
        {value}
      </Typography>
    </Box>
  );
}
