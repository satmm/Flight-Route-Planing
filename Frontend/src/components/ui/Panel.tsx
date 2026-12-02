import { Box, Paper, PaperProps, Stack, Typography } from '@mui/material';
import { ReactNode } from 'react';

interface PanelProps extends Omit<PaperProps, 'title'> {
  title?: ReactNode;
  meta?: ReactNode;
  action?: ReactNode;
  /** Remove body padding (edge-to-edge tables and lists). */
  flush?: boolean;
}

/**
 * Instrument-style panel: a compact header strip separated from the body by a
 * hairline rule. Every dashboard section is built from this.
 */
export function Panel({ title, meta, action, flush = false, children, sx, ...rest }: PanelProps) {
  return (
    <Paper sx={{ overflow: 'hidden', ...sx }} {...rest}>
      {(title || action) && (
        <Stack
          direction="row"
          alignItems="center"
          spacing={1}
          sx={{ px: 1.75, minHeight: 40, borderBottom: 1, borderColor: 'divider' }}
        >
          <Typography variant="label" color="text.secondary" sx={{ flexShrink: 0 }}>
            {title}
          </Typography>
          {meta && (
            <Typography variant="caption" color="text.disabled" noWrap sx={{ minWidth: 0 }}>
              {meta}
            </Typography>
          )}
          <Box sx={{ flex: 1 }} />
          {action}
        </Stack>
      )}
      <Box sx={{ p: flush ? 0 : 1.75 }}>{children}</Box>
    </Paper>
  );
}
