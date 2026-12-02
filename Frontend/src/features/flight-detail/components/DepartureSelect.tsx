import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import { InputAdornment, MenuItem, TextField, Typography } from '@mui/material';
import { useNow } from '../../../hooks/useNow';
import { formatZulu } from '../../../lib/units';

export const DEPARTURE_OPTIONS = [0, 1, 2, 3, 6, 12, 24] as const;

/** Planned off-blocks time; drives which forecast hour each waypoint shows. */
export function DepartureSelect({ value, onChange }: { value: number; onChange: (hours: number) => void }) {
  const now = useNow(60_000);
  const label = (hours: number) => (hours === 0 ? 'Now' : `In ${hours} h`);
  const at = (hours: number) => formatZulu(new Date(now + hours * 3_600_000));

  return (
    <TextField
      select
      size="small"
      label="Departure"
      value={value}
      onChange={(event) => onChange(Number(event.target.value))}
      slotProps={{
        input: {
          startAdornment: (
            <InputAdornment position="start">
              <ScheduleOutlinedIcon sx={{ fontSize: 16 }} />
            </InputAdornment>
          ),
        },
        select: {
          renderValue: (hours) => (
            <Typography variant="mono" sx={{ fontSize: 13.5, fontWeight: 600 }}>
              {at(Number(hours))}
            </Typography>
          ),
        },
      }}
      sx={{ minWidth: 132 }}
    >
      {DEPARTURE_OPTIONS.map((hours) => (
        <MenuItem key={hours} value={hours} sx={{ justifyContent: 'space-between', gap: 3 }}>
          <span>{label(hours)}</span>
          <Typography variant="mono" sx={{ fontSize: 13, color: 'text.secondary' }}>{at(hours)}</Typography>
        </MenuItem>
      ))}
    </TextField>
  );
}
