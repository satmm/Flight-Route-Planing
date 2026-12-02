import AcUnitOutlinedIcon from '@mui/icons-material/AcUnitOutlined';
import CloudOutlinedIcon from '@mui/icons-material/CloudOutlined';
import DehazeOutlinedIcon from '@mui/icons-material/DehazeOutlined';
import FilterDramaOutlinedIcon from '@mui/icons-material/FilterDramaOutlined';
import GrainOutlinedIcon from '@mui/icons-material/GrainOutlined';
import NightsStayOutlinedIcon from '@mui/icons-material/NightsStayOutlined';
import ThunderstormOutlinedIcon from '@mui/icons-material/ThunderstormOutlined';
import UmbrellaOutlinedIcon from '@mui/icons-material/UmbrellaOutlined';
import WbSunnyOutlinedIcon from '@mui/icons-material/WbSunnyOutlined';
import { Box, SvgIconProps } from '@mui/material';
import { ComponentType } from 'react';
import { SkyCondition } from '../../api/types';

const ICONS: Record<SkyCondition, ComponentType<SvgIconProps>> = {
  clear: WbSunnyOutlinedIcon,
  'partly-cloudy': FilterDramaOutlinedIcon,
  overcast: CloudOutlinedIcon,
  fog: DehazeOutlinedIcon,
  drizzle: GrainOutlinedIcon,
  rain: UmbrellaOutlinedIcon,
  snow: AcUnitOutlinedIcon,
  thunderstorm: ThunderstormOutlinedIcon,
};

/** Each condition gets a quiet, characteristic motion (see global.css keyframes). */
const MOTION: Record<SkyCondition, string> = {
  clear: 'wx-spin 24s linear infinite',
  'partly-cloudy': 'wx-drift 5s ease-in-out infinite alternate',
  overcast: 'wx-drift 6s ease-in-out infinite alternate',
  fog: 'wx-fade 4s ease-in-out infinite',
  drizzle: 'wx-bob 2.4s ease-in-out infinite',
  rain: 'wx-bob 1.8s ease-in-out infinite',
  snow: 'wx-spin 14s linear infinite',
  thunderstorm: 'wx-flash 3.2s ease-in-out infinite',
};

/** Rough local-solar-time night check — only used to swap sun for moon. */
export function isNightAt(iso: string, longitude: number): boolean {
  const date = new Date(iso);
  const solarHour = (date.getUTCHours() + date.getUTCMinutes() / 60 + longitude / 15 + 24) % 24;
  return solarHour < 6 || solarHour >= 18;
}

export function WeatherIcon({ condition, night = false, size = 22, animated = true }: { condition: SkyCondition; night?: boolean; size?: number; animated?: boolean }) {
  const useMoon = night && condition === 'clear';
  const Icon = useMoon ? NightsStayOutlinedIcon : ICONS[condition];
  const color = condition === 'thunderstorm' ? 'warning.main' : condition === 'clear' && !night ? 'warning.main' : 'text.secondary';

  return (
    <Box component="span" sx={{ display: 'inline-flex', color }} aria-label={condition.replace('-', ' ')} role="img">
      <Icon sx={{ fontSize: size, animation: animated && !useMoon ? MOTION[condition] : undefined }} />
    </Box>
  );
}
