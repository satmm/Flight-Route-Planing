import KeyboardArrowDownRoundedIcon from '@mui/icons-material/KeyboardArrowDownRounded';
import { alpha, Box, ButtonBase, Typography } from '@mui/material';
import { RefObject, useEffect, useState } from 'react';
import { WeatherIcon } from '../../../components/ui/WeatherIcon';
import { ForecastHighlight } from '../forecastHighlight';

/**
 * Floating "there's more below" pill. Stays visible while the target section is
 * off-screen and names the most important finding, so the content earns the scroll.
 */
export function ScrollCue({ target, highlight, onActivate }: { target: RefObject<HTMLElement | null>; highlight: ForecastHighlight; onActivate: () => void }) {
  const [targetVisible, setTargetVisible] = useState(false);

  useEffect(() => {
    const element = target.current;
    if (!element) return;
    const observer = new IntersectionObserver(([entry]) => setTargetVisible(entry.isIntersecting), { threshold: 0.2 });
    observer.observe(element);
    return () => observer.disconnect();
  }, [target]);

  return (
    <Box
      className="no-print"
      aria-hidden={targetVisible}
      sx={{
        position: 'fixed',
        left: '50%',
        bottom: 20,
        zIndex: (theme) => theme.zIndex.appBar - 1,
        transform: `translate(-50%, ${targetVisible ? '24px' : '0'})`,
        opacity: targetVisible ? 0 : 1,
        pointerEvents: targetVisible ? 'none' : 'auto',
        transition: 'opacity 240ms ease, transform 240ms ease',
      }}
    >
      <ButtonBase
        onClick={onActivate}
        tabIndex={targetVisible ? -1 : 0}
        sx={(theme) => ({
          display: 'flex',
          alignItems: 'center',
          gap: 1.25,
          pl: 1.5,
          pr: 1,
          py: 0.75,
          borderRadius: 999,
          bgcolor: theme.palette.mode === 'light' ? '#17191C' : '#E7E5E0',
          color: theme.palette.mode === 'light' ? '#F4F3EF' : '#15181C',
          boxShadow: `0 8px 24px ${alpha('#000', theme.palette.mode === 'light' ? 0.22 : 0.5)}`,
          maxWidth: 'calc(100vw - 32px)',
          '&:hover': { transform: 'translateY(-1px)' },
          transition: 'transform 160ms ease',
        })}
      >
        {highlight.condition && (
          <Box sx={{ display: 'flex', '& .MuiBox-root': { color: highlight.important ? 'warning.light' : 'inherit' } }}>
            <WeatherIcon condition={highlight.condition} size={18} />
          </Box>
        )}
        <Box sx={{ textAlign: 'left', minWidth: 0 }}>
          <Typography sx={{ fontSize: 11, fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', opacity: 0.65, lineHeight: 1.3 }}>
            Weather along the route
          </Typography>
          <Typography noWrap sx={{ fontSize: 13, fontWeight: 500, lineHeight: 1.35 }}>
            {highlight.text}
          </Typography>
        </Box>
        <KeyboardArrowDownRoundedIcon sx={{ fontSize: 22, animation: 'cue-bounce 1.6s ease-in-out infinite' }} />
      </ButtonBase>
    </Box>
  );
}
