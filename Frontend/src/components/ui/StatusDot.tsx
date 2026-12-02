import { Box } from '@mui/material';

type Status = 'live' | 'degraded' | 'offline' | 'idle';

export function StatusDot({ status, size = 7 }: { status: Status; size?: number }) {
  const color = { live: 'success.main', degraded: 'warning.main', offline: 'error.main', idle: 'text.disabled' }[status];
  return (
    <Box
      component="span"
      sx={{
        width: size,
        height: size,
        borderRadius: '50%',
        bgcolor: color,
        flexShrink: 0,
        display: 'inline-block',
        animation: status === 'live' ? 'blink 2.4s ease-in-out infinite' : undefined,
      }}
    />
  );
}
