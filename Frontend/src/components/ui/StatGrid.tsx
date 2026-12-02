import { Box, Typography } from '@mui/material';
import { ReactNode } from 'react';

export interface Stat {
  label: string;
  value: ReactNode;
  unit?: string;
  hint?: ReactNode;
}

/** A ruled grid of key figures — reads like a load sheet rather than a row of cards. */
export function StatGrid({ stats, columns = 2 }: { stats: Stat[]; columns?: number }) {
  return (
    <Box
      sx={(theme) => ({
        display: 'grid',
        gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
        gap: '1px',
        bgcolor: theme.palette.divider,
        border: `1px solid ${theme.palette.divider}`,
        borderRadius: 2,
        overflow: 'hidden',
      })}
    >
      {stats.map((stat) => (
        <Box key={stat.label} sx={{ bgcolor: 'background.paper', px: 1.75, py: 1.4, minWidth: 0 }}>
          <Typography variant="label" color="text.secondary" component="div">
            {stat.label}
          </Typography>
          <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 0.5, mt: 0.4 }}>
            <Typography variant="mono" sx={{ fontSize: 21, fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.15 }} noWrap>
              {stat.value}
            </Typography>
            {stat.unit && (
              <Typography variant="caption" color="text.secondary">
                {stat.unit}
              </Typography>
            )}
          </Box>
          {stat.hint && (
            <Typography variant="caption" color="text.disabled" component="div" noWrap sx={{ mt: 0.2 }}>
              {stat.hint}
            </Typography>
          )}
        </Box>
      ))}
    </Box>
  );
}
