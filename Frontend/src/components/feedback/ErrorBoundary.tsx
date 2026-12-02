import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded';
import WarningAmberRoundedIcon from '@mui/icons-material/WarningAmberRounded';
import { Box, Button, Paper, Stack, Typography } from '@mui/material';
import { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
  /** Panel-scoped boundaries render inline; the root boundary renders full-page. */
  scope?: 'app' | 'panel';
  label?: string;
}

interface State {
  error?: Error;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = {};

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Hook point for an error reporter (Sentry etc.).
    console.error(`[${this.props.label ?? 'app'}] render error`, error, info.componentStack);
  }

  private reset = () => this.setState({ error: undefined });

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    const isPanel = this.props.scope === 'panel';
    const body = (
      <Stack spacing={1.5} alignItems={isPanel ? 'flex-start' : 'center'} textAlign={isPanel ? 'left' : 'center'}>
        <WarningAmberRoundedIcon color="warning" sx={{ fontSize: isPanel ? 26 : 44 }} />
        <Typography variant={isPanel ? 'h4' : 'h2'}>
          {isPanel ? `${this.props.label ?? 'This panel'} hit a problem` : 'Something went wrong'}
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 420 }}>
          {error.message}
        </Typography>
        <Stack direction="row" spacing={1}>
          <Button variant="outlined" size="small" startIcon={<ReplayRoundedIcon />} onClick={this.reset}>
            Try again
          </Button>
          {!isPanel && (
            <Button variant="contained" size="small" onClick={() => window.location.assign('/')}>
              Back to search
            </Button>
          )}
        </Stack>
      </Stack>
    );

    if (isPanel) return <Paper sx={{ p: 2.5 }}>{body}</Paper>;
    return <Box sx={{ minHeight: '70vh', display: 'grid', placeItems: 'center', p: 3 }}>{body}</Box>;
  }
}
