import { Box, Paper, Stack, Typography, useTheme } from '@mui/material';
import { RouteIntelligence } from '../../../api/types';
import { decisionTone, riskTone } from '../../../components/ui/semantics';

const SUMMARY = { GO: 'Conditions acceptable for planning', CAUTION: 'Review before departure', 'NO-GO': 'Do not depart as planned' } as const;

/** Go / no-go assessment with a 10-segment risk scale and the reasons behind it. */
export function DecisionCard({ intel }: { intel: RouteIntelligence }) {
  const theme = useTheme();
  const color = theme.palette[decisionTone[intel.pilotDecision]].main;
  const riskColor = theme.palette[riskTone[intel.riskLevel]].main;
  const filled = Math.max(1, Math.round(intel.routeWeight));

  return (
    <Paper sx={{ overflow: 'hidden', borderLeft: `4px solid ${color}` }}>
      <Box sx={{ px: 1.75, pt: 1.5, pb: 1.75 }}>
        <Typography variant="label" color="text.secondary">Assessment</Typography>
        <Stack direction="row" alignItems="baseline" spacing={1.25} sx={{ mt: 0.25 }}>
          <Typography variant="mono" sx={{ fontSize: 28, fontWeight: 600, color, letterSpacing: '0.01em', lineHeight: 1.1 }}>
            {intel.pilotDecision}
          </Typography>
          <Typography variant="body2" color="text.secondary">{SUMMARY[intel.pilotDecision]}</Typography>
        </Stack>

        <Stack direction="row" alignItems="center" spacing={1.5} sx={{ mt: 1.75 }}>
          <Typography variant="caption" color="text.secondary" sx={{ width: 64, flexShrink: 0 }}>Route risk</Typography>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: '3px', flex: 1 }} aria-label={`Route risk ${intel.routeWeight} of 10`}>
            {Array.from({ length: 10 }, (_, index) => (
              <Box key={index} sx={{ height: 8, bgcolor: index < filled ? riskColor : 'divider' }} />
            ))}
          </Box>
          <Typography variant="mono" sx={{ fontSize: 12, width: 34, textAlign: 'right' }}>{intel.routeWeight.toFixed(1)}</Typography>
        </Stack>
      </Box>

      <Box component="ul" sx={{ m: 0, px: 1.75, py: 1.25, listStyle: 'none', borderTop: 1, borderColor: 'divider', bgcolor: 'background.sunken' }}>
        {intel.decisionReasons.map((reason) => (
          <Box component="li" key={reason} sx={{ display: 'flex', gap: 1, py: 0.25 }}>
            <Typography variant="mono" sx={{ color, fontSize: 12, lineHeight: '20px' }}>›</Typography>
            <Typography variant="body2">{reason}</Typography>
          </Box>
        ))}
      </Box>
    </Paper>
  );
}
