import AddRoundedIcon from '@mui/icons-material/AddRounded';
import CenterFocusStrongOutlinedIcon from '@mui/icons-material/CenterFocusStrongOutlined';
import FlightRoundedIcon from '@mui/icons-material/FlightRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import { Box, Divider, IconButton, Stack, Tooltip as MuiTooltip, Typography, useTheme } from '@mui/material';
import L, { LatLngBoundsExpression } from 'leaflet';
import { memo, ReactNode, useEffect, useMemo, useState } from 'react';
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap } from 'react-leaflet';
import { LiveFlight, RouteNode } from '../../../api/types';
import { altitudeColor } from '../../../components/ui/semantics';
import { config } from '../../../config/env';
import { LatLngTuple, routePolyline } from '../../../lib/geo';
import { formatAltitude, formatInt, metersToFeet } from '../../../lib/units';
import { useThemeMode } from '../../../theme/ThemeModeProvider';
import { flightKey } from '../FlightDetailContext';
import { RouteFlightAnimation } from './RouteFlightAnimation';

interface RouteMapProps {
  nodes: RouteNode[];
  flights: LiveFlight[];
  selectedFlightKey?: string;
  selectedFlight?: LiveFlight;
  onSelectFlight: (flight: LiveFlight) => void;
  selectedWaypoint?: number;
  onSelectWaypoint: (index: number) => void;
}

const TRAFFIC_PATH = 'M12 2c.8 0 1.4.7 1.4 1.6v5.6l7.6 4.6v2l-7.6-2.3v4.8l2.2 1.6v1.6L12 20.6l-3.6.9v-1.6l2.2-1.6v-4.8L3 15.8v-2l7.6-4.6V3.6C10.6 2.7 11.2 2 12 2z';

const iconCache = new Map<string, L.DivIcon>();
function trafficIcon(heading: number, color: string, selected: boolean): L.DivIcon {
  const rounded = Math.round(heading / 5) * 5;
  const key = `${rounded}|${color}|${selected}`;
  let icon = iconCache.get(key);
  if (!icon) {
    const size = selected ? 24 : 17;
    icon = L.divIcon({
      className: '',
      iconSize: [size, size],
      iconAnchor: [size / 2, size / 2],
      html: `<div class="riq-aircraft${selected ? ' riq-aircraft--selected' : ''}"><svg viewBox="0 0 24 24" width="${size}" height="${size}" style="transform:rotate(${rounded}deg)"><path d="${TRAFFIC_PATH}" fill="${color}" fill-opacity="${selected ? 1 : 0.85}"/></svg></div>`,
    });
    iconCache.set(key, icon);
  }
  return icon;
}

const airportIcon = (code: string, accent: string, selected: boolean) =>
  L.divIcon({
    className: '',
    iconSize: [0, 0],
    html: `<div class="riq-airport${selected ? ' riq-airport--selected' : ''}" style="--riq-accent:${accent}"><span class="riq-airport__dot"></span>${code}</div>`,
  });

const waypointIcon = (selected: boolean) =>
  L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="riq-waypoint${selected ? ' riq-waypoint--selected' : ''}"></div>` });

function FitToRoute({ bounds }: { bounds?: LatLngBoundsExpression }) {
  const map = useMap();
  useEffect(() => {
    if (bounds) map.fitBounds(bounds, { padding: [48, 48], maxZoom: 9 });
  }, [map, bounds]);
  return null;
}

function MapControls({ bounds, showTraffic, onToggleTraffic }: { bounds?: LatLngBoundsExpression; showTraffic: boolean; onToggleTraffic: () => void }) {
  const map = useMap();
  const control = (label: string, onClick: () => void, icon: ReactNode, active = false) => (
    <MuiTooltip title={label} placement="left">
      <IconButton size="small" aria-label={label} onClick={onClick} sx={{ borderRadius: 0, width: 32, height: 32, color: active ? 'primary.main' : undefined }}>
        {icon}
      </IconButton>
    </MuiTooltip>
  );

  return (
    <Stack
      className="no-print"
      onDoubleClick={(event) => event.stopPropagation()}
      divider={<Divider flexItem />}
      sx={{ position: 'absolute', top: 10, right: 10, zIndex: 1000, bgcolor: 'background.paper', border: 1, borderColor: 'border.strong', borderRadius: 1, overflow: 'hidden' }}
    >
      {control('Zoom in', () => map.zoomIn(), <AddRoundedIcon fontSize="small" />)}
      {control('Zoom out', () => map.zoomOut(), <RemoveRoundedIcon fontSize="small" />)}
      {control('Fit route', () => bounds && map.fitBounds(bounds, { padding: [48, 48] }), <CenterFocusStrongOutlinedIcon fontSize="small" />)}
      {control(showTraffic ? 'Hide traffic' : 'Show traffic', onToggleTraffic, <FlightRoundedIcon fontSize="small" sx={{ transform: 'rotate(45deg)' }} />, showTraffic)}
    </Stack>
  );
}

function Legend() {
  const theme = useTheme();
  const swatch = (color: string, kind: 'square' | 'diamond' | 'plane' | 'line') => {
    if (kind === 'plane') return <svg width="12" height="12" viewBox="0 0 24 24"><path d={TRAFFIC_PATH} fill={color} /></svg>;
    if (kind === 'line') return <Box sx={{ width: 16, height: 0, borderTop: `2px dashed ${color}` }} />;
    return <Box sx={{ width: 8, height: 8, bgcolor: kind === 'square' ? color : 'transparent', border: kind === 'diamond' ? `1.5px solid ${color}` : 'none', transform: kind === 'diamond' ? 'rotate(45deg)' : 'none' }} />;
  };
  const items: [string, ReactNode][] = [
    ['Planned', swatch(theme.palette.primary.main, 'line')],
    ['DEP', swatch(theme.palette.success.main, 'square')],
    ['ARR', swatch(theme.palette.secondary.main, 'square')],
    ['Fix', swatch(theme.palette.primary.main, 'diamond')],
    ['< FL100', swatch(theme.palette.warning.main, 'plane')],
    ['FL100–250', swatch(theme.palette.info.main, 'plane')],
    ['> FL250', swatch(theme.palette.secondary.main, 'plane')],
  ];
  return (
    <Stack
      direction="row"
      useFlexGap
      flexWrap="wrap"
      sx={{
        position: 'absolute',
        left: 10,
        bottom: 10,
        zIndex: 1000,
        columnGap: 1.5,
        rowGap: 0.5,
        px: 1.25,
        py: 0.6,
        maxWidth: 'calc(100% - 20px)',
        bgcolor: 'background.paper',
        border: 1,
        borderColor: 'border.strong',
        borderRadius: 1,
        display: { xs: 'none', sm: 'flex' },
      }}
    >
      {items.map(([label, icon]) => (
        <Stack key={label} direction="row" spacing={0.6} alignItems="center">
          {icon}
          <Typography variant="caption" color="text.secondary" sx={{ fontSize: 11 }}>{label}</Typography>
        </Stack>
      ))}
    </Stack>
  );
}

const TrafficLayer = memo(function TrafficLayer({
  flights,
  selectedFlightKey,
  selectedFlight,
  onSelect,
}: Pick<RouteMapProps, 'flights' | 'selectedFlightKey' | 'selectedFlight'> & { onSelect: (flight: LiveFlight) => void }) {
  const theme = useTheme();
  return (
    <>
      {flights.map((listed) => {
        const key = flightKey(listed);
        const isSelected = key === selectedFlightKey;
        const flight = isSelected && selectedFlight ? selectedFlight : listed;
        const feet = flight.altitudeMeters !== undefined ? metersToFeet(flight.altitudeMeters) : undefined;
        const color = isSelected ? theme.palette.highlight : altitudeColor(theme, feet);
        return (
          <Marker
            key={key}
            position={[flight.latitude, flight.longitude]}
            icon={trafficIcon(flight.headingDegrees ?? 0, color, isSelected)}
            zIndexOffset={isSelected ? 1000 : 0}
            eventHandlers={{ click: () => onSelect(listed) }}
          >
            <Tooltip direction="top" offset={[0, -10]} className="riq-label">
              {flight.callsign ?? flight.id.toUpperCase()} · {feet !== undefined ? formatAltitude(feet) : '—'} · {formatInt(flight.speedKnots ?? 0)} kt
            </Tooltip>
          </Marker>
        );
      })}
    </>
  );
});

export function RouteMap({ nodes, flights, selectedFlightKey, selectedFlight, onSelectFlight, selectedWaypoint, onSelectWaypoint }: RouteMapProps) {
  const theme = useTheme();
  const { mode } = useThemeMode();
  const [showTraffic, setShowTraffic] = useState(true);

  const path = useMemo(() => routePolyline(nodes.map((node) => [node.lat, node.lon] as LatLngTuple)), [nodes]);
  const bounds = useMemo<LatLngBoundsExpression | undefined>(() => (path.length ? L.latLngBounds(path).pad(0.05) : undefined), [path]);
  const airportIcons = useMemo(
    () =>
      nodes.map((node, index) =>
        node.type === 'waypoint'
          ? waypointIcon(selectedWaypoint === index)
          : airportIcon(node.ident, node.type === 'departure' ? theme.palette.success.main : theme.palette.secondary.main, selectedWaypoint === index),
      ),
    [nodes, selectedWaypoint, theme],
  );

  return (
    <Box sx={{ position: 'relative', height: '100%', minHeight: 320, borderRadius: 2, overflow: 'hidden', border: 1, borderColor: 'divider' }}>
      <MapContainer center={path[0] ?? [20, 0]} zoom={4} zoomControl={false} worldCopyJump style={{ height: '100%', width: '100%' }}>
        {config.tiles[mode].map((url, index) => (
          <TileLayer
            key={`${mode}-${index}`}
            url={url}
            maxNativeZoom={config.tiles.maxZoom}
            attribution={index === 0 ? config.tiles.attribution : undefined}
            zIndex={index === 0 ? 1 : 400}
          />
        ))}
        <FitToRoute bounds={bounds} />

        <Polyline positions={path} pathOptions={{ color: theme.palette.primary.main, weight: 2, opacity: 0.55, dashArray: '6 6', lineCap: 'butt' }} interactive={false} />
        <RouteFlightAnimation path={path} />

        {nodes.map((node, index) => (
          <Marker
            key={`${node.ident}-${index}`}
            position={[node.lat, node.lon]}
            icon={airportIcons[index]}
            zIndexOffset={node.type === 'waypoint' ? 100 : 500}
            eventHandlers={{ click: () => onSelectWaypoint(index) }}
          >
            {node.type === 'waypoint' && (
              <Tooltip direction="top" offset={[0, -6]} className="riq-label" permanent={selectedWaypoint === index}>
                {node.ident}
              </Tooltip>
            )}
          </Marker>
        ))}

        {showTraffic && <TrafficLayer flights={flights} selectedFlightKey={selectedFlightKey} selectedFlight={selectedFlight} onSelect={onSelectFlight} />}
        <MapControls bounds={bounds} showTraffic={showTraffic} onToggleTraffic={() => setShowTraffic((value) => !value)} />
      </MapContainer>
      <Legend />
    </Box>
  );
}
