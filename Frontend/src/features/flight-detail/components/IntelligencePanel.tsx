import { Stack } from '@mui/material';
import { RouteIntelligence } from '../../../api/types';
import { Panel } from '../../../components/ui/Panel';
import { StatGrid } from '../../../components/ui/StatGrid';
import { formatDecimal, formatDuration, formatInt, kmToNm } from '../../../lib/units';
import { AltitudeProfile } from './AltitudeProfile';
import { DaylightBar } from './DaylightBar';
import { DecisionCard } from './DecisionCard';
import { EndpointsCard } from './EndpointsCard';
import { HazardBanners } from './HazardBanners';

interface IntelligencePanelProps {
  intel: RouteIntelligence;
  selectedWaypoint?: number;
  onSelectWaypoint: (index: number) => void;
}

export function IntelligencePanel({ intel, selectedWaypoint, onSelectWaypoint }: IntelligencePanelProps) {
  const { flight, fuel } = intel;

  return (
    <Stack spacing={1.5}>
      <HazardBanners intel={intel} />
      <DecisionCard intel={intel} />
      <EndpointsCard intel={intel} />

      <StatGrid
        stats={[
          { label: 'Distance', value: formatInt(kmToNm(flight.distance)), unit: 'nm', hint: `${formatInt(flight.distance)} km` },
          { label: 'Block time', value: formatDuration(fuel.estimatedTimeMinutes), hint: `${fuel.cruiseSpeedKt} kt cruise` },
          { label: 'Fuel', value: formatDecimal(fuel.fuelKg / 1000), unit: 't', hint: 'incl. 12% reserves' },
          { label: 'CO₂', value: formatDecimal(fuel.co2Kg / 1000), unit: 't', hint: fuel.aircraftName },
        ]}
      />

      <Panel title="Vertical profile">
        <AltitudeProfile nodes={flight.route.nodes} cruiseAltitudeFt={fuel.cruiseAltitudeFt} selectedIndex={selectedWaypoint} onSelect={onSelectWaypoint} />
      </Panel>


      <Panel title="Daylight" meta={`${flight.fromICAO} · UTC`}>
        <DaylightBar window={intel.sunriseSunsetWindow} />
      </Panel>
    </Stack>
  );
}
