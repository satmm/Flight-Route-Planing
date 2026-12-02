import CompareArrowsOutlinedIcon from '@mui/icons-material/CompareArrowsOutlined';
import FactCheckOutlinedIcon from '@mui/icons-material/FactCheckOutlined';
import TravelExploreOutlinedIcon from '@mui/icons-material/TravelExploreOutlined';
import { Box, Stack, Typography } from '@mui/material';

const STEPS = [
  { icon: TravelExploreOutlinedIcon, title: 'Choose two airports', text: 'Search by city, airport name, or ICAO / IATA code.' },
  { icon: CompareArrowsOutlinedIcon, title: 'Compare route options', text: 'Distance, block time and number of fixes, side by side.' },
  { icon: FactCheckOutlinedIcon, title: 'Review before you go', text: 'Weather at each point when you reach it, live traffic and a go / no-go call.' },
];

/** Static orientation for first-time visitors — informative, intentionally not clickable. */
export function HowItWorks() {
  return (
    <Box>
      <Typography variant="label" color="text.disabled" component="h2" sx={{ display: 'block', mb: 1.5 }}>
        How it works
      </Typography>
      <Box className="stagger" sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: 'repeat(3, 1fr)' }, gap: { xs: 2, sm: 3 } }}>
        {STEPS.map(({ icon: Icon, title, text }, index) => (
          <Stack key={title} direction="row" spacing={1.5} style={{ ['--i' as string]: index + 2 }}>
            <Box sx={{ width: 36, height: 36, flexShrink: 0, borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', display: 'grid', placeItems: 'center', color: 'text.secondary' }}>
              <Icon sx={{ fontSize: 19 }} />
            </Box>
            <Box>
              <Typography variant="body2" sx={{ fontWeight: 600 }}>
                <Box component="span" sx={{ color: 'text.disabled', mr: 0.75, fontFamily: (theme) => theme.typography.mono.fontFamily }}>{index + 1}</Box>
                {title}
              </Typography>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>{text}</Typography>
            </Box>
          </Stack>
        ))}
      </Box>
    </Box>
  );
}
