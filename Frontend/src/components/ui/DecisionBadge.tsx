import { alpha, Box, useTheme } from '@mui/material';
import { PilotDecision } from '../../api/types';
import { decisionTone } from './semantics';

/** Rectangular status tag, styled like an annunciator light. */
export function DecisionBadge({ decision }: { decision: PilotDecision }) {
  const theme = useTheme();
  const color = theme.palette[decisionTone[decision]].main;

  return (
    <Box
      role="status"
      aria-label={`Pilot decision: ${decision}`}
      sx={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 0.75,
        px: 0.9,
        height: 22,
        borderRadius: 0.75,
        color,
        bgcolor: alpha(color, 0.1),
        border: `1px solid ${alpha(color, 0.4)}`,
        fontFamily: theme.typography.mono.fontFamily,
        fontWeight: 600,
        fontSize: 11.5,
        letterSpacing: '0.04em',
        whiteSpace: 'nowrap',
      }}
    >
      <Box component="span" sx={{ width: 6, height: 6, bgcolor: color }} />
      {decision}
    </Box>
  );
}
