import { Autocomplete, Box, CircularProgress, InputBase, Typography } from '@mui/material';
import { ReactNode, useEffect, useState } from 'react';
import { flightApi } from '../../../api/flightApi';
import { isAbortError } from '../../../api/http';
import { Airport } from '../../../api/types';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';

interface AirportAutocompleteProps {
  id: string;
  placeholder: string;
  /** Takeoff / landing glyph shown before the code. */
  icon: ReactNode;
  value?: Airport;
  onChange: (airport?: Airport) => void;
}

/**
 * Borderless airport picker designed to sit inside a flight-strip cell: the
 * ICAO code is the primary read, the airport name secondary.
 */
export function AirportAutocomplete({ id, placeholder, icon, value, onChange }: AirportAutocompleteProps) {
  const [inputValue, setInputValue] = useState(value?.name ?? '');
  const [options, setOptions] = useState<Airport[]>([]);
  const [loading, setLoading] = useState(false);
  const query = useDebouncedValue(inputValue.trim(), 200);

  useEffect(() => {
    setInputValue(value?.name ?? '');
  }, [value]);

  useEffect(() => {
    if (query.length < 2 || query === value?.name) {
      setOptions(value ? [value] : []);
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    setLoading(true);
    flightApi
      .searchAirports(query, 8, { signal: controller.signal })
      .then(setOptions)
      .catch((error) => !isAbortError(error) && setOptions([]))
      .finally(() => !controller.signal.aborted && setLoading(false));
    return () => controller.abort();
  }, [query, value]);

  return (
    <Autocomplete<Airport, false, false, false>
      id={id}
      options={options}
      value={value ?? null}
      inputValue={inputValue}
      loading={loading}
      autoHighlight
      fullWidth
      filterOptions={(items) => items}
      isOptionEqualToValue={(option, selected) => option.icao === selected.icao}
      getOptionLabel={(option) => option.name}
      noOptionsText={inputValue.trim().length < 2 ? 'Type a city, airport, ICAO or IATA code' : 'No airports found'}
      onChange={(_, airport) => onChange(airport ?? undefined)}
      onInputChange={(_, next, reason) => reason !== 'reset' && setInputValue(next)}
      slotProps={{ paper: { sx: { minWidth: 360 } } }}
      renderInput={(params) => (
        <Box ref={params.InputProps.ref} sx={{ display: 'flex', alignItems: 'center', gap: 1.25 }}>
          <Box
            aria-hidden
            sx={{
              width: 34,
              height: 34,
              flexShrink: 0,
              borderRadius: 1.5,
              display: 'grid',
              placeItems: 'center',
              border: 1,
              transition: 'all 220ms ease',
              borderColor: value ? 'text.primary' : 'divider',
              bgcolor: value ? 'text.primary' : 'background.sunken',
              color: value ? 'background.paper' : 'text.secondary',
              '& svg': { fontSize: 19, transition: 'transform 220ms ease' },
              // Filled once an airport is chosen; subtle lift on hover.
              '&:hover svg': { transform: 'translateY(-1px)' },
            }}
          >
            {icon}
          </Box>
          <Typography variant="mono" sx={{ fontSize: 22, fontWeight: 600, letterSpacing: '0.02em', color: value ? 'text.primary' : 'text.disabled', flexShrink: 0, width: 60 }}>
            {value?.icao ?? '····'}
          </Typography>
          <InputBase
            inputProps={params.inputProps}
            placeholder={placeholder}
            fullWidth
            sx={{ fontSize: 14, color: 'text.secondary', '& input': { p: 0, textOverflow: 'ellipsis' } }}
          />
          {loading && <CircularProgress size={14} />}
        </Box>
      )}
      renderOption={({ key, ...props }, option) => (
        <Box component="li" key={key} {...props} sx={{ gap: 1.5, py: '8px !important' }}>
          <Typography variant="mono" sx={{ fontWeight: 600, width: 44, flexShrink: 0 }}>
            {option.icao}
          </Typography>
          <Box sx={{ minWidth: 0, flex: 1 }}>
            <Typography variant="body2" sx={{ fontWeight: 500 }} noWrap>
              {option.name}
            </Typography>
            <Typography variant="caption" color="text.secondary" noWrap component="div">
              {option.regionName}, {option.countryCode}
            </Typography>
          </Box>
          {option.iata && (
            <Typography variant="mono" sx={{ fontSize: 12, color: 'text.disabled' }}>
              {option.iata}
            </Typography>
          )}
        </Box>
      )}
    />
  );
}
