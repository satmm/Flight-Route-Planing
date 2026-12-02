import { InputBase, ListSubheader, MenuItem, Select, Stack, TextField, Typography } from '@mui/material';
import { AircraftProfile } from '../../api/types';
import { useAircraftCatalog } from '../../hooks/useReferenceData';

const CATEGORY_LABEL: Record<AircraftProfile['category'], string> = {
  'narrow-body': 'Narrow-body',
  'wide-body': 'Wide-body',
  regional: 'Regional',
};

interface AircraftSelectProps {
  value: string;
  onChange: (code: string) => void;
  /** `strip` renders borderless for use inside a flight-strip cell. */
  variant?: 'strip' | 'outlined';
}

export function AircraftSelect({ value, onChange, variant = 'outlined' }: AircraftSelectProps) {
  const { data } = useAircraftCatalog();
  const aircraft = data?.aircraft ?? [];
  const selected = aircraft.find((item) => item.code === value);

  const items = (['narrow-body', 'wide-body', 'regional'] as const).flatMap((category) => {
    const group = aircraft.filter((item) => item.category === category);
    if (!group.length) return [];
    return [
      <ListSubheader key={category} sx={{ lineHeight: '30px', fontSize: 11, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
        {CATEGORY_LABEL[category]}
      </ListSubheader>,
      ...group.map((item) => (
        <MenuItem key={item.code} value={item.code}>
          <Stack direction="row" spacing={1.5} alignItems="baseline" sx={{ width: '100%' }}>
            <Typography variant="mono" sx={{ fontWeight: 600, width: 40 }}>{item.code}</Typography>
            <Typography variant="body2" sx={{ flex: 1 }}>{item.name}</Typography>
            <Typography variant="caption" color="text.secondary">{item.cruiseSpeedKt} kt</Typography>
          </Stack>
        </MenuItem>
      )),
    ];
  });

  if (variant === 'strip') {
    return (
      <Select
        value={selected ? value : ''}
        onChange={(event) => onChange(String(event.target.value))}
        input={<InputBase />}
        disabled={!aircraft.length}
        displayEmpty
        inputProps={{ 'aria-label': 'Aircraft type' }}
        renderValue={() => (
          <Stack direction="row" spacing={1} alignItems="center">
            <Typography variant="mono" sx={{ fontSize: 22, fontWeight: 600 }}>{value}</Typography>
            <Typography variant="body2" color="text.secondary" noWrap sx={{ display: { xs: 'none', lg: 'block' } }}>
              {selected?.name.replace(/^(Airbus|Boeing) /, '')}
            </Typography>
          </Stack>
        )}
        sx={{ width: '100%', '& .MuiSelect-select': { py: 0, pr: '28px !important' } }}
        MenuProps={{ slotProps: { paper: { sx: { maxHeight: 380, minWidth: 300 } } } }}
      >
        {items}
      </Select>
    );
  }

  return (
    <TextField
      select
      size="small"
      label="Aircraft"
      value={selected ? value : ''}
      onChange={(event) => onChange(event.target.value)}
      disabled={!aircraft.length}
      slotProps={{
        select: {
          renderValue: (code) => <Typography variant="mono" sx={{ fontSize: 13.5, fontWeight: 600 }}>{String(code)}</Typography>,
          MenuProps: { slotProps: { paper: { sx: { maxHeight: 380, minWidth: 300 } } } },
        },
      }}
      sx={{ minWidth: 112 }}
    >
      {items}
    </TextField>
  );
}
