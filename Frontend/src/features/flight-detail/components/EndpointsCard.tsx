import FlightLandOutlinedIcon from '@mui/icons-material/FlightLandOutlined';
import FlightTakeoffOutlinedIcon from '@mui/icons-material/FlightTakeoffOutlined';
import SpeedOutlinedIcon from '@mui/icons-material/SpeedOutlined';
import UmbrellaOutlinedIcon from '@mui/icons-material/UmbrellaOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import { Box, Paper, Stack, Typography } from '@mui/material';
import { ReactNode } from 'react';
import { RouteIntelligence, RouteNode, WeatherPoint } from '../../../api/types';
import { isNightAt, WeatherIcon } from '../../../components/ui/WeatherIcon';
import { formatZulu } from '../../../lib/units';

function Metric({ icon, value }: { icon: ReactNode; value: string }) {
  return (
    <Stack direction="row" spacing={0.6} alignItems="center" sx={{ color: 'text.secondary', '& svg': { fontSize: 15 } }}>
      {icon}
      <Typography variant="mono" sx={{ fontSize: 13, color: 'text.primary' }}>{value}</Typography>
    </Stack>
  );
}

function Endpoint({ label, icon, point, node }: { label: string; icon: ReactNode; point: WeatherPoint; node: RouteNode }) {
  const f = point.atEta;
  const condition = f?.condition ?? point.condition;
  const temperature = f?.temperatureC ?? point.temperatureC;
  const humidity = f?.humidity ?? point.humidity;
  const pressure = f?.pressureHpa ?? point.pressureHpa;

  return (
    <Box sx={{ flex: 1, minWidth: 0, p: 1.75 }}>
      <Stack direction="row" spacing={0.75} alignItems="center" sx={{ color: 'text.secondary', '& svg': { fontSize: 16 } }}>
        {icon}
        <Typography variant="label">{label}</Typography>
      </Stack>
      <Stack direction="row" alignItems="baseline" spacing={1} sx={{ mt: 0.75 }}>
        <Typography variant="mono" sx={{ fontSize: 22, fontWeight: 600, lineHeight: 1.1 }}>{formatZulu(point.etaUtc)}</Typography>
        <Typography variant="mono" sx={{ fontSize: 13, color: 'text.secondary' }}>{node.ident}</Typography>
      </Stack>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1.25 }}>
        <WeatherIcon condition={condition} night={isNightAt(point.etaUtc, node.lon)} size={26} />
        <Box sx={{ minWidth: 0 }}>
          <Typography variant="mono" sx={{ fontSize: 20, fontWeight: 600, lineHeight: 1.1, display: 'block' }}>{Math.round(temperature)}°C</Typography>
          <Typography variant="caption" color="text.secondary" noWrap component="div">{f?.description ?? point.description}</Typography>
        </Box>
      </Stack>
      <Stack spacing={0.4} sx={{ mt: 1.25 }}>
        <Metric icon={<WaterDropOutlinedIcon />} value={`${humidity}% humidity`} />
        <Metric icon={<SpeedOutlinedIcon />} value={pressure ? `${pressure} hPa` : '—'} />
        {f && f.precipitationProbability > 0 && <Metric icon={<UmbrellaOutlinedIcon />} value={`${f.precipitationProbability}% rain`} />}
      </Stack>
    </Box>
  );
}

/** Departure vs arrival conditions at their scheduled times — the two numbers a crew checks first. */
export function EndpointsCard({ intel }: { intel: RouteIntelligence }) {
  const nodes = intel.flight.route.nodes;
  const first = intel.weather[0];
  const last = intel.weather[intel.weather.length - 1];
  if (!first || !last || nodes.length < 2) return null;

  return (
    <Paper sx={{ display: 'flex', overflow: 'hidden', '& > * + *': { borderLeft: 1, borderColor: 'divider' } }}>
      <Endpoint label="Departure" icon={<FlightTakeoffOutlinedIcon />} point={first} node={nodes[0]} />
      <Endpoint label="Arrival" icon={<FlightLandOutlinedIcon />} point={last} node={nodes[nodes.length - 1]} />
    </Paper>
  );
}
