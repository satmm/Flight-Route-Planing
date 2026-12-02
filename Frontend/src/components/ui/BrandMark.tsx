import { Box, Stack, Typography } from '@mui/material';

/** Wordmark: a heading-bug glyph and the product name. */
export function BrandMark() {
  return (
    <Stack direction="row" spacing={1} alignItems="center">
      <Box
        component="svg"
        viewBox="0 0 28 28"
        sx={{ width: 26, height: 26, flexShrink: 0, color: 'text.primary' }}
        aria-hidden
      >
        <circle cx="14" cy="14" r="12.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M14 4.5 L18.5 13 L14 11 L9.5 13 Z" fill="currentColor" />
        <path d="M14 23.5 V16" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </Box>
      <Typography sx={{ fontWeight: 700, fontSize: 16, letterSpacing: '-0.01em' }}>
        Route<Box component="span" sx={{ color: 'primary.main' }}>IQ</Box>
      </Typography>
    </Stack>
  );
}
