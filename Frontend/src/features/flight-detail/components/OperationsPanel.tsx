import { Box, Paper, Tab, Tabs } from '@mui/material';
import { useEffect, useState } from 'react';
import { RouteIntelligence } from '../../../api/types';
import { useFlightDetail } from '../FlightDetailContext';
import { BriefingView } from './BriefingView';
import { TelemetryView } from './TelemetryView';

type TabKey = 'telemetry' | 'brief';

export function OperationsPanel({ intel }: { intel: RouteIntelligence }) {
  const { selectedFlightKey } = useFlightDetail();
  const [tab, setTab] = useState<TabKey>('telemetry');

  // Picking an aircraft (list or map) is a request to see its telemetry.
  useEffect(() => {
    if (selectedFlightKey) setTab('telemetry');
  }, [selectedFlightKey]);

  return (
    <Paper sx={{ overflow: 'hidden' }}>
      <Tabs value={tab} onChange={(_, value: TabKey) => setTab(value)} aria-label="Operations" sx={{ px: 1 }}>
        <Tab value="telemetry" label="Selected aircraft" />
        <Tab value="brief" label="Pilot brief" />
      </Tabs>
      <Box sx={{ p: 1.75 }}>{tab === 'telemetry' ? <TelemetryView /> : <BriefingView intel={intel} />}</Box>
    </Paper>
  );
}
