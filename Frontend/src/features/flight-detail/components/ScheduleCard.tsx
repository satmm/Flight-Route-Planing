import FlightRoundedIcon from '@mui/icons-material/FlightRounded';
import { alpha, Box, Skeleton, Stack, Typography, useTheme } from '@mui/material';
import { flightApi } from '../../../api/flightApi';
import { FlightSchedule, ScheduleEndpoint } from '../../../api/types';
import { useResource } from '../../../hooks/useResource';
import { formatZulu } from '../../../lib/units';

const STATUS_LABEL: Record<FlightSchedule['status'], string> = {
  scheduled: 'Scheduled',
  active: 'In flight',
  landed: 'Landed',
  cancelled: 'Cancelled',
  incident: 'Incident',
  diverted: 'Diverted',
  unknown: 'Unknown',
};

function Leg({ label, endpoint, align }: { label: string; endpoint: ScheduleEndpoint; align: 'left' | 'right' }) {
  const best = endpoint.actualUtc ?? endpoint.estimatedUtc ?? endpoint.scheduledUtc;
  const changed = Boolean(endpoint.scheduledUtc && best && best !== endpoint.scheduledUtc);
  const location = [endpoint.terminal ? `T${endpoint.terminal}` : '', endpoint.gate ? `Gate ${endpoint.gate}` : ''].filter(Boolean).join(' · ');

  return (
    <Box sx={{ textAlign: align, minWidth: 0 }}>
      <Typography variant="label" color="text.disabled">{label}</Typography>
      <Typography variant="mono" sx={{ fontSize: 20, fontWeight: 600, display: 'block', lineHeight: 1.2 }}>
        {endpoint.iata ?? endpoint.icao ?? '—'}
      </Typography>
      <Typography variant="caption" color="text.secondary" noWrap component="div">{endpoint.airport ?? ''}</Typography>
      {best && (
        <Typography variant="mono" sx={{ fontSize: 12.5, display: 'block', mt: 0.25 }}>
          {changed && endpoint.scheduledUtc && (
            <Box component="span" sx={{ textDecoration: 'line-through', color: 'text.disabled', mr: 0.75 }}>{formatZulu(endpoint.scheduledUtc)}</Box>
          )}
          {formatZulu(best)}
        </Typography>
      )}
      {location && <Typography variant="caption" color="text.disabled" component="div">{location}</Typography>}
    </Box>
  );
}

/**
 * Airline schedule for the selected aircraft (aviationstack). Renders nothing when the
 * provider is unconfigured, out of quota or has no match — the live data still stands.
 */
export function ScheduleCard({ callsign }: { callsign?: string }) {
  const theme = useTheme();
  const { data, loading } = useResource((signal) => flightApi.getSchedule(callsign ?? '', { signal }), [callsign], { enabled: Boolean(callsign) });

  if (!callsign) return null;
  if (loading) return <Skeleton variant="rounded" height={112} />;
  const schedule = data?.schedule;
  if (!schedule) return null;

  const delay = schedule.arrival.delayMinutes ?? schedule.departure.delayMinutes;
  const statusColor =
    schedule.status === 'cancelled' || schedule.status === 'diverted' || schedule.status === 'incident'
      ? theme.palette.error.main
      : delay && delay > 15
        ? theme.palette.warning.main
        : theme.palette.success.main;

  return (
    <Box className="fade-in" sx={{ border: 1, borderColor: 'divider', borderRadius: 1.5, p: 1.5, bgcolor: 'background.sunken' }}>
      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1} sx={{ mb: 1 }}>
        <Typography variant="body2" sx={{ fontWeight: 600, minWidth: 0 }} noWrap>
          {schedule.airline ?? 'Unknown airline'}{' '}
          <Typography component="span" variant="mono" color="text.secondary" sx={{ fontSize: 12.5 }}>
            {schedule.flightIata ?? schedule.flightIcao}
          </Typography>
        </Typography>
        <Box sx={{ px: 0.75, borderRadius: 0.5, fontSize: 11, fontWeight: 600, color: statusColor, bgcolor: alpha(statusColor, 0.1), whiteSpace: 'nowrap' }}>
          {STATUS_LABEL[schedule.status]}
          {delay ? ` · +${delay}m` : ''}
        </Box>
      </Stack>
      <Stack direction="row" alignItems="center" spacing={1.5}>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Leg label="From" endpoint={schedule.departure} align="left" />
        </Box>
        <FlightRoundedIcon sx={{ transform: 'rotate(90deg)', color: 'text.disabled', fontSize: 18 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Leg label="To" endpoint={schedule.arrival} align="right" />
        </Box>
      </Stack>
      <Typography variant="caption" color="text.disabled" component="div" sx={{ mt: 1 }}>
        Schedule via aviationstack · times in UTC
      </Typography>
    </Box>
  );
}
