import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import { Box, ButtonBase, Typography } from '@mui/material';
import { FlightPlanSummary } from '../../../api/types';
import { Panel } from '../../../components/ui/Panel';
import { formatDuration, formatInt, kmToNm } from '../../../lib/units';

const VARIANT: Record<NonNullable<FlightPlanSummary['variant']>, { title: string; detail: string }> = {
  direct: { title: 'Direct', detail: 'Great-circle track' },
  economy: { title: 'Economy', detail: 'Slight lateral offset' },
  'weather-avoidance': { title: 'Weather avoidance', detail: 'Wide deviation' },
};

const COLUMNS = 'minmax(0, 1.6fr) 90px 90px 70px 20px';

interface ResultsTableProps {
  plans: FlightPlanSummary[];
  cruiseSpeedKt: number;
  aircraft: string;
  onOpen: (id: string) => void;
}

export function ResultsTable({ plans, cruiseSpeedKt, aircraft, onOpen }: ResultsTableProps) {
  const shortest = Math.min(...plans.map((plan) => plan.distance));

  return (
    <Panel title="Route options" meta={`${plans.length} found · times for ${aircraft}`} flush className="fade-in">
      <Box
        sx={{ display: 'grid', gridTemplateColumns: COLUMNS, columnGap: 2, px: 1.75, py: 0.9, borderBottom: 1, borderColor: 'divider', bgcolor: 'background.sunken' }}
      >
        {['Route', 'Distance', 'Block', 'Fixes', ''].map((heading) => (
          <Typography key={heading} variant="label" color="text.disabled" sx={{ textAlign: heading && heading !== 'Route' ? 'right' : 'left' }}>
            {heading}
          </Typography>
        ))}
      </Box>
      {plans.map((plan, index) => {
        const nm = kmToNm(plan.distance);
        // Same model as the backend estimator: cruise time + 25 min taxi/climb/descent.
        const minutes = (nm / cruiseSpeedKt) * 60 + 25;
        const variant = plan.variant ? VARIANT[plan.variant] : { title: `${plan.fromICAO}–${plan.toICAO} published`, detail: 'FlightPlanDB' };
        const extra = plan.distance - shortest;

        return (
          <ButtonBase
            key={plan.id}
            onClick={() => onOpen(plan.id)}
            aria-label={`Open ${variant.title} route`}
            sx={(theme) => ({
              width: '100%',
              display: 'grid',
              gridTemplateColumns: COLUMNS,
              columnGap: 2,
              alignItems: 'center',
              px: 1.75,
              py: 1.4,
              textAlign: 'left',
              borderTop: index ? `1px solid ${theme.palette.divider}` : 'none',
              '&:hover': { bgcolor: 'background.sunken' },
              '&:hover .chev': { color: 'primary.main', transform: 'translateX(2px)' },
            })}
          >
            <Box sx={{ minWidth: 0 }}>
              <Typography variant="body2" sx={{ fontWeight: 600 }} noWrap>
                {variant.title}
                {plan.distance === shortest && plans.length > 1 && (
                  <Typography component="span" variant="caption" sx={{ ml: 1, color: 'success.main', fontWeight: 600 }}>
                    Shortest
                  </Typography>
                )}
              </Typography>
              <Typography variant="caption" color="text.secondary" noWrap component="div">
                {variant.detail}
                {extra > 1 && ` · +${formatInt(kmToNm(extra))} nm`}
              </Typography>
            </Box>
            <Typography variant="mono" sx={{ textAlign: 'right', fontSize: 14 }}>
              {formatInt(nm)}<Typography component="span" variant="caption" color="text.secondary"> nm</Typography>
            </Typography>
            <Typography variant="mono" sx={{ textAlign: 'right', fontSize: 14 }}>{formatDuration(minutes)}</Typography>
            <Typography variant="mono" sx={{ textAlign: 'right', fontSize: 14 }}>{plan.waypointCount}</Typography>
            <ChevronRightRoundedIcon className="chev" sx={{ fontSize: 18, color: 'text.disabled', transition: 'transform 120ms ease' }} />
          </ButtonBase>
        );
      })}
    </Panel>
  );
}
