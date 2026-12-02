import NightsStayOutlinedIcon from '@mui/icons-material/NightsStayOutlined';
import ThunderstormOutlinedIcon from '@mui/icons-material/ThunderstormOutlined';
import { alpha, Box, Stack, Typography, useTheme } from '@mui/material';
import { ReactNode } from 'react';
import { RouteIntelligence } from '../../../api/types';
import { formatZulu } from '../../../lib/units';

function Banner({ tone, icon, title, text }: { tone: 'error' | 'info'; icon: ReactNode; title: string; text: string }) {
  const theme = useTheme();
  const color = theme.palette[tone].main;
  return (
    <Stack role="alert" direction="row" spacing={1.25} sx={{ px: 1.5, py: 1.1, borderRadius: 1.5, border: `1px solid ${alpha(color, 0.35)}`, bgcolor: alpha(color, 0.06) }}>
      <Box sx={{ color, pt: '1px', '& svg': { fontSize: 18 } }}>{icon}</Box>
      <Box>
        <Typography variant="body2" sx={{ fontWeight: 600, color }}>{title}</Typography>
        <Typography variant="caption" color="text.secondary">{text}</Typography>
      </Box>
    </Stack>
  );
}

export function HazardBanners({ intel }: { intel: RouteIntelligence }) {
  const cbNodes = intel.weather.filter((point) => point.cbDetected).map((point) => point.ident);
  const sunset = intel.sunriseSunsetWindow?.sunsetUtc;
  if (!cbNodes.length && !intel.isNightOperation) return null;

  return (
    <Stack spacing={1}>
      {cbNodes.length > 0 && (
        <Banner tone="error" icon={<ThunderstormOutlinedIcon />} title="Convective activity on route" text={`CB / TS reported at ${cbNodes.join(', ')}. Plan an alternate.`} />
      )}
      {intel.isNightOperation && (
        <Banner tone="info" icon={<NightsStayOutlinedIcon />} title="Night operation" text={`After sunset${sunset ? ` (${formatZulu(sunset)})` : ''} at departure. IFR plan and lighting checks required.`} />
      )}
    </Stack>
  );
}
