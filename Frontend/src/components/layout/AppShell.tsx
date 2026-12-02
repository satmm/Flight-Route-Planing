import DarkModeOutlinedIcon from '@mui/icons-material/DarkModeOutlined';
import LightModeOutlinedIcon from '@mui/icons-material/LightModeOutlined';
import { Box, Divider, IconButton, Stack, Tooltip } from '@mui/material';
import { PropsWithChildren } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { useNow } from '../../hooks/useNow';
import { formatZulu } from '../../lib/units';
import { useThemeMode } from '../../theme/ThemeModeProvider';
import { BrandMark } from '../ui/BrandMark';
import { ProviderStatus } from './ProviderStatus';

export const TOP_BAR_HEIGHT = 52;

/** UTC clock — the only time zone that matters on a flight deck. */
function ZuluClock() {
  const now = useNow(15_000);
  return (
    <Box component="span" sx={(theme) => ({ fontFamily: theme.typography.mono.fontFamily, fontSize: 13, fontWeight: 500, color: 'text.secondary', display: { xs: 'none', sm: 'inline' } })}>
      {formatZulu(new Date(now))}
    </Box>
  );
}

export function AppShell({ children }: PropsWithChildren) {
  const { mode, toggleMode } = useThemeMode();

  return (
    <Box sx={{ minHeight: '100dvh', bgcolor: 'background.default' }}>
      <Box
        component="header"
        className="no-print"
        sx={(theme) => ({
          position: 'sticky',
          top: 0,
          zIndex: theme.zIndex.appBar,
          height: TOP_BAR_HEIGHT,
          display: 'flex',
          alignItems: 'center',
          px: { xs: 2, md: 3 },
          borderBottom: `1px solid ${theme.palette.divider}`,
          bgcolor: 'background.paper',
        })}
      >
        <Box component={RouterLink} to="/" aria-label="RouteIQ home" sx={{ color: 'inherit', textDecoration: 'none' }}>
          <BrandMark />
        </Box>
        <Box sx={{ flex: 1 }} />
        <Stack direction="row" spacing={1.5} alignItems="center" divider={<Divider orientation="vertical" flexItem sx={{ my: 1.5 }} />}>
          <ProviderStatus />
          <ZuluClock />
          <Tooltip title={mode === 'dark' ? 'Light theme' : 'Dark theme'}>
            <IconButton size="small" onClick={toggleMode} aria-label="Toggle colour theme">
              {mode === 'dark' ? <LightModeOutlinedIcon fontSize="small" /> : <DarkModeOutlinedIcon fontSize="small" />}
            </IconButton>
          </Tooltip>
        </Stack>
      </Box>

      <Box component="main">{children}</Box>
    </Box>
  );
}
