import { Box, Stack, Typography, useTheme } from '@mui/material';
import { useMemo, useState } from 'react';
import { RouteNode } from '../../../api/types';
import { formatAltitude, formatInt } from '../../../lib/units';

const W = 420;
const H = 140;
const PAD = { left: 40, right: 10, top: 10, bottom: 24 };

function haversineNm(a: RouteNode, b: RouteNode): number {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLon = (b.lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 3440.065 * Math.asin(Math.sqrt(h));
}

/**
 * Vertical profile from rules of thumb: ~3.5 nm per 1,000 ft climbing, ~3 nm per
 * 1,000 ft descending. Short sectors cap the level so there is always a cruise segment.
 */
function buildProfile(nodes: RouteNode[], cruiseFt: number) {
  const cumulative = nodes.reduce<number[]>((acc, node, index) => {
    acc.push(index === 0 ? 0 : acc[index - 1] + haversineNm(nodes[index - 1], node));
    return acc;
  }, []);
  const total = cumulative[cumulative.length - 1] || 1;
  // Leave at least ~20% of the sector for level flight.
  const reachable = Math.floor((total * 0.8) / 6.5) * 1000; // 6.5 nm per 1,000 ft climb + descent
  const cruise = Math.max(3000, Math.min(cruiseFt, reachable));
  const climbNm = (cruise / 1000) * 3.5;
  const descentNm = (cruise / 1000) * 3;

  const altitudeAt = (nm: number) => {
    if (nm < climbNm) return (nm / climbNm) * cruise;
    if (nm > total - descentNm) return Math.max(0, ((total - nm) / descentNm) * cruise);
    return cruise;
  };
  return { cumulative, total, cruise, climbNm, descentNm, altitudeAt };
}

export function AltitudeProfile({
  nodes,
  cruiseAltitudeFt,
  selectedIndex,
  onSelect,
}: {
  nodes: RouteNode[];
  cruiseAltitudeFt: number;
  selectedIndex?: number;
  onSelect: (index: number) => void;
}) {
  const theme = useTheme();
  const [hoverNm, setHoverNm] = useState<number>();
  const profile = useMemo(() => buildProfile(nodes, cruiseAltitudeFt), [nodes, cruiseAltitudeFt]);

  const ceiling = Math.ceil((profile.cruise * 1.2) / 5000) * 5000;
  const chartW = W - PAD.left - PAD.right;
  const chartH = H - PAD.top - PAD.bottom;
  const x = (nm: number) => PAD.left + (nm / profile.total) * chartW;
  const y = (ft: number) => PAD.top + (1 - ft / ceiling) * chartH;

  const keyPoints = [0, profile.climbNm, profile.total - profile.descentNm, profile.total];
  const line = keyPoints.map((nm, i) => `${i ? 'L' : 'M'}${x(nm).toFixed(1)},${y(profile.altitudeAt(nm)).toFixed(1)}`).join(' ');
  const area = `${line} L${x(profile.total)},${y(0)} L${x(0)},${y(0)} Z`;
  const { primary, highlight, text, divider } = theme.palette;
  const mono = theme.typography.mono.fontFamily;
  const hoverFt = hoverNm !== undefined ? profile.altitudeAt(hoverNm) : undefined;
  const levelLabel = (ft: number) => (ft >= 18000 ? `FL${Math.round(ft / 100)}` : `${ft / 1000}k`);

  return (
    <Stack spacing={0.75}>
      <Stack direction="row" justifyContent="space-between">
        <Typography variant="caption" color="text.secondary">
          Top of climb {formatInt(profile.climbNm)} nm · top of descent {formatInt(profile.descentNm)} nm out
        </Typography>
        <Typography variant="mono" sx={{ fontSize: 12 }}>
          {hoverFt !== undefined ? `${formatInt(hoverNm ?? 0)} nm  ${formatAltitude(hoverFt)}` : formatAltitude(profile.cruise)}
        </Typography>
      </Stack>
      <Box
        component="svg"
        viewBox={`0 0 ${W} ${H}`}
        sx={{ width: '100%', height: 'auto', display: 'block', touchAction: 'none' }}
        onPointerMove={(event) => {
          const box = event.currentTarget.getBoundingClientRect();
          const px = ((event.clientX - box.left) / box.width) * W;
          setHoverNm(Math.min(profile.total, Math.max(0, ((px - PAD.left) / chartW) * profile.total)));
        }}
        onPointerLeave={() => setHoverNm(undefined)}
        role="img"
        aria-label={`Vertical profile, cruise ${formatAltitude(profile.cruise)}`}
      >
        {[ceiling / 2, ceiling].map((ft) => (
          <g key={ft}>
            <line x1={PAD.left} x2={W - PAD.right} y1={y(ft)} y2={y(ft)} stroke={divider} />
            <text x={PAD.left - 6} y={y(ft) + 3.5} textAnchor="end" fontSize="10" fill={text.secondary} fontFamily={mono}>{levelLabel(ft)}</text>
          </g>
        ))}
        <line x1={PAD.left} x2={W - PAD.right} y1={y(0)} y2={y(0)} stroke={text.secondary} strokeOpacity="0.5" />

        <path d={area} fill={primary.main} fillOpacity="0.08" />
        <path d={line} fill="none" stroke={primary.main} strokeWidth="1.75" strokeLinejoin="round" />
        <text x={x((profile.climbNm + profile.total - profile.descentNm) / 2)} y={y(profile.cruise) - 5} textAnchor="middle" fontSize="10" fill={primary.main} fontFamily={mono}>
          {levelLabel(profile.cruise)}
        </text>

        {nodes.map((node, index) => {
          const nm = profile.cumulative[index];
          const cx = x(nm);
          const cy = y(profile.altitudeAt(nm));
          const selected = selectedIndex === index;
          const isAirport = node.type !== 'waypoint';
          const showLabel = isAirport || selected || nodes.length <= 8;
          return (
            <g key={`${node.ident}-${index}`} style={{ cursor: 'pointer' }} onClick={() => onSelect(index)}>
              {selected && <line x1={cx} x2={cx} y1={PAD.top} y2={y(0)} stroke={highlight} strokeDasharray="2 3" />}
              <rect x={cx - 8} y={PAD.top} width={16} height={chartH} fill="transparent" />
              <rect x={cx - 3} y={cy - 3} width={6} height={6} transform={`rotate(45 ${cx} ${cy})`} fill={selected ? highlight : theme.palette.background.paper} stroke={selected ? highlight : primary.main} strokeWidth="1.5" />
              {showLabel && (
                <text
                  x={cx}
                  y={H - 7}
                  textAnchor={index === 0 ? 'start' : index === nodes.length - 1 ? 'end' : 'middle'}
                  fontSize="10"
                  fontWeight={isAirport || selected ? 600 : 400}
                  fill={selected ? highlight : isAirport ? text.primary : text.secondary}
                  fontFamily={mono}
                >
                  {node.ident}
                </text>
              )}
            </g>
          );
        })}

        {hoverNm !== undefined && hoverFt !== undefined && (
          <g pointerEvents="none">
            <line x1={x(hoverNm)} x2={x(hoverNm)} y1={PAD.top} y2={y(0)} stroke={text.secondary} strokeOpacity="0.4" />
            <circle cx={x(hoverNm)} cy={y(hoverFt)} r={3} fill={primary.main} />
          </g>
        )}
      </Box>
    </Stack>
  );
}
