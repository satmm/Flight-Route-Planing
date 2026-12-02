import { Box, useTheme } from '@mui/material';

/** Heading indicator. `heading` rotates the needle; `label` renders in the centre. */
export function Compass({ heading, size = 104, label }: { heading?: number; size?: number; label?: string }) {
  const theme = useTheme();
  const ticks = Array.from({ length: 36 }, (_, i) => i * 10);
  const { text, primary, divider } = theme.palette;

  return (
    <Box component="svg" viewBox="0 0 100 100" sx={{ width: size, height: size, flexShrink: 0 }} role="img" aria-label={heading !== undefined ? `Heading ${Math.round(heading)} degrees` : 'Heading unavailable'}>
      <circle cx="50" cy="50" r="47" fill="none" stroke={divider} strokeWidth="1.2" />
      {ticks.map((deg) => (
        <line
          key={deg}
          x1="50"
          y1={deg % 90 === 0 ? 6 : 7.5}
          x2="50"
          y2={deg % 30 === 0 ? 12 : 10}
          stroke={deg % 90 === 0 ? text.primary : text.secondary}
          strokeOpacity={deg % 30 === 0 ? 0.9 : 0.4}
          strokeWidth={deg % 90 === 0 ? 1.6 : 1}
          transform={`rotate(${deg} 50 50)`}
        />
      ))}
      {(['N', 'E', 'S', 'W'] as const).map((point, i) => (
        <text key={point} x="50" y="22" textAnchor="middle" fontSize="8" fontWeight="700" fill={point === 'N' ? text.primary : text.secondary} transform={`rotate(${i * 90} 50 50)`} fontFamily={theme.typography.mono.fontFamily}>
          {point}
        </text>
      ))}
      {heading !== undefined && (
        <g style={{ transform: `rotate(${heading}deg)`, transformOrigin: '50px 50px', transition: 'transform 700ms cubic-bezier(0.22, 1, 0.36, 1)' }}>
          <path d="M50 16 L55 50 L50 46 L45 50 Z" fill={primary.main} />
          <path d="M50 84 L55 50 L50 54 L45 50 Z" fill={text.secondary} fillOpacity="0.35" />
        </g>
      )}
      <circle cx="50" cy="50" r="3" fill={theme.palette.background.paper} stroke={primary.main} strokeWidth="1.5" />
      {label && (
        <text x="50" y="68" textAnchor="middle" fontSize="9" fontWeight="600" fill={text.primary} fontFamily={theme.typography.mono.fontFamily}>
          {label}
        </text>
      )}
    </Box>
  );
}
