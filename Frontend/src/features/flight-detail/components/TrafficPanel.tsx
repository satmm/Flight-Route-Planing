import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import { alpha, Box, BoxProps, ButtonBase, CircularProgress, IconButton, Skeleton, Tooltip, Typography, useTheme } from '@mui/material';
import { useMemo } from 'react';
import { LiveFlight } from '../../../api/types';
import { Panel } from '../../../components/ui/Panel';
import { altitudeColor } from '../../../components/ui/semantics';
import { useNow } from '../../../hooks/useNow';
import { formatAltitude, formatInt, formatRelative, metersToFeet } from '../../../lib/units';
import { flightKey, useFlightDetail } from '../FlightDetailContext';

const SOURCE_LABEL = { opensky: 'OpenSky', adsbfi: 'adsb.fi', adsblol: 'ADSB.lol', mock: 'no feed' } as const;
const COLUMNS = '4px minmax(0, 1fr) 64px 52px';

export function TrafficPanel({ maxHeight }: { maxHeight?: BoxProps['maxHeight'] }) {
  const theme = useTheme();
  const { traffic, selectedFlightKey, selectFlight } = useFlightDetail();
  const now = useNow(5000);

  // Airborne first, highest first — the aircraft that matter for an enroute picture.
  const flights = useMemo(
    () => [...(traffic.data?.flights ?? [])].sort((a, b) => Number(a.onGround) - Number(b.onGround) || (b.altitudeMeters ?? 0) - (a.altitudeMeters ?? 0)),
    [traffic.data],
  );

  return (
    <Panel
      flush
      title={`Traffic · ${flights.length}`}
      meta={traffic.updatedAt ? `${SOURCE_LABEL[traffic.data?.source ?? 'mock']} · ${formatRelative(now - traffic.updatedAt)}` : 'scanning…'}
      action={
        <Tooltip title="Refresh">
          <span>
            <IconButton size="small" onClick={traffic.refetch} disabled={traffic.refreshing} aria-label="Refresh traffic">
              {traffic.refreshing ? <CircularProgress size={14} /> : <RefreshRoundedIcon fontSize="small" />}
            </IconButton>
          </span>
        </Tooltip>
      }
    >
      <Box sx={{ display: 'grid', gridTemplateColumns: COLUMNS, columnGap: 1.25, px: 1.75, py: 0.6, bgcolor: 'background.sunken', borderBottom: 1, borderColor: 'divider' }}>
        <span />
        <Typography variant="label" color="text.disabled">Callsign</Typography>
        <Typography variant="label" color="text.disabled" sx={{ textAlign: 'right' }}>Alt</Typography>
        <Typography variant="label" color="text.disabled" sx={{ textAlign: 'right' }}>GS</Typography>
      </Box>
      <Box sx={{ maxHeight, overflowY: 'auto' }} role="listbox" aria-label="Aircraft near route">
        {traffic.loading && Array.from({ length: 5 }, (_, i) => <Skeleton key={i} height={40} sx={{ mx: 1.75 }} />)}

        {!traffic.loading && !flights.length && (
          <Typography variant="body2" color="text.secondary" sx={{ p: 2 }}>
            {traffic.error ? `Traffic unavailable: ${traffic.error}` : 'No aircraft reported near this corridor.'}
          </Typography>
        )}

        {flights.map((flight, index) => (
          <TrafficRow
            key={flightKey(flight)}
            flight={flight}
            first={index === 0}
            selected={flightKey(flight) === selectedFlightKey}
            color={altitudeColor(theme, flight.altitudeMeters !== undefined ? metersToFeet(flight.altitudeMeters) : undefined)}
            onSelect={() => selectFlight(flight)}
          />
        ))}
      </Box>
    </Panel>
  );
}

function TrafficRow({ flight, selected, first, color, onSelect }: { flight: LiveFlight; selected: boolean; first: boolean; color: string; onSelect: () => void }) {
  const theme = useTheme();
  const feet = flight.altitudeMeters !== undefined ? metersToFeet(flight.altitudeMeters) : undefined;
  const subtitle = [flight.aircraftType, flight.operator ?? flight.originCountry].filter(Boolean).join(' · ') || flight.id.toUpperCase();

  return (
    <ButtonBase
      role="option"
      aria-selected={selected}
      onClick={onSelect}
      sx={{
        width: '100%',
        display: 'grid',
        gridTemplateColumns: COLUMNS,
        columnGap: 1.25,
        alignItems: 'center',
        px: 1.75,
        py: 0.8,
        textAlign: 'left',
        borderTop: first ? 'none' : `1px solid ${theme.palette.divider}`,
        bgcolor: selected ? alpha(theme.palette.highlight, 0.08) : 'transparent',
        '&:hover': { bgcolor: selected ? alpha(theme.palette.highlight, 0.12) : 'background.sunken' },
      }}
    >
      <Box sx={{ width: 4, height: 26, bgcolor: selected ? 'highlight' : color, opacity: flight.onGround ? 0.3 : 1 }} />
      <Box sx={{ minWidth: 0 }}>
        <Typography variant="mono" sx={{ fontWeight: 600, fontSize: 13 }} noWrap component="div">
          {flight.callsign ?? flight.id.toUpperCase()}
        </Typography>
        <Typography variant="caption" color="text.secondary" noWrap component="div" sx={{ fontSize: 11 }}>
          {subtitle}
        </Typography>
      </Box>
      <Typography variant="mono" sx={{ fontSize: 12.5, textAlign: 'right', color: flight.onGround ? 'text.disabled' : 'text.primary' }}>
        {flight.onGround ? 'GND' : feet !== undefined ? formatAltitude(feet) : '—'}
      </Typography>
      <Typography variant="mono" sx={{ fontSize: 12.5, textAlign: 'right', color: 'text.secondary' }}>
        {formatInt(flight.speedKnots ?? 0)}
      </Typography>
    </ButtonBase>
  );
}
