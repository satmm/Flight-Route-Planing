import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import RefreshRoundedIcon from '@mui/icons-material/RefreshRounded';
import { Box, CircularProgress, IconButton, Skeleton, Stack, Tooltip, Typography } from '@mui/material';
import { useNavigate } from 'react-router-dom';
import { RouteIntelligence } from '../../../api/types';
import { AircraftSelect } from '../../../components/inputs/AircraftSelect';
import { DecisionBadge } from '../../../components/ui/DecisionBadge';
import { formatZulu } from '../../../lib/units';
import { DepartureSelect } from './DepartureSelect';

const VARIANT = { direct: 'Direct', economy: 'Economy', 'weather-avoidance': 'Weather avoidance' } as const;

interface RouteHeaderProps {
  intel?: RouteIntelligence;
  aircraft: string;
  onAircraftChange: (code: string) => void;
  departIn: number;
  onDepartInChange: (hours: number) => void;
  refreshing: boolean;
  onRefresh: () => void;
}

export function RouteHeader({ intel, aircraft, onAircraftChange, departIn, onDepartInChange, refreshing, onRefresh }: RouteHeaderProps) {
  const navigate = useNavigate();
  const flight = intel?.flight;

  return (
    <Stack direction="row" spacing={1.5} alignItems="center" useFlexGap flexWrap="wrap">
      <Tooltip title="Back to search">
        <IconButton size="small" onClick={() => navigate('/')} aria-label="Back to search" sx={{ border: 1, borderColor: 'border.strong' }}>
          <ArrowBackRoundedIcon fontSize="small" />
        </IconButton>
      </Tooltip>

      {/* flex-basis forces the controls onto their own row on narrow screens */}
      <Box sx={{ minWidth: 0, flex: '1 1 240px' }}>
        {flight && intel ? (
          <>
            <Stack direction="row" spacing={1.25} alignItems="center">
              <Typography variant="mono" component="h1" sx={{ fontSize: 20, fontWeight: 600 }}>
                {flight.fromICAO}
                <Box component="span" sx={{ color: 'text.disabled', mx: 0.75 }}>–</Box>
                {flight.toICAO}
              </Typography>
              <DecisionBadge decision={intel.pilotDecision} />
            </Stack>
            <Typography variant="caption" color="text.secondary" noWrap component="div">
              {flight.fromName} → {flight.toName}
              <Box component="span" sx={{ display: { xs: 'none', md: 'inline' } }}>
                {'  ·  '}
                {flight.variant ? VARIANT[flight.variant] : 'Published'} route · {flight.waypointCount} fixes · issued {formatZulu(intel.generatedAt)}
              </Box>
            </Typography>
          </>
        ) : (
          <>
            <Skeleton width={180} height={28} />
            <Skeleton width={320} height={16} />
          </>
        )}
      </Box>

      <Stack direction="row" spacing={1} alignItems="center">
        <DepartureSelect value={departIn} onChange={onDepartInChange} />
        <AircraftSelect value={aircraft} onChange={onAircraftChange} />
        <Tooltip title="Refresh weather and assessment">
          <span>
            <IconButton onClick={onRefresh} disabled={refreshing} aria-label="Refresh intelligence" sx={{ border: 1, borderColor: 'border.strong', width: 40, height: 40 }}>
              {refreshing ? <CircularProgress size={16} /> : <RefreshRoundedIcon fontSize="small" />}
            </IconButton>
          </span>
        </Tooltip>
      </Stack>
    </Stack>
  );
}
