import ArrowForwardRoundedIcon from '@mui/icons-material/ArrowForwardRounded';
import CheckRoundedIcon from '@mui/icons-material/CheckRounded';
import FlightLandRoundedIcon from '@mui/icons-material/FlightLandRounded';
import FlightTakeoffRoundedIcon from '@mui/icons-material/FlightTakeoffRounded';
import LightbulbOutlinedIcon from '@mui/icons-material/LightbulbOutlined';
import SwapHorizRoundedIcon from '@mui/icons-material/SwapHorizRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import { alpha, Box, Button, CircularProgress, IconButton, Paper, Stack, Tooltip, Typography } from '@mui/material';
import { FormEvent, ReactNode, useEffect } from 'react';
import { Airport } from '../../../api/types';
import { AircraftSelect } from '../../../components/inputs/AircraftSelect';
import { usePreferences } from '../../../store/preferences';
import { AirportAutocomplete } from './AirportAutocomplete';

type StepState = 'todo' | 'active' | 'done';

function StepBadge({ n, state }: { n: number; state: StepState }) {
  return (
    <Box
      sx={(theme) => ({
        position: 'relative',
        width: 20,
        height: 20,
        flexShrink: 0,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        fontSize: 11,
        fontWeight: 700,
        transition: 'all 200ms ease',
        color: state === 'done' ? theme.palette.background.paper : state === 'active' ? theme.palette.primary.main : theme.palette.text.disabled,
        bgcolor: state === 'done' ? theme.palette.text.primary : 'transparent',
        border: `1.5px solid ${state === 'done' ? theme.palette.text.primary : state === 'active' ? theme.palette.primary.main : theme.palette.border.strong}`,
        // A calm ring marks the step that needs attention.
        '&::after': state === 'active' ? { content: '""', position: 'absolute', inset: -1.5, borderRadius: '50%', border: `1.5px solid ${theme.palette.primary.main}`, animation: 'pulse-ring 2s ease-out infinite' } : undefined,
      })}
    >
      {state === 'done' ? <CheckRoundedIcon sx={{ fontSize: 13 }} /> : n}
    </Box>
  );
}

function StepCell({ n, label, state, htmlFor, children, grow = 1 }: { n: number; label: string; state: StepState; htmlFor?: string; children: ReactNode; grow?: number }) {
  return (
    <Box
      sx={(theme) => ({
        flex: { md: grow },
        minWidth: 0,
        px: 2,
        py: 1.5,
        position: 'relative',
        transition: 'background-color 200ms ease',
        bgcolor: state === 'active' ? alpha(theme.palette.primary.main, 0.035) : 'transparent',
        // Accent bar on the step the user should fill next.
        '&::before': { content: '""', position: 'absolute', left: 0, right: 0, top: 0, height: 2, bgcolor: state === 'active' ? 'primary.main' : 'transparent', transition: 'background-color 200ms ease' },
      })}
    >
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mb: 0.75 }}>
        <StepBadge n={n} state={state} />
        <Typography variant="label" color={state === 'todo' ? 'text.disabled' : 'text.secondary'} component="label" htmlFor={htmlFor}>
          {label}
        </Typography>
      </Stack>
      {children}
    </Box>
  );
}

const focusInput = (id: string) => window.setTimeout(() => document.getElementById(id)?.focus(), 0);

/** Three numbered steps and a single primary action, with a hint line that always says what to do next. */
export function FlightStripForm({ onSubmit, busy }: { onSubmit: () => void; busy: boolean }) {
  const prefs = usePreferences();
  const sameAirport = Boolean(prefs.from && prefs.to && prefs.from.icao === prefs.to.icao);
  const ready = Boolean(prefs.from && prefs.to) && !sameAirport;

  // First visit: put the cursor where the journey starts.
  useEffect(() => {
    if (!prefs.from) focusInput('dep');
    // Intentionally only on mount.
  }, []);

  const chooseFrom = (airport?: Airport) => {
    prefs.setFrom(airport);
    if (airport && !prefs.to) focusInput('arr');
  };

  const stepFrom: StepState = prefs.from ? 'done' : 'active';
  const stepTo: StepState = prefs.to && !sameAirport ? 'done' : prefs.from ? 'active' : 'todo';
  const stepAircraft: StepState = ready ? 'done' : 'todo';

  const hint = sameAirport
    ? { tone: 'warning' as const, text: 'Departure and arrival are the same airport — pick a different destination.' }
    : !prefs.from
      ? { tone: 'info' as const, text: 'Start with step 1: type the city or airport you are leaving from — e.g. "Delhi" or "VIDP".' }
      : !prefs.to
        ? { tone: 'info' as const, text: 'Now step 2: where are you flying to?' }
        : { tone: 'ready' as const, text: `Ready. Aircraft is optional (${prefs.aircraft} selected) — press Find routes.` };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (ready) onSubmit();
  };

  return (
    <Box component="form" onSubmit={submit} noValidate>
      <Paper
        sx={(theme) => ({
          display: 'flex',
          flexDirection: { xs: 'column', md: 'row' },
          boxShadow: theme.palette.mode === 'light' ? '0 1px 2px rgba(23,25,28,0.04), 0 8px 24px rgba(23,25,28,0.06)' : 'none',
          '& > * + *': { borderTop: { xs: 1, md: 0 }, borderLeft: { md: 1 }, borderColor: 'divider' },
        })}
      >
        <StepCell n={1} label="From" state={stepFrom} htmlFor="dep" grow={1.3}>
          <AirportAutocomplete id="dep" placeholder="City or airport" icon={<FlightTakeoffRoundedIcon />} value={prefs.from} onChange={chooseFrom} />
        </StepCell>
        <Box sx={{ display: 'grid', placeItems: 'center', px: 0.5, py: { xs: 0.25, md: 0 } }}>
          <Tooltip title="Swap from / to">
            <span>
              <IconButton size="small" onClick={prefs.swap} disabled={!prefs.from && !prefs.to} aria-label="Swap departure and arrival" sx={{ transform: { xs: 'rotate(90deg)', md: 'none' } }}>
                <SwapHorizRoundedIcon fontSize="small" />
              </IconButton>
            </span>
          </Tooltip>
        </Box>
        <StepCell n={2} label="To" state={stepTo} htmlFor="arr" grow={1.3}>
          <AirportAutocomplete id="arr" placeholder="City or airport" icon={<FlightLandRoundedIcon />} value={prefs.to} onChange={prefs.setTo} />
        </StepCell>
        <StepCell n={3} label="Aircraft · optional" state={stepAircraft} grow={0.9}>
          <AircraftSelect variant="strip" value={prefs.aircraft} onChange={prefs.setAircraft} />
        </StepCell>
        <Box sx={{ p: 1.5, display: 'flex', alignItems: 'center' }}>
          <Button
            type="submit"
            variant="contained"
            disabled={!ready || busy}
            endIcon={busy ? <CircularProgress size={14} color="inherit" /> : <ArrowForwardRoundedIcon />}
            sx={{ flex: 1, px: 3, minHeight: 52, fontSize: 15, whiteSpace: 'nowrap', '& .MuiButton-endIcon': { transition: 'transform 160ms ease' }, '&:hover .MuiButton-endIcon': { transform: 'translateX(3px)' } }}
          >
            Find routes
          </Button>
        </Box>
      </Paper>

      <Stack
        key={hint.text}
        direction="row"
        spacing={1}
        alignItems="center"
        className="fade-in"
        role="status"
        aria-live="polite"
        sx={{ mt: 1.5, px: 0.5, color: hint.tone === 'warning' ? 'warning.main' : hint.tone === 'ready' ? 'success.main' : 'text.secondary' }}
      >
        {hint.tone === 'warning' ? <WarningAmberRoundedIcon sx={{ fontSize: 17 }} /> : hint.tone === 'ready' ? <CheckRoundedIcon sx={{ fontSize: 17 }} /> : <LightbulbOutlinedIcon sx={{ fontSize: 17 }} />}
        <Typography variant="body2" sx={{ color: 'inherit' }}>{hint.text}</Typography>
      </Stack>
    </Box>
  );
}
