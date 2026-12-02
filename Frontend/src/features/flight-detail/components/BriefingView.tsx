import DataObjectRoundedIcon from '@mui/icons-material/DataObjectRounded';
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded';
import { Button, Stack, TextField, Typography } from '@mui/material';
import { useEffect, useState } from 'react';
import { RouteIntelligence } from '../../../api/types';
import { downloadFile } from '../../../lib/download';
import { readStorage, writeStorage } from '../../../lib/storage';
import { briefFilename, buildTextBrief } from '../briefing';

export function BriefingView({ intel }: { intel: RouteIntelligence }) {
  const storageKey = `routeiq:notes:${intel.flight.id}`;
  const [notes, setNotes] = useState(() => readStorage(storageKey, ''));

  useEffect(() => setNotes(readStorage(storageKey, '')), [storageKey]);
  useEffect(() => {
    const timer = window.setTimeout(() => writeStorage(storageKey, notes), 400);
    return () => window.clearTimeout(timer);
  }, [storageKey, notes]);

  return (
    <Stack spacing={1.5}>
      <TextField
        label="Pilot notes"
        placeholder="Alternates, NOTAMs, fuel decisions…"
        multiline
        minRows={4}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        helperText="Saved locally in this browser"
      />
      <Stack direction="row" spacing={1}>
        <Button
          fullWidth
          variant="contained"
          disableElevation
          startIcon={<DescriptionRoundedIcon />}
          onClick={() => downloadFile(briefFilename(intel, 'txt'), buildTextBrief(intel, notes), 'text/plain;charset=utf-8')}
        >
          Download brief
        </Button>
        <Button
          variant="outlined"
          startIcon={<DataObjectRoundedIcon />}
          onClick={() => downloadFile(briefFilename(intel, 'json'), JSON.stringify({ ...intel, notes }, null, 2), 'application/json')}
        >
          JSON
        </Button>
      </Stack>
      <Typography variant="caption" color="text.disabled">
        Planning use only — not for navigation.
      </Typography>
    </Stack>
  );
}
