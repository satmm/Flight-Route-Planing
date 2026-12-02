import { Box, CircularProgress, Stack, Typography } from '@mui/material';

export function PageLoader({ label = 'Loading' }: { label?: string }) {
  return (
    <Box sx={{ minHeight: '60vh', display: 'grid', placeItems: 'center' }} aria-live="polite" aria-busy>
      <Stack spacing={1.5} alignItems="center">
        <CircularProgress size={28} thickness={4} />
        <Typography variant="body2" color="text.secondary">
          {label}
        </Typography>
      </Stack>
    </Box>
  );
}
