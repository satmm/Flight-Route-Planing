import BedtimeRoundedIcon from '@mui/icons-material/BedtimeRounded';
import WbSunnyRoundedIcon from '@mui/icons-material/WbSunnyRounded';
import { alpha, Box, Stack, Typography, useTheme } from '@mui/material';
import { SunWindow } from '../../../api/types';
import { useNow } from '../../../hooks/useNow';
import { formatDuration, formatZulu } from '../../../lib/units';

const minutesOfDay = (date: Date) => date.getUTCHours() * 60 + date.getUTCMinutes();

/** 24-hour UTC strip with the daylight window and a live "now" marker. */
export function DaylightBar({ window: sun }: { window: SunWindow | null }) {
  const theme = useTheme();
  const now = new Date(useNow(30_000));

  if (!sun) {
    return (
      <Typography variant="body2" color="text.secondary">
        Polar day/night — no sunrise or sunset at departure today.
      </Typography>
    );
  }

  const rise = minutesOfDay(new Date(sun.sunriseUtc));
  const set = minutesOfDay(new Date(sun.sunsetUtc));
  const nowMin = minutesOfDay(now);
  const pct = (m: number) => `${(m / 1440) * 100}%`;
  const dayLength = (new Date(sun.sunsetUtc).getTime() - new Date(sun.sunriseUtc).getTime()) / 60000;
  // The daylight window may wrap past 00:00Z for locations far from Greenwich.
  const segments = set > rise ? [[rise, set]] : [[rise, 1440], [0, set]];
  const { warning, info, text } = theme.palette;

  return (
    <Stack spacing={1}>
      <Stack direction="row" justifyContent="space-between">
        <Stack direction="row" spacing={0.6} alignItems="center">
          <WbSunnyRoundedIcon sx={{ fontSize: 15, color: warning.main }} />
          <Typography variant="mono" sx={{ fontSize: 13 }}>{formatZulu(sun.sunriseUtc)}</Typography>
        </Stack>
        <Typography variant="caption" color="text.secondary">
          {formatDuration(dayLength)} daylight
        </Typography>
        <Stack direction="row" spacing={0.6} alignItems="center">
          <Typography variant="mono" sx={{ fontSize: 13 }}>{formatZulu(sun.sunsetUtc)}</Typography>
          <BedtimeRoundedIcon sx={{ fontSize: 15, color: info.main }} />
        </Stack>
      </Stack>
      <Box sx={{ position: 'relative', height: 8, bgcolor: alpha(info.main, 0.16) }}>
        {segments.map(([start, end]) => (
          <Box
            key={start}
            sx={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: pct(start),
              width: pct(end - start),
              bgcolor: alpha(warning.main, 0.75),
            }}
          />
        ))}
        <Box
          title={`Now ${formatZulu(now)}`}
          sx={{ position: 'absolute', top: -4, bottom: -4, left: pct(nowMin), width: 2, ml: '-1px', borderRadius: 1, bgcolor: text.primary }}
        />
      </Box>
      <Stack direction="row" justifyContent="space-between">
        {['00Z', '06Z', '12Z', '18Z', '24Z'].map((label) => (
          <Typography key={label} variant="caption" color="text.disabled" sx={{ fontSize: 10 }}>
            {label}
          </Typography>
        ))}
      </Stack>
    </Stack>
  );
}
