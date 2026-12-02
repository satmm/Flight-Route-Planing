import AirOutlinedIcon from '@mui/icons-material/AirOutlined';
import DeviceThermostatOutlinedIcon from '@mui/icons-material/DeviceThermostatOutlined';
import NavigationRoundedIcon from '@mui/icons-material/NavigationRounded';
import ScheduleOutlinedIcon from '@mui/icons-material/ScheduleOutlined';
import SpeedOutlinedIcon from '@mui/icons-material/SpeedOutlined';
import UmbrellaOutlinedIcon from '@mui/icons-material/UmbrellaOutlined';
import WaterDropOutlinedIcon from '@mui/icons-material/WaterDropOutlined';
import WbCloudyOutlinedIcon from '@mui/icons-material/WbCloudyOutlined';
import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { alpha, Box, Button, ButtonBase, Collapse, Stack, Tooltip, Typography, useTheme } from '@mui/material';
import { ReactNode } from 'react';
import { RouteIntelligence, WeatherPoint } from '../../../api/types';
import { Panel } from '../../../components/ui/Panel';
import { categoryColor } from '../../../components/ui/semantics';
import { isNightAt, WeatherIcon } from '../../../components/ui/WeatherIcon';
import { formatDuration, formatZulu, msToKnots } from '../../../lib/units';
import { forecastHighlight } from '../forecastHighlight';

/** Values at the time the aircraft reaches the point; falls back to the current observation. */
function valuesAtEta(point: WeatherPoint) {
  const f = point.atEta;
  return {
    condition: f?.condition ?? point.condition,
    description: f?.description ?? point.description,
    temperatureC: f?.temperatureC ?? point.temperatureC,
    humidity: f?.humidity ?? point.humidity,
    pressureHpa: f?.pressureHpa ?? point.pressureHpa,
    windKt: f?.windSpeedKt ?? Math.round(msToKnots(point.windSpeedMps)),
    windDir: f?.windDirectionDeg ?? point.windDirectionDeg,
    rainPct: f?.precipitationProbability,
  };
}

const ROWS: { key: string; label: string; icon: ReactNode; height: number }[] = [
  { key: 'point', label: 'Point', icon: null, height: 46 },
  { key: 'time', label: 'Time over', icon: <ScheduleOutlinedIcon />, height: 44 },
  { key: 'sky', label: 'Sky', icon: <WbCloudyOutlinedIcon />, height: 52 },
  { key: 'temp', label: 'Temperature', icon: <DeviceThermostatOutlinedIcon />, height: 34 },
  { key: 'humidity', label: 'Humidity', icon: <WaterDropOutlinedIcon />, height: 38 },
  { key: 'pressure', label: 'Pressure', icon: <SpeedOutlinedIcon />, height: 34 },
  { key: 'wind', label: 'Wind', icon: <AirOutlinedIcon />, height: 34 },
  { key: 'rain', label: 'Rain chance', icon: <UmbrellaOutlinedIcon />, height: 34 },
];

interface RouteTimelineProps {
  intel: RouteIntelligence;
  selectedIndex?: number;
  onSelect: (index: number) => void;
  expanded: boolean;
  onToggle: () => void;
}

/** Collapsed: one compact row of icons, times and temperatures. Expanded: the full forecast table. */
export function RouteTimeline({ intel, selectedIndex, onSelect, expanded, onToggle }: RouteTimelineProps) {
  const theme = useTheme();
  const nodes = intel.flight.route.nodes;
  const departure = new Date(intel.departureUtc).getTime();
  const highlight = forecastHighlight(intel);

  const cell = (rowIndex: number, content: ReactNode, extra?: object) => (
    <Box
      sx={{
        height: ROWS[rowIndex].height,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: 1,
        borderTop: rowIndex ? `1px solid ${theme.palette.divider}` : 'none',
        ...extra,
      }}
    >
      {content}
    </Box>
  );

  return (
    <Panel
      flush
      title="Weather along the route"
      meta={highlight.text}
      action={
        <Button
          size="small"
          onClick={onToggle}
          aria-expanded={expanded}
          endIcon={<ExpandMoreRoundedIcon sx={{ transform: expanded ? 'rotate(180deg)' : 'none', transition: 'transform 200ms ease' }} />}
          sx={{ color: 'text.primary' }}
        >
          {expanded ? 'Hide details' : 'Show details'}
        </Button>
      }
    >
      <Collapse in={!expanded} unmountOnExit>
        <CompactStrip intel={intel} selectedIndex={selectedIndex} onSelect={onSelect} />
      </Collapse>
      <Collapse in={expanded} unmountOnExit>
      <Typography variant="caption" color="text.secondary" component="div" sx={{ px: 1.75, py: 1, borderBottom: 1, borderColor: 'divider' }}>
        Forecast valid at the time you reach each point · departs {formatZulu(intel.departureUtc)} · arrives {formatZulu(intel.arrivalUtc)}
      </Typography>
      <Box sx={{ display: 'flex', overflowX: 'auto' }}>
        {/* Row labels */}
        <Box sx={{ position: 'sticky', left: 0, zIndex: 1, flexShrink: 0, width: 132, bgcolor: 'background.sunken', borderRight: 1, borderColor: 'divider' }}>
          {ROWS.map((row, index) =>
            cell(
              index,
              <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.9, width: '100%', color: 'text.secondary', '& svg': { fontSize: 16 } }}>
                {row.icon}
                <Typography variant="caption" sx={{ fontWeight: 500 }}>{row.label}</Typography>
              </Box>,
              { justifyContent: 'flex-start', px: 1.5 },
            ),
          )}
        </Box>

        {/* One column per route point */}
        <Box className="stagger" sx={{ display: 'flex', flex: 1 }}>
          {intel.weather.map((point, index) => {
            const node = nodes[index];
            const v = valuesAtEta(point);
            const selected = selectedIndex === index;
            const elapsed = (new Date(point.etaUtc).getTime() - departure) / 60000;
            const typeLabel = node?.type === 'departure' ? 'DEP' : node?.type === 'arrival' ? 'ARR' : 'FIX';
            const catColor = categoryColor(theme, point.flightCategory);

            return (
              <ButtonBase
                key={`${point.ident}-${index}`}
                onClick={() => onSelect(index)}
                aria-pressed={selected}
                aria-label={`${point.ident} at ${formatZulu(point.etaUtc)}`}
                style={{ ['--i' as string]: index }}
                sx={{
                  flex: '1 0 108px',
                  display: 'block',
                  textAlign: 'center',
                  borderLeft: index ? `1px solid ${theme.palette.divider}` : 'none',
                  bgcolor: selected ? alpha(theme.palette.highlight, 0.07) : 'transparent',
                  boxShadow: selected ? `inset 0 2px 0 ${theme.palette.highlight}` : 'none',
                  transition: 'background-color 140ms ease',
                  '&:hover': { bgcolor: selected ? alpha(theme.palette.highlight, 0.1) : 'background.sunken' },
                }}
              >
                {cell(
                  0,
                  <Box>
                    <Typography variant="mono" sx={{ fontWeight: 600, fontSize: 13.5, display: 'block' }}>{point.ident}</Typography>
                    <Typography variant="label" sx={{ fontSize: 9.5, color: node?.type === 'waypoint' ? 'text.disabled' : 'text.secondary' }}>{typeLabel}</Typography>
                  </Box>,
                )}
                {cell(
                  1,
                  <Box>
                    <Typography variant="mono" sx={{ fontSize: 14, fontWeight: 600, display: 'block' }}>{formatZulu(point.etaUtc)}</Typography>
                    <Typography variant="caption" color="text.disabled" sx={{ fontSize: 10.5 }}>
                      {index === 0 ? 'off-blocks' : `+${formatDuration(elapsed)}`}
                    </Typography>
                  </Box>,
                )}
                {cell(
                  2,
                  <Tooltip
                    arrow
                    title={
                      <Box>
                        <div>{v.description}</div>
                        {point.rawMetar && (
                          <Box sx={{ mt: 0.5, fontFamily: theme.typography.mono.fontFamily, fontSize: 10.5, opacity: 0.8 }}>METAR now: {point.rawMetar}</Box>
                        )}
                      </Box>
                    }
                  >
                    <Box sx={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0.25 }}>
                      <WeatherIcon condition={v.condition} night={node ? isNightAt(point.etaUtc, node.lon) : false} size={22} />
                      <Box sx={{ px: 0.6, borderRadius: 0.5, fontFamily: theme.typography.mono.fontFamily, fontSize: 9.5, fontWeight: 600, color: catColor, bgcolor: alpha(catColor, 0.1) }}>
                        {point.flightCategory}
                      </Box>
                    </Box>
                  </Tooltip>,
                )}
                {cell(3, <Typography variant="mono" sx={{ fontSize: 14 }}>{Math.round(v.temperatureC)}°C</Typography>)}
                {cell(
                  4,
                  <Box sx={{ width: '100%', maxWidth: 64 }}>
                    <Typography variant="mono" sx={{ fontSize: 13, display: 'block' }}>{v.humidity}%</Typography>
                    <Box sx={{ height: 3, mt: 0.4, bgcolor: 'divider' }}>
                      <Box sx={{ height: '100%', width: `${v.humidity}%`, bgcolor: 'info.main', opacity: 0.7, transition: 'width 600ms ease' }} />
                    </Box>
                  </Box>,
                )}
                {cell(5, <Typography variant="mono" sx={{ fontSize: 13 }}>{v.pressureHpa ? `${v.pressureHpa} hPa` : '—'}</Typography>)}
                {cell(
                  6,
                  <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.5 }}>
                    {v.windDir !== undefined && (
                      // Arrow shows where the wind is blowing towards.
                      <NavigationRoundedIcon sx={{ fontSize: 14, color: 'text.secondary', transform: `rotate(${(v.windDir + 180) % 360}deg)`, transition: 'transform 600ms ease' }} />
                    )}
                    <Typography variant="mono" sx={{ fontSize: 13 }}>{v.windKt} kt</Typography>
                  </Box>,
                )}
                {cell(
                  7,
                  <Typography variant="mono" sx={{ fontSize: 13, color: (v.rainPct ?? 0) >= 50 ? 'info.main' : 'text.primary', fontWeight: (v.rainPct ?? 0) >= 50 ? 600 : 500 }}>
                    {v.rainPct !== undefined ? `${v.rainPct}%` : '—'}
                  </Typography>,
                )}
              </ButtonBase>
            );
          })}
        </Box>
      </Box>
      </Collapse>
    </Panel>
  );
}

function CompactStrip({ intel, selectedIndex, onSelect }: Pick<RouteTimelineProps, 'intel' | 'selectedIndex' | 'onSelect'>) {
  const theme = useTheme();
  const nodes = intel.flight.route.nodes;
  return (
    <Box className="stagger" sx={{ display: 'flex', overflowX: 'auto' }}>
      {intel.weather.map((point, index) => {
        const v = valuesAtEta(point);
        const node = nodes[index];
        const selected = selectedIndex === index;
        return (
          <ButtonBase
            key={`${point.ident}-${index}`}
            onClick={() => onSelect(index)}
            style={{ ['--i' as string]: index }}
            sx={{
              flex: '1 0 120px',
              justifyContent: 'center',
              py: 1.25,
              px: 1,
              borderLeft: index ? `1px solid ${theme.palette.divider}` : 'none',
              bgcolor: selected ? alpha(theme.palette.highlight, 0.07) : 'transparent',
              '&:hover': { bgcolor: 'background.sunken' },
            }}
          >
            <Stack direction="row" spacing={1.25} alignItems="center">
              <WeatherIcon condition={v.condition} night={node ? isNightAt(point.etaUtc, node.lon) : false} size={24} />
              <Box sx={{ textAlign: 'left' }}>
                <Typography variant="mono" sx={{ fontSize: 12.5, fontWeight: 600, display: 'block' }}>
                  {point.ident} <Box component="span" sx={{ color: 'text.secondary', fontWeight: 500 }}>{formatZulu(point.etaUtc)}</Box>
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {Math.round(v.temperatureC)}°C{v.rainPct ? ` · ${v.rainPct}% rain` : ''}
                </Typography>
              </Box>
            </Stack>
          </ButtonBase>
        );
      })}
    </Box>
  );
}
